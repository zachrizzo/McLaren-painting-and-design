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
