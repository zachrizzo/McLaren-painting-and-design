"""End-to-end orchestrator. Runs inventory -> conversion -> LLM extraction
-> validation, then writes `outputs/estimates.csv`,
`outputs/extraction_log.json`, and `outputs/review_queue.csv`."""

from __future__ import annotations

import argparse
import json
import os
import re
import time
import traceback
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from tqdm import tqdm

from src.convert import file_to_text
from src.dedupe import InventoryItem, build_inventory, discover_files
from src.extract import extract_from_text, extract_from_text_via_cli
from src.schema import ExtractedEstimate, LLMExtraction
from src.validate import apply_validation

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CACHE_DIR = ROOT / "cache"
DEFAULT_OUTPUTS_DIR = ROOT / "outputs"
PILOT_FILE = ROOT / "pilot_files.txt"


def _load_pilot_paths(source_dir: Path) -> list[Path]:
    if not PILOT_FILE.exists():
        raise FileNotFoundError(
            f"{PILOT_FILE} not found. Create it with one filename (relative to "
            f"the source dir) per line."
        )
    paths: list[Path] = []
    for line in PILOT_FILE.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = source_dir / line
        if not p.exists():
            raise FileNotFoundError(f"Pilot file not found: {p}")
        paths.append(p)
    return paths


def _process_one(
    item: InventoryItem,
    converted_cache: Path,
    extracted_cache: Path,
    backend: str = "sdk",
) -> tuple[ExtractedEstimate | None, dict]:
    """Convert -> extract -> validate one file. Returns (record_or_None, log_entry)."""
    log: dict = {
        "estimate_number": item.estimate_number,
        "source_file": str(item.path),
        "source_format": item.source_format,
        "revision_label": item.revision_label,
        "status": "ok",
        "cached": False,
        "input_tokens": 0,
        "output_tokens": 0,
        "duration_s": 0.0,
        "error": None,
    }
    t0 = time.time()
    try:
        text = file_to_text(item.path, cache_dir=converted_cache)
        if backend == "cli":
            result = extract_from_text_via_cli(text, cache_dir=extracted_cache)
        else:
            result = extract_from_text(text, cache_dir=extracted_cache)
        llm: LLMExtraction = result.extraction
        log["cached"] = result.cached
        log["input_tokens"] = result.input_tokens
        log["output_tokens"] = result.output_tokens

        # Merge LLM output with identity fields the orchestrator already knows.
        merged = ExtractedEstimate(
            estimate_number=item.estimate_number,
            revision_label=item.revision_label,
            source_file=str(item.path),
            source_format=item.source_format,
            **llm.model_dump(),
        )
        record = apply_validation(merged)
    except Exception as exc:
        log["status"] = "error"
        log["error"] = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"
        record = None
    log["duration_s"] = round(time.time() - t0, 2)
    return record, log


def run(
    source_dir: Path,
    cache_dir: Path,
    outputs_dir: Path,
    pilot: bool = False,
    limit: int | None = None,
    name_filter: str | None = None,
    workers: int = 4,
    backend: str = "sdk",
) -> None:
    converted_cache = cache_dir / "converted"
    extracted_cache = cache_dir / ("extracted_cli" if backend == "cli" else "extracted")
    outputs_dir.mkdir(parents=True, exist_ok=True)
    print(f"[backend] {backend}")

    if pilot:
        paths = _load_pilot_paths(source_dir)
        print(f"[pilot] {len(paths)} files")
    else:
        paths = discover_files(source_dir)
        print(f"[discover] {len(paths)} files under {source_dir}")

    inv = build_inventory(paths)
    print(f"[inventory] selected={len(inv.selected)}  flagged_no_number={len(inv.flagged)}")

    items = inv.selected
    if name_filter:
        regex = re.compile(name_filter, re.IGNORECASE)
        items = [i for i in items if regex.search(i.path.name)]
        print(f"[filter] {len(items)} after --filter")
    if limit:
        items = items[:limit]
        print(f"[limit] {len(items)} after --limit")

    records: list[ExtractedEstimate] = []
    logs: list[dict] = []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(_process_one, it, converted_cache, extracted_cache, backend): it for it in items}
        for fut in tqdm(as_completed(futures), total=len(futures), desc="extract"):
            rec, log = fut.result()
            logs.append(log)
            if rec is not None:
                records.append(rec)

    # Write outputs
    if records:
        df = pd.DataFrame([r.model_dump() for r in records])
        df.sort_values("estimate_number", inplace=True)
        df.to_csv(outputs_dir / "estimates.csv", index=False)
        review = df[df["needs_review"]].sort_values("extraction_confidence")
        review.to_csv(outputs_dir / "review_queue.csv", index=False)
        print(f"[output] estimates.csv  rows={len(df)}  review_queue rows={len(review)}")
    else:
        print("[output] no records produced")

    # Append flagged-no-number files to review queue (separately tracked).
    if inv.flagged:
        flagged_path = outputs_dir / "flagged_no_estimate_number.txt"
        flagged_path.write_text("\n".join(str(p) for p in inv.flagged))
        print(f"[output] flagged_no_estimate_number.txt  count={len(inv.flagged)}")

    (outputs_dir / "extraction_log.json").write_text(json.dumps(logs, indent=2))
    total_in = sum(l["input_tokens"] for l in logs)
    total_out = sum(l["output_tokens"] for l in logs)
    errors = sum(1 for l in logs if l["status"] == "error")
    print(f"[summary] tokens_in={total_in}  tokens_out={total_out}  errors={errors}")


def main() -> None:
    p = argparse.ArgumentParser(description="Estimate extraction pipeline")
    p.add_argument("--source-dir", type=Path, default=None,
                   help="Override ESTIMATES_SOURCE_DIR from .env")
    p.add_argument("--pilot", action="store_true", help="Process only pilot_files.txt")
    p.add_argument("--limit", type=int, default=None)
    p.add_argument("--filter", dest="name_filter", default=None,
                   help="Regex applied to filename")
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--backend", choices=["sdk", "cli"], default="sdk",
                   help="sdk = Anthropic SDK (Sonnet, billed per-token); "
                        "cli = Claude Code CLI subprocess (Haiku, billed against subscription)")
    args = p.parse_args()

    load_dotenv()
    src = args.source_dir or Path(os.environ.get("ESTIMATES_SOURCE_DIR", ""))
    if not src or not src.exists():
        raise SystemExit(f"source dir not found: {src!r}. "
                         "Set ESTIMATES_SOURCE_DIR in .env or pass --source-dir.")

    run(
        source_dir=src,
        cache_dir=DEFAULT_CACHE_DIR,
        outputs_dir=DEFAULT_OUTPUTS_DIR,
        pilot=args.pilot,
        limit=args.limit,
        name_filter=args.name_filter,
        workers=args.workers,
        backend=args.backend,
    )


if __name__ == "__main__":
    main()
