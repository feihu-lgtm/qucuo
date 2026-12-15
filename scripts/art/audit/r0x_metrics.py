"""R0x 立绘像素指标参考实现（工单 WO-1 / WO-1R）。
只依赖 numpy + Pillow。所有指标都在“前景像素”上计算：
前景 = 与 #0c0b09 的通道最大差 > BG_TOL 的像素。
"""
from __future__ import annotations
import argparse, json
import numpy as np
from PIL import Image

BG = np.array([12, 11, 9], dtype=float)
BG_TOL = 18          # 与底色的最大通道差，超过即算前景
CHROMA_S = 0.15      # 参与色相统计的最低饱和度
CHROMA_V = 0.15      # 参与色相统计的最低明度
BUCKET_SHARE = 0.08  # 一个 30° 色相桶占色相权重 ≥8% 才算“有效桶”
S_HIGH = 0.65        # 高饱和溢出阈值
EDGE_T = 0.12        # 亮度 Sobel 幅值阈值（0–1 量纲）
FLAT_WIN = 5         # 平涂判定窗口边长（像素）
FLAT_STD = 0.02      # 窗口内亮度标准差低于此值算平涂
NORM = 341           # 单格尺寸归一目标边长（像素）

def _hsv(p):
    mx = p.max(1); mn = p.min(1); c = mx - mn
    s = np.where(mx > 0, c / np.maximum(mx, 1e-6), 0.0)
    h = np.zeros(len(p)); m = c > 1e-6
    r, g, b = p[:, 0], p[:, 1], p[:, 2]
    rr = m & (mx == r); gg = m & ~rr & (mx == g); bb = m & ~rr & ~gg
    h[rr] = ((g - b)[rr] / c[rr]) % 6
    h[gg] = (b - r)[gg] / c[gg] + 2
    h[bb] = (r - g)[bb] / c[bb] + 4
    return h * 60, s, mx

def _box_mean(x, k):
    pad = k // 2
    xp = np.pad(x, pad, mode="edge")
    cs = xp.cumsum(0).cumsum(1)
    cs = np.pad(cs, ((1, 0), (1, 0)))
    return (cs[k:, k:] - cs[:-k, k:] - cs[k:, :-k] + cs[:-k, :-k]) / (k * k)

def normalize_cell(a: np.ndarray) -> np.ndarray:
    """方格缩到 341×341；非方格保持长宽比，面积约等于 341²。"""
    h, w = a.shape[:2]
    if h == w:
        size = (NORM, NORM)
    else:
        k = (NORM * NORM / (h * w)) ** 0.5
        size = (max(1, round(w * k)), max(1, round(h * k)))
    if (w, h) == size:
        return a
    return np.asarray(Image.fromarray(a).resize(size, Image.LANCZOS))

def metrics(rgb: np.ndarray) -> dict:
    a = rgb.astype(float)
    fg = np.abs(a - BG).max(-1) > BG_TOL
    out = {"bg": float(1 - fg.mean()), "fg_px": int(fg.sum())}
    if fg.sum() < 500:
        out["empty"] = True
        return out
    p = a[fg] / 255.0
    h, s, v = _hsv(p)
    out["S_mean"] = float(s.mean())
    out["S_high"] = float((s > S_HIGH).mean())
    out["V_dyn"] = float(np.percentile(v, 90) - np.percentile(v, 10))
    ch = (s > CHROMA_S) & (v > CHROMA_V)
    w = s[ch]; hh = h[ch]
    if w.sum() > 0:
        hist = np.histogram(hh, bins=12, range=(0, 360), weights=w)[0]
        share = hist / hist.sum()
        out["hue_buckets"] = int((share >= BUCKET_SHARE).sum())
        nz = share[share > 0]
        out["hue_entropy"] = max(0.0, float(-(nz * np.log(nz)).sum() / np.log(12)))
        R = abs((w * np.exp(1j * np.deg2rad(hh))).sum()) / w.sum()
        out["hue_dispersion"] = float(1 - R)   # 加权圆周方差，0=单一色相
    else:
        out.update(hue_buckets=0, hue_entropy=0.0, hue_dispersion=0.0)
    lum = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]) / 255.0
    gx = np.zeros_like(lum); gy = np.zeros_like(lum)
    gx[1:-1, 1:-1] = (lum[1:-1, 2:] - lum[1:-1, :-2]) * 2 + (lum[:-2, 2:] - lum[:-2, :-2]) + (lum[2:, 2:] - lum[2:, :-2])
    gy[1:-1, 1:-1] = (lum[2:, 1:-1] - lum[:-2, 1:-1]) * 2 + (lum[2:, :-2] - lum[:-2, :-2]) + (lum[2:, 2:] - lum[:-2, 2:])
    mag = np.hypot(gx, gy) / 4
    inner = fg.copy()
    inner[:2, :] = inner[-2:, :] = False; inner[:, :2] = inner[:, -2:] = False
    out["edge_dens"] = float((mag[inner] > EDGE_T).mean())
    mu = _box_mean(lum, FLAT_WIN); mu2 = _box_mean(lum * lum, FLAT_WIN)
    std = np.sqrt(np.maximum(mu2 - mu * mu, 0))
    out["flat_plane"] = float((std[inner] < FLAT_STD).mean())
    return out

def split_cells(img: Image.Image, grid: int) -> list[np.ndarray]:
    a = np.asarray(img.convert("RGB"))
    if grid == 1:
        return [a]
    H, W = a.shape[:2]
    ys = [round(H * i / grid) for i in range(grid + 1)]
    xs = [round(W * i / grid) for i in range(grid + 1)]
    return [a[ys[r]:ys[r + 1], xs[c]:xs[c + 1]] for r in range(grid) for c in range(grid)]

def analyze(path: str, grid: int, raw: bool = False) -> list[dict]:
    img = Image.open(path)
    rows = []
    for i, cell in enumerate(split_cells(img, grid), 1):
        src_h, src_w = cell.shape[:2]
        target = cell if raw else normalize_cell(cell)
        norm_h, norm_w = target.shape[:2]
        m = metrics(target)
        m.update(
            file=path,
            cell=i,
            grid=grid,
            src_w=src_w,
            src_h=src_h,
            norm_w=norm_w,
            norm_h=norm_h,
        )
        rows.append(m)
    return rows

if __name__ == "__main__":
    # 用法：python r0x_metrics.py [--raw] <grid:1|3> <图片…>
    parser = argparse.ArgumentParser(description="计算 R0x 立绘像素指标")
    parser.add_argument("--raw", action="store_true", help="跳过尺寸归一（仅用于诊断）")
    parser.add_argument("grid", type=int, choices=[1, 3], help="网格切分数（1 或 3）")
    parser.add_argument("files", nargs="+", help="待计算图片路径")
    args = parser.parse_args()
    for f in args.files:
        for r in analyze(f, args.grid, raw=args.raw):
            print(json.dumps(r, ensure_ascii=False))
