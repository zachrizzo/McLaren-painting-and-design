"""File inventory: parse filenames, group by estimate number, pick the
canonical revision per estimate."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Optional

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


EXCLUDED_DIRS = {"Subcontracting"}
EXCLUDED_EXTS = {".lnk"}
LOCKFILE_PREFIX = "~$"
SUPPORTED_EXTS = {".pdf", ".docx", ".doc"}
FORMAT_PRIORITY = {".pdf": 0, ".docx": 1, ".doc": 2}  # lower = preferred


@dataclass
class InventoryItem:
    path: Path
    estimate_number: int
    revision_label: str
    revision_rank_value: int
    source_format: str  # "pdf" | "docx" | "doc"


@dataclass
class Inventory:
    selected: list[InventoryItem] = field(default_factory=list)
    flagged: list[Path] = field(default_factory=list)  # no estimate-number files


def _is_excluded(path: Path) -> bool:
    if path.name.startswith(LOCKFILE_PREFIX):
        return True
    if path.suffix.lower() in EXCLUDED_EXTS:
        return True
    if any(part in EXCLUDED_DIRS for part in path.parts):
        return True
    if path.suffix.lower() not in SUPPORTED_EXTS:
        return True
    return False


def build_inventory(paths: Iterable[Path]) -> Inventory:
    """Walk a list of file paths, exclude irrelevant files, group remaining
    files by estimate number, pick the highest-revision-then-best-format file
    per estimate. Files with no parsable estimate number go to `flagged`."""
    inv = Inventory()
    candidates: dict[int, list[InventoryItem]] = {}

    for path in paths:
        if _is_excluded(path):
            continue
        num = parse_estimate_number(path.name)
        if num is None:
            inv.flagged.append(path)
            continue
        label = parse_revision_label(path.name)
        candidates.setdefault(num, []).append(
            InventoryItem(
                path=path,
                estimate_number=num,
                revision_label=label,
                revision_rank_value=revision_rank(label),
                source_format=path.suffix.lower().lstrip("."),
            )
        )

    for num, group in candidates.items():
        # Sort by (revision_rank desc, format_priority asc)
        group.sort(
            key=lambda i: (-i.revision_rank_value, FORMAT_PRIORITY.get(f".{i.source_format}", 99))
        )
        inv.selected.append(group[0])

    inv.selected.sort(key=lambda i: i.estimate_number)
    return inv


def discover_files(source_dir: Path) -> list[Path]:
    """Recursively list every file under source_dir."""
    return [p for p in source_dir.rglob("*") if p.is_file()]
