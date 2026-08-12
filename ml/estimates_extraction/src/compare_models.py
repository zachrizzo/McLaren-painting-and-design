"""Compare alternative price models against the ridge baseline.

This is an experiment runner, not the production model writer. It uses the same
clean estimate table and 5-fold split as train_baseline.py, then writes metrics
for several small-data-friendly model families.
"""

from __future__ import annotations

import argparse
import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.ensemble import ExtraTreesRegressor, HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge as SklearnRidge
from sklearn.preprocessing import StandardScaler

from src.train_baseline import (
    RANDOM_SEED,
    TARGET,
    cross_validate as baseline_cross_validate,
    dollar_metrics,
    fit_preprocessor,
    kfold_indices,
    load_data,
    log_metrics,
    row_filter,
    transform,
)


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "outputs" / "estimates_cleaned.csv"
DEFAULT_METRICS = ROOT / "outputs" / "model_comparison_metrics.json"
DEFAULT_PREDICTIONS = ROOT / "outputs" / "model_comparison_predictions.csv"


@dataclass(frozen=True)
class Candidate:
    name: str
    kind: str
    params: dict[str, Any]


def text_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and math.isnan(value):
        return ""
    return str(value)


def model_text(row: pd.Series) -> str:
    return " ".join(
        [
            text_value(row.get("scope_of_work_raw")),
            text_value(row.get("color_notes_raw")),
            text_value(row.get("room_dimensions_raw")),
        ]
    ).lower()


def clip_log_predictions(values: np.ndarray, train_y: np.ndarray) -> np.ndarray:
    return np.clip(values, float(train_y.min()), float(train_y.max()))


def numeric_features(train: pd.DataFrame, test: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    prep = fit_preprocessor(train)
    return transform(train, prep), transform(test, prep)


def fit_predict_numeric(candidate: Candidate, train: pd.DataFrame, test: pd.DataFrame) -> np.ndarray:
    x_train, x_test = numeric_features(train, test)
    y_train = train["target_log"].to_numpy()

    if candidate.kind == "extra_trees":
        model = ExtraTreesRegressor(
            n_estimators=500,
            random_state=RANDOM_SEED,
            n_jobs=-1,
            **candidate.params,
        )
    elif candidate.kind == "random_forest":
        model = RandomForestRegressor(
            n_estimators=500,
            random_state=RANDOM_SEED,
            n_jobs=-1,
            **candidate.params,
        )
    elif candidate.kind == "hist_gradient_boosting":
        model = HistGradientBoostingRegressor(
            random_state=RANDOM_SEED,
            **candidate.params,
        )
    else:
        raise ValueError(f"unsupported numeric candidate: {candidate.kind}")

    model.fit(x_train, y_train)
    return clip_log_predictions(model.predict(x_test), y_train)


def fit_predict_tfidf_ridge(candidate: Candidate, train: pd.DataFrame, test: pd.DataFrame) -> np.ndarray:
    x_train, x_test = numeric_features(train, test)
    y_train = train["target_log"].to_numpy()

    scaler = StandardScaler()
    x_train_scaled = scaler.fit_transform(x_train)
    x_test_scaled = scaler.transform(x_test)

    vectorizer = TfidfVectorizer(
        max_features=candidate.params["max_features"],
        min_df=candidate.params["min_df"],
        ngram_range=tuple(candidate.params["ngram_range"]),
        stop_words="english",
        sublinear_tf=True,
    )
    train_text = train.apply(model_text, axis=1)
    test_text = test.apply(model_text, axis=1)
    train_tfidf = vectorizer.fit_transform(train_text)
    test_tfidf = vectorizer.transform(test_text)

    train_matrix = sparse.hstack([sparse.csr_matrix(x_train_scaled), train_tfidf], format="csr")
    test_matrix = sparse.hstack([sparse.csr_matrix(x_test_scaled), test_tfidf], format="csr")

    model = SklearnRidge(alpha=candidate.params["alpha"])
    model.fit(train_matrix, y_train)
    return clip_log_predictions(model.predict(test_matrix), y_train)


def cross_validate_candidate(
    df: pd.DataFrame,
    candidate: Candidate,
    folds: int,
) -> tuple[dict[str, Any], pd.DataFrame]:
    fold_indices = kfold_indices(len(df), folds, RANDOM_SEED)
    pred_log = np.zeros(len(df))

    for test_idx in fold_indices:
        train_mask = np.ones(len(df), dtype=bool)
        train_mask[test_idx] = False
        train = df.iloc[train_mask].copy()
        test = df.iloc[test_idx].copy()

        if candidate.kind == "tfidf_ridge":
            pred_log[test_idx] = fit_predict_tfidf_ridge(candidate, train, test)
        else:
            pred_log[test_idx] = fit_predict_numeric(candidate, train, test)

    actual = df[TARGET].to_numpy()
    predicted = np.exp(pred_log)
    metrics = dollar_metrics(actual, predicted) | log_metrics(df["target_log"].to_numpy(), pred_log)
    payload = {
        "name": candidate.name,
        "kind": candidate.kind,
        "params": candidate.params,
        "rows": int(len(df)),
        "folds": int(folds),
        "metrics": metrics,
    }

    predictions = df[["estimate_number", "date", "customer_name", TARGET]].copy()
    predictions["model"] = candidate.name
    predictions["predicted_total"] = predicted.round(2)
    predictions["absolute_error"] = np.abs(predicted - actual).round(2)
    predictions["pct_error"] = (predictions["absolute_error"] / np.maximum(actual, 1.0)).round(4)
    return payload, predictions.sort_values("absolute_error", ascending=False)


def candidates() -> list[Candidate]:
    return [
        Candidate(
            name="tfidf_ridge_a30",
            kind="tfidf_ridge",
            params={"alpha": 30.0, "max_features": 500, "min_df": 2, "ngram_range": (1, 2)},
        ),
        Candidate(
            name="tfidf_ridge_a100",
            kind="tfidf_ridge",
            params={"alpha": 100.0, "max_features": 500, "min_df": 2, "ngram_range": (1, 2)},
        ),
        Candidate(
            name="tfidf_ridge_a300",
            kind="tfidf_ridge",
            params={"alpha": 300.0, "max_features": 500, "min_df": 2, "ngram_range": (1, 2)},
        ),
        Candidate(
            name="extra_trees_leaf2",
            kind="extra_trees",
            params={"min_samples_leaf": 2, "max_features": 0.7},
        ),
        Candidate(
            name="extra_trees_leaf5",
            kind="extra_trees",
            params={"min_samples_leaf": 5, "max_features": 0.7},
        ),
        Candidate(
            name="random_forest_leaf2",
            kind="random_forest",
            params={"min_samples_leaf": 2, "max_features": 0.7},
        ),
        Candidate(
            name="random_forest_leaf5",
            kind="random_forest",
            params={"min_samples_leaf": 5, "max_features": 0.7},
        ),
        Candidate(
            name="hist_gbdt_small",
            kind="hist_gradient_boosting",
            params={
                "max_iter": 200,
                "learning_rate": 0.04,
                "max_leaf_nodes": 7,
                "l2_regularization": 1.0,
                "min_samples_leaf": 8,
            },
        ),
        Candidate(
            name="hist_gbdt_medium",
            kind="hist_gradient_boosting",
            params={
                "max_iter": 250,
                "learning_rate": 0.04,
                "max_leaf_nodes": 15,
                "l2_regularization": 1.0,
                "min_samples_leaf": 6,
            },
        ),
    ]


def summarize_best(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "by_mae": min(rows, key=lambda r: r["metrics"]["mae"])["name"],
        "by_median_ae": min(rows, key=lambda r: r["metrics"]["median_ae"])["name"],
        "by_within_30pct": max(rows, key=lambda r: r["metrics"]["within_30pct"])["name"],
        "by_r2": max(rows, key=lambda r: r["metrics"]["r2"])["name"],
    }


def run_segment(df: pd.DataFrame, segment: str, folds: int) -> tuple[list[dict[str, Any]], list[pd.DataFrame]]:
    segment_df = row_filter(df, segment).reset_index(drop=True)
    rows: list[dict[str, Any]] = []
    predictions: list[pd.DataFrame] = []

    baseline_metrics, baseline_predictions = baseline_cross_validate(segment_df, folds, alpha=50.0)
    rows.append(
        {
            "name": "current_ridge",
            "kind": "custom_ridge",
            "params": {"alpha": 50.0},
            "rows": int(len(segment_df)),
            "folds": int(folds),
            "metrics": baseline_metrics["model"],
        }
    )
    baseline_predictions["model"] = "current_ridge"
    predictions.append(baseline_predictions)

    for candidate in candidates():
        metrics, pred = cross_validate_candidate(segment_df, candidate, folds)
        rows.append(metrics)
        predictions.append(pred)

    return rows, predictions


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--metrics", type=Path, default=DEFAULT_METRICS)
    parser.add_argument("--predictions", type=Path, default=DEFAULT_PREDICTIONS)
    parser.add_argument("--folds", type=int, default=5)
    args = parser.parse_args()

    df = load_data(args.input)
    results: dict[str, Any] = {
        "target": TARGET,
        "target_transform": "log",
        "note": "Candidate selection is based on the same CV run, not nested CV.",
        "segments": {},
    }
    prediction_frames: list[pd.DataFrame] = []

    for segment in ["all", "interior_only", "exterior_only"]:
        rows, predictions = run_segment(df, segment, args.folds)
        rows_sorted = sorted(rows, key=lambda r: r["metrics"]["mae"])
        results["segments"][segment] = {
            "best": summarize_best(rows),
            "models": rows_sorted,
        }
        for pred in predictions:
            pred.insert(0, "segment", segment)
            prediction_frames.append(pred)

    args.metrics.parent.mkdir(parents=True, exist_ok=True)
    args.metrics.write_text(json.dumps(results, indent=2))
    pd.concat(prediction_frames, ignore_index=True).to_csv(args.predictions, index=False)

    print(json.dumps(results, indent=2))
    print(f"\nwrote {args.metrics}")
    print(f"wrote {args.predictions}")


if __name__ == "__main__":
    main()
