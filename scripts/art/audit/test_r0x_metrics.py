"""R0x 像素指标参考实现的合成图与回归单测（WO-1）。"""
from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image

from r0x_metrics import analyze, metrics, split_cells

BG_RGB = np.array([12, 11, 9], dtype=np.uint8)
REPO_ROOT = Path(__file__).resolve().parents[3]


def _canvas(h: int = 300, w: int = 300) -> np.ndarray:
    arr = np.empty((h, w, 3), dtype=np.uint8)
    arr[:, :] = BG_RGB
    return arr


def _warm_cool_block() -> np.ndarray:
    arr = _canvas()
    arr[50:250, 50:150] = (200, 60, 40)
    arr[50:250, 150:250] = (40, 90, 200)
    return arr


def test_pure_background_is_empty():
    m = metrics(_canvas())
    assert m["empty"] is True
    assert m["fg_px"] == 0
    assert m["bg"] == 1.0


def test_solid_color_block():
    arr = _canvas()
    arr[50:250, 50:250] = (200, 60, 40)
    m = metrics(arr)
    assert "empty" not in m
    assert m["hue_buckets"] == 1
    assert m["hue_dispersion"] < 0.01
    assert m["flat_plane"] > 0.9
    assert m["edge_dens"] < 0.05


def test_warm_cool_two_blocks():
    m = metrics(_warm_cool_block())
    assert m["hue_buckets"] == 2
    assert m["hue_dispersion"] > 0.5


def test_random_noise_block():
    rng = np.random.default_rng(20261215)
    arr = _canvas()
    arr[50:250, 50:250] = rng.integers(40, 256, size=(200, 200, 3), dtype=np.uint8)
    m = metrics(arr)
    assert m["flat_plane"] < 0.05
    assert m["edge_dens"] > 0.5
    assert m["hue_buckets"] >= 10


def test_split_cells_matches_single_block():
    single = _warm_cool_block()
    ref = metrics(single)
    tiled = np.tile(single, (3, 3, 1))
    cells = split_cells(Image.fromarray(tiled), 3)
    assert len(cells) == 9
    keys = [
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
    for cell in cells:
        cm = metrics(cell)
        for k in keys:
            assert abs(cm[k] - ref[k]) < 0.001


def test_outlaw_v01_regression():
    target = REPO_ROOT / "public" / "art" / "outlaw" / "V01.webp"
    rows = analyze(str(target), 1)
    assert len(rows) == 1
    m = rows[0]
    expected = {
        "bg": 0.410,
        "S_mean": 0.268,
        "S_high": 0.006,
        "V_dyn": 0.584,
        "hue_dispersion": 0.007,
        "edge_dens": 0.266,
        "flat_plane": 0.184,
    }
    for k, val in expected.items():
        assert abs(m[k] - val) < 0.005, f"{k}: got {m[k]}, expected {val}"
