"""Apply subagent audit decisions to produce a cleaned training table.

Inputs:
- outputs/estimates.csv         (clean rows from extraction)
- outputs/review_queue.csv      (rows quarantined during extraction)
- outputs/subagent_audits/review_findings_combined.csv (per-row decisions)
- outputs/subagent_audits/audit_summary.json (drop / bad-label suspects)

Output:
- outputs/estimates_cleaned.csv (training-ready: recoveries merged in, bad-label
  suspects removed)

Decisions applied:
- recoverable_clean rows from review queue are appended with corrected
  original_total / final_total / customer_name / date (when given).
- bad-label suspects identified by the worst-prediction audit are removed.
- the original review queue keep_review and drop rows are not added.
"""

from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Iterable

import pandas as pd


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ESTIMATES = ROOT / "outputs" / "estimates.csv"
DEFAULT_REVIEW = ROOT / "outputs" / "review_queue.csv"
DEFAULT_FINDINGS = ROOT / "outputs" / "subagent_audits" / "review_findings_combined.csv"
DEFAULT_AUDIT_SUMMARY = ROOT / "outputs" / "subagent_audits" / "audit_summary.json"
DEFAULT_OUTPUT = ROOT / "outputs" / "estimates_cleaned.csv"
DEFAULT_REPORT = ROOT / "outputs" / "estimates_cleaned_report.json"


def normalize_estimate_number(value) -> str:
    if value is None:
        return ""
    return str(value).strip().lstrip("0") or "0"


def load_findings(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()
    df = pd.read_csv(path)
    df["estimate_number_norm"] = df["estimate_number"].map(normalize_estimate_number)
    return df


def load_audit_summary(path: Path) -> dict:
    if not path.exists():
        return {}
    return json.loads(path.read_text())


def to_norm_set(values: Iterable) -> set[str]:
    return {normalize_estimate_number(v) for v in values if v is not None and str(v).strip() != ""}


def apply_corrections(row: pd.Series, finding: pd.Series) -> pd.Series:
    out = row.copy()
    if pd.notna(finding.get("corrected_original_total")):
        out["original_total"] = float(finding["corrected_original_total"])
    if pd.notna(finding.get("corrected_final_total")):
        out["final_total"] = float(finding["corrected_final_total"])
    if isinstance(finding.get("corrected_customer_name"), str) and finding["corrected_customer_name"].strip():
        out["customer_name"] = finding["corrected_customer_name"].strip()
    if isinstance(finding.get("corrected_date"), str) and finding["corrected_date"].strip():
        out["date"] = finding["corrected_date"].strip()
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--estimates", type=Path, default=DEFAULT_ESTIMATES)
    parser.add_argument("--review", type=Path, default=DEFAULT_REVIEW)
    parser.add_argument("--findings", type=Path, default=DEFAULT_FINDINGS)
    parser.add_argument("--audit-summary", type=Path, default=DEFAULT_AUDIT_SUMMARY)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    args = parser.parse_args()

    estimates = pd.read_csv(args.estimates)
    review = pd.read_csv(args.review)
    findings = load_findings(args.findings)
    summary = load_audit_summary(args.audit_summary)

    estimates["estimate_number_norm"] = estimates["estimate_number"].map(normalize_estimate_number)
    review["estimate_number_norm"] = review["estimate_number"].map(normalize_estimate_number)

    bad_label_set = to_norm_set(
        summary.get("worst_predictions", {}).get("exclude_recommended_estimate_numbers", [])
    )

    recoverable_findings = (
        findings[findings["decision"] == "recoverable_clean"] if not findings.empty else pd.DataFrame()
    )
    recoverable_set = (
        to_norm_set(recoverable_findings["estimate_number"].tolist())
        if not recoverable_findings.empty
        else set()
    )

    cleaned = estimates[~estimates["estimate_number_norm"].isin(bad_label_set)].copy()
    removed_bad_labels = estimates[estimates["estimate_number_norm"].isin(bad_label_set)].copy()

    recovered_rows = []
    skipped_recoveries = []
    for _, finding in recoverable_findings.iterrows():
        norm = finding["estimate_number_norm"]
        match = review[review["estimate_number_norm"] == norm]
        if match.empty:
            skipped_recoveries.append({"estimate_number": norm, "reason": "no_review_row"})
            continue
        if pd.isna(finding.get("corrected_original_total")):
            skipped_recoveries.append({"estimate_number": norm, "reason": "no_corrected_total"})
            continue
        row = match.iloc[0]
        corrected = apply_corrections(row, finding)
        recovered_rows.append(corrected)

    if recovered_rows:
        recovered_df = pd.DataFrame(recovered_rows)
        recovered_df["estimate_number_norm"] = recovered_df["estimate_number"].map(normalize_estimate_number)
        cleaned = pd.concat([cleaned, recovered_df], ignore_index=True)

    cleaned = cleaned.drop_duplicates(subset=["estimate_number_norm"], keep="first")
    cleaned = cleaned.drop(columns=["estimate_number_norm"])

    args.output.parent.mkdir(parents=True, exist_ok=True)
    cleaned.to_csv(args.output, index=False, quoting=csv.QUOTE_MINIMAL)

    report = {
        "input_estimates_rows": int(len(estimates)),
        "input_review_rows": int(len(review)),
        "bad_label_dropped": int(len(removed_bad_labels)),
        "bad_label_dropped_estimate_numbers": removed_bad_labels["estimate_number"].astype(str).tolist(),
        "recoverable_in_findings": int(len(recoverable_findings)),
        "recoverable_applied": int(len(recovered_rows)),
        "recoverable_skipped": skipped_recoveries,
        "output_rows": int(len(cleaned)),
    }
    args.report.write_text(json.dumps(report, indent=2))

    print(json.dumps(report, indent=2))
    print(f"\nwrote {args.output}")
    print(f"wrote {args.report}")


if __name__ == "__main__":
    main()
