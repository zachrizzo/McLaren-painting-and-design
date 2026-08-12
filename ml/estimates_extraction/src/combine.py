"""Combine all subagent JSON outputs into estimates.csv + review_queue.csv.

Sources:
  outputs/subagent_runs/pilot.json (20)
  outputs/subagent_runs/agent_00_partial.json (10)
  outputs/subagent_runs/agent_v2_00.json … agent_v2_26.json (396)

Validation rules (record goes to review_queue.csv if any are true):
  - filename_body_mismatch is true
  - is_template_or_incomplete is true
  - is_time_and_materials is true
  - is_range_priced is true
  - is_per_unit_priced is true
  - extraction_confidence < 0.70
  - original_total is null or <= 0
  - date does not parse as ISO YYYY-MM-DD
  - no is_* job flag set
"""

from __future__ import annotations

import csv
import json
from datetime import date as date_cls
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SUBAGENT_DIR = ROOT / "outputs" / "subagent_runs"
OUT_DIR = ROOT / "outputs"

LOW_CONFIDENCE = 0.70

COLUMNS = [
    "estimate_number", "revision_label", "source_file", "source_format", "text_path",
    "body_estimate_number", "filename_body_mismatch",
    "date", "customer_name", "street_address", "city", "state", "zip",
    "is_interior_paint", "is_exterior_paint", "is_deck_or_stain",
    "is_carpentry", "is_drywall", "is_other",
    "total_painted_sf", "wall_sf", "ceiling_sf", "trim_lf",
    "num_stories", "num_rooms_listed", "room_dimensions_raw",
    "estimated_days", "estimated_labor_hours", "num_coats", "crew_size",
    "paint_brand", "paint_product",
    "ext_siding", "ext_trim", "ext_soffits", "ext_rake", "ext_fascia",
    "ext_gutters", "ext_downspouts", "ext_doors", "ext_shutters",
    "ext_foundation", "ext_deck", "ext_shed", "ext_power_wash",
    "ext_rot_removal", "ext_carpentry_included",
    "int_ceilings_painted", "int_baseboards_painted", "int_doors_painted",
    "int_trim_painted", "int_walls_painted",
    "int_has_basement", "int_has_kitchen", "int_has_dining_room",
    "int_has_living_room", "int_has_family_room", "int_has_foyer",
    "int_num_bedrooms", "int_num_bathrooms", "int_num_closets", "int_num_rooms_total",
    "original_total", "subtotal_before_discount", "discount_pct",
    "prep_cost", "materials_cost", "labor_cost",
    "additions_total", "final_total", "additions_description",
    "is_template_or_incomplete", "is_time_and_materials",
    "is_range_priced", "is_per_unit_priced",
    "scope_of_work_raw", "color_notes_raw",
    "extraction_confidence", "extraction_notes",
    "validation_errors",
]


def load_all() -> list[dict]:
    records: list[dict] = []
    sources = [SUBAGENT_DIR / "pilot.json", SUBAGENT_DIR / "agent_00_partial.json"]
    for i in range(27):
        sources.append(SUBAGENT_DIR / f"agent_v2_{i:02d}.json")
    for s in sources:
        records.extend(json.load(s.open()))
    return records


def validate(rec: dict) -> list[str]:
    errors: list[str] = []
    if rec.get("filename_body_mismatch"):
        errors.append("filename_body_mismatch")
    if rec.get("is_template_or_incomplete"):
        errors.append("template_or_incomplete")
    if rec.get("is_time_and_materials"):
        errors.append("time_and_materials")
    if rec.get("is_range_priced"):
        errors.append("range_priced")
    if rec.get("is_per_unit_priced"):
        errors.append("per_unit_priced")
    if (rec.get("extraction_confidence") or 0) < LOW_CONFIDENCE:
        errors.append("low_confidence")
    ot = rec.get("original_total")
    if ot is None or ot <= 0:
        errors.append("missing_or_zero_total")
    try:
        date_cls.fromisoformat(rec.get("date") or "")
    except (ValueError, TypeError):
        errors.append("date_unparseable")
    if not any(
        rec.get(f) for f in (
            "is_interior_paint", "is_exterior_paint", "is_deck_or_stain",
            "is_carpentry", "is_drywall", "is_other",
        )
    ):
        errors.append("no_job_type_flag")
    return errors


def main() -> None:
    records = load_all()

    # Sort by estimate_number ascending for stable output.
    records.sort(key=lambda r: (r.get("estimate_number") or 0, r.get("revision_label") or ""))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    estimates_path = OUT_DIR / "estimates.csv"
    review_path = OUT_DIR / "review_queue.csv"

    n_clean = 0
    n_review = 0
    bucket = {col: 0 for col in [
        "filename_body_mismatch", "template_or_incomplete", "time_and_materials",
        "range_priced", "per_unit_priced", "low_confidence",
        "missing_or_zero_total", "date_unparseable", "no_job_type_flag",
    ]}

    with estimates_path.open("w", newline="") as ef, review_path.open("w", newline="") as rf:
        ew = csv.DictWriter(ef, fieldnames=COLUMNS, extrasaction="ignore")
        rw = csv.DictWriter(rf, fieldnames=COLUMNS, extrasaction="ignore")
        ew.writeheader()
        rw.writeheader()

        for rec in records:
            errors = validate(rec)
            row = {col: rec.get(col) for col in COLUMNS}
            row["validation_errors"] = "|".join(errors) if errors else ""
            if errors:
                rw.writerow(row)
                n_review += 1
                for e in errors:
                    bucket[e] = bucket.get(e, 0) + 1
            else:
                ew.writerow(row)
                n_clean += 1

    print(f"total: {len(records)}")
    print(f"clean -> {estimates_path}: {n_clean}")
    print(f"review -> {review_path}: {n_review}")
    print("\nreview reasons (records may have multiple):")
    for k, v in sorted(bucket.items(), key=lambda kv: -kv[1]):
        if v:
            print(f"  {k}: {v}")


if __name__ == "__main__":
    main()
