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
