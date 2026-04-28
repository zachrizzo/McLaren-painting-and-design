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
