// 生成 docs/美术_夜色素材提示词.md：非人物提示词取自 scripts/art/artPrompts.mjs，
// 人物生图提示词只呈现已锁定的旧 R0x 历史基线（scripts/art/r0xBaseline.json），不再生回人物新版画风锚。
// 改非人物数据只改 scripts/art/artPrompts.mjs，改完跑 `npm run art:prompts`。
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BATCHES, KINDS, REFERENCE_LINE, RUN_ORDER, STYLE_ANCHOR, renderPrompt, rosterLine } from "./artPrompts.mjs";
import {
  R0X_BASELINE,
  R0X_CODEX_WRAPPER,
  R0X_EXTRACTED_TEMPLATES,
  R0X_HISTORICAL_ORIGINALS,
  R0X_REFERENCE_IMAGE,
} from "./r0xBaseline.mjs";

export const DOC_PATH = "docs/美术_夜色素材提示词.md";

const fence = (text) => "```\n" + text + "\n```";

function buildLockedR0xSection() {
  const w1R01 = R0X_EXTRACTED_TEMPLATES.wave1_r01_9grid;
  const w1R02 = R0X_EXTRACTED_TEMPLATES.wave1_r02_to_r10_9grid;
  const w1Beast = R0X_EXTRACTED_TEMPLATES.wave1_r14_beast;
  const w1Single = R0X_EXTRACTED_TEMPLATES.wave1_single_portrait;
  const w2Plan = R0X_EXTRACTED_TEMPLATES.wave2_plan_npc_9grid;
  const w2Repair = R0X_EXTRACTED_TEMPLATES.wave2_targeted_repair_9grid;

  const lines = [
    "## 人物小像（已锁定旧 R0x 历史基线）",
    "",
    "> 仓库内所有旧人物新版画风锚、重写版 `R01–R19` 与新增 `R20–R30` 人物生图提示词已清除，人物生图暂停。",
    "> 以下内容全部取自 `scripts/art/r0xBaseline.json`（由 2026-11-27 真实出图会话与批处理清单取证锁定），严格区分「抽出的公共模板」与「逐批历史原文」，不把不同批次捏合成虚假共同原文。",
    "",
    "### 参考图与调用外包装",
    "",
    `- 参考图路径：\`${R0X_REFERENCE_IMAGE.path}\``,
    `- 参考图 SHA-256：\`${R0X_REFERENCE_IMAGE.sha256}\`（${R0X_REFERENCE_IMAGE.bytes} bytes）`,
    `- 调用脚本：\`${R0X_CODEX_WRAPPER.scriptPath}\`（\`--size ${R0X_CODEX_WRAPPER.size}\`）`,
    `- 脚本前置指令（stdin 在 \`--prompt\` 之前拼入）：`,
    "",
    fence(R0X_CODEX_WRAPPER.prependedInstruction),
    "",
    "### 一、抽出的公共模板（分批次原样保留，不混拼）",
    "",
    `#### 1. Wave 1A · R01 首版九宫格模板（\`templateSha256: ${w1R01.templateSha256}\`）`,
    "",
    "适用：`R01`（`qucuo-R01-1999-20261127-041255.png`）。无 `[flavor]` 段，格子前缀为 `Cell {i}:`，每格在 `artPrompts.mjs` 原描述后附带 `actions` 动作句。",
    "",
    fence([w1R01.referenceRole, w1R01.style, w1R01.format].join("\n\n")),
    "",
    `#### 2. Wave 1B · R02–R10 沿用模板（\`templateSha256: ${w1R02.templateSha256}\`）`,
    "",
    "适用：`R02–R10`。`[REFERENCE ROLE]`、`[STYLE]`、`[FORMAT]` 与 `R01` 逐字一致；新增下方 `[flavor]` 段，格子前缀带行列位置 `Cell {i} ({row} row, {col}):`，直接读取当年 `artPrompts.mjs` 格子正文。",
    "",
    fence(w1R02.flavor),
    "",
    `#### 3. Wave 1B-Beast · R14 走兽模板（\`templateSha256: ${w1Beast.templateSha256}\`）`,
    "",
    "适用：`R14`。动物专用的参考角色、画风、九宫格格式与收尾说明（底排三格留黑）。",
    "",
    fence([w1Beast.referenceRole, w1Beast.style, w1Beast.format, w1Beast.flavor].join("\n\n")),
    "",
    `#### 4. Wave 1C · 单人立绘变体（\`templateSha256: ${w1Single.templateSha256}\`）`,
    "",
    "适用：`R02-cell9-repair`（丹增修正）与 `元朵朵`（单独胸像）。复用 `R01` 的 `[STYLE]`，将九人提示改写为单人 `1024x1024` 胸像 `[FORMAT]`；两者在 `Create one...` / `Create exactly one...` 与裁切边距句式上存在差异（原文分别保存在 `r0xBaseline.json`）。",
    "",
    `#### 5. Wave 2 · plan.json 人物九宫格模板（\`templateSha256: ${w2Plan.templateSha256}\`）`,
    "",
    "适用：`R11–R13`、`R15–R19`、`R06-fix`、`C01`、`F01–F09`、`A01–A06`。去掉方括号标签，改写为三段散文模板；空格固定写 `No subject; leave this position entirely empty, solid warm near-black.`；`R19` 额外附加第 1/7 格女剑客区分句。",
    "",
    fence([w2Plan.style, w2Plan.format, w2Plan.backgroundAndAvoid].join("\n\n")),
    "",
    `#### 6. Wave 2-Repair · targeted-nine-repairs 模板（\`templateSha256: ${w2Repair.templateSha256}\`）`,
    "",
    "适用：`targeted-nine-repairs`（集中重画 `R10:9`、`R18:1/3/7`、`R19:1/2/3/6`、`F03:1`）。沿用 `A05` 首段画风句并配专属九格补画规格。",
    "",
    fence(w2Repair.stylePrefix + w2Repair.spec),
    "",
    `### 二、历史原文取证台账（共 ${R0X_HISTORICAL_ORIGINALS.length} 批，完整原文见 \`scripts/art/r0xBaseline.json\`）`,
    "",
    "| 批次 | 模板波次 | 画廊输出文件 | 输出 SHA-256（前12位） | 提示词 SHA-256（前12位） | 完整性 | 与 R01 差异 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...R0X_HISTORICAL_ORIGINALS.map((rec) => (
      `| ${rec.id} | \`${rec.wave}\` | \`${rec.outputFile}\` | \`${rec.outputSha256.slice(0, 12)}\` | \`${rec.promptSha256.slice(0, 12)}\` | ${rec.completeness} | ${rec.differencesFromR01} |`
    )),
    "",
    `> 注：${R0X_BASELINE.discardedPreReferenceAttempt.outputFile} 为挂接《重返未来：1999》参考板之前的纯提示词试跑稿，不纳入基线模板。`,
    "",
  ];
  return lines;
}

export function buildDoc() {
  const counts = Object.keys(KINDS).map((kind) => {
    const batches = BATCHES.filter((b) => b.kind === kind);
    const pieces = batches.reduce((n, b) => n + b.cells.filter((cell) => cell.keys.length).length, 0);
    const [cols, rows] = KINDS[kind].grid;
    return `| ${KINDS[kind].label} | ${batches.length} | ${cols * rows === 1 ? "1" : `${cols * rows}（${cols}×${rows}）`} | ${pieces} | ${KINDS[kind].out} | ${KINDS[kind].dir}/ |`;
  });

  const parts = [
    "# 美术·夜色素材提示词全集",
    "",
    "> 本文件由 `scripts/art/buildArtPrompts.mjs` 从 `scripts/art/artPrompts.mjs`（非人物）与 `scripts/art/r0xBaseline.json`（人物 R0x 历史基线）生成，不要手改。",
    "> 人物生图已暂停并锁定旧 R0x 历史基线；非人物素材（舆图底卷、地点头图、建筑头图、物品类别图）继续使用 `STYLE_ANCHOR · QUCUO INK-NIGHT v1`。",
    "",
    "## 怎么用",
    "",
    "每条非人物提示词是一个代码框，整段复制贴给 GPT。代码框上方的“格号”一行是给人对照的，不要贴进去。格号是一张大图里九格（或四格）的位置编号，左上为 1，右下为最后一格，只用于切图时认出每一格是谁，游戏里不出现。",
    "",
    "从第二步起，每条都附上样张图，并在提示词最前面加这一行：",
    "",
    fence(REFERENCE_LINE),
    "",
    "## 跑图顺序（非人物）",
    "",
    "| 步骤 | 跑哪几条 | 说明 |",
    "| --- | --- | --- |",
    ...RUN_ORDER.map((s) => `| ${s.step} | ${s.ids.join("、")} | ${s.note} |`),
    "",
    "## 数量与规格（非人物 + 已锁定人物基线）",
    "",
    "| 素材 | 跑几次 | 一次里几张 | 切出多少张 | 最终尺寸 | 入库目录 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...counts,
    `| 人物小像（已锁定 R0x 历史基线） | ${R0X_HISTORICAL_ORIGINALS.length} | 9（3×3）/ 1（单人） | 见 \`scripts/art/r0xBaseline.json\` | 256x256 / 330x330 透明底 | public/art/npc/ |`,
    "",
    "不画透明底（非人物景物/物品）：一律画在与界面同色的近黑 #0c0b09 上、四边渐隐，省掉抠图，也避开假透明棋盘格。",
    "",
    "## 验收",
    "",
    "| 项 | 合格标准 |",
    "| --- | --- |",
    "| 底色 | 四边是近黑 #0c0b09，没有灰边、白边、棋盘格 |",
    "| 文字 | 画面里没有任何字、印章、落款、水印 |",
    "| 光 | 景物与物品大面积是暗部，主光从左上来 |",
    "| 用色 | 非人物只用夜色锚里的几种颜色，朱红只出现在本身是红的东西上 |",
    "| 构图 | 九格、四格之间有黑缝，顺序与格号一致 |",
    "",
    "## 非人物画风锚",
    "",
    "景物（舆图、地点、建筑、物品）用夜色锚：",
    "",
    fence(STYLE_ANCHOR),
    "",
    ...buildLockedR0xSection(),
  ];

  for (const kind of Object.keys(KINDS)) {
    parts.push(`## ${KINDS[kind].label}`, "");
    for (const batch of BATCHES.filter((b) => b.kind === kind)) {
      parts.push(`### ${batch.id} ${batch.title}${batch.planned ? `（设计稿 ${batch.planned} 先备图，待落地）` : ""}`, "");
      const roster = rosterLine(batch);
      if (roster) parts.push(roster, "");
      parts.push(fence(renderPrompt(batch)), "");
    }
  }
  return parts.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(DOC_PATH, buildDoc());
  console.log(`wrote ${DOC_PATH}`);
}
