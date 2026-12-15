#!/usr/bin/env python3
"""把一张物品宫格原图按工单的 cols×rows 切成若干张 414x414 webp，写进 public/art/item/。

用法：python3 scripts/art/slice_item_sheet.py <宫格原图> <工单号>-<版式校验码>.<ext> <工单号> [--skip 3,7]
支持 jpg/jpeg/png/webp 原图；原图文件名必须以 `-<版式校验码>` 结尾，校验码与工单当前格位映射不符时拒绝切图，避免登记重编号后旧原图被切成错配物品。
--skip 列出画坏的格号，不切；empty 格自动跳过。
需要 Pillow（pip3 install pillow）。
"""
import json
import pathlib
import sys

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "art" / "item"
SIZE = 414
INSET = 0.04  # 每格向内收 4%，去掉 24 宫格边缘极淡深灰细框线与格间缝
QUALITY = 82
BG_COLOR = (12, 11, 9)  # #0c0b09
SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def load_rgb_image(src: pathlib.Path) -> Image.Image:
    """读取 jpg/jpeg/png/webp 原图并统一转为 RGB（透明底铺 #0c0b09）。"""
    if src.suffix.lower() not in SUPPORTED_EXTS:
        raise ValueError(f"不支持的图片格式 {src.suffix}，仅支持 {sorted(SUPPORTED_EXTS)}")
    with Image.open(src) as opened:
        img = ImageOps.exif_transpose(opened)
        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            rgba = img.convert("RGBA")
            base = Image.new("RGBA", rgba.size, BG_COLOR + (255,))
            base.alpha_composite(rgba)
            return base.convert("RGB")
        return img.convert("RGB")


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 1
    src, sheet_id = pathlib.Path(argv[1]).expanduser(), argv[2]
    skip = set()
    if "--skip" in argv:
        skip = {int(x) for x in argv[argv.index("--skip") + 1].split(",") if x.strip()}
    orders = json.loads((ROOT / "scripts" / "art" / "itemArtWorkOrders.json").read_text(encoding="utf-8"))
    sheet = next((s for s in orders if s["id"] == sheet_id), None)
    if not sheet:
        print(f"找不到工单 {sheet_id}，先跑 node scripts/art/buildItemArtWorkOrders.mjs")
        return 1
    layout_version = sheet.get("layoutVersion")
    if not layout_version:
        print(f"工单 {sheet_id} 缺少 layoutVersion，先跑 node scripts/art/buildItemArtWorkOrders.mjs")
        return 1
    expected_suffix = f"-{layout_version}"
    if not src.stem.endswith(expected_suffix):
        print(f"原图文件名 {src.name} 未带当前工单 {sheet_id} 的版式校验码 {expected_suffix}；"
              f"请按工单文档用 `<工单号>-{layout_version}>` 命名原图，或核对是不是把旧批次原图拿来重切。")
        return 1
    cols = int(sheet.get("cols") or 3)
    rows = int(sheet.get("rows") or 3)
    img = load_rgb_image(src)
    w, h = img.size
    cw, ch = w / cols, h / rows
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    written = []
    for i, cell in enumerate(sheet["cells"]):
        no = i + 1
        key = cell.get("key") if isinstance(cell, dict) else None
        if no in skip or not key or key == "empty" or cell.get("empty"):
            continue
        r, c = divmod(i, cols)
        if r >= rows:
            raise ValueError(f"{sheet_id} 第 {no} 格超出 {cols}x{rows} 网格范围")
        box = (
            round(c * cw + cw * INSET), round(r * ch + ch * INSET),
            round((c + 1) * cw - cw * INSET), round((r + 1) * ch - ch * INSET),
        )
        out = OUT_DIR / f"{key}.webp"
        img.crop(box).resize((SIZE, SIZE), Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
        written.append(out.name)
    print(f"{sheet_id}（{cols}×{rows}）：切出 {len(written)} 格，跳过 {sorted(skip)}")
    for name in written:
        print("  ", name)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
