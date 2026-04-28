"""Call the Anthropic API to extract a structured `LLMExtraction` from the
plain text of one estimate. Caches results on disk keyed on
(text_hash, schema_version)."""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from anthropic import Anthropic
from dotenv import load_dotenv

from src.schema import LLMExtraction, SCHEMA_VERSION

MODEL = "claude-sonnet-4-6"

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


def _text_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _cache_path(cache_dir: Path, text: str) -> Path:
    return cache_dir / f"{_text_hash(text)}_v{SCHEMA_VERSION}.json"


def _build_tool_schema() -> dict:
    """Pydantic JSON schema -> Anthropic tool input schema."""
    schema = LLMExtraction.model_json_schema()
    # Anthropic accepts the standard JSON schema directly under input_schema.
    return {
        "name": "extract_estimate",
        "description": "Extract structured fields from the estimate text.",
        "input_schema": schema,
    }


def extract_from_text(
    text: str,
    cache_dir: Path,
    client: Optional[Anthropic] = None,
) -> ExtractionResult:
    """Run one LLM extraction. Returns cached result if available."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    cpath = _cache_path(cache_dir, text)
    if cpath.exists():
        data = json.loads(cpath.read_text())
        return ExtractionResult(extraction=LLMExtraction(**data), cached=True)

    if client is None:
        load_dotenv()
        api_key = os.environ.get("ANTHROPIC_API_KEY")
        if not api_key:
            raise RuntimeError("ANTHROPIC_API_KEY not set in env")
        client = Anthropic(api_key=api_key)

    tool = _build_tool_schema()
    msg = client.messages.create(
        model=MODEL,
        max_tokens=4096,
        system=SYSTEM_PROMPT,
        tools=[tool],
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

    extraction = LLMExtraction(**payload)
    cpath.write_text(json.dumps(payload, indent=2))
    return ExtractionResult(
        extraction=extraction,
        cached=False,
        input_tokens=msg.usage.input_tokens,
        output_tokens=msg.usage.output_tokens,
    )
