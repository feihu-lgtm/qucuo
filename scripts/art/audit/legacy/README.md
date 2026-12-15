本目录为 2026 年 12 月 15 日 R0x 立绘原像素分析脚本与全量数据的冻结归档副本，包含原样保存的 `analyze_r0x.py`、`r0x_full_metrics.json`、校验清单 `MANIFEST.json`、仅收录 R0x 审计并集（`r0x_full_metrics.json` 与 `r0xBaseline.json` 历史原件）的 `gallery_index_slim.csv` 以及索引缺失清单 `missing_from_index.txt`。

原分析中的部分门禁口径存在方向矛盾且与未标注数据混用，所有指标计算定义与口径以 WO-1 之后的新增规范为准；本归档目录仅作历史取证留存，此处文件不得再行修改。经核实画廊索引 `index.json` 本身不含参考图文件名列表字段，且 2,295 条中仅 20 条在 `aspect_ratio` 或 `resolution` 中带像素尺寸（其余无像素宽高记录），因此 `gallery_index_slim.csv` 对应列在原索引缺失时留空，并非导出遗漏。
