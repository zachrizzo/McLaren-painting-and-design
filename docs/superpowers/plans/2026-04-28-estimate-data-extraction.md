# Estimate Data Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Python pipeline that converts ~400 unstructured McLaren Painting estimate documents (`.doc`/`.docx`/`.pdf`) into a clean `estimates.csv` ready for ML training.

**Architecture:** A 5-stage pipeline lives in `ml/estimates_extraction/`. Stage 1 walks the source directory and dedupes by estimate-number+revision. Stage 2 converts each chosen file to plain text with on-disk caching. Stage 3 calls the Anthropic API per file with a Pydantic-derived JSON schema (also cached). Stage 4 validates each extracted record. Stage 5 is a CLI orchestrator that supports a `--pilot` mode (8 hand-picked files) before the full run. Caching is keyed on file hash and schema version so reruns after schema changes are free.

**Tech Stack:** Python 3.11+, Pydantic v2, PyMuPDF (PDF), python-docx (DOCX), LibreOffice headless (DOC), Anthropic SDK (claude-sonnet-4-6), pandas, pytest, tqdm.

**Spec:** [`docs/superpowers/specs/2026-04-28-estimate-data-extraction-design.md`](../specs/2026-04-28-estimate-data-extraction-design.md)

---

## File Structure

```
ml/estimates_extraction/
  src/
    __init__.py
    schema.py            # Pydantic models, SCHEMA_VERSION
    dedupe.py            # Filename parsing, inventory, revision selection
    convert.py           # PDF/DOCX/DOC -> text + caching
    extract.py           # Anthropic API call + caching
    validate.py          # Post-extraction sanity checks
    pipeline.py          # CLI entrypoint
  tests/
    __init__.py
    conftest.py
    test_schema.py
    test_dedupe.py
    test_convert.py
    test_validate.py
    fixtures/
      filenames.txt      # synthetic directory listing for dedupe tests
      sample.pdf
      sample.docx
      sample.doc
  cache/                 # gitignored
  outputs/               # gitignored
  pilot_files.txt
  .env.example
  .gitignore
  pyproject.toml
  README.md
```

**Source-dir convention:** All commands assume the working directory is `ml/estimates_extraction/`. Activate the venv with `source .venv/bin/activate` before any `pytest` or `python -m` command.

---

## Task 1: Project scaffolding

**Files:**
- Create: `ml/estimates_extraction/.gitignore`
- Create: `ml/estimates_extraction/.env.example`
- Create: `ml/estimates_extraction/pyproject.toml`
- Create: `ml/estimates_extraction/README.md`
- Create: `ml/estimates_extraction/src/__init__.py` (empty)
- Create: `ml/estimates_extraction/tests/__init__.py` (empty)
- Create: `ml/estimates_extraction/tests/conftest.py`

- [ ] **Step 1: Create directory tree**

```bash
mkdir -p ml/estimates_extraction/src ml/estimates_extraction/tests/fixtures ml/estimates_extraction/cache ml/estimates_extraction/outputs
touch ml/estimates_extraction/src/__init__.py ml/estimates_extraction/tests/__init__.py
```

- [ ] **Step 2: Write `.gitignore`**

File: `ml/estimates_extraction/.gitignore`
```
.venv/
__pycache__/
*.pyc
.pytest_cache/
.env
cache/
outputs/
*.egg-info/
```

- [ ] **Step 3: Write `.env.example`**

File: `ml/estimates_extraction/.env.example`
```
ANTHROPIC_API_KEY=your-key-here
ESTIMATES_SOURCE_DIR=/Users/zachrizzo/Downloads/McL Estimates
```

- [ ] **Step 4: Write `pyproject.toml`**

File: `ml/estimates_extraction/pyproject.toml`
```toml
[project]
name = "estimates-extraction"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
  "anthropic>=0.40",
  "pymupdf>=1.24",
  "python-docx>=1.1",
  "pydantic>=2.5",
  "pandas>=2.0",
  "python-dotenv>=1.0",
  "tqdm>=4.66",
]

[project.optional-dependencies]
dev = ["pytest>=8.0", "pytest-mock>=3.12"]

[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
where = ["."]
include = ["src*"]

[tool.pytest.ini_options]
testpaths = ["tests"]
pythonpath = ["."]
```

- [ ] **Step 5: Write README scaffold**

File: `ml/estimates_extraction/README.md`
```markdown
# Estimate Data Extraction

Converts McLaren Painting estimate PDFs/DOC/DOCX files into a structured CSV for ML training.

## Setup

```bash
# System prerequisite (required for .doc files)
brew install --cask libreoffice

# Python env
cd ml/estimates_extraction
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

# Configure
cp .env.example .env
# Edit .env: set ANTHROPIC_API_KEY and ESTIMATES_SOURCE_DIR
```

## Run

```bash
# Pilot first (~8 files, manually inspect output before full run)
python -m src.pipeline --pilot

# Full run on all ~400 estimates
python -m src.pipeline
```

## Outputs

- `outputs/estimates.csv` — one row per estimate, the ML training table
- `outputs/extraction_log.json` — per-file processing log
- `outputs/review_queue.csv` — records that need manual review

## Tests

```bash
pytest
```
```

- [ ] **Step 6: Write empty `conftest.py`**

File: `ml/estimates_extraction/tests/conftest.py`
```python
"""Shared pytest fixtures for the extraction test suite."""
```

- [ ] **Step 7: Verify env builds**

Run from `ml/estimates_extraction/`:
```bash
python -m venv .venv && source .venv/bin/activate && pip install -e ".[dev]"
```
Expected: installs without errors. `pytest` runs and reports "no tests collected".

- [ ] **Step 8: Commit**

```bash
git add ml/estimates_extraction docs/superpowers/plans/2026-04-28-estimate-data-extraction.md
git commit -m "chore: scaffold estimates-extraction project"
```

---

## Task 2: Pydantic schema

**Files:**
- Create: `ml/estimates_extraction/src/schema.py`
- Create: `ml/estimates_extraction/tests/test_schema.py`

- [ ] **Step 1: Write the failing schema test**

File: `ml/estimates_extraction/tests/test_schema.py`
```python
from src.schema import ExtractedEstimate, SCHEMA_VERSION


def test_schema_version_is_set():
    assert isinstance(SCHEMA_VERSION, int)
    assert SCHEMA_VERSION >= 1


def test_minimal_record_validates():
    record = ExtractedEstimate(
        estimate_number=572,
        revision_label="",
        date="2021-09-13",
        customer_name="Harold Smith",
        street_address="11593 Red Leaf Court",
        city="Reston",
        state="VA",
        zip="20191",
        source_file="572 Smith.pdf",
        source_format="pdf",
        is_exterior_paint=True,
        original_total=5040.0,
        final_total=5040.0,
        scope_of_work_raw="Exterior paint, all siding...",
        extraction_confidence=0.95,
        extraction_notes="",
    )
    assert record.estimate_number == 572
    assert record.is_exterior_paint is True
    assert record.is_interior_paint is False  # defaults to False


def test_json_schema_includes_all_required_fields():
    schema = ExtractedEstimate.model_json_schema()
    required = set(schema["required"])
    # spot-check a few critical fields
    assert "estimate_number" in required
    assert "original_total" in required
    assert "source_file" in required
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_schema.py -v`
Expected: ImportError — module `src.schema` does not exist.

- [ ] **Step 3: Implement `src/schema.py`**

File: `ml/estimates_extraction/src/schema.py`
```python
"""Pydantic models for extracted estimate records.

Bump SCHEMA_VERSION whenever any field is added/removed/retyped — this
invalidates the LLM extraction cache automatically.
"""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

SCHEMA_VERSION = 1

SourceFormat = Literal["pdf", "docx", "doc"]


class ExtractedEstimate(BaseModel):
    """One row of the estimates.csv output."""

    # Identity / metadata
    estimate_number: int = Field(description="Estimate number, leading zeros stripped.")
    revision_label: str = Field(default="", description='"", "Revised", "Revised 1", etc.')
    date: str = Field(description="ISO date YYYY-MM-DD.")
    customer_name: str = ""
    street_address: str = ""
    city: str = ""
    state: str = ""
    zip: str = ""
    source_file: str
    source_format: SourceFormat
    extraction_confidence: float = Field(ge=0.0, le=1.0)
    extraction_notes: str = ""

    # Set by validation stage (not by LLM)
    needs_review: bool = False
    validation_errors: Optional[str] = None

    # Job classification (multi-label)
    is_interior_paint: bool = False
    is_exterior_paint: bool = False
    is_deck_or_stain: bool = False
    is_carpentry: bool = False
    is_drywall: bool = False
    is_other: bool = False
    estimated_days: Optional[float] = None
    num_coats: Optional[int] = None
    paint_brand: Optional[str] = None
    paint_product: Optional[str] = None

    # Exterior scope
    ext_siding: bool = False
    ext_trim: bool = False
    ext_soffits: bool = False
    ext_rake: bool = False
    ext_fascia: bool = False
    ext_gutters: bool = False
    ext_downspouts: bool = False
    ext_doors: bool = False
    ext_shutters: bool = False
    ext_foundation: bool = False
    ext_deck: bool = False
    ext_shed: bool = False
    ext_power_wash: bool = False
    ext_rot_removal: bool = False
    ext_carpentry_included: bool = False

    # Interior scope
    int_ceilings_painted: bool = False
    int_baseboards_painted: bool = False
    int_doors_painted: bool = False
    int_trim_painted: bool = False
    int_walls_painted: bool = False
    int_has_basement: bool = False
    int_has_kitchen: bool = False
    int_has_dining_room: bool = False
    int_has_living_room: bool = False
    int_has_family_room: bool = False
    int_has_foyer: bool = False
    int_num_bedrooms: Optional[int] = None
    int_num_bathrooms: Optional[int] = None
    int_num_closets: Optional[int] = None
    int_num_rooms_total: Optional[int] = None

    # Pricing
    original_total: float = Field(description="The signed contract price before add-ons. ML target.")
    subtotal_before_discount: Optional[float] = None
    discount_pct: Optional[float] = None
    prep_cost: Optional[float] = None
    materials_cost: Optional[float] = None
    labor_cost: Optional[float] = None
    additions_total: Optional[float] = None
    final_total: float
    additions_description: Optional[str] = None

    # Free-text
    scope_of_work_raw: str = ""
    color_notes_raw: str = ""


class LLMExtraction(BaseModel):
    """Subset returned directly by the LLM (everything ExtractedEstimate has
    *except* identity fields the orchestrator already knows from the filename
    and validation fields the validator sets)."""

    date: str
    customer_name: str = ""
    street_address: str = ""
    city: str = ""
    state: str = ""
    zip: str = ""
    extraction_confidence: float = Field(ge=0.0, le=1.0)
    extraction_notes: str = ""

    is_interior_paint: bool = False
    is_exterior_paint: bool = False
    is_deck_or_stain: bool = False
    is_carpentry: bool = False
    is_drywall: bool = False
    is_other: bool = False
    estimated_days: Optional[float] = None
    num_coats: Optional[int] = None
    paint_brand: Optional[str] = None
    paint_product: Optional[str] = None

    ext_siding: bool = False
    ext_trim: bool = False
    ext_soffits: bool = False
    ext_rake: bool = False
    ext_fascia: bool = False
    ext_gutters: bool = False
    ext_downspouts: bool = False
    ext_doors: bool = False
    ext_shutters: bool = False
    ext_foundation: bool = False
    ext_deck: bool = False
    ext_shed: bool = False
    ext_power_wash: bool = False
    ext_rot_removal: bool = False
    ext_carpentry_included: bool = False

    int_ceilings_painted: bool = False
    int_baseboards_painted: bool = False
    int_doors_painted: bool = False
    int_trim_painted: bool = False
    int_walls_painted: bool = False
    int_has_basement: bool = False
    int_has_kitchen: bool = False
    int_has_dining_room: bool = False
    int_has_living_room: bool = False
    int_has_family_room: bool = False
    int_has_foyer: bool = False
    int_num_bedrooms: Optional[int] = None
    int_num_bathrooms: Optional[int] = None
    int_num_closets: Optional[int] = None
    int_num_rooms_total: Optional[int] = None

    original_total: float
    subtotal_before_discount: Optional[float] = None
    discount_pct: Optional[float] = None
    prep_cost: Optional[float] = None
    materials_cost: Optional[float] = None
    labor_cost: Optional[float] = None
    additions_total: Optional[float] = None
    final_total: float
    additions_description: Optional[str] = None

    scope_of_work_raw: str = ""
    color_notes_raw: str = ""
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_schema.py -v`
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add ml/estimates_extraction/src/schema.py ml/estimates_extraction/tests/test_schema.py
git commit -m "feat(extract): add pydantic schema for estimate records"
```

---

## Task 3: Filename parser — estimate number

**Files:**
- Create: `ml/estimates_extraction/src/dedupe.py`
- Create: `ml/estimates_extraction/tests/test_dedupe.py`

- [ ] **Step 1: Write failing tests for `parse_estimate_number`**

File: `ml/estimates_extraction/tests/test_dedupe.py`
```python
import pytest

from src.dedupe import parse_estimate_number


@pytest.mark.parametrize(
    "filename,expected",
    [
        ("572 Smith.pdf", 572),
        ("572 Smith.doc", 572),
        ("0140 1807 Brooktrail Court.doc", 140),       # leading zero stripped
        ("951-Whitmore (1).doc", 951),                   # parenthetical
        ("952-Whitmore (3).pdf", 952),
        ("Bentley 974.doc", 974),                        # number at end
        ("Mary McCarthy Interior Painting Estimate 964 Revised.doc", 964),
        ("Tim Barber-McLaren Painting and Design-Interior Painting Estimate-989 (1).doc", 989),
        ("619 Bondi Revised 1.doc", 619),
        ("616GS.doc", 616),                              # adjacent letters
        ("704GS 2.doc", 704),
    ],
)
def test_parse_estimate_number_success(filename, expected):
    assert parse_estimate_number(filename) == expected


@pytest.mark.parametrize(
    "filename",
    [
        "Ada Lopez.doc",
        "Chip.doc",
        "Subcontracting",
        "Downloads - Shortcut.lnk",
    ],
)
def test_parse_estimate_number_returns_none_when_no_number(filename):
    assert parse_estimate_number(filename) is None
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_dedupe.py::test_parse_estimate_number_success -v`
Expected: ImportError or function-not-found.

- [ ] **Step 3: Implement `parse_estimate_number`**

File: `ml/estimates_extraction/src/dedupe.py`
```python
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
_LEADING_NUM = re.compile(r"^\s*(\d{3,4})\b")
_ANY_NUM = re.compile(r"\b(\d{3,4})\b")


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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_dedupe.py -v`
Expected: all parametrized cases pass.

- [ ] **Step 5: Commit**

```bash
git add ml/estimates_extraction/src/dedupe.py ml/estimates_extraction/tests/test_dedupe.py
git commit -m "feat(extract): parse estimate number from filenames"
```

---

## Task 4: Filename parser — revision label and rank

**Files:**
- Modify: `ml/estimates_extraction/src/dedupe.py`
- Modify: `ml/estimates_extraction/tests/test_dedupe.py`

- [ ] **Step 1: Add failing tests for revision parsing**

Append to `ml/estimates_extraction/tests/test_dedupe.py`:
```python
from src.dedupe import parse_revision_label, revision_rank


@pytest.mark.parametrize(
    "filename,expected_label",
    [
        ("572 Smith.pdf", ""),
        ("619 Bondi.doc", ""),
        ("619 Bondi Revised.doc", "Revised"),
        ("619 Bondi Revised 1.doc", "Revised 1"),
        ("672 Rice Revised.pdf", "Revised"),
        ("765 Smith Revised.doc", "Revised"),
        ("747 Khan Revised 2.doc", "Revised 2"),
        ("888 Aitoumeziane 2.doc", "Revised 2"),  # bare " N" trailing means revision N
        ("952-Whitmore (3).doc", "Revised 3"),     # parenthetical (N) means revision N
    ],
)
def test_parse_revision_label(filename, expected_label):
    assert parse_revision_label(filename) == expected_label


def test_revision_rank_ordering():
    files = [
        "619 Bondi.doc",
        "619 Bondi Revised 1.doc",
        "619 Bondi Revised.doc",
        "619 Bondi Revised 2.doc",
    ]
    ranked = sorted(files, key=lambda f: revision_rank(parse_revision_label(f)))
    assert ranked[0] == "619 Bondi.doc"  # lowest rank
    assert ranked[-1] == "619 Bondi Revised 2.doc"  # highest rank
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_dedupe.py -v`
Expected: ImportError on `parse_revision_label` / `revision_rank`.

- [ ] **Step 3: Add `parse_revision_label` and `revision_rank`**

Append to `ml/estimates_extraction/src/dedupe.py`:
```python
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_dedupe.py -v`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add ml/estimates_extraction/src/dedupe.py ml/estimates_extraction/tests/test_dedupe.py
git commit -m "feat(extract): parse and rank revision labels"
```

---

## Task 5: File inventory + dedupe

**Files:**
- Modify: `ml/estimates_extraction/src/dedupe.py`
- Modify: `ml/estimates_extraction/tests/test_dedupe.py`
- Create: `ml/estimates_extraction/tests/fixtures/filenames.txt`

- [ ] **Step 1: Create fixture filename listing**

File: `ml/estimates_extraction/tests/fixtures/filenames.txt`
```
572 Smith.doc
572 Smith.pdf
619 Bondi.doc
619 Bondi Revised.doc
619 Bondi Revised 1.doc
765 Smith Revised.doc
765 Smith Revised.pdf
765 Smith.doc
765 Smith.pdf
952-Whitmore (1).doc
952-Whitmore (1).pdf
952-Whitmore (3).doc
952-Whitmore (3).pdf
~$1 Marina Towers.doc
~$90 Hersh.doc
Subcontracting/some_subcontract.doc
Downloads - Shortcut.lnk
Ada Lopez.doc
Bentley 974.doc
Bentley 974.pdf
```

- [ ] **Step 2: Add failing test for dedupe selection**

Append to `ml/estimates_extraction/tests/test_dedupe.py`:
```python
from pathlib import Path

from src.dedupe import InventoryItem, build_inventory


def _fixture_paths():
    text = (Path(__file__).parent / "fixtures" / "filenames.txt").read_text().splitlines()
    return [Path(line.strip()) for line in text if line.strip()]


def test_build_inventory_excludes_lockfiles_and_subcontracting():
    items = build_inventory(_fixture_paths())
    paths = {str(i.path) for i in items.selected}
    assert "~$1 Marina Towers.doc" not in paths
    assert "~$90 Hersh.doc" not in paths
    assert not any("Subcontracting" in p for p in paths)
    assert "Downloads - Shortcut.lnk" not in paths


def test_build_inventory_picks_latest_revision():
    items = build_inventory(_fixture_paths())
    by_num = {i.estimate_number: i for i in items.selected}
    # 619 has originals + Revised + Revised 1 — Revised 1 wins
    assert by_num[619].path.name == "619 Bondi Revised 1.doc"
    # 952 has (1) and (3) — (3) wins
    assert by_num[952].path.name == "952-Whitmore (3).pdf"
    # 765 has originals + Revised in both formats — Revised PDF wins
    assert by_num[765].path.name == "765 Smith Revised.pdf"


def test_build_inventory_prefers_pdf_over_doc():
    items = build_inventory(_fixture_paths())
    by_num = {i.estimate_number: i for i in items.selected}
    # 572 has both .doc and .pdf at the same revision (none) — pdf wins
    assert by_num[572].path.suffix == ".pdf"
    assert by_num[974].path.suffix == ".pdf"  # Bentley 974


def test_build_inventory_flags_no_number_files():
    items = build_inventory(_fixture_paths())
    flagged_names = [p.name for p in items.flagged]
    assert "Ada Lopez.doc" in flagged_names
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `pytest tests/test_dedupe.py -v`
Expected: ImportError on `build_inventory` / `InventoryItem`.

- [ ] **Step 4: Implement `build_inventory`**

Append to `ml/estimates_extraction/src/dedupe.py`:
```python
from dataclasses import dataclass, field
from typing import Iterable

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
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pytest tests/test_dedupe.py -v`
Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add ml/estimates_extraction/src/dedupe.py ml/estimates_extraction/tests/test_dedupe.py ml/estimates_extraction/tests/fixtures/filenames.txt
git commit -m "feat(extract): build inventory of canonical files per estimate"
```

---

## Task 6: Text conversion — PDF, DOCX, DOC

**Files:**
- Create: `ml/estimates_extraction/src/convert.py`
- Create: `ml/estimates_extraction/tests/test_convert.py`
- Create: `ml/estimates_extraction/tests/fixtures/sample.pdf` (copy a real estimate PDF)
- Create: `ml/estimates_extraction/tests/fixtures/sample.docx` (synthesize)

**Note:** Real DOC fixture creation requires a system tool. The test for `.doc` is gated on `libreoffice` being installed, otherwise skipped. The pilot run on real corpus exercises this path.

- [ ] **Step 1: Add a real PDF fixture**

```bash
cp "/Users/zachrizzo/Downloads/McL Estimates/572 Smith.pdf" ml/estimates_extraction/tests/fixtures/sample.pdf
```

- [ ] **Step 2: Create a synthetic DOCX fixture**

Run from `ml/estimates_extraction/`:
```bash
python -c "
from docx import Document
d = Document()
d.add_paragraph('Estimate: #999 Date: 1-1-2099')
d.add_paragraph('Test customer')
d.add_paragraph('TOTAL: \$1234.00')
d.save('tests/fixtures/sample.docx')
"
```

- [ ] **Step 3: Write failing tests**

File: `ml/estimates_extraction/tests/test_convert.py`
```python
import shutil
from pathlib import Path

import pytest

from src.convert import (
    pdf_to_text,
    docx_to_text,
    doc_to_text,
    file_to_text,
)


FIXTURES = Path(__file__).parent / "fixtures"


def test_pdf_to_text_extracts_text():
    text = pdf_to_text(FIXTURES / "sample.pdf")
    assert "Estimate" in text
    assert "572" in text


def test_docx_to_text_extracts_text():
    text = docx_to_text(FIXTURES / "sample.docx")
    assert "Estimate" in text
    assert "999" in text


@pytest.mark.skipif(shutil.which("libreoffice") is None, reason="libreoffice not installed")
def test_doc_to_text_runs_libreoffice(tmp_path):
    # We synthesize a .doc by exporting the docx via libreoffice headless.
    src = FIXTURES / "sample.docx"
    out_dir = tmp_path / "doc_out"
    out_dir.mkdir()
    import subprocess
    subprocess.run(
        ["libreoffice", "--headless", "--convert-to", "doc", "--outdir", str(out_dir), str(src)],
        check=True,
        capture_output=True,
    )
    doc_path = out_dir / "sample.doc"
    assert doc_path.exists()
    text = doc_to_text(doc_path)
    assert "Estimate" in text


def test_file_to_text_dispatches_by_extension(tmp_path):
    text = file_to_text(FIXTURES / "sample.pdf", cache_dir=tmp_path)
    assert "Estimate" in text


def test_file_to_text_caches(tmp_path):
    cache_dir = tmp_path / "c"
    cache_dir.mkdir()
    file_to_text(FIXTURES / "sample.pdf", cache_dir=cache_dir)
    cached = list(cache_dir.glob("*.txt"))
    assert len(cached) == 1
    # second call returns cached content (delete source bytes are unaffected)
    text2 = file_to_text(FIXTURES / "sample.pdf", cache_dir=cache_dir)
    assert "Estimate" in text2
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `pytest tests/test_convert.py -v`
Expected: ImportError — `src.convert` does not exist.

- [ ] **Step 5: Implement `src/convert.py`**

File: `ml/estimates_extraction/src/convert.py`
```python
"""Convert estimate source files (PDF/DOCX/DOC) to plain text, with on-disk
caching keyed on the SHA-256 of the source bytes.

Cache miss policy: when a file's bytes change, its hash changes and a fresh
extraction is performed automatically."""

from __future__ import annotations

import hashlib
import shutil
import subprocess
import tempfile
from pathlib import Path

import fitz  # PyMuPDF
from docx import Document


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def pdf_to_text(path: Path) -> str:
    parts: list[str] = []
    with fitz.open(path) as doc:
        for page in doc:
            parts.append(page.get_text("text"))
    return "\n".join(parts)


def docx_to_text(path: Path) -> str:
    doc = Document(str(path))
    return "\n".join(p.text for p in doc.paragraphs)


def doc_to_text(path: Path) -> str:
    """Convert legacy .doc using LibreOffice headless. Requires `libreoffice`
    on PATH (install via `brew install --cask libreoffice` on macOS)."""
    if shutil.which("libreoffice") is None:
        raise RuntimeError(
            "libreoffice not found on PATH. Install with: brew install --cask libreoffice"
        )
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [
                "libreoffice",
                "--headless",
                "--convert-to",
                "txt",
                "--outdir",
                tmp,
                str(path),
            ],
            check=True,
            capture_output=True,
        )
        out = Path(tmp) / (path.stem + ".txt")
        if not out.exists():
            raise RuntimeError(f"libreoffice produced no output for {path}")
        return out.read_text(encoding="utf-8", errors="replace")


def file_to_text(path: Path, cache_dir: Path) -> str:
    """Dispatch to the right converter and cache the result.

    cache key: sha256 of the source bytes. On cache hit, the cached text is
    returned without invoking the converter."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    digest = sha256_of(path)
    cache_path = cache_dir / f"{digest}.txt"
    if cache_path.exists():
        return cache_path.read_text(encoding="utf-8")

    ext = path.suffix.lower()
    if ext == ".pdf":
        text = pdf_to_text(path)
    elif ext == ".docx":
        text = docx_to_text(path)
    elif ext == ".doc":
        text = doc_to_text(path)
    else:
        raise ValueError(f"Unsupported file type: {ext}")

    cache_path.write_text(text, encoding="utf-8")
    return text
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `pytest tests/test_convert.py -v`
Expected: 4 pass, 1 may skip if libreoffice isn't installed locally.

- [ ] **Step 7: Commit**

```bash
git add ml/estimates_extraction/src/convert.py ml/estimates_extraction/tests/test_convert.py ml/estimates_extraction/tests/fixtures/sample.pdf ml/estimates_extraction/tests/fixtures/sample.docx
git commit -m "feat(extract): file-to-text conversion with on-disk caching"
```

---

## Task 7: LLM extraction

**Files:**
- Create: `ml/estimates_extraction/src/extract.py`

**Note:** No unit tests; the pilot run is the integration test (per spec).

- [ ] **Step 1: Implement `src/extract.py`**

File: `ml/estimates_extraction/src/extract.py`
```python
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
```

- [ ] **Step 2: Smoke-check it imports cleanly**

Run from `ml/estimates_extraction/`:
```bash
python -c "from src.extract import extract_from_text, _build_tool_schema; print(_build_tool_schema()['name'])"
```
Expected: prints `extract_estimate`.

- [ ] **Step 3: Commit**

```bash
git add ml/estimates_extraction/src/extract.py
git commit -m "feat(extract): Anthropic-backed extraction with response cache"
```

---

## Task 8: Validation

**Files:**
- Create: `ml/estimates_extraction/src/validate.py`
- Create: `ml/estimates_extraction/tests/test_validate.py`

- [ ] **Step 1: Write failing validation tests**

File: `ml/estimates_extraction/tests/test_validate.py`
```python
from src.schema import ExtractedEstimate
from src.validate import validate_record


def _ok_record(**overrides) -> ExtractedEstimate:
    base = dict(
        estimate_number=572,
        date="2021-09-13",
        source_file="572 Smith.pdf",
        source_format="pdf",
        is_exterior_paint=True,
        original_total=5040.0,
        final_total=5040.0,
        extraction_confidence=0.9,
    )
    base.update(overrides)
    return ExtractedEstimate(**base)


def test_clean_record_has_no_errors():
    errors = validate_record(_ok_record())
    assert errors == []


def test_total_out_of_range():
    assert "original_total_too_low" in validate_record(_ok_record(original_total=0))
    assert "original_total_too_high" in validate_record(_ok_record(original_total=200000))


def test_invalid_date():
    errors = validate_record(_ok_record(date="not-a-date"))
    assert "date_unparseable" in errors


def test_no_job_type_set():
    errors = validate_record(_ok_record(is_exterior_paint=False))
    assert "no_job_type_flag" in errors


def test_low_confidence_flagged():
    errors = validate_record(_ok_record(extraction_confidence=0.4))
    assert "low_confidence" in errors


def test_estimated_days_out_of_range():
    assert "estimated_days_out_of_range" in validate_record(_ok_record(estimated_days=60))


def test_num_coats_invalid():
    assert "num_coats_invalid" in validate_record(_ok_record(num_coats=5))
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest tests/test_validate.py -v`
Expected: ImportError on `src.validate`.

- [ ] **Step 3: Implement `src/validate.py`**

File: `ml/estimates_extraction/src/validate.py`
```python
"""Post-extraction sanity checks. Returns a list of error codes per record;
empty list = clean."""

from __future__ import annotations

from datetime import date as date_cls

from src.schema import ExtractedEstimate

MIN_TOTAL = 1.0
MAX_TOTAL = 100_000.0
MIN_DATE = date_cls(2015, 1, 1)
MAX_DATE = date_cls(2030, 12, 31)
LOW_CONFIDENCE = 0.7
VALID_NUM_COATS = {None, 1, 2, 3}


def validate_record(rec: ExtractedEstimate) -> list[str]:
    errors: list[str] = []

    if rec.original_total < MIN_TOTAL:
        errors.append("original_total_too_low")
    if rec.original_total > MAX_TOTAL:
        errors.append("original_total_too_high")

    try:
        d = date_cls.fromisoformat(rec.date)
        if not (MIN_DATE <= d <= MAX_DATE):
            errors.append("date_out_of_range")
    except (ValueError, TypeError):
        errors.append("date_unparseable")

    job_flags = [
        rec.is_interior_paint,
        rec.is_exterior_paint,
        rec.is_deck_or_stain,
        rec.is_carpentry,
        rec.is_drywall,
        rec.is_other,
    ]
    if not any(job_flags):
        errors.append("no_job_type_flag")

    if rec.estimated_days is not None and not (0.5 <= rec.estimated_days <= 30):
        errors.append("estimated_days_out_of_range")

    if rec.num_coats not in VALID_NUM_COATS:
        errors.append("num_coats_invalid")

    if rec.discount_pct is not None and not (0 <= rec.discount_pct <= 50):
        errors.append("discount_pct_out_of_range")

    if rec.extraction_confidence < LOW_CONFIDENCE:
        errors.append("low_confidence")

    return errors


def apply_validation(rec: ExtractedEstimate) -> ExtractedEstimate:
    """Return a copy of rec with `needs_review` and `validation_errors`
    populated based on validate_record output."""
    errors = validate_record(rec)
    return rec.model_copy(
        update={
            "needs_review": bool(errors),
            "validation_errors": "|".join(errors) if errors else None,
        }
    )
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest tests/test_validate.py -v`
Expected: 7 pass.

- [ ] **Step 5: Commit**

```bash
git add ml/estimates_extraction/src/validate.py ml/estimates_extraction/tests/test_validate.py
git commit -m "feat(extract): post-extraction validation rules"
```

---

## Task 9: Pipeline orchestrator (CLI)

**Files:**
- Create: `ml/estimates_extraction/src/pipeline.py`

- [ ] **Step 1: Implement `src/pipeline.py`**

File: `ml/estimates_extraction/src/pipeline.py`
```python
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
from src.extract import extract_from_text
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
) -> None:
    load_dotenv()
    converted_cache = cache_dir / "converted"
    extracted_cache = cache_dir / "extracted"
    outputs_dir.mkdir(parents=True, exist_ok=True)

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
        futures = {pool.submit(_process_one, it, converted_cache, extracted_cache): it for it in items}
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
    )


if __name__ == "__main__":
    main()
```

- [ ] **Step 2: Smoke-test CLI parsing**

Run from `ml/estimates_extraction/`:
```bash
python -m src.pipeline --help
```
Expected: prints usage with `--pilot`, `--limit`, `--filter`, `--workers`, `--source-dir`.

- [ ] **Step 3: Commit**

```bash
git add ml/estimates_extraction/src/pipeline.py
git commit -m "feat(extract): pipeline orchestrator with pilot/limit/filter flags"
```

---

## Task 10: Pilot file list + pilot run

**Files:**
- Create: `ml/estimates_extraction/pilot_files.txt`

- [ ] **Step 1: Write `pilot_files.txt` with 8 hand-picked files**

File: `ml/estimates_extraction/pilot_files.txt`
```
# 8 files spanning the variety of estimate types. Paths are relative to
# ESTIMATES_SOURCE_DIR.
790 Curtin.pdf
655 Bledsoe.pdf
985 Bolka Deck.pdf
628 Chustz.pdf
973 Stevens Carpentry.pdf
765 Smith Revised.pdf
Ada Lopez.doc
572 Smith.doc
```

- [ ] **Step 2: Configure `.env` if not done**

```bash
cd ml/estimates_extraction
[ -f .env ] || cp .env.example .env
# Verify ANTHROPIC_API_KEY and ESTIMATES_SOURCE_DIR are set:
grep ANTHROPIC_API_KEY .env
grep ESTIMATES_SOURCE_DIR .env
```
Expected: both lines present and non-empty.

- [ ] **Step 3: Run pilot**

Run from `ml/estimates_extraction/`:
```bash
source .venv/bin/activate
python -m src.pipeline --pilot --workers 4
```
Expected: `outputs/estimates.csv` with ~7 rows (one pilot file is `Ada Lopez.doc` which has no number → flagged); `outputs/extraction_log.json` shows token usage.

- [ ] **Step 4: Manually inspect pilot output**

Open `ml/estimates_extraction/outputs/estimates.csv` in a spreadsheet viewer. Verify by hand against the source PDFs:
- `original_total` matches the signed contract total in each PDF
- `is_*` flags align with the actual job type
- `int_num_*` counts look right for the interior estimate
- `extraction_notes` is informative
- No record lost (each pilot file with an estimate number produced a row)

Note any systematic errors. If found, iterate on `SYSTEM_PROMPT` in `src/extract.py`, bump `SCHEMA_VERSION` if the schema changed, rerun `--pilot`. Cache invalidates automatically.

- [ ] **Step 5: Document pilot findings in README**

Append to `ml/estimates_extraction/README.md`:
```markdown
## Pilot results — 2026-04-28

Pilot processed 8 hand-picked files spanning interior, exterior, deck,
carpentry, mixed jobs, multi-revision, and a no-number file. Findings:

- **TBD on first run** — fill in after the pilot runs. Capture any prompt
  tweaks, schema bumps, or systematic mis-extractions noted during manual
  review. This becomes a rolling log of how the extractor evolved.
```

(This subsection IS a placeholder by design — it's a journal the engineer
fills in during the pilot, not work to be coded ahead of time.)

- [ ] **Step 6: Commit pilot list**

```bash
git add ml/estimates_extraction/pilot_files.txt ml/estimates_extraction/README.md
git commit -m "feat(extract): pilot file list (8 representative estimates)"
```

---

## Task 11: Full run

- [ ] **Step 1: Run on all ~400 estimates**

Run from `ml/estimates_extraction/`:
```bash
source .venv/bin/activate
python -m src.pipeline --workers 8
```
Expected: ~5–15 minutes; cost in single-digit dollars; final summary line shows token usage and error count.

- [ ] **Step 2: Inspect output sizes and review queue**

```bash
wc -l outputs/estimates.csv outputs/review_queue.csv outputs/flagged_no_estimate_number.txt
```
Expected: `estimates.csv` has ~300–400 rows (after dedup). `review_queue.csv` has the subset that failed validation or had low confidence.

- [ ] **Step 3: Spot-check 10 random rows**

```bash
python -c "
import pandas as pd
df = pd.read_csv('outputs/estimates.csv')
print(df.sample(10)[['estimate_number','date','original_total','is_interior_paint','is_exterior_paint','extraction_confidence','needs_review']].to_string())
"
```
For each printed row, open the corresponding source file and verify the totals + job type. Note any systematic errors in `README.md`.

- [ ] **Step 4: Review queue triage**

Open `outputs/review_queue.csv`. For each row, either:
- Fix at the source (correct the LLM's interpretation, bump SCHEMA_VERSION if the schema needs to evolve, rerun)
- Or accept the row and document the limitation in README

- [ ] **Step 5: Commit final outputs**

The `outputs/` directory is gitignored — commit only the README updates that describe the run results, not the CSV itself.

```bash
git add ml/estimates_extraction/README.md
git commit -m "docs(extract): document full-run results"
```

---

## Self-Review Checklist (filled in by plan author)

- **Spec coverage:**
  - Schema: Task 2 ✓
  - Inventory + dedupe (lockfiles, Subcontracting, format-dupes, no-number files): Tasks 3–5 ✓
  - Text conversion (PyMuPDF, python-docx, libreoffice): Task 6 ✓
  - LLM extraction (caching, schema versioning, tool use, confidence/notes): Task 7 ✓
  - Validation rules (totals, dates, job type, days, coats, discount, low-confidence): Task 8 ✓
  - Pilot-then-full pattern: Tasks 10–11 ✓
  - CLI flags `--pilot`/`--limit`/`--filter`: Task 9 ✓
  - Repo-hygiene narrow commit scope: enforced by per-task `git add` paths ✓
- **Placeholders:** None except the explicitly-by-design "pilot findings" journal entry in Task 10 Step 5.
- **Type consistency:** `LLMExtraction` returns the model-only fields; `ExtractedEstimate` is the merged orchestrator output (adds `estimate_number`, `revision_label`, `source_file`, `source_format`, `needs_review`, `validation_errors`). Pipeline merges them in `_process_one`.
