import pandas as pd

from src.scope_features import add_scope_features, parse_scope_text


def test_parse_count_quantities():
    parsed = parse_scope_text("10 shutters; 6 doors + frames; 4 floors").features

    assert parsed["derived_shutter_count"] == 10
    assert parsed["derived_door_count"] == 6
    assert parsed["derived_floor_count"] == 4
    assert parsed["derived_has_scope_quantities"] == 1


def test_parse_sqft_linear_feet_and_dimensions():
    text = "124.7 linear feet of metal stud framing; 1,816 sq feet of drywall; 12' x 12' deck"
    parsed = parse_scope_text(text).features

    assert parsed["derived_framing_linear_feet"] == 124.7
    assert parsed["derived_drywall_sqft"] == 1816
    assert parsed["derived_deck_sqft"] == 144
    assert parsed["derived_total_area_sqft"] == 1960


def test_add_scope_features_uses_scope_as_fallback():
    df = pd.DataFrame(
        [
            {
                "room_dimensions_raw": "",
                "scope_of_work_raw": "Paint 5 offices, 2 bathrooms, and 7 doors.",
            }
        ]
    )

    enriched = add_scope_features(df)

    assert enriched.loc[0, "derived_office_count"] == 5
    assert enriched.loc[0, "derived_bathroom_count"] == 2
    assert enriched.loc[0, "derived_door_count"] == 7
    assert enriched.loc[0, "derived_room_count"] == 7
