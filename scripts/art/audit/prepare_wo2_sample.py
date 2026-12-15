"""WO-2 盲测抽样与单格裁切准备脚本。

从原分析全量索引与画廊原图中按工单规则分层抽样：
1. R01 整板（9 格）作为健全性锚点；
2. 苏酥 v1–v4（4 张单人图）全部入样；
3. 其余 7 个立绘批次（过滤仅限 #0c0b09 底立绘、正方形画布与非空格），每批按格分层随机抽 15 格；
4. 从已入样格中随机复制 20 格用于测量自洽率，全部打乱顺序并生成盲测编号 C001..Cnnn。

裁切图输出到仓库外本机目录（默认 /Users/sagev/Documents/速创画廊/趣措/_wo2_blind_cells），
仓库内仅写入 scripts/art/audit/calibration/label_key.csv。
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import random
import re
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

from r0x_metrics import BG, BG_TOL, metrics, split_cells

SEED_DEFAULT = 20261215
GALLERY_DIR_DEFAULT = Path("/Users/sagev/Documents/速创画廊/趣措")
OUT_IMG_DIR_DEFAULT = GALLERY_DIR_DEFAULT / "_wo2_blind_cells"
REPO_ROOT = Path(__file__).resolve().parents[3]
LEGACY_METRICS_PATH = REPO_ROOT / "scripts" / "art" / "audit" / "legacy" / "r0x_full_metrics.json"
KEY_CSV_PATH = REPO_ROOT / "scripts" / "art" / "audit" / "calibration" / "label_key.csv"

R01_FILE = "qucuo-R01-1999-20261127-041255.png"
SUSU_BATCH = "08_1215_susu_v1_v4"
TARGET_BATCHES = [
    "02_wave2_R11_A_F_C",
    "04_1202_1204_post_lock",
    "05_1205_cool_chain_tests",
    "06_1207_1208_outlaw_chef_comp",
    "08_1214_maoer",
    "08_1214_sutang",
    "09_other_portraits",
]

GRID3_NAME_RE = re.compile(
    r"(?:9grid|9orig|9ref|9格|9poses|eight-grid|chefs9|chefs4|sheet|batch|fill-S\d+|"
    r"10test-|9ref-r0x-|cast2-|sensual-trial|passer-role-|"
    r"663-portraits|outlaw-0\d|outfit-(?:bai|xia)-|"
    r"-g[1-4](?:-|\.)|_g[1-4](?:_|\.)|-A0\d|-F0\d|-R1[1-9]|-R06-fix|"
    r"targeted-nine-repairs|priv-grid|节气[123]|那个时候9格|私密9格|欢愉9格|"
    r"varied-20261204|whitebelt-20261204|shoulders-20261202|snowland-r01-v2-A01)",
    re.IGNORECASE,
)


def estimate_grid(row: dict) -> int:
    if row["metrics"].get("is_grid"):
        return 3
    if GRID3_NAME_RE.search(row["file"]):
        return 3
    return 1


def detect_grid_pixels(img: Image.Image) -> int:
    """在原始分辨率下检测是否存在 3×3 贯穿底色分割带。"""
    a = np.asarray(img.convert("RGB"), dtype=float)
    h, w = a.shape[:2]
    is_bg = np.abs(a - BG).max(-1) <= BG_TOL

    def band_max(axis: int, frac: float) -> float:
        c = round((h if axis == 0 else w) * frac)
        lo = max(0, c - 20)
        hi = min(h if axis == 0 else w, c + 21)
        sl = is_bg[lo:hi, :] if axis == 0 else is_bg[:, lo:hi]
        return float(sl.mean(axis=1 if axis == 0 else 0).max())

    scores = [
        band_max(0, 1 / 3),
        band_max(0, 2 / 3),
        band_max(1, 1 / 3),
        band_max(1, 2 / 3),
    ]
    return 3 if min(scores) >= 0.64 and sum(scores) / 4 >= 0.80 else 1


def is_0c0b09_portrait(img: Image.Image) -> bool:
    """检查外围边框像素是否以 #0c0b09 底色为主。"""
    a = np.asarray(img.convert("RGB"), dtype=float)
    is_bg = np.abs(a - BG).max(-1) <= BG_TOL
    border = np.concatenate([is_bg[0, :], is_bg[-1, :], is_bg[:, 0], is_bg[:, -1]])
    return float(border.mean()) >= 0.45 and float(is_bg.mean()) >= 0.08


def run(seed: int, gallery_dir: Path, out_img_dir: Path, key_csv_path: Path) -> None:
    rng = random.Random(seed)
    data = json.loads(LEGACY_METRICS_PATH.read_text(encoding="utf-8"))
    by_file = {r["file"]: r for r in data}

    img_cache: dict[str, tuple[Image.Image, int, bool, list[np.ndarray], list[dict]]] = {}

    def inspect_file(fn: str, forced_grid: int | None = None):
        if fn in img_cache:
            return img_cache[fn]
        path = gallery_dir / fn
        img = Image.open(path)
        bg_ok = is_0c0b09_portrait(img)
        grid = forced_grid if forced_grid is not None else detect_grid_pixels(img)
        cells = split_cells(img, grid)
        cell_metrics = [metrics(c) for c in cells]
        img_cache[fn] = (img, grid, bg_ok, cells, cell_metrics)
        return img_cache[fn]

    base_items: list[dict] = []

    # 1. R01 整板 9 格
    assert R01_FILE in by_file, f"Missing {R01_FILE}"
    _, r01_grid, r01_bg, _, r01_ms = inspect_file(R01_FILE, forced_grid=3)
    assert r01_bg and r01_grid == 3
    for idx in range(1, 10):
        assert not r01_ms[idx - 1].get("empty"), f"R01 cell {idx} empty"
        base_items.append({
            "source_file": R01_FILE,
            "grid": 3,
            "cell_index": idx,
            "batch": "01_wave1_R01_anchor",
        })

    # 2. 苏酥 v1-v4 全部入样
    susu_rows = sorted((r for r in data if r["cat"] == SUSU_BATCH), key=lambda r: r["file"])
    assert len(susu_rows) == 4, f"Expected 4 SuSu images, got {len(susu_rows)}"
    for r in susu_rows:
        _, g, bg_ok, _, ms = inspect_file(r["file"], forced_grid=1)
        assert bg_ok and not ms[0].get("empty"), f"Invalid SuSu image {r['file']}"
        base_items.append({
            "source_file": r["file"],
            "grid": 1,
            "cell_index": 1,
            "batch": SUSU_BATCH,
        })

    # 3. 其余 7 个批次：按格分层抽样每批 15 格（仅限正方形 #0c0b09 底非空格）
    for batch in TARGET_BATCHES:
        rows = [
            r for r in data
            if r["cat"] == batch
            and r["metrics"].get("bg_black", 0.0) > 0.05
            and r["metrics"].get("w") == r["metrics"].get("h")
        ]
        # 展开候选格并按固定种子洗牌，再逐个打开原图核验 #0c0b09、真实 grid 与非空
        candidates: list[tuple[str, int, int]] = []
        for r in sorted(rows, key=lambda x: x["file"]):
            g_est = estimate_grid(r)
            for idx in range(1, g_est * g_est + 1):
                candidates.append((r["file"], g_est, idx))
        rng.shuffle(candidates)

        picked: list[dict] = []
        seen_cells: set[tuple[str, int, int]] = set()
        for fn, g_est, idx_est in candidates:
            if len(picked) >= 15:
                break
            _, true_grid, bg_ok, _, ms = inspect_file(fn)
            if not bg_ok:
                continue
            if true_grid != g_est:
                # 若估计 grid 与实际像素检测不一致，按真实 grid 重映射合法格索引
                valid_idxs = [i for i in range(1, true_grid * true_grid + 1) if not ms[i - 1].get("empty")]
                valid_idxs = [i for i in valid_idxs if (fn, true_grid, i) not in seen_cells]
                if not valid_idxs:
                    continue
                idx = rng.choice(valid_idxs)
            else:
                idx = idx_est
                if (fn, true_grid, idx) in seen_cells or ms[idx - 1].get("empty"):
                    continue
            seen_cells.add((fn, true_grid, idx))
            picked.append({
                "source_file": fn,
                "grid": true_grid,
                "cell_index": idx,
                "batch": batch,
            })
        base_items.extend(picked)

    # 4. 复制 20 格测自洽率并全量打乱
    for k, item in enumerate(base_items):
        item["uid"] = k
        item["is_duplicate"] = False
        item["orig_uid"] = None

    dup_sources = rng.sample(base_items, 20)
    dup_items = []
    for item in dup_sources:
        dup_items.append({
            "source_file": item["source_file"],
            "grid": item["grid"],
            "cell_index": item["cell_index"],
            "batch": item["batch"],
            "uid": None,
            "is_duplicate": True,
            "orig_uid": item["uid"],
        })

    all_items = base_items + dup_items
    rng.shuffle(all_items)

    # 为所有条目分配盲测 ID，再反查重复样本对应的原 cell_id
    uid_to_cell_id: dict[int, str] = {}
    for pos, item in enumerate(all_items, 1):
        item["cell_id"] = f"C{pos:03d}"
        if not item["is_duplicate"]:
            uid_to_cell_id[item["uid"]] = item["cell_id"]

    for item in all_items:
        item["duplicate_of"] = uid_to_cell_id[item["orig_uid"]] if item["is_duplicate"] else ""

    # 导出单格 PNG 到本机目录（清空旧文件以防残留）
    out_img_dir.mkdir(parents=True, exist_ok=True)
    for old_png in out_img_dir.glob("C*.png"):
        old_png.unlink()

    for item in all_items:
        _, _, _, cells, _ = inspect_file(item["source_file"])
        cell_arr = cells[item["cell_index"] - 1]
        Image.fromarray(cell_arr).save(out_img_dir / f"{item['cell_id']}.png")

    # 写出 label_key.csv
    key_csv_path.parent.mkdir(parents=True, exist_ok=True)
    with key_csv_path.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["cell_id", "source_file", "grid", "cell_index", "batch", "is_duplicate", "duplicate_of", "seed"])
        for item in all_items:
            w.writerow([
                item["cell_id"],
                item["source_file"],
                item["grid"],
                item["cell_index"],
                item["batch"],
                "true" if item["is_duplicate"] else "false",
                item["duplicate_of"],
                seed,
            ])

    counts_base = Counter(i["batch"] for i in base_items)
    counts_total = Counter(i["batch"] for i in all_items)
    print(f"seed={seed}")
    print(f"base_cells={len(base_items)}, duplicates={len(dup_items)}, total_blind_cells={len(all_items)}")
    print("batch_counts (base / total incl. duplicates):")
    for b in sorted(counts_base):
        print(f"  {b}: {counts_base[b]} / {counts_total[b]}")
    print(f"blind_cells_dir={out_img_dir}")
    print(f"label_key_csv={key_csv_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=SEED_DEFAULT)
    parser.add_argument("--gallery-dir", type=Path, default=GALLERY_DIR_DEFAULT)
    parser.add_argument("--out-img-dir", type=Path, default=OUT_IMG_DIR_DEFAULT)
    parser.add_argument("--key-csv", type=Path, default=KEY_CSV_PATH)
    args = parser.parse_args()
    run(args.seed, args.gallery_dir, args.out_img_dir, args.key_csv)
