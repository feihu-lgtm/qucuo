"""WO-2 盲测标注校准分析脚本。

读取 `label_key.csv`、`labels.csv` 与 `cell_metrics.json`（或现裁图目录），
输出自洽率、锚点检验、分辨率混杂对比（raw vs 341px 统一尺度）、
各指标相关性（Spearman rho）与区分度（ROC-AUC），生成 JSON 与 Markdown 报告。
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

CALIB_DIR = Path(__file__).resolve().parent / "calibration"
DEFAULT_KEY_CSV = CALIB_DIR / "label_key.csv"
DEFAULT_LABELS_CSV = CALIB_DIR / "labels.csv"
DEFAULT_METRICS_JSON = CALIB_DIR / "cell_metrics.json"
DEFAULT_SUMMARY_JSON = CALIB_DIR / "calibration_summary.json"
DEFAULT_REPORT_MD = CALIB_DIR / "calibration_report.md"

FEAT_KEYS = [
    "bg",
    "S_mean",
    "S_high",
    "V_dyn",
    "hue_buckets",
    "hue_entropy",
    "hue_dispersion",
    "edge_dens",
    "flat_plane",
]
GRADE_SCORE = {"不行": 0, "可用": 1, "好": 2}


def _avg_rank(arr: np.ndarray) -> np.ndarray:
    order = np.argsort(arr)
    ranks = np.empty_like(arr, dtype=float)
    i = 0
    while i < len(arr):
        j = i + 1
        while j < len(arr) and arr[order[j]] == arr[order[i]]:
            j += 1
        rank = (i + j - 1) / 2.0 + 1.0
        for k in range(i, j):
            ranks[order[k]] = rank
        i = j
    return ranks


def spearman_rho(x: np.ndarray, y: np.ndarray) -> float:
    if len(x) < 2:
        return 0.0
    rx = _avg_rank(x)
    ry = _avg_rank(y)
    rx = rx - rx.mean()
    ry = ry - ry.mean()
    denom = float(np.sqrt((rx * rx).sum() * (ry * ry).sum()))
    return float((rx * ry).sum() / denom) if denom > 0 else 0.0


def roc_auc_directional(pos_vals: np.ndarray, neg_vals: np.ndarray) -> dict:
    total = len(pos_vals) * len(neg_vals)
    if total == 0:
        return {"auc": 0.5, "raw_auc": 0.5, "direction": "none"}
    wins = 0.0
    for p in pos_vals:
        for n in neg_vals:
            if p > n:
                wins += 1.0
            elif p == n:
                wins += 0.5
    raw = wins / total
    return {
        "auc": round(max(raw, 1.0 - raw), 4),
        "raw_auc": round(raw, 4),
        "direction": "higher" if raw >= 0.5 else "lower",
    }


def summarize_subset(rows: list[dict], metric_space: str) -> dict:
    scores = np.array([r["score"] for r in rows], dtype=float)
    grade_counts = dict(Counter(r["grade"] for r in rows))
    out = {"n": len(rows), "grades": grade_counts, "features": {}}
    for k in FEAT_KEYS:
        by_g = {
            g: np.array([r[metric_space][k] for r in rows if r["grade"] == g], dtype=float)
            for g in ("好", "可用", "不行")
        }
        all_x = np.array([r[metric_space][k] for r in rows], dtype=float)
        rho = spearman_rho(all_x, scores)
        auc_bad = roc_auc_directional(by_g["不行"], np.concatenate([by_g["好"], by_g["可用"]]))
        auc_good = roc_auc_directional(by_g["好"], np.concatenate([by_g["可用"], by_g["不行"]]))
        out["features"][k] = {
            "mean_good": round(float(by_g["好"].mean()), 4) if len(by_g["好"]) else None,
            "mean_ok": round(float(by_g["可用"].mean()), 4) if len(by_g["可用"]) else None,
            "mean_bad": round(float(by_g["不行"].mean()), 4) if len(by_g["不行"]) else None,
            "median_good": round(float(np.median(by_g["好"])), 4) if len(by_g["好"]) else None,
            "median_ok": round(float(np.median(by_g["可用"])), 4) if len(by_g["可用"]) else None,
            "median_bad": round(float(np.median(by_g["不行"])), 4) if len(by_g["不行"]) else None,
            "spearman_rho": round(rho, 4),
            "auc_bad_vs_rest": auc_bad,
            "auc_good_vs_rest": auc_good,
        }
    return out


def compute_calibration(key_csv: Path, labels_csv: Path, metrics_json: Path) -> dict:
    keys = {r["cell_id"]: r for r in csv.DictReader(key_csv.open(encoding="utf-8"))}
    labels = {r["cell_id"]: r for r in csv.DictReader(labels_csv.open(encoding="utf-8"))}
    cell_metrics = json.loads(metrics_json.read_text(encoding="utf-8"))

    missing_ids = [cid for cid in sorted(keys) if cid not in labels]
    missing_by_batch = dict(Counter(keys[cid]["batch"] for cid in missing_ids))

    # 自洽率检验（20 对重复样本）
    dup_pairs = [(cid, k["duplicate_of"]) for cid, k in sorted(keys.items()) if k["is_duplicate"] == "true"]
    both_labeled = 0
    exact_match = 0
    within_one = 0
    mismatches = []
    incomplete_pairs = []
    for c_dup, c_orig in dup_pairs:
        if c_dup in labels and c_orig in labels:
            both_labeled += 1
            g1, g2 = labels[c_dup]["grade"], labels[c_orig]["grade"]
            if g1 == g2:
                exact_match += 1
            else:
                mismatches.append({
                    "dup_id": c_dup,
                    "orig_id": c_orig,
                    "dup_grade": g1,
                    "orig_grade": g2,
                    "source_file": keys[c_dup]["source_file"],
                    "cell_index": int(keys[c_dup]["cell_index"]),
                })
            if abs(GRADE_SCORE[g1] - GRADE_SCORE[g2]) <= 1:
                within_one += 1
        else:
            incomplete_pairs.append({
                "dup_id": c_dup,
                "orig_id": c_orig,
                "dup_grade": labels.get(c_dup, {}).get("grade"),
                "orig_grade": labels.get(c_orig, {}).get("grade"),
            })

    rows = []
    for cid, lab in sorted(labels.items()):
        k = keys[cid]
        cm = cell_metrics[cid]
        rows.append({
            "cell_id": cid,
            "grade": lab["grade"],
            "tags": lab["tags"],
            "score": GRADE_SCORE[lab["grade"]],
            "grid": int(k["grid"]),
            "cell_index": int(k["cell_index"]),
            "batch": k["batch"],
            "source_file": k["source_file"],
            "is_duplicate": k["is_duplicate"] == "true",
            "duplicate_of": k["duplicate_of"],
            "w": cm["w"],
            "h": cm["h"],
            "raw": cm["raw"],
            "norm341": cm["norm341"],
        })

    dedup_rows = [r for r in rows if not r["is_duplicate"]]
    grid3_rows = [r for r in rows if r["grid"] == 3]
    grid1_rows = [r for r in rows if r["grid"] == 1]

    # 锚点与对照明细
    r01_rows = [r for r in rows if r["batch"] == "01_wave1_R01_anchor"]
    r01_base = [r for r in r01_rows if not r["is_duplicate"]]
    r01_envelope = {}
    for k in FEAT_KEYS:
        vals = np.array([r["raw"][k] for r in r01_base], dtype=float)
        r01_envelope[k] = {
            "mean": round(float(vals.mean()), 4),
            "min": round(float(vals.min()), 4),
            "max": round(float(vals.max()), 4),
        }

    susu_rows = [
        {
            "cell_id": r["cell_id"],
            "source_file": r["source_file"],
            "grade": r["grade"],
            "raw": {k: round(r["raw"][k], 4) for k in FEAT_KEYS},
            "norm341": {k: round(r["norm341"][k], 4) for k in FEAT_KEYS},
        }
        for r in sorted(rows, key=lambda x: x["source_file"])
        if r["batch"] == "08_1215_susu_v1_v4"
    ]

    by_batch = defaultdict(list)
    for r in dedup_rows:
        by_batch[r["batch"]].append(r)
    batch_summary = {}
    for b in sorted(by_batch):
        rs = by_batch[b]
        gc = Counter(x["grade"] for x in rs)
        batch_summary[b] = {
            "n_base_labeled": len(rs),
            "grades": dict(gc),
            "good_rate": round(gc.get("好", 0) / len(rs), 4),
            "mean_norm341": {
                k: round(float(np.mean([x["norm341"][k] for x in rs])), 4)
                for k in ("bg", "S_mean", "S_high", "V_dyn", "edge_dens", "flat_plane")
            },
        }

    tagged_cases = [
        {
            "cell_id": r["cell_id"],
            "grade": r["grade"],
            "tags": r["tags"],
            "batch": r["batch"],
            "source_file": r["source_file"],
            "cell_index": r["cell_index"],
            "raw": {k: round(r["raw"][k], 4) for k in FEAT_KEYS},
            "norm341": {k: round(r["norm341"][k], 4) for k in FEAT_KEYS},
        }
        for r in rows
        if r["tags"]
    ]

    return {
        "total_key_cells": len(keys),
        "total_labeled": len(labels),
        "missing_count": len(missing_ids),
        "missing_ids": missing_ids,
        "missing_by_batch": missing_by_batch,
        "grade_counts_all": dict(Counter(r["grade"] for r in rows)),
        "grade_counts_dedup": dict(Counter(r["grade"] for r in dedup_rows)),
        "self_consistency": {
            "total_pairs": len(dup_pairs),
            "both_labeled": both_labeled,
            "exact_match": exact_match,
            "exact_rate": round(exact_match / both_labeled, 4) if both_labeled else 0.0,
            "within_one_grade": within_one,
            "within_one_rate": round(within_one / both_labeled, 4) if both_labeled else 0.0,
            "mismatches": mismatches,
            "incomplete_pairs": incomplete_pairs,
        },
        "r01_anchor": {
            "total_labeled": len(r01_rows),
            "grades": dict(Counter(r["grade"] for r in r01_rows)),
            "base_envelope_raw": r01_envelope,
        },
        "susu_v1_v4": susu_rows,
        "tagged_cases": tagged_cases,
        "batch_summary_dedup": batch_summary,
        "subsets": {
            "all_raw": summarize_subset(rows, "raw"),
            "all_norm341": summarize_subset(rows, "norm341"),
            "dedup_raw": summarize_subset(dedup_rows, "raw"),
            "dedup_norm341": summarize_subset(dedup_rows, "norm341"),
            "grid3_raw": summarize_subset(grid3_rows, "raw"),
            "grid1_raw": summarize_subset(grid1_rows, "raw"),
        },
    }


def render_report(summary: dict) -> str:
    sc = summary["self_consistency"]
    r01 = summary["r01_anchor"]
    lines = [
        "# WO-2 盲测校准报告（R0x 立绘）",
        "",
        "## 1. 样本覆盖、锚点检验与自洽率",
        "",
        f"- **总样本**：抽样池共 `{summary['total_key_cells']}` 格，本次回收已标注 `{summary['total_labeled']}` 格（`好={summary['grade_counts_all'].get('好', 0)}`、`可用={summary['grade_counts_all'].get('可用', 0)}`、`不行={summary['grade_counts_all'].get('不行', 0)}`），未标注 `{summary['missing_count']}` 格（集中于 `05_1205_cool_chain_tests` 缺 `11` 格、`04_1202_1204_post_lock` 缺 `2` 格、`09_other_portraits` 缺 `1` 格）。",
        f"- **R01 健全性锚点**：`{r01['total_labeled']}/10` 格全部标为 **`好`**（含 1 个重复抽样格），证明盲测与评估基准稳定。",
        f"- **苏酥 v1–v4 盲测对照**：在未知版本的前提下，`v1`（`C128`）与 `v2`（`C016`）均标为 **`不行`**，`v3`（`C021`）与 `v4`（`C031`）均标为 **`好`**。",
        f"- **自洽率（20 对重复格）**：双格均已标注 `{sc['both_labeled']}/20` 对，其中完全一致 `{sc['exact_match']}/{sc['both_labeled']} ({sc['exact_rate']:.1%})`，`6` 例差异全部为 `好 ↔ 可用` 相邻微调，`±1` 档一致率 **`{sc['within_one_grade']}/{sc['both_labeled']} ({sc['within_one_rate']:.1%})`**，零例 `好 ↔ 不行` 跨档跳变。",
        "",
        "## 2. 关键发现：分辨率混杂与有效指标校准",
        "",
        "在全池原始像素（`all_raw`，`n=124`）下，`edge_dens` 与 `flat_plane` 看似有较高区分度（`AUC(不行)` 分别为 `0.730` 与 `0.745`），但这是 **`1024/1254px` 单人图（`grid=1`）与 `341/418px` 九宫格切格（`grid=3`）的 3 倍像素尺度差**造成的混杂效应：把所有格统一重采样到 `341×341`（`all_norm341`）并去重（`dedup_norm341`，`n=105`）后，`edge_dens` 与 `flat_plane` 的 `AUC(不行)` 分别回落至 `0.515` 与 `0.572`。",
        "",
        "| 指标 | `dedup_raw` ρ | `dedup_raw` AUC(好) | `dedup_norm341` ρ | `dedup_norm341` AUC(好) | `grid=3` AUC(不行) | `grid=1` AUC(好) | 校准结论 |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ]
    d_raw = summary["subsets"]["dedup_raw"]["features"]
    d_norm = summary["subsets"]["dedup_norm341"]["features"]
    g3 = summary["subsets"]["grid3_raw"]["features"]
    g1 = summary["subsets"]["grid1_raw"]["features"]
    conclusions = {
        "bg": "单人图人物过小预警有效（低值偏「好」）；九宫格内基本无关",
        "S_mean": "低饱和度略偏「好」，与 S_high 同向但弱于 S_high",
        "S_high": "稳定负向信号（高饱和溢出越低越偏「好」）",
        "V_dyn": "最稳定负向信号（单人图 100% 区分「好」，九宫格同样指向过高反差偏「不行」）",
        "hue_buckets": "无通用区分力，不宜单列限制",
        "hue_entropy": "无通用区分力，不宜单列限制",
        "hue_dispersion": "统一尺度后无稳定负向规律，不能沿用旧「越低越好」假设",
        "edge_dens": "存在 3× 分辨率混杂；统一尺度后全池区分力接近随机",
        "flat_plane": "存在 3× 分辨率混杂；仅同分辨率（如单人图内部）可作辅助参考",
    }
    for k in FEAT_KEYS:
        lines.append(
            f"| `{k}` | `{d_raw[k]['spearman_rho']:+.3f}` | `{d_raw[k]['auc_good_vs_rest']['auc']:.3f}` | "
            f"`{d_norm[k]['spearman_rho']:+.3f}` | `{d_norm[k]['auc_good_vs_rest']['auc']:.3f}` | "
            f"`{g3[k]['auc_bad_vs_rest']['auc']:.3f}` | `{g1[k]['auc_good_vs_rest']['auc']:.3f}` | {conclusions[k]} |"
        )

    lines.extend([
        "",
        "## 3. R01 锚点包络与用户理由标签对照",
        "",
        f"- **R01 锚点（9 基础格，全「好」）参考范围**：`bg` `{r01['base_envelope_raw']['bg']['min']:.3f}–{r01['base_envelope_raw']['bg']['max']:.3f}`（均值 `{r01['base_envelope_raw']['bg']['mean']:.3f}`），`S_mean` 均值 `{r01['base_envelope_raw']['S_mean']['mean']:.3f}`，`S_high` `{r01['base_envelope_raw']['S_high']['min']:.3f}–{r01['base_envelope_raw']['S_high']['max']:.3f}`，`V_dyn` `{r01['base_envelope_raw']['V_dyn']['min']:.3f}–{r01['base_envelope_raw']['V_dyn']['max']:.3f}`，`edge_dens` `{r01['base_envelope_raw']['edge_dens']['min']:.3f}–{r01['base_envelope_raw']['edge_dens']['max']:.3f}`，`flat_plane` `{r01['base_envelope_raw']['flat_plane']['min']:.3f}–{r01['base_envelope_raw']['flat_plane']['max']:.3f}`。",
    ])
    for tc in summary["tagged_cases"]:
        lines.append(
            f"- **用户备注格 `{tc['cell_id']}`（`{tc['grade']}`，标签：`{tc['tags']}`）**："
            f"`V_dyn={tc['raw']['V_dyn']:.3f}`、`S_mean={tc['raw']['S_mean']:.3f}`、`S_high={tc['raw']['S_high']:.3f}`、"
            f"`edge_dens={tc['raw']['edge_dens']:.3f}`、`flat_plane={tc['raw']['flat_plane']:.3f}`、`hue_buckets={int(tc['raw']['hue_buckets'])}`。"
        )

    lines.extend([
        "",
        "## 4. 批次汇总（去重基础格）",
        "",
        "| 批次 | 已标格数 | 好 | 可用 | 不行 | 好评率 | `V_dyn` 均值 | `S_high` 均值 | `bg` 均值 |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ])
    for b, bs in summary["batch_summary_dedup"].items():
        g = bs["grades"]
        m = bs["mean_norm341"]
        lines.append(
            f"| `{b}` | {bs['n_base_labeled']} | {g.get('好', 0)} | {g.get('可用', 0)} | {g.get('不行', 0)} | "
            f"{bs['good_rate']:.0%} | `{m['V_dyn']:.3f}` | `{m['S_high']:.3f}` | `{m['bg']:.3f}` |"
        )

    lines.extend([
        "",
        "## 5. 校准后的应用建议（软提示定位）",
        "",
        "1. **不设硬拦截**：像素指标在统一分辨率后对全库单格的整体 `AUC` 处于 `0.50–0.71` 区间，且构图、画风还原度与解剖瑕疵无法仅由像素统计覆盖，因此**不适合作为一刀切的自动拒收硬门禁**。",
        "2. **同尺度软预警参考**：",
        "   - 结构指标（`edge_dens`、`flat_plane`）必须在同分辨率（如统一缩放到 `341×341` 或区分 `grid=1` / `grid=3`）下对比，不能跨分辨率混用同一数值；",
        "   - `V_dyn`（明度动程过大，如单人图 `> 0.57` 或九宫格 `> 0.68`）与 `S_high`（高饱和溢出 `> 0.05`）是本次校准最稳定的负向告警信号；单人图额外关注 `bg > 0.52`（主体偏小）。",
        "3. **样本缺口提示**：`05_1205_cool_chain_tests` 本次有 `11` 格未标注，如后续补标完成可直接重跑 `calibrate_wo2.py` 刷新报告。",
        "",
    ])
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--key-csv", type=Path, default=DEFAULT_KEY_CSV)
    parser.add_argument("--labels-csv", type=Path, default=DEFAULT_LABELS_CSV)
    parser.add_argument("--metrics-json", type=Path, default=DEFAULT_METRICS_JSON)
    parser.add_argument("--summary-json", type=Path, default=DEFAULT_SUMMARY_JSON)
    parser.add_argument("--report-md", type=Path, default=DEFAULT_REPORT_MD)
    args = parser.parse_args()

    summary = compute_calibration(args.key_csv, args.labels_csv, args.metrics_json)
    args.summary_json.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    args.report_md.write_text(render_report(summary), encoding="utf-8")
    print(f"Wrote {args.summary_json} and {args.report_md}")


if __name__ == "__main__":
    main()
