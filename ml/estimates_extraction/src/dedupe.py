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
