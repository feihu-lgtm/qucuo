#!/usr/bin/env python3
"""把一张物品九宫格切成 9 张 414x414 webp，写进 public/art/item/。

用法：python3 scripts/art/slice_item_sheet.py <九宫格原图> <工单号> [--skip 3,7]
格子的文件名取自 scripts/art/itemArtWorkOrders.json 里该工单的格号；--skip 列出画坏的格号，不切。
需要 Pillow（pip3 install pillow）。
"""
import json
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "art" / "item"
SIZE = 414
INSET = 0.02  # 每格向内收 2%，去掉格间的缝
QUALITY = 82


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
    img = Image.open(src).convert("RGB")
    w, h = img.size
    cw, ch = w / 3, h / 3
    written = []
    for i, cell in enumerate(sheet["cells"]):
        no = i + 1
        if no in skip:
            continue
        r, c = divmod(i, 3)
        box = (
            round(c * cw + cw * INSET), round(r * ch + ch * INSET),
            round((c + 1) * cw - cw * INSET), round((r + 1) * ch - ch * INSET),
        )
        out = OUT_DIR / f"{cell['key']}.webp"
        img.crop(box).resize((SIZE, SIZE), Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)
        written.append(out.name)
    print(f"{sheet_id}：切出 {len(written)} 格，跳过 {sorted(skip)}")
    for name in written:
        print("  ", name)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
