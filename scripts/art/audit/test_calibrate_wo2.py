"""WO-2 盲测校准结果回归测试。"""
from __future__ import annotations

import json
from pathlib import Path

from calibrate_wo2 import (
    DEFAULT_KEY_CSV,
    DEFAULT_LABELS_CSV,
    DEFAULT_METRICS_JSON,
    DEFAULT_SUMMARY_JSON,
    compute_calibration,
)

CALIB_DIR = Path(__file__).resolve().parent / "calibration"


def test_calibration_matches_committed_summary():
    computed = compute_calibration(DEFAULT_KEY_CSV, DEFAULT_LABELS_CSV, DEFAULT_METRICS_JSON)
    committed = json.loads(DEFAULT_SUMMARY_JSON.read_text(encoding="utf-8"))
    assert computed == committed


def test_calibration_anchor_susu_and_consistency():
    summary = json.loads(DEFAULT_SUMMARY_JSON.read_text(encoding="utf-8"))
    assert summary["total_key_cells"] == 138
    assert summary["total_labeled"] == 124
    assert summary["missing_count"] == 14

    sc = summary["self_consistency"]
    assert sc["both_labeled"] == 18
    assert sc["exact_match"] == 12
    assert sc["within_one_grade"] == 18

    r01 = summary["r01_anchor"]
    assert r01["total_labeled"] == 10
    assert r01["grades"] == {"好": 10}

    susu_grades = {row["source_file"]: row["grade"] for row in summary["susu_v1_v4"]}
    assert susu_grades == {
        "20261215_苏酥_r0x_行商大姐.png": "不行",
        "20261215_苏酥_r0x_行商大姐_v2.png": "不行",
        "20261215_苏酥_r0x_行商大姐_v3.png": "好",
        "20261215_苏酥_r0x_行商大姐_v4.png": "好",
    }


def test_resolution_confounding_detected():
    summary = json.loads(DEFAULT_SUMMARY_JSON.read_text(encoding="utf-8"))
    raw_ed_auc = summary["subsets"]["all_raw"]["features"]["edge_dens"]["auc_bad_vs_rest"]["auc"]
    norm_ed_auc = summary["subsets"]["all_norm341"]["features"]["edge_dens"]["auc_bad_vs_rest"]["auc"]
    assert raw_ed_auc > 0.70
    assert norm_ed_auc < 0.56

    g1_vdyn_auc = summary["subsets"]["grid1_raw"]["features"]["V_dyn"]["auc_good_vs_rest"]["auc"]
    assert g1_vdyn_auc == 1.0
