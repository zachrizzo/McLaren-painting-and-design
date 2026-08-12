"""Call the Anthropic API to extract a structured `LLMExtraction` from the
plain text of one estimate. Caches results on disk keyed on
(text_hash, schema_version).

Two backends:
  - "sdk": direct Anthropic SDK call with tool-calling (default, billed per token)
  - "cli": shells out to `claude -p ... --json-schema ...` (billed against the
    user's Claude Code subscription)
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from anthropic import Anthropic
from dotenv import load_dotenv

from src.schema import LLMExtraction, SCHEMA_VERSION

MODEL = "claude-sonnet-4-6"
MODEL_CLI = "claude-haiku-4-5-20251001"

SYSTEM_PROMPT = """You are extracting structured data from painting-contractor estimate documents.

Given the plain text of one estimate, fill out every field in the provided
extract_estimate tool. Field semantics:

- `original_total`: the total contract price the homeowner signed for, BEFORE
  any "ADDITIONS TO WORK ORDER" charges added later. This is the most
  important field — when there are multiple totals on the page, pick the
  one in the signed agreement section.
- `final_total`: original_total + sum of any additions. If there are no
  additions, this equals `original_total`.
- `additions_total`: sum of every "ADDITIONS TO WORK ORDER" charge. Null
  if none.
- `discount_pct`: percentage off, e.g. 10.0 for "10% local discount". Null
  if no discount line.
- `subtotal_before_discount`: the pre-discount total when the document
  shows one (e.g., "$5600.00 - 10% = $5040.00"). Null otherwise.
- `prep_cost` / `materials_cost` / `labor_cost`: only when the document
  itemizes them (e.g., "Surface Preparation $1200, Materials $380, Labor
  $800"). Null otherwise.
- `is_*` flags are multi-label — set every one that applies. A single job
  may be both exterior paint and carpentry, or interior paint and drywall.
- `ext_*` and `int_*` booleans: set true if the scope text mentions that
  surface or area being included in the work. Set false if the text
  explicitly excludes it ("front door not to be painted").
- `int_num_*` counts: count from the room list. "RM 1, RM 2, RM 3" = 3
  bedrooms (typically — use judgment).
- `extraction_confidence`: your self-rated 0–1 confidence in this whole
  extraction. Lower it when the document is ambiguous, scanned-image-heavy
  with little OCR text, missing a clear total, or in an unusual format.
- `extraction_notes`: free-text. Mention anything you guessed, anything the
  document was unclear about, and anything that might affect ML training.
- `scope_of_work_raw`: copy the scope-of-work paragraphs verbatim.
- `color_notes_raw`: copy the color/finish text verbatim.

Return your answer ONLY by calling the extract_estimate tool. Do not write
prose."""


@dataclass
class ExtractionResult:
    extraction: LLMExtraction
    cached: bool
    input_tokens: int = 0
    output_tokens: int = 0


_LLM_SCHEMA = LLMExtraction.model_json_schema()
_LLM_SCHEMA_JSON = json.dumps(_LLM_SCHEMA)

TOOL_SCHEMA = {
    "name": "extract_estimate",
    "description": "Extract structured fields from the estimate text.",
    "input_schema": _LLM_SCHEMA,
}

_CLIENT: Optional[Anthropic] = None


def _get_client() -> Anthropic:
    global _CLIENT
    if _CLIENT is None:
        load_dotenv()
        api_key = os.environ.get("ANTHROPIC_API_KEY")
        if not api_key:
            raise RuntimeError("ANTHROPIC_API_KEY not set in env")
        _CLIENT = Anthropic(api_key=api_key)
    return _CLIENT


def _text_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _cache_path(cache_dir: Path, text: str) -> Path:
    return cache_dir / f"{_text_hash(text)}_v{SCHEMA_VERSION}.json"


def _load_cached(cpath: Path) -> Optional[ExtractionResult]:
    if not cpath.exists():
        return None
    data = json.loads(cpath.read_text())
    return ExtractionResult(extraction=LLMExtraction(**data), cached=True)


def _save_extraction(
    cpath: Path,
    payload: dict,
    input_tokens: int,
    output_tokens: int,
) -> ExtractionResult:
    extraction = LLMExtraction(**payload)
    cpath.write_text(json.dumps(payload, indent=2))
    return ExtractionResult(
        extraction=extraction,
        cached=False,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
    )


def extract_from_text(
    text: str,
    cache_dir: Path,
    client: Optional[Anthropic] = None,
) -> ExtractionResult:
    """Run one LLM extraction. Returns cached result if available."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    cpath = _cache_path(cache_dir, text)
    cached = _load_cached(cpath)
    if cached is not None:
        return cached

    client = client or _get_client()
    msg = client.messages.create(
        model=MODEL,
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        tools=[TOOL_SCHEMA],
        tool_choice={"type": "tool", "name": "extract_estimate"},
        messages=[{"role": "user", "content": text}],
    )

    payload = None
    for block in msg.content:
        if getattr(block, "type", None) == "tool_use" and block.name == "extract_estimate":
            payload = block.input
            break
    if payload is None:
        raise RuntimeError("LLM did not return tool_use block")

    return _save_extraction(cpath, payload, msg.usage.input_tokens, msg.usage.output_tokens)


def extract_from_text_via_cli(
    text: str,
    cache_dir: Path,
    model: str = MODEL_CLI,
    timeout_s: int = 180,
) -> ExtractionResult:
    """Same contract as `extract_from_text`, but invokes the Claude Code CLI
    in headless mode (`claude -p ... --json-schema ...`). Authenticates via
    the user's existing Claude Code subscription, so no ANTHROPIC_API_KEY
    required."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    cpath = _cache_path(cache_dir, text)
    cached = _load_cached(cpath)
    if cached is not None:
        return cached

    claude_bin = shutil.which("claude")
    if claude_bin is None:
        raise RuntimeError("`claude` CLI not found on PATH")

    cmd = [
        claude_bin,
        "-p",
        "--model", model,
        "--output-format", "json",
        "--json-schema", _LLM_SCHEMA_JSON,
        "--system-prompt", SYSTEM_PROMPT,
        "--no-session-persistence",
        "--tools", "",
    ]
    proc = subprocess.run(
        cmd,
        input=text,
        capture_output=True,
        text=True,
        timeout=timeout_s,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(
            f"claude CLI failed (rc={proc.returncode}): {proc.stderr[-500:]}"
        )

    try:
        envelope = json.loads(proc.stdout)
    except json.JSONDecodeError as e:
        raise RuntimeError(f"claude CLI returned non-JSON: {proc.stdout[:500]}") from e

    if envelope.get("is_error"):
        raise RuntimeError(f"claude CLI returned error: {envelope.get('result')}")

    payload = envelope.get("structured_output")
    if not payload:
        raise RuntimeError(
            "claude CLI did not return structured_output. Result: "
            f"{envelope.get('result', '')[:500]}"
        )

    usage = envelope.get("usage", {}) or {}
    return _save_extraction(
        cpath,
        payload,
        int(usage.get("input_tokens", 0) or 0),
        int(usage.get("output_tokens", 0) or 0),
    )
