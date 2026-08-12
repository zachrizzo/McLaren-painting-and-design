"""Derive numeric scope features from raw estimate quantity text.

The extractor intentionally preserved quantity snippets as text because the
documents are inconsistent. This module turns high-signal patterns like
``10 shutters`` or ``14' x 28' conference room`` into conservative numeric
features for the baseline model.
"""

from __future__ import annotations

import argparse
import json
import math
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "outputs" / "estimates.csv"
DEFAULT_OUTPUT = ROOT / "outputs" / "estimates_with_scope_features.csv"
DEFAULT_SUMMARY = ROOT / "outputs" / "scope_feature_summary.json"

NUMBER_WORDS = {
    "one": 1.0,
    "two": 2.0,
    "three": 3.0,
    "four": 4.0,
    "five": 5.0,
    "six": 6.0,
    "seven": 7.0,
    "eight": 8.0,
    "nine": 9.0,
    "ten": 10.0,
    "eleven": 11.0,
    "twelve": 12.0,
    "thirteen": 13.0,
    "fourteen": 14.0,
    "fifteen": 15.0,
    "sixteen": 16.0,
    "seventeen": 17.0,
    "eighteen": 18.0,
    "nineteen": 19.0,
    "twenty": 20.0,
}

NUMBER_PATTERN = r"\d+(?:,\d{3})*(?:\.\d+)?|" + "|".join(NUMBER_WORDS)
SQFT_PATTERN = re.compile(
    rf"\b(?P<num>{NUMBER_PATTERN})\s*"
    r"(?P<unit>r\.?s\.?f\.?|sq\.?\s*ft\.?|sq\.?\s*feet|square\s*(?:feet|ft)|sf)\b",
    re.IGNORECASE,
)
DIMENSION_PATTERN = re.compile(
    r"\b(?P<a>\d+(?:\.\d+)?)\s*(?:[dwh]\s*)?(?P<unit_a>feet|foot|ft|inches|inch|in|['\"])?\s*"
    r"(?:x|by)\s*"
    r"(?P<b>\d+(?:\.\d+)?)\s*(?:[dwh]\s*)?(?P<unit_b>feet|foot|ft|inches|inch|in|['\"])(?:\s*[dwh])?",
    re.IGNORECASE,
)
LINEAR_EXPLICIT_PATTERN = re.compile(
    rf"\b(?P<num>{NUMBER_PATTERN})\s*"
    r"(?P<unit>linear\s*(?:feet|foot|ft)|lineal\s*(?:feet|foot|ft)|lf)\b",
    re.IGNORECASE,
)
LINEAR_OF_PATTERN = re.compile(
    rf"\b(?P<num>{NUMBER_PATTERN})\s*(?:feet|foot|ft|')\s+"
    r"(?:of\s+)?(?P<noun>"
    r"wood\s+rot|rot|rotted\s+rake\s+board|rake\s+board|baseboard|trim|framing|"
    r"stud\s+framing|wall|soffit|lumber|board|boards"
    r")\b",
    re.IGNORECASE,
)

COUNT_NOUNS = {
    "door_count": [
        "doors",
        "door",
        "frames",
        "frame",
    ],
    "window_count": [
        "windows",
        "window",
    ],
    "shutter_count": [
        "shutters",
        "shutter",
    ],
    "dormer_count": [
        "dormers",
        "dormer",
    ],
    "cabinet_count": [
        "cabinet units",
        "cabinet unit",
        "cabinets",
        "cabinet",
    ],
    "office_count": [
        "enclosed office spaces",
        "office spaces",
        "offices",
        "office",
    ],
    "bedroom_count": [
        "bedrooms",
        "bedroom",
    ],
    "bathroom_count": [
        "bathrooms",
        "bathroom",
        "baths",
        "bath",
    ],
    "closet_count": [
        "closets",
        "closet",
    ],
    "kitchen_count": [
        "kitchens",
        "kitchen",
    ],
    "living_room_count": [
        "living rooms",
        "living room",
    ],
    "family_room_count": [
        "family rooms",
        "family room",
    ],
    "dining_room_count": [
        "dining rooms",
        "dining room",
        "dinning area",
        "dining area",
    ],
    "floor_count": [
        "floors",
        "floor",
        "stories",
        "story",
        "levels",
        "level",
    ],
    "sheet_count": [
        "sheets",
        "sheet",
    ],
    "coat_count": [
        "coats",
        "coat",
    ],
}

ROOM_COUNT_KEYS = [
    "office_count",
    "bedroom_count",
    "bathroom_count",
    "closet_count",
    "kitchen_count",
    "living_room_count",
    "family_room_count",
    "dining_room_count",
]

DERIVED_SCOPE_FEATURES = [
    "derived_has_scope_quantities",
    "derived_total_area_sqft",
    "derived_explicit_sqft",
    "derived_dimension_area_sqft",
    "derived_drywall_sqft",
    "derived_deck_sqft",
    "derived_wall_area_sqft",
    "derived_ceiling_area_sqft",
    "derived_total_linear_feet",
    "derived_trim_linear_feet",
    "derived_baseboard_linear_feet",
    "derived_framing_linear_feet",
    "derived_rot_linear_feet",
    "derived_door_count",
    "derived_window_count",
    "derived_shutter_count",
    "derived_dormer_count",
    "derived_cabinet_count",
    "derived_room_count",
    "derived_office_count",
    "derived_bedroom_count",
    "derived_bathroom_count",
    "derived_closet_count",
    "derived_floor_count",
    "derived_sheet_count",
    "derived_coat_count",
    "derived_quantity_mentions",
    "derived_dimension_mentions",
    "derived_full_property_scope",
    "derived_whole_house_scope",
    "derived_full_exterior_scope",
    "derived_partial_or_trim_only",
    "derived_has_exclusions",
    "derived_has_additions",
    "derived_has_discount_mention",
    "derived_has_repeat_customer_discount",
    "derived_has_change_orders",
    "derived_commercial_rsf_present",
    "derived_wallpaper_removal",
    "derived_brick_painting",
    "derived_specialty_carpentry",
]

# Keep the model-facing set conservative. The full parsed feature table is
# still written for inspection, but very sparse buckets overfit this dataset.
MODEL_SCOPE_FEATURES = [
    "derived_total_area_sqft",
    "derived_total_linear_feet",
    "derived_door_count",
    "derived_window_count",
    "derived_shutter_count",
    "derived_room_count",
    "derived_coat_count",
    "derived_quantity_mentions",
    "derived_dimension_mentions",
    "derived_full_property_scope",
    "derived_whole_house_scope",
    "derived_full_exterior_scope",
    "derived_partial_or_trim_only",
    "derived_has_exclusions",
    "derived_has_additions",
    "derived_has_discount_mention",
    "derived_commercial_rsf_present",
    "derived_wallpaper_removal",
    "derived_brick_painting",
    "derived_specialty_carpentry",
]


@dataclass
class ParsedScope:
    features: dict[str, float]


def blank_features() -> dict[str, float]:
    return {name: 0.0 for name in DERIVED_SCOPE_FEATURES}


def normalize_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and math.isnan(value):
        return ""
    text = str(value).lower()
    replacements = {
        "\u00d7": "x",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2032": "'",
        "\u2033": '"',
        "\u2013": "-",
        "\u2014": "-",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def parse_number(token: str) -> float:
    token = token.lower().strip().replace(",", "")
    if token in NUMBER_WORDS:
        return NUMBER_WORDS[token]
    return float(token)


def unit_to_feet(value: float, unit: str | None) -> float | None:
    if not unit:
        return None
    normalized = unit.lower()
    if normalized in {"'", "feet", "foot", "ft"}:
        return value
    if normalized in {'"', "inches", "inch", "in"}:
        return value / 12.0
    return None


def context_window(text: str, start: int, end: int, radius: int = 48) -> str:
    left = max(text.rfind(";", 0, start), text.rfind(".", 0, start), text.rfind("\n", 0, start))
    if left == -1:
        left = max(0, start - radius)
    else:
        left += 1

    right_candidates = [text.find(sep, end) for sep in [";", ".", "\n"]]
    right_candidates = [idx for idx in right_candidates if idx != -1]
    right = min(right_candidates) if right_candidates else min(len(text), end + radius)
    return text[left:right]


def add_contextual_area(features: dict[str, float], amount: float, context: str) -> None:
    if amount <= 0:
        return
    features["derived_explicit_sqft"] += amount
    if "drywall" in context:
        features["derived_drywall_sqft"] += amount
    if "deck" in context:
        features["derived_deck_sqft"] += amount
    if "wall" in context:
        features["derived_wall_area_sqft"] += amount
    if "ceiling" in context:
        features["derived_ceiling_area_sqft"] += amount


def add_contextual_dimension_area(features: dict[str, float], amount: float, context: str) -> None:
    if amount <= 0:
        return
    features["derived_dimension_area_sqft"] += amount
    if "drywall" in context:
        features["derived_drywall_sqft"] += amount
    if "deck" in context:
        features["derived_deck_sqft"] += amount
    if "wall" in context or "screen" in context:
        features["derived_wall_area_sqft"] += amount
    if "ceiling" in context:
        features["derived_ceiling_area_sqft"] += amount


def add_contextual_linear_feet(features: dict[str, float], amount: float, context: str) -> None:
    if amount <= 0:
        return
    features["derived_total_linear_feet"] += amount
    if "baseboard" in context:
        features["derived_baseboard_linear_feet"] += amount
    if "trim" in context or "rake" in context or "fascia" in context:
        features["derived_trim_linear_feet"] += amount
    if "framing" in context or "stud" in context:
        features["derived_framing_linear_feet"] += amount
    if "rot" in context or "rotted" in context:
        features["derived_rot_linear_feet"] += amount


def parse_counts(text: str, features: dict[str, float]) -> None:
    for key, nouns in COUNT_NOUNS.items():
        noun_pattern = "|".join(re.escape(noun) for noun in sorted(nouns, key=len, reverse=True))
        pattern = re.compile(rf"\b(?P<num>{NUMBER_PATTERN})\s+(?P<noun>{noun_pattern})\b", re.IGNORECASE)
        for match in pattern.finditer(text):
            before = text[max(0, match.start() - 3) : match.start()]
            if key == "floor_count" and re.search(r"\d(?:st|nd|rd|th)\s*$", before + match.group("num")):
                continue
            feature_key = f"derived_{key}"
            features[feature_key] = features.get(feature_key, 0.0) + parse_number(match.group("num"))
            features["derived_quantity_mentions"] += 1.0


def parse_explicit_areas(text: str, features: dict[str, float]) -> None:
    for match in SQFT_PATTERN.finditer(text):
        amount = parse_number(match.group("num"))
        if amount <= 0 or amount > 100000:
            continue
        add_contextual_area(features, amount, context_window(text, match.start(), match.end()))
        features["derived_quantity_mentions"] += 1.0


def parse_dimensions(text: str, features: dict[str, float]) -> None:
    for match in DIMENSION_PATTERN.finditer(text):
        a = unit_to_feet(float(match.group("a")), match.group("unit_a"))
        b = unit_to_feet(float(match.group("b")), match.group("unit_b"))
        features["derived_dimension_mentions"] += 1.0
        features["derived_quantity_mentions"] += 1.0
        if a is None or b is None:
            continue
        area = a * b
        if area < 4 or area > 20000:
            continue
        add_contextual_dimension_area(features, area, context_window(text, match.start(), match.end()))


def parse_linear_feet(text: str, features: dict[str, float]) -> None:
    for match in LINEAR_EXPLICIT_PATTERN.finditer(text):
        amount = parse_number(match.group("num"))
        context = context_window(text, match.start(), match.end())
        add_contextual_linear_feet(features, amount, context)
        features["derived_quantity_mentions"] += 1.0

    for match in LINEAR_OF_PATTERN.finditer(text):
        amount = parse_number(match.group("num"))
        context = context_window(text, match.start(), match.end())
        add_contextual_linear_feet(features, amount, context)
        features["derived_quantity_mentions"] += 1.0


def finalize(features: dict[str, float]) -> dict[str, float]:
    room_count = sum(features.get(f"derived_{key}", 0.0) for key in ROOM_COUNT_KEYS)
    features["derived_room_count"] = room_count
    features["derived_total_area_sqft"] = (
        features["derived_explicit_sqft"] + features["derived_dimension_area_sqft"]
    )
    features["derived_has_scope_quantities"] = 1.0 if features["derived_quantity_mentions"] > 0 else 0.0
    return features


FLAG_PATTERNS: dict[str, list[str]] = {
    "derived_full_property_scope": [
        r"\bentire (?:property|home|house|residence|building)\b",
        r"\bfull (?:property|home|house|residence|building)\b",
        r"\bwhole (?:property|home|house|residence|building)\b",
        r"\ball (?:exterior|interior) surfaces\b",
    ],
    "derived_whole_house_scope": [
        r"\bwhole house\b",
        r"\bentire house\b",
        r"\bfull house\b",
        r"\bcomplete (?:interior|exterior) repaint\b",
        r"\bevery room\b",
    ],
    "derived_full_exterior_scope": [
        r"\bfull exterior\b",
        r"\bentire exterior\b",
        r"\ball siding\b",
        r"\bsiding,? soffits?,? (?:rake|fascia)\b",
        r"\bsoffits?,? rake,? fascia\b",
    ],
    "derived_partial_or_trim_only": [
        r"\btrim only\b",
        r"\btrim-only\b",
        r"\btouch[-\s]?up only\b",
        r"\bspot prime\b",
        r"\bpartial (?:interior|exterior|repaint)\b",
        r"\baccent walls? only\b",
    ],
    "derived_has_exclusions": [
        r"\bexcluded\b",
        r"\bexclusion[s]?\b",
        r"\bnot included\b",
        r"\bexcluding\b",
        r"\bdoes not include\b",
    ],
    "derived_has_additions": [
        r"\baddition(?:s)? to (?:work order|estimate|contract|scope)\b",
        r"\bchange order\b",
        r"\badd[-\s]?on\b",
        r"\badditional work\b",
        r"\boptional (?:work|add[-\s]?on)\b",
    ],
    "derived_has_discount_mention": [
        r"\bdiscount\b",
        r"%\s*off\b",
        r"\b\d{1,2}\s*%\s*(?:local|repeat|friend|family|teacher|senior|military)\b",
    ],
    "derived_has_repeat_customer_discount": [
        r"\brepeat (?:customer|client) discount\b",
        r"\bloyalty discount\b",
        r"\breferral discount\b",
        r"\bfriends? (?:and|&) family discount\b",
    ],
    "derived_has_change_orders": [
        r"\bchange order\b",
        r"\baddendum\b",
        r"\brevision\b",
        r"\bamendment\b",
    ],
    "derived_commercial_rsf_present": [
        r"\b\d[\d,]*\s*r\.?s\.?f\b",
        r"\benclosed office spaces\b",
        r"\boffice suite\b",
        r"\brentable square (?:feet|footage)\b",
    ],
    "derived_wallpaper_removal": [
        r"\bwallpaper removal\b",
        r"\bremove wallpaper\b",
        r"\bstrip wallpaper\b",
    ],
    "derived_brick_painting": [
        r"\bpaint (?:the )?brick\b",
        r"\bbrick painting\b",
        r"\bwhitewash (?:brick|stone|chimney)\b",
        r"\bpaint (?:exterior )?stone\b",
    ],
    "derived_specialty_carpentry": [
        r"\brot replacement\b",
        r"\bwood rot\b",
        r"\brotted (?:rake|fascia|trim|board|siding|wood)\b",
        r"\bdrywall (?:install|replacement|repair)\b",
        r"\bpvc (?:trim|install)\b",
    ],
}


def detect_flag(text: str, key: str) -> float:
    patterns = FLAG_PATTERNS.get(key, [])
    for pattern in patterns:
        if re.search(pattern, text, re.IGNORECASE):
            return 1.0
    return 0.0


def parse_flags(text: str, features: dict[str, float]) -> None:
    for key in FLAG_PATTERNS:
        features[key] = max(features.get(key, 0.0), detect_flag(text, key))


def parse_scope_text(text: Any) -> ParsedScope:
    normalized = normalize_text(text)
    features = blank_features()
    if not normalized:
        return ParsedScope(features)

    parse_explicit_areas(normalized, features)
    parse_dimensions(normalized, features)
    parse_linear_feet(normalized, features)
    parse_counts(normalized, features)
    parse_flags(normalized, features)
    return ParsedScope(finalize(features))


def combine_raw_and_scope(raw_text: Any, scope_text: Any) -> dict[str, float]:
    raw = parse_scope_text(raw_text).features
    scope = parse_scope_text(scope_text).features
    combined = blank_features()
    for key in DERIVED_SCOPE_FEATURES:
        combined[key] = max(raw.get(key, 0.0), scope.get(key, 0.0))
    combined["derived_total_area_sqft"] = max(
        raw["derived_explicit_sqft"] + raw["derived_dimension_area_sqft"],
        scope["derived_explicit_sqft"] + scope["derived_dimension_area_sqft"],
    )
    combined["derived_has_scope_quantities"] = 1.0 if combined["derived_quantity_mentions"] > 0 else 0.0
    for key in FLAG_PATTERNS:
        combined[key] = max(raw.get(key, 0.0), scope.get(key, 0.0))
    return combined


def add_scope_features(df: pd.DataFrame) -> pd.DataFrame:
    enriched = df.copy()
    rows = [
        combine_raw_and_scope(row.get("room_dimensions_raw"), row.get("scope_of_work_raw"))
        for _, row in enriched.iterrows()
    ]
    features = pd.DataFrame(rows, index=enriched.index)
    for col in DERIVED_SCOPE_FEATURES:
        enriched[col] = features[col].round(4)
    return enriched


def build_summary(df: pd.DataFrame) -> dict[str, Any]:
    summary: dict[str, Any] = {
        "rows": int(len(df)),
        "room_dimensions_raw_nonempty": int(
            df.get("room_dimensions_raw", pd.Series(dtype=object)).fillna("").astype(str).str.strip().ne("").sum()
        ),
        "features": {},
    }
    for col in DERIVED_SCOPE_FEATURES:
        values = pd.to_numeric(df[col], errors="coerce").fillna(0.0)
        nonzero = int(values.ne(0).sum())
        summary["features"][col] = {
            "nonzero_rows": nonzero,
            "nonzero_pct": round(nonzero / max(len(df), 1), 4),
            "median_nonzero": round(float(values[values.ne(0)].median()), 4) if nonzero else 0.0,
            "max": round(float(values.max()), 4) if len(values) else 0.0,
        }
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--summary", type=Path, default=DEFAULT_SUMMARY)
    args = parser.parse_args()

    df = pd.read_csv(args.input)
    enriched = add_scope_features(df)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    enriched.to_csv(args.output, index=False)
    summary = build_summary(enriched)
    args.summary.write_text(json.dumps(summary, indent=2))

    print(json.dumps(summary, indent=2))
    print(f"\nwrote {args.output}")
    print(f"wrote {args.summary}")


if __name__ == "__main__":
    main()
