"""Train the production estimate-pricing model.

Improvements over train_baseline.py:
- Uses the audit-cleaned dataset (estimates_cleaned.csv): bad-label suspects
  removed, recoverable_clean review rows merged in with corrected totals.
- Adds audit-driven scope features (full-property scope, exclusions/additions
  flags, commercial RSF, wallpaper removal, brick painting, etc.).
- Promotes RandomForestRegressor (best in compare_models.py) over the ridge
  baseline.
- Outputs prediction intervals (10th / 50th / 90th percentile across trees) so
  the app can show "expected, likely range" instead of a single point.
- Saves a sklearn-pickled model bundle for reuse, plus JSON metrics that can be
  diffed against baseline_metrics.json.
"""

from __future__ import annotations

import argparse
import json
import math
import pickle
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor

from src.scope_features import (
    DERIVED_SCOPE_FEATURES,
    MODEL_SCOPE_FEATURES,
    add_scope_features,
    build_summary,
)
from src.train_baseline import (
    CATEGORICAL_COLUMNS,
    LEAKAGE_COLUMNS,
    NUMERIC_COLUMNS,
    RANDOM_SEED,
    TARGET,
    TEXT_COLUMNS,
    TEXT_KEYWORDS,
    Preprocessor,
    dollar_metrics,
    fit_preprocessor,
    kfold_indices,
    load_data,
    log_metrics,
    parse_bool,
    row_filter,
    transform,
)


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "outputs" / "estimates_cleaned.csv"
DEFAULT_METRICS = ROOT / "outputs" / "production_metrics.json"
DEFAULT_PREDICTIONS = ROOT / "outputs" / "production_predictions.csv"
DEFAULT_MODEL = ROOT / "outputs" / "production_model.pkl"

LOWER_QUANTILE = 0.10
UPPER_QUANTILE = 0.90


@dataclass
class TreeQuantilePrediction:
    point: np.ndarray
    lower: np.ndarray
    upper: np.ndarray


def fit_random_forest(x: np.ndarray, y: np.ndarray) -> RandomForestRegressor:
    model = RandomForestRegressor(
        n_estimators=500,
        min_samples_leaf=2,
        max_features=0.7,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    )
    model.fit(x, y)
    return model


def predict_with_quantiles(model: RandomForestRegressor, x: np.ndarray) -> TreeQuantilePrediction:
    tree_predictions = np.stack([tree.predict(x) for tree in model.estimators_])
    point = tree_predictions.mean(axis=0)
    lower = np.quantile(tree_predictions, LOWER_QUANTILE, axis=0)
    upper = np.quantile(tree_predictions, UPPER_QUANTILE, axis=0)
    return TreeQuantilePrediction(point=point, lower=lower, upper=upper)


_HIST_GBM_PARAMS: dict[str, Any] = {
    "max_iter": 300,
    "learning_rate": 0.04,
    "max_leaf_nodes": 15,
    "l2_regularization": 1.0,
    "min_samples_leaf": 6,
    "random_state": RANDOM_SEED,
}


def fit_hist_gbm(x: np.ndarray, y: np.ndarray) -> tuple[Any, Any, Any]:
    point_m = HistGradientBoostingRegressor(loss="squared_error", **_HIST_GBM_PARAMS)
    lower_m = HistGradientBoostingRegressor(loss="quantile", quantile=LOWER_QUANTILE, **_HIST_GBM_PARAMS)
    upper_m = HistGradientBoostingRegressor(loss="quantile", quantile=UPPER_QUANTILE, **_HIST_GBM_PARAMS)
    point_m.fit(x, y)
    lower_m.fit(x, y)
    upper_m.fit(x, y)
    return point_m, lower_m, upper_m


def predict_with_quantiles_hist_gbm(
    models: tuple[Any, Any, Any], x: np.ndarray, train_y: np.ndarray
) -> TreeQuantilePrediction:
    point_m, lower_m, upper_m = models
    return TreeQuantilePrediction(
        point=clip_to_training(point_m.predict(x), train_y),
        lower=clip_to_training(lower_m.predict(x), train_y),
        upper=clip_to_training(upper_m.predict(x), train_y),
    )


def clip_to_training(values: np.ndarray, train_y: np.ndarray) -> np.ndarray:
    return np.clip(values, float(train_y.min()), float(train_y.max()))


def cross_validate(
    df: pd.DataFrame, folds: int, model_type: str = "random_forest"
) -> tuple[dict[str, Any], pd.DataFrame]:
    fold_indices = kfold_indices(len(df), folds, RANDOM_SEED)
    pred_log = np.zeros(len(df))
    lower_log = np.zeros(len(df))
    upper_log = np.zeros(len(df))

    for test_idx in fold_indices:
        train_mask = np.ones(len(df), dtype=bool)
        train_mask[test_idx] = False
        train = df.iloc[train_mask].copy()
        test = df.iloc[test_idx].copy()

        prep = fit_preprocessor(train)
        x_train = transform(train, prep)
        x_test = transform(test, prep)
        y_train = train["target_log"].to_numpy()

        if model_type == "hist_gradient_boosting":
            models = fit_hist_gbm(x_train, y_train)
            prediction = predict_with_quantiles_hist_gbm(models, x_test, y_train)
            pred_log[test_idx] = prediction.point
            lower_log[test_idx] = prediction.lower
            upper_log[test_idx] = prediction.upper
        else:
            model = fit_random_forest(x_train, y_train)
            prediction = predict_with_quantiles(model, x_test)
            pred_log[test_idx] = clip_to_training(prediction.point, y_train)
            lower_log[test_idx] = clip_to_training(prediction.lower, y_train)
            upper_log[test_idx] = clip_to_training(prediction.upper, y_train)

    actual = df[TARGET].to_numpy()
    predicted = np.exp(pred_log)
    lower = np.exp(lower_log)
    upper = np.exp(upper_log)

    coverage = float(np.mean((actual >= lower) & (actual <= upper)))
    avg_interval = float(np.mean(upper - lower))

    metrics = {
        "rows": int(len(df)),
        "folds": int(folds),
        "model": f"{model_type}_quantile_intervals",
        "lower_quantile": LOWER_QUANTILE,
        "upper_quantile": UPPER_QUANTILE,
        "target_median": round(float(np.median(actual)), 2),
        "target_mean": round(float(actual.mean()), 2),
        "point_metrics": dollar_metrics(actual, predicted) | log_metrics(df["target_log"].to_numpy(), pred_log),
        "interval_coverage": round(coverage, 4),
        "avg_interval_dollars": round(avg_interval, 2),
        "median_interval_dollars": round(float(np.median(upper - lower)), 2),
    }

    predictions = df[["estimate_number", "date", "customer_name", TARGET]].copy()
    predictions["predicted_total"] = predicted.round(2)
    predictions["interval_low"] = lower.round(2)
    predictions["interval_high"] = upper.round(2)
    predictions["absolute_error"] = np.abs(predicted - actual).round(2)
    predictions["pct_error"] = (predictions["absolute_error"] / np.maximum(actual, 1.0)).round(4)
    predictions["in_interval"] = ((actual >= lower) & (actual <= upper))
    return metrics, predictions.sort_values("absolute_error", ascending=False)


def train_final_model(df: pd.DataFrame, model_type: str = "random_forest") -> tuple[Preprocessor, Any]:
    prep = fit_preprocessor(df)
    x = transform(df, prep)
    y = df["target_log"].to_numpy()
    if model_type == "hist_gradient_boosting":
        return prep, fit_hist_gbm(x, y)
    return prep, fit_random_forest(x, y)


def write_model_bundle(
    path: Path,
    prep: Preprocessor,
    model: Any,
    train_y: np.ndarray,
    model_type: str = "random_forest",
) -> None:
    preprocessor_meta = {
        "numeric_medians": prep.numeric_medians,
        "categorical_levels": prep.categorical_levels,
        "boolean_columns": prep.boolean_columns,
        "feature_names": prep.feature_names,
        "numeric_columns": NUMERIC_COLUMNS,
        "categorical_columns": CATEGORICAL_COLUMNS,
        "text_columns": TEXT_COLUMNS,
        "text_keywords": TEXT_KEYWORDS,
        "derived_scope_features": DERIVED_SCOPE_FEATURES,
        "model_scope_features": MODEL_SCOPE_FEATURES,
    }
    if model_type == "hist_gradient_boosting":
        point_m, lower_m, upper_m = model
        model_payload: dict[str, Any] = {
            "point_model": point_m,
            "lower_model": lower_m,
            "upper_model": upper_m,
        }
    else:
        model_payload = {"model": model}
    bundle = {
        "kind": f"{model_type}_log_price_with_intervals",
        "model_type": model_type,
        "target": TARGET,
        "lower_quantile": LOWER_QUANTILE,
        "upper_quantile": UPPER_QUANTILE,
        "preprocessor": preprocessor_meta,
        **model_payload,
        "train_y_min": float(train_y.min()),
        "train_y_max": float(train_y.max()),
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as f:
        pickle.dump(bundle, f)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--metrics", type=Path, default=DEFAULT_METRICS)
    parser.add_argument("--predictions", type=Path, default=DEFAULT_PREDICTIONS)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--folds", type=int, default=5)
    parser.add_argument(
        "--model-type",
        choices=["random_forest", "hist_gradient_boosting"],
        default="random_forest",
    )
    args = parser.parse_args()

    df = load_data(args.input)
    args.metrics.parent.mkdir(parents=True, exist_ok=True)

    results: dict[str, Any] = {
        "input_path": str(args.input),
        "rows": int(len(df)),
        "segments": {},
    }
    prediction_frames: list[pd.DataFrame] = []

    model_type: str = args.model_type

    for segment in ["all", "interior_only", "exterior_only"]:
        segment_df = row_filter(df, segment).reset_index(drop=True)
        if len(segment_df) < args.folds * 2:
            continue
        metrics, predictions = cross_validate(segment_df, args.folds, model_type)
        results["segments"][segment] = metrics
        predictions.insert(0, "segment", segment)
        prediction_frames.append(predictions)

    all_df = row_filter(df, "all").reset_index(drop=True)
    prep, final_model = train_final_model(all_df, model_type)
    write_model_bundle(args.model, prep, final_model, all_df["target_log"].to_numpy(), model_type)

    results["final_model"] = {
        "rows": int(len(all_df)),
        "feature_count": int(len(prep.feature_names)),
        "target": TARGET,
        "target_transform": "log",
        "model_type": model_type,
        "model": (
            "RandomForestRegressor(n_estimators=500, min_samples_leaf=2, max_features=0.7)"
            if model_type == "random_forest"
            else "HistGradientBoostingRegressor(max_iter=300, learning_rate=0.04, max_leaf_nodes=15)"
        ),
        "interval_method": "quantiles across per-tree predictions",
        "scope_feature_summary": build_summary(all_df),
        "excluded_leakage_columns": LEAKAGE_COLUMNS,
    }

    args.metrics.write_text(json.dumps(results, indent=2))
    pd.concat(prediction_frames, ignore_index=True).to_csv(args.predictions, index=False)

    print(json.dumps(results, indent=2))
    print(f"\nwrote {args.metrics}")
    print(f"wrote {args.predictions}")
    print(f"wrote {args.model}")


if __name__ == "__main__":
    main()
