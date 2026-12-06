// BATTLE-2 坏人形象预设出图提示词：54 个过路恶徒（src/domain/data/livingWorld/outlawLooks.js）
// 按 id 顺序切成六张 3×3，原样沿用锁定的 R0x Wave 2「plan NPC 九宫格」模板（style / format /
// backgroundAndAvoid / cellFormat，不改基线），只在 format 之后加一段恶徒通用约束与逐格性别锁。
// 生成 docs/美术_暗流恶徒立绘提示词.md：`node scripts/art/outlawPortraitPrompts.mjs`。
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { R0X_CODEX_WRAPPER, R0X_EXTRACTED_TEMPLATES, R0X_REFERENCE_IMAGE } from "./r0xBaseline.mjs";
import { OUTLAW_LOOKS } from "../../src/domain/data/livingWorld/outlawLooks.js";
import { OUTLAW_BY_ID } from "../../src/domain/data/livingWorld/outlawGroups.js";

export const OUTLAW_DOC_PATH = "docs/美术_暗流恶徒立绘提示词.md";
const T = R0X_EXTRACTED_TEMPLATES.wave2_plan_npc_9grid;
const ROWS = ["top", "middle", "bottom"];
const COLS = ["left", "center", "right"];

export const VILLAIN_FLAVOR = "Every subject is an adult rough-world villain or grey outlaw of Western Sichuan and Kham. Menace comes only from expression, posture, clothing and props. No blood, open wounds, gore, nudity, sexual content, weapons pointed at the viewer, or real sacred religious iconography. Keep every face distinct; the gender written in each cell is fixed.";

export function outlawSheets() {
  const sheets = [];
  for (let s = 0; s < OUTLAW_LOOKS.length; s += 9) sheets.push(OUTLAW_LOOKS.slice(s, s + 9));
  return sheets;
}

export function renderOutlawSheet(cells) {
  const cellLines = cells.map((look, i) => T.cellFormat
    .replace("{i}", String(i + 1))
    .replace("{row}", ROWS[Math.floor(i / 3)])
    .replace("{col}", COLS[i % 3])
    .replace("{en}", look.en));
  return [T.style, T.format, VILLAIN_FLAVOR, T.backgroundAndAvoid, ...cellLines].join(T.separator);
}

const fence = (text) => "```\n" + text + "\n```";

export function buildOutlawDoc() {
  const lines = [
    "# 暗流恶徒立绘提示词（坏人形象预设 V01–V54）",
    "",
    "> 本文件由 `scripts/art/outlawPortraitPrompts.mjs` 从 `src/domain/data/livingWorld/outlawLooks.js` 生成，不要手改。",
    `> 画风沿用锁定的 R0x Wave 2 plan NPC 九宫格模板（\`templateSha256: ${T.templateSha256}\`），模板原文不改，只在 format 后加一段恶徒通用约束。`,
    "",
    `- 参考图：\`${R0X_REFERENCE_IMAGE.path}\`（SHA-256 \`${R0X_REFERENCE_IMAGE.sha256}\`）`,
    `- 调用：\`${R0X_CODEX_WRAPPER.scriptPath} --size ${R0X_CODEX_WRAPPER.size} --ref <参考图>\``,
    "- 出图后按格切 256×256 透明底 webp，放 `public/art/outlaw/<id>.webp`。",
    "",
    "## 预设总表",
    "",
    "| id | 暗流 | 性别 | 外貌钩子（喂说书人） |",
    "|---|---|---|---|",
    ...OUTLAW_LOOKS.map((l) => `| ${l.id} | ${OUTLAW_BY_ID[l.group]?.label || l.group} | ${l.gender} | ${l.look} |`),
    "",
  ];
  outlawSheets().forEach((cells, i) => {
    lines.push(`## 第 ${i + 1} 张：${cells[0].id}–${cells.at(-1).id}`, "");
    lines.push(cells.map((l, k) => `${k + 1}. ${l.id} ${OUTLAW_BY_ID[l.group]?.label}·${l.gender}·${l.look}`).join("\n"), "");
    lines.push(fence(renderOutlawSheet(cells)), "");
  });
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUTLAW_DOC_PATH, buildOutlawDoc());
  console.log(`已写出 ${OUTLAW_DOC_PATH}`);
}
