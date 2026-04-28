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
