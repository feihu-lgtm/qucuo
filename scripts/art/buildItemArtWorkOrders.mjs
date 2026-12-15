// 生成物品图出图工单：docs/美术_物品图工单与提示词.md（给人看、整段复制提示词）与
// scripts/art/itemArtWorkOrders.json（给小宝的脚本逐张跑）。
// 数据源是 scripts/art/itemArtWorkOrders.mjs；每登记一批图后重跑，工单只剩还没出的。
//   node scripts/art/buildItemArtWorkOrders.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ITEM_REFERENCE_LINE, buildItemArtSheets } from "./itemArtWorkOrders.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DOC_PATH = "docs/美术_物品图工单与提示词.md";
export const JSON_PATH = "scripts/art/itemArtWorkOrders.json";

const sheets = buildItemArtSheets();
const count = (pred) => sheets.filter(pred).reduce((n, s) => n + s.cells.length, 0);
const PHASES = [
  ["L1", "形制图", "按形制与凡精珍档的通用图，先出这一批：出完之后所有物品都不会再错图"],
  ["P1", "P1 重要物", "橙红档、传说神兵、人物锚定物、任务信物的专图"],
  ["P2", "P2 食材", "厨艺食材专图"],
  ["P3", "P3 菜肴", "十二地域菜肴专图"],
];

const lines = [
  "# 美术：物品图工单与提示词",
  "",
  `> 本文由 \`scripts/art/buildItemArtWorkOrders.mjs\` 生成，数据源是 \`scripts/art/itemArtWorkOrders.mjs\`，不要手改本文。`,
  `> 现在共 ${sheets.length} 张 4×6（24 宫格）工单、${count(() => true)} 格：${PHASES.map(([id, name]) => `${name} ${sheets.filter((s) => s.phase === id).length} 张`).join("，")}。`,
  "> 取图规则见 `src/ui/art/art.js` 的 `itemArtUrl`：专图 → 配方取菜图 → 形制按凡精珍档 → 大类兜底图。",
  "",
  "## 一、小宝的流程（每张 4×6 宫格照做一遍）",
  "",
  "1. 按本文顺序挑一张还没出的工单，L1 全部出完再出 P1、P2、P3。",
  `2. 复制该工单的 \`text\` 代码块整段作提示词，最前面加一行参考句 \`${ITEM_REFERENCE_LINE}\`，参考图附 \`public/art/item/weapon-sword.webp\`（P2、P3 附 \`public/art/item/麻婆豆腐.webp\`）。出图规格为 3:2 横图、严格 4 行 × 6 列共 24 个正方形等分格，并严格哑光（dry matte mineral pigment，器皿、金属、玉石与菜肴均无反光油亮，无边框线与编号）。`,
  "3. 原图存到仓库外，支持 `.jpg` / `.jpeg` / `.png` / `.webp`，文件名必须带上本工单的版式校验码：`~/qucuo-art/<工单号>-<版式校验码>.jpg`。原图不入库。",
  "4. 看一遍 24 格（Row 1: 1-6, Row 2: 7-12, Row 3: 13-18, Row 4: 19-24）：哪格画错了（形制不对、反光油亮、出了字/数字/边框或人、两格画成一样），记下格号，下一步切图时跳过。",
  "5. 切图：`python3 scripts/art/slice_item_sheet.py ~/qucuo-art/<工单号>-<版式校验码>.jpg <工单号> [--skip 3,7]`（兼容 jpg/jpeg/png/webp 原图）。脚本会先核对文件名的校验码与当前工单一致，不一致直接拒绝，不写任何文件；切出的 414x414 webp 写进 `public/art/item/`，文件名就是格号行里的键。",
  "6. 登记：`node scripts/art/registerItemArt.mjs <工单号>`。它把已切出的格登记进 `artManifest.js`（形制图进 `FORM_ART`，专图进 `ITEM_NAME_ART`，兜底进 `ITEM_FALLBACK_ART`），重写 `itemArtPending.json`，同步收紧守门测试的上限，再重跑本文。跳过的格留在下一轮工单里。",
  "7. 跑 `npm run verify:fast`，开 PR。一个 PR 可以装好几张工单。",
  "",
  "切图规格：按工单 `cols×rows`（4×6 共 24 格）等分后每格向内收 4% 去掉边缘极淡深灰细框线与格间缝，缩到 414x414，webp 质量 82。空格（提示词里写 empty）与 `--skip` 格号不切。",
  "",
];

for (const [phase, name, note] of PHASES) {
  const list = sheets.filter((s) => s.phase === phase);
  if (!list.length) continue;
  lines.push(`## ${name}（${list.length} 张）`, "", note + "。", "");
  for (const s of list) {
    lines.push(`### \`${s.id}\`（${s.title}）`);
    lines.push(`版式校验码：\`${s.layoutVersion}\``);
    lines.push(`格号：${s.cells.map((c, i) => `\`${i + 1} = ${c.key}\``).join("｜")}`);
    const owners = s.cells.filter((c) => c.owner).map((c) => `${c.name}（${c.owner}）`);
    if (owners.length) lines.push(`随身主人：${owners.join("、")}。主人立绘里画过这件东西的，以立绘的样子为准。`);
    lines.push("", "```text", s.prompt, "```", "");
  }
}

writeFileSync(path.join(root, DOC_PATH), `${lines.join("\n")}\n`);
const json = sheets.map((s) => ({ id: s.id, phase: s.phase, layoutVersion: s.layoutVersion, cols: s.cols, rows: s.rows, cells: s.cells.map((c) => ({ key: c.key, register: c.register, form: c.form, band: c.band, category: c.category || null })) }));
writeFileSync(path.join(root, JSON_PATH), `${JSON.stringify(json, null, 1)}\n`);
console.log(`已生成 ${sheets.length} 张工单 → ${DOC_PATH}、${JSON_PATH}`);
