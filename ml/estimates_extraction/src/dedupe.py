"""File inventory: parse filenames, group by estimate number, pick the
canonical revision per estimate."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

# Estimate number: 3-4 digit run, optionally preceded by 0s.
# Prefers a leading number; falls back to a trailing number elsewhere
# in the basename. Won't match years inside dates (those are 2-digit
# in this corpus, and date fields aren't present in filenames).
_LEADING_NUM = re.compile(r"^\s*(\d{3,4})(?:\b|(?=[A-Z]))")
_ANY_NUM = re.compile(r"(\d{3,4})(?:\b|(?=[A-Z]))")


def parse_estimate_number(filename: str) -> Optional[int]:
    """Extract the estimate number from a filename.

    Returns None if no plausible number is present.
    """
    stem = Path(filename).stem  # strip extension
    m = _LEADING_NUM.match(stem)
    if not m:
        m = _ANY_NUM.search(stem)
    if not m:
        return None
    return int(m.group(1))  # int() strips leading zeros


_REVISED_TEXT = re.compile(r"\bRevised(?:\s+(\d+))?\b", re.IGNORECASE)
_PAREN_NUM = re.compile(r"\((\d+)\)")
_BARE_TRAILING_NUM = re.compile(r"\s(\d+)\s*$")


def parse_revision_label(filename: str) -> str:
    """Detect a revision label from a filename. Returns "" if none.

    Recognized forms:
      - "Foo Revised.doc"      -> "Revised"
      - "Foo Revised 2.doc"    -> "Revised 2"
      - "Foo (3).doc"          -> "Revised 3"
      - "Foo 2.doc"            -> "Revised 2" (bare trailing integer)
    """
    stem = Path(filename).stem

    m = _REVISED_TEXT.search(stem)
    if m:
        n = m.group(1)
        return f"Revised {n}" if n else "Revised"

    m = _PAREN_NUM.search(stem)
    if m:
        return f"Revised {m.group(1)}"

    m = _BARE_TRAILING_NUM.search(stem)
    if m:
        # Avoid matching the estimate number itself: only treat as revision
        # if the integer is preceded by non-digit content (i.e., the estimate
        # number was already captured earlier in the stem).
        # Heuristic: there must be at least one digit *before* this trailing one.
        before = stem[: m.start()]
        if re.search(r"\d", before):
            return f"Revised {m.group(1)}"

    return ""


def revision_rank(label: str) -> int:
    """Higher rank = newer revision. "" -> 0, "Revised" -> 1, "Revised N" -> 1+N."""
    if not label:
        return 0
    if label == "Revised":
        return 1
    m = re.match(r"Revised\s+(\d+)$", label)
    if m:
        return 1 + int(m.group(1))
    return 0
