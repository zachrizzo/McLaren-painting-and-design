# Estimate Data Extraction Pipeline — Design Spec

**Date:** 2026-04-28
**Phase:** 1 of N (extraction only — training and UI are separate sub-projects)
**Goal:** Convert ~400 unstructured McLaren Painting estimate documents (`.doc`/`.docx`/`.pdf`) into a clean, structured `estimates.csv` ready for ML training.

---

## Context

The user wants to build a website-embedded ML model that predicts painting estimates. Training data is the McLaren Painting estimate archive at `/Users/zachrizzo/Downloads/McL Estimates/` — ~400+ documents from 2019–2026, with details on job scope, days to complete, paint products, and final agreed prices.

This phase produces only the structured CSV. Subsequent phases (not in scope here) will:
- **Phase 2** — Training pipeline (ML model + public-data augmentation)
- **Phase 3** — Web form + inference service
- **Phase 4** — Deployment

This decomposition is intentional: the CSV schema is the contract between phases, and getting it right unblocks everything else.

---

## Inputs and Outputs

### Inputs
- **Source directory:** `/Users/zachrizzo/Downloads/McL Estimates/` (read-only; not committed to repo)
- **Anthropic API key** in `ml/estimates_extraction/.env` as `ANTHROPIC_API_KEY=…` (gitignored)

### Outputs (all under `ml/estimates_extraction/outputs/`)
- `estimates.csv` — one row per estimate, schema below
- `extraction_log.json` — per-file processing log (status, duration, token usage)
- `review_queue.csv` — files that failed validation or had low LLM-reported confidence; for manual fix-up
- `cache/converted/<file_hash>.txt` — text conversions, cached
- `cache/extracted/<file_hash>_<schema_version>.json` — LLM extraction results, cached

---

## Schema (CSV columns)

### Identity / metadata
| Column | Type | Notes |
|---|---|---|
| `estimate_number` | int | Primary key. Strip leading zeros. |
| `revision_label` | str | `""`, `"Revised"`, `"Revised 1"`, `"Revised 2"`, etc. |
| `date` | ISO date | Parsed from estimate header |
| `customer_name` | str | Kept (per user choice) |
| `street_address` | str | Kept (per user choice) |
| `city` | str | e.g., `"Reston"` |
| `state` | str | e.g., `"VA"` |
| `zip` | str | e.g., `"20191"` |
| `source_file` | str | Relative path to file used |
| `source_format` | enum | `pdf` / `docx` / `doc` |
| `extraction_confidence` | float | LLM-reported 0.0–1.0 |
| `extraction_notes` | str | LLM free-text notes about anything ambiguous |
| `needs_review` | bool | Set by validation stage; row also appears in `review_queue.csv` |
| `validation_errors` | str (nullable) | Pipe-separated list of failed validation rules, if any |

### Job classification (multi-label — a single estimate can be more than one)
| Column | Type |
|---|---|
| `is_interior_paint` | bool |
| `is_exterior_paint` | bool |
| `is_deck_or_stain` | bool |
| `is_carpentry` | bool |
| `is_drywall` | bool |
| `is_other` | bool |
| `estimated_days` | float (nullable) |
| `num_coats` | int (nullable) |
| `paint_brand` | str (nullable) — e.g., `"Sherwin-Williams"` |
| `paint_product` | str (nullable) — e.g., `"Super Paint"`, `"Resilience"`, `"ProClassic"` |

### Scope features — exterior (boolean unless noted)
`ext_siding`, `ext_trim`, `ext_soffits`, `ext_rake`, `ext_fascia`, `ext_gutters`, `ext_downspouts`, `ext_doors`, `ext_shutters`, `ext_foundation`, `ext_deck`, `ext_shed`, `ext_power_wash`, `ext_rot_removal`, `ext_carpentry_included`

### Scope features — interior
`int_ceilings_painted`, `int_baseboards_painted`, `int_doors_painted`, `int_trim_painted`, `int_walls_painted`, `int_has_basement`, `int_has_kitchen`, `int_has_dining_room`, `int_has_living_room`, `int_has_family_room`, `int_has_foyer`, `int_num_bedrooms` (int), `int_num_bathrooms` (int), `int_num_closets` (int), `int_num_rooms_total` (int)

### Pricing (target variables)
| Column | Type | Notes |
|---|---|---|
| `original_total` | float | **Primary ML target.** The signed contract price before any add-ons. |
| `subtotal_before_discount` | float (nullable) |  |
| `discount_pct` | float (nullable) | e.g., `10.0` for 10% local, `5.0` for repeat customer |
| `prep_cost` | float (nullable) | When itemized |
| `materials_cost` | float (nullable) | When itemized |
| `labor_cost` | float (nullable) | When itemized |
| `additions_total` | float (nullable) | Sum of all "ADDITIONS TO WORK ORDER" charges |
| `final_total` | float | `original_total + additions_total` |
| `additions_description` | str (nullable) | Raw text of additions |

### Free-text fields (kept for future feature engineering)
- `scope_of_work_raw` — full scope-of-work paragraph(s)
- `color_notes_raw` — paint color/finish text

---

## Pipeline Stages

### Stage 1 — Inventory & Dedupe (`src/dedupe.py`)

Walk the source directory and produce a list of `(estimate_number, file_path, source_format, revision_rank)` tuples, then collapse to one row per estimate number.

**Filename parsing rules:**
- Estimate-number regex: extract the leading integer (`010`, `985`, `951-Whitmore (1)`) and strip leading zeros.
- Files where no leading number is present (`Ada Lopez.doc`, `Chip.doc`, `Bentley 974.doc`) → check end of filename for `\b\d{3,4}\b`; if found use it; else flag for manual review.
- Revision ranking: `""` < `"Revised"` < `"Revised 1"` < `"Revised 2"` < … (higher = use this one)
- Format priority within same `(estimate_number, revision)`: `.pdf` > `.docx` > `.doc`

**Files to exclude:**
- Word lockfiles matching `~$*.doc*` (these are not estimates)
- Files inside `Subcontracting/` subdirectory (out of scope — subcontracted work uses different pricing)
- Shortcut/link files (`.lnk`)

**Files flagged for review (not dropped):**
- Files with no parseable estimate number → go to `review_queue.csv` with reason

### Stage 2 — Text Conversion (`src/convert.py`)

Convert each chosen source file to plain text, cached on disk by file hash:

- `.pdf` → **PyMuPDF (`pymupdf`)** — pip-installable, no system deps, handles the McLaren image-heavy cover pages cleanly
- `.docx` → `python-docx`
- `.doc` → `libreoffice --headless --convert-to txt` (system prerequisite, see Setup)

Cache key: `sha256(file_bytes)`. Cached output at `cache/converted/<hash>.txt`. Reruns skip files whose hash is unchanged.

### Stage 3 — LLM Extraction (`src/extract.py`)

For each converted text file:
1. Compute cache key `(text_hash, schema_version)`. If cache hit → load JSON, skip API call.
2. Otherwise, call Anthropic API (model: `claude-sonnet-4-6`) with:
   - System prompt explaining the task and what to extract
   - User prompt = converted text
   - Tool definition or response prefill enforcing the JSON schema (pydantic-backed)
3. Validate the response against the pydantic model.
4. Cache to `cache/extracted/<hash>_<schema_version>.json`.

**Schema versioning:** A `SCHEMA_VERSION` constant in `src/schema.py` is bumped whenever the schema changes. Cache keys include it so old extractions are automatically invalidated.

**LLM-reported fields:** the model is asked to return:
- All schema fields above
- `extraction_confidence` — float 0–1, self-rated
- `extraction_notes` — anything ambiguous, multiple interpretations, or fields it had to guess

**Cost ceiling:** ~400 files × ~3 pages × (~700 input + ~500 output tokens) ≈ ~1M tokens total ≈ single-digit-dollar full run.

### Stage 4 — Validation (`src/validate.py`)

For each extracted record, run sanity checks:
- `estimate_number` is unique across all rows
- `original_total > 0` and `< 100000`
- `date` parses as a real date between 2015 and today
- At least one `is_*_paint`/`is_*` flag is true
- `estimated_days` is `null` or in `[0.5, 30]`
- `num_coats` is `null`, `1`, `2`, or `3`
- `discount_pct` is `null` or in `[0, 50]`

Records that fail any check → row goes to `review_queue.csv` with a `validation_errors` column listing what failed. They still go into `estimates.csv` but with a `needs_review=True` flag, so downstream training can choose to filter them.

Records with `extraction_confidence < 0.7` also go into `review_queue.csv` (ranked by confidence ascending) so the user can spot-check the shakiest extractions first.

### Stage 5 — Pilot Run, Then Full Run (`src/pipeline.py`)

**Pilot first.** Hand-pick ~8 estimates that span the variety:
- 1 simple interior (e.g., `790 Curtin`)
- 1 complex exterior with additions (e.g., `655 Bledsoe`)
- 1 deck-only (e.g., `985 Bolka Deck`)
- 1 mixed exterior + carpentry (e.g., `628 Chustz`)
- 1 carpentry-only
- 1 multi-revision case (e.g., `765 Smith` + `765 Smith Revised`)
- 1 no-estimate-number case (e.g., `Ada Lopez`)
- 1 `.doc` (not `.pdf`) to validate the LibreOffice path

Run the pipeline on just these, manually inspect the JSON output and the resulting CSV row, calibrate the schema and prompt, then re-run on the full set.

The orchestrator supports `--pilot`, `--limit N`, and `--filter <regex>` flags so the user can slice what gets processed.

---

## Project Layout

```
ml/estimates_extraction/
  src/
    __init__.py
    schema.py            # Pydantic models, SCHEMA_VERSION constant
    dedupe.py            # Inventory + revision selection
    convert.py           # doc/docx/pdf → text
    extract.py           # Anthropic API call, JSON-schema-validated
    validate.py          # Post-extraction sanity checks
    pipeline.py          # CLI entry point
  cache/
    converted/           # <hash>.txt
    extracted/           # <hash>_<schema_ver>.json
  outputs/
    estimates.csv
    extraction_log.json
    review_queue.csv
  pilot_files.txt        # 8 hand-picked file paths for pilot run
  .env.example           # ANTHROPIC_API_KEY=
  .gitignore             # cache/, outputs/, .env
  requirements.txt
  README.md
```

**Repo hygiene:** the current branch already has unrelated modified files (`site/*` edits, opengraph images, manifest.ts, etc.). When committing Phase 1, the commit must be scoped narrowly to `ml/estimates_extraction/` and `docs/superpowers/specs/` — don't sweep in those preexisting changes.

---

## Setup / Prerequisites

The README documents:

```bash
# System prerequisite — required for .doc → text conversion
brew install --cask libreoffice

# Python deps
cd ml/estimates_extraction
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Configure
cp .env.example .env
# edit .env to add ANTHROPIC_API_KEY

# Pilot run first
python -m src.pipeline --pilot

# After inspecting outputs/estimates.csv from the pilot, full run
python -m src.pipeline
```

`requirements.txt`:
```
anthropic>=0.40
pymupdf>=1.24
python-docx>=1.1
pydantic>=2.0
pandas>=2.0
python-dotenv>=1.0
tqdm>=4.66
```

---

## Testing Strategy

- **Unit tests** for `dedupe.py` against a fixture directory of fake filenames covering every edge case (lockfiles, no-number files, multi-revision, format-dupes, Subcontracting/).
- **Unit tests** for `validate.py` with hand-crafted records that exercise each rule.
- **Integration test** — pilot run is itself the integration test; the spec requires manual inspection of pilot output before the full run.
- No unit tests for `extract.py` (LLM call) — covered by pilot.

---

## Out of Scope (deferred to later phases)

- Training the ML model
- Augmenting with public data (HomeAdvisor / Census / Zillow)
- Web form / questionnaire UI
- Inference API
- Public-vs-internal access control / lead capture
- PII handling for the public-facing version (will be addressed when the form is built; the CSV keeps everything for now)

---

## Open Questions

None at spec time. All earlier questions resolved during brainstorming:
- Schema fields confirmed
- PII: keep all
- Additions: separate columns, primary ML target is `original_total`
- Approach: Hybrid Python + Claude with caching (Approach C)
- Repo location: `ml/estimates_extraction/` inside this repo
