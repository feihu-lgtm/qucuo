// 周度棘轮收紧（v0.x 提速改造）：把 KNOWN_UI_STRUCTURE_CAP 各键回写为当前实际低值。
// 只降不升——实际值高于 cap 的键保持 cap 不动（那是真超支，要先减账）。
// 用法：npm run ratchet:tighten
import { readFileSync, writeFileSync } from "node:fs";
import { collectRatchetMetrics, checkUiStructure } from "./ratchet.mjs";

const RATCHET_FILE = new URL("./ratchet.mjs", import.meta.url);

const { metrics } = collectRatchetMetrics();
const { failures } = checkUiStructure(metrics.uiStructure);
if (failures.length) {
  console.error("存在超过上限的真超支，先减账再收紧：");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

const source = readFileSync(RATCHET_FILE, "utf8");
const capBlock = source.match(/export const KNOWN_UI_STRUCTURE_CAP = \{[^}]+\}/);
if (!capBlock) {
  console.error("找不到 KNOWN_UI_STRUCTURE_CAP 块");
  process.exit(1);
}

const caps = {};
for (const line of capBlock[0].split("\n")) {
  const m = line.match(/^\s*(\w+):\s*(\d+)/);
  if (m) caps[m[1]] = Number(m[2]);
}

const valueOf = (v) => (Array.isArray(v) ? v.length : v);
const changes = [];
let next = source;
for (const [key, cap] of Object.entries(caps)) {
  const actual = valueOf(metrics.uiStructure?.[key]);
  if (actual === undefined || typeof actual !== "number") continue;
  if (actual < cap) {
    next = next.replace(new RegExp(`(KNOWN_UI_STRUCTURE_CAP = \\{[^}]*${key}:\\s*)${cap}`), `$1${actual}`);
    changes.push(`${key}: ${cap} → ${actual}`);
  }
}

if (!changes.length) {
  console.log("各键已与实际持平，无需收紧。");
} else {
  writeFileSync(RATCHET_FILE, next);
  console.log("已收紧 KNOWN_UI_STRUCTURE_CAP：");
  for (const c of changes) console.log(`  - ${c}`);
  console.log("请复核 diff 后提交。");
}
