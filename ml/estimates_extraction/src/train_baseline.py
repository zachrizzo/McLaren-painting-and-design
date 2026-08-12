"""Train a small, dependency-light baseline model for estimate pricing.

This is intended as a sanity check, not a production pricing model. It avoids
known leakage columns such as final_total, labor_cost, and materials_cost, then
fits a ridge regression on log(original_total).
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from src.scope_features import (
    DERIVED_SCOPE_FEATURES,
    MODEL_SCOPE_FEATURES,
    add_scope_features,
    build_summary,
)


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "outputs" / "estimates.csv"
DEFAULT_METRICS = ROOT / "outputs" / "baseline_metrics.json"
DEFAULT_PREDICTIONS = ROOT / "outputs" / "baseline_predictions.csv"
DEFAULT_COEFFICIENTS = ROOT / "outputs" / "baseline_coefficients.csv"
DEFAULT_MODEL = ROOT / "outputs" / "baseline_model.json"

TARGET = "original_total"
RANDOM_SEED = 42

# Columns that would leak label information into the model and must be
# excluded from features. Shared with train_production.py.
LEAKAGE_COLUMNS = [
    "final_total",
    "subtotal_before_discount",
    "prep_cost",
    "materials_cost",
    "labor_cost",
    "additions_total",
    "discount_pct",
]

BOOLEAN_PREFIXES = ("is_", "ext_", "int_")
BOOLEAN_EXCLUDE = {
    "is_template_or_incomplete",
    "is_time_and_materials",
    "is_range_priced",
    "is_per_unit_priced",
}

NUMERIC_COLUMNS = [
    "total_painted_sf",
    "wall_sf",
    "ceiling_sf",
    "trim_lf",
    "num_stories",
    "num_rooms_listed",
    "estimated_days",
    "estimated_labor_hours",
    "num_coats",
    "crew_size",
    "int_num_bedrooms",
    "int_num_bathrooms",
    "int_num_closets",
    "int_num_rooms_total",
] + MODEL_SCOPE_FEATURES

CATEGORICAL_COLUMNS = ["city", "state", "zip", "source_format", "paint_brand", "paint_product"]

TEXT_COLUMNS = ["scope_of_work_raw", "color_notes_raw"]
TEXT_KEYWORDS = [
    "wall",
    "ceiling",
    "trim",
    "door",
    "baseboard",
    "cabinet",
    "deck",
    "stain",
    "power wash",
    "rot",
    "carpentry",
    "scrape",
    "prime",
    "drywall",
    "garage",
    "epoxy",
    "siding",
    "soffit",
    "fascia",
    "gutter",
    "shutter",
    "bathroom",
    "bedroom",
    "kitchen",
]


@dataclass
class Preprocessor:
    numeric_medians: dict[str, float]
    categorical_levels: dict[str, list[str]]
    boolean_columns: list[str]
    feature_names: list[str]


@dataclass
class RidgeModel:
    alpha: float
    feature_names: list[str]
    x_mean: np.ndarray
    x_std: np.ndarray
    y_mean: float
    y_min: float
    y_max: float
    coefficients: np.ndarray


def parse_money(value: Any) -> float:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return math.nan
    cleaned = str(value).replace("$", "").replace(",", "").strip()
    if not cleaned:
        return math.nan
    try:
        return float(cleaned)
    except ValueError:
        return math.nan


def parse_bool(value: Any) -> float:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return 0.0
    return 1.0 if str(value).strip().lower() in {"true", "1", "yes", "y"} else 0.0


def parse_numeric(value: Any) -> float:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return math.nan
    if isinstance(value, (int, float)):
        return float(value)
    cleaned = str(value).replace(",", "").strip()
    if not cleaned:
        return math.nan
    match = re.search(r"-?\d+(?:\.\d+)?", cleaned)
    if not match:
        return math.nan
    return float(match.group(0))


def load_data(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path)
    df = add_scope_features(df)
    df[TARGET] = df[TARGET].map(parse_money)
    df = df[df[TARGET].notna() & (df[TARGET] > 0)].copy()
    df["target_log"] = np.log(df[TARGET].to_numpy())
    return df.reset_index(drop=True)


def infer_boolean_columns(df: pd.DataFrame) -> list[str]:
    cols: list[str] = []
    for col in df.columns:
        if col in BOOLEAN_EXCLUDE or col == "filename_body_mismatch":
            continue
        if col.startswith(BOOLEAN_PREFIXES):
            cols.append(col)
    return cols


def text_blob(row: pd.Series) -> str:
    parts = []
    for col in TEXT_COLUMNS:
        value = row.get(col)
        if value is not None and not (isinstance(value, float) and math.isnan(value)):
            parts.append(str(value))
    return " ".join(parts).lower()


def fit_preprocessor(df: pd.DataFrame, min_category_count: int = 5) -> Preprocessor:
    numeric_medians: dict[str, float] = {}
    for col in NUMERIC_COLUMNS:
        if col not in df.columns:
            numeric_medians[col] = 0.0
            continue
        values = df[col].map(parse_numeric)
        median = float(values.median()) if values.notna().any() else 0.0
        numeric_medians[col] = median

    categorical_levels: dict[str, list[str]] = {}
    for col in CATEGORICAL_COLUMNS:
        if col not in df.columns:
            categorical_levels[col] = []
            continue
        values = df[col].fillna("").astype(str).str.strip()
        counts = values[values != ""].value_counts()
        levels = [str(k) for k, v in counts.items() if int(v) >= min_category_count]
        categorical_levels[col] = levels[:30]

    boolean_columns = infer_boolean_columns(df)
    feature_names = build_feature_names(numeric_medians, categorical_levels, boolean_columns)
    return Preprocessor(numeric_medians, categorical_levels, boolean_columns, feature_names)


def build_feature_names(
    numeric_medians: dict[str, float],
    categorical_levels: dict[str, list[str]],
    boolean_columns: list[str],
) -> list[str]:
    names: list[str] = ["estimate_year", "scope_word_count", "scope_char_count"]
    names.extend(f"kw_{kw.replace(' ', '_')}" for kw in TEXT_KEYWORDS)
    for col in numeric_medians:
        names.append(col)
        names.append(f"{col}_missing")
    names.extend(boolean_columns)
    for col, levels in categorical_levels.items():
        names.extend(f"{col}={level}" for level in levels)
        names.append(f"{col}=__other__")
    return names


def transform(df: pd.DataFrame, prep: Preprocessor) -> np.ndarray:
    matrices: list[np.ndarray] = []

    dates = pd.to_datetime(df.get("date"), errors="coerce")
    years = dates.dt.year.fillna(dates.dt.year.median()).fillna(2024).astype(float)
    matrices.append(years.to_numpy().reshape(-1, 1))

    blobs = df.apply(text_blob, axis=1)
    word_counts = blobs.map(lambda s: len(re.findall(r"\b\w+\b", s))).astype(float)
    char_counts = blobs.map(len).astype(float)
    matrices.append(word_counts.to_numpy().reshape(-1, 1))
    matrices.append(char_counts.to_numpy().reshape(-1, 1))
    for keyword in TEXT_KEYWORDS:
        escaped = re.escape(keyword)
        counts = blobs.map(lambda s, pat=escaped: len(re.findall(pat, s))).astype(float)
        matrices.append(counts.to_numpy().reshape(-1, 1))

    for col, median in prep.numeric_medians.items():
        if col in df.columns:
            values = df[col].map(parse_numeric)
        else:
            values = pd.Series([math.nan] * len(df), index=df.index)
        missing = values.isna().astype(float)
        filled = values.fillna(median).astype(float)
        matrices.append(filled.to_numpy().reshape(-1, 1))
        matrices.append(missing.to_numpy().reshape(-1, 1))

    for col in prep.boolean_columns:
        values = df[col].map(parse_bool) if col in df.columns else pd.Series([0.0] * len(df), index=df.index)
        matrices.append(values.astype(float).to_numpy().reshape(-1, 1))

    for col, levels in prep.categorical_levels.items():
        values = df[col].fillna("").astype(str).str.strip() if col in df.columns else pd.Series([""] * len(df))
        known = set(levels)
        for level in levels:
            matrices.append((values == level).astype(float).to_numpy().reshape(-1, 1))
        matrices.append((~values.isin(known) | (values == "")).astype(float).to_numpy().reshape(-1, 1))

    return np.hstack(matrices)


def fit_ridge(X: np.ndarray, y: np.ndarray, alpha: float) -> RidgeModel:
    x_mean = X.mean(axis=0)
    x_std = X.std(axis=0)
    x_std[x_std == 0] = 1.0
    Xs = (X - x_mean) / x_std
    y_mean = float(y.mean())
    y_min = float(y.min())
    y_max = float(y.max())
    yc = y - y_mean
    penalty = alpha * np.eye(Xs.shape[1])
    coefficients = np.linalg.solve(np.dot(Xs.T, Xs) + penalty, np.dot(Xs.T, yc))
    return RidgeModel(alpha, [], x_mean, x_std, y_mean, y_min, y_max, coefficients)


def predict(model: RidgeModel, X: np.ndarray, clip_to_training_range: bool = True) -> np.ndarray:
    Xs = (X - model.x_mean) / model.x_std
    values = np.dot(Xs, model.coefficients) + model.y_mean
    if clip_to_training_range:
        values = np.clip(values, model.y_min, model.y_max)
    return values


def dollar_metrics(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float]:
    errors = predicted - actual
    abs_errors = np.abs(errors)
    pct_errors = abs_errors / np.maximum(actual, 1.0)
    ss_res = float(np.sum((actual - predicted) ** 2))
    ss_tot = float(np.sum((actual - actual.mean()) ** 2))
    return {
        "mae": round(float(abs_errors.mean()), 2),
        "median_ae": round(float(np.median(abs_errors)), 2),
        "rmse": round(float(np.sqrt(np.mean(errors**2))), 2),
        "mape": round(float(pct_errors.mean()), 4),
        "within_20pct": round(float(np.mean(pct_errors <= 0.20)), 4),
        "within_30pct": round(float(np.mean(pct_errors <= 0.30)), 4),
        "r2": round(1.0 - ss_res / ss_tot, 4) if ss_tot > 0 else 0.0,
    }


def log_metrics(actual_log: np.ndarray, predicted_log: np.ndarray) -> dict[str, float]:
    errors = predicted_log - actual_log
    ss_res = float(np.sum(errors**2))
    ss_tot = float(np.sum((actual_log - actual_log.mean()) ** 2))
    return {
        "log_mae": round(float(np.abs(errors).mean()), 4),
        "log_rmse": round(float(np.sqrt(np.mean(errors**2))), 4),
        "log_r2": round(1.0 - ss_res / ss_tot, 4) if ss_tot > 0 else 0.0,
    }


def kfold_indices(n_rows: int, folds: int, seed: int) -> list[np.ndarray]:
    rng = np.random.default_rng(seed)
    indices = rng.permutation(n_rows)
    return [fold for fold in np.array_split(indices, folds) if len(fold)]


def cross_validate(df: pd.DataFrame, folds: int, alpha: float) -> tuple[dict[str, Any], pd.DataFrame]:
    fold_indices = kfold_indices(len(df), folds, RANDOM_SEED)
    pred_log = np.zeros(len(df))
    baseline_log = np.zeros(len(df))

    for test_idx in fold_indices:
        train_mask = np.ones(len(df), dtype=bool)
        train_mask[test_idx] = False
        train = df.iloc[train_mask].copy()
        test = df.iloc[test_idx].copy()

        prep = fit_preprocessor(train)
        X_train = transform(train, prep)
        X_test = transform(test, prep)
        y_train = train["target_log"].to_numpy()

        model = fit_ridge(X_train, y_train, alpha=alpha)
        pred_log[test_idx] = predict(model, X_test)
        baseline_log[test_idx] = float(np.median(y_train))

    actual = df[TARGET].to_numpy()
    predicted = np.exp(pred_log)
    baseline = np.exp(baseline_log)
    metrics = {
        "rows": int(len(df)),
        "folds": int(folds),
        "alpha": alpha,
        "target_median": round(float(np.median(actual)), 2),
        "target_mean": round(float(actual.mean()), 2),
        "model": dollar_metrics(actual, predicted) | log_metrics(df["target_log"].to_numpy(), pred_log),
        "median_baseline": dollar_metrics(actual, baseline) | log_metrics(df["target_log"].to_numpy(), baseline_log),
    }

    predictions = df[["estimate_number", "date", "customer_name", TARGET]].copy()
    predictions["predicted_total"] = predicted
    predictions["absolute_error"] = np.abs(predicted - actual)
    predictions["pct_error"] = predictions["absolute_error"] / np.maximum(actual, 1.0)
    predictions["predicted_total"] = predictions["predicted_total"].round(2)
    predictions["absolute_error"] = predictions["absolute_error"].round(2)
    predictions["pct_error"] = predictions["pct_error"].round(4)
    return metrics, predictions.sort_values("absolute_error", ascending=False)


def row_filter(df: pd.DataFrame, segment: str) -> pd.DataFrame:
    if segment == "all":
        return df.copy()
    if segment == "interior_only":
        mask = (
            df["is_interior_paint"].map(parse_bool).eq(1.0)
            & df["is_exterior_paint"].map(parse_bool).eq(0.0)
            & df["is_deck_or_stain"].map(parse_bool).eq(0.0)
        )
        return df[mask].copy()
    if segment == "exterior_only":
        mask = (
            df["is_exterior_paint"].map(parse_bool).eq(1.0)
            & df["is_interior_paint"].map(parse_bool).eq(0.0)
            & df["is_deck_or_stain"].map(parse_bool).eq(0.0)
        )
        return df[mask].copy()
    raise ValueError(f"unknown segment: {segment}")


def train_final_model(df: pd.DataFrame, alpha: float) -> tuple[Preprocessor, RidgeModel]:
    prep = fit_preprocessor(df)
    X = transform(df, prep)
    y = df["target_log"].to_numpy()
    model = fit_ridge(X, y, alpha)
    model.feature_names = prep.feature_names
    return prep, model


def write_coefficients(path: Path, model: RidgeModel) -> None:
    rows = sorted(
        zip(model.feature_names, model.coefficients),
        key=lambda item: abs(float(item[1])),
        reverse=True,
    )
    with path.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["feature", "coefficient"])
        for feature, coefficient in rows:
            writer.writerow([feature, round(float(coefficient), 6)])


def write_model(path: Path, prep: Preprocessor, model: RidgeModel) -> None:
    payload = {
        "kind": "ridge_regression_log_price",
        "target": TARGET,
        "alpha": model.alpha,
        "feature_names": model.feature_names,
        "numeric_medians": prep.numeric_medians,
        "categorical_levels": prep.categorical_levels,
        "boolean_columns": prep.boolean_columns,
        "x_mean": model.x_mean.tolist(),
        "x_std": model.x_std.tolist(),
        "y_mean": model.y_mean,
        "y_min": model.y_min,
        "y_max": model.y_max,
        "prediction_clip": "target log range seen during training",
        "coefficients": model.coefficients.tolist(),
    }
    path.write_text(json.dumps(payload, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--metrics", type=Path, default=DEFAULT_METRICS)
    parser.add_argument("--predictions", type=Path, default=DEFAULT_PREDICTIONS)
    parser.add_argument("--coefficients", type=Path, default=DEFAULT_COEFFICIENTS)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--folds", type=int, default=5)
    parser.add_argument("--alpha", type=float, default=50.0)
    args = parser.parse_args()

    df = load_data(args.input)
    args.metrics.parent.mkdir(parents=True, exist_ok=True)

    results: dict[str, Any] = {}
    prediction_frames: list[pd.DataFrame] = []
    for segment in ["all", "interior_only", "exterior_only"]:
        segment_df = row_filter(df, segment)
        if len(segment_df) < args.folds * 2:
            continue
        metrics, predictions = cross_validate(segment_df.reset_index(drop=True), args.folds, args.alpha)
        results[segment] = metrics
        predictions.insert(0, "segment", segment)
        prediction_frames.append(predictions)

    all_df = row_filter(df, "all").reset_index(drop=True)
    prep, final_model = train_final_model(all_df, args.alpha)
    results["final_model"] = {
        "rows": int(len(all_df)),
        "feature_count": int(len(final_model.feature_names)),
        "target": TARGET,
        "target_transform": "log",
        "derived_scope_features_used": MODEL_SCOPE_FEATURES,
        "scope_feature_summary": build_summary(all_df),
        "excluded_leakage_columns": LEAKAGE_COLUMNS,
    }

    args.metrics.write_text(json.dumps(results, indent=2))
    pd.concat(prediction_frames, ignore_index=True).to_csv(args.predictions, index=False)
    write_coefficients(args.coefficients, final_model)
    write_model(args.model, prep, final_model)

    print(json.dumps(results, indent=2))
    print(f"\nwrote {args.metrics}")
    print(f"wrote {args.predictions}")
    print(f"wrote {args.coefficients}")
    print(f"wrote {args.model}")


if __name__ == "__main__":
    main()
