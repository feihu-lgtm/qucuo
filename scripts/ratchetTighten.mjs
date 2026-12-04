// 周度棘轮收紧（v0.x 提速改造）：把 KNOWN_UI_STRUCTURE_CAP 各键回写为当前实际低值。
// 只降不升——实际值高于 cap 的键保持 cap 不动（那是真超支，要先减账）。
// 用法：npm run ratchet:tighten
import { readFileSync, writeFileSync } from "node:fs";
import { collectRatchetMetrics, checkUiStructure } from "./ratchet.mjs";

const RATCHET_FILE = new URL("./ratchet.mjs", import.meta.url);

// caps 块解析（纯函数）：返回 { key: number }
export function parseCaps(source) {
  const capBlock = source.match(/export const KNOWN_UI_STRUCTURE_CAP = \{[^}]+\}/);
  if (!capBlock) return null;
  const caps = {};
  for (const line of capBlock[0].split("\n")) {
    const m = line.match(/^\s*(\w+):\s*(\d+)/);
    if (m) caps[m[1]] = Number(m[2]);
  }
  return caps;
}

// 回写（纯函数）：把 actual 低于 cap 的键收紧为 actual；cap 不动或更高的键原样。
// 键名带 \b 边界——防 inlineStyles 误命中以它为子串的其他键。返回 { source, changes }。
export function rewriteCaps(source, caps, actualMap) {
  const valueOf = (v) => (Array.isArray(v) ? v.length : v);
  const changes = [];
  let next = source;
  for (const [key, cap] of Object.entries(caps)) {
    const actual = valueOf(actualMap?.[key]);
    if (actual === undefined || typeof actual !== "number") continue;
    if (actual < cap) {
      const re = new RegExp(`(KNOWN_UI_STRUCTURE_CAP = \\{[^}]*\\b${key}:\\s*)${cap}\\b`);
      next = next.replace(re, `$1${actual}`);
      changes.push(`${key}: ${cap} → ${actual}`);
    }
  }
  return { source: next, changes };
}

function main() {
  const { metrics } = collectRatchetMetrics();
  const { failures } = checkUiStructure(metrics.uiStructure);
  if (failures.length) {
    console.error("存在超过上限的真超支，先减账再收紧：");
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  const source = readFileSync(RATCHET_FILE, "utf8");
  const caps = parseCaps(source);
  if (!caps) {
    console.error("找不到 KNOWN_UI_STRUCTURE_CAP 块");
    process.exit(1);
  }
  const { source: next, changes } = rewriteCaps(source, caps, metrics.uiStructure);
  if (!changes.length) {
    console.log("各键已与实际持平，无需收紧。");
    return;
  }
  writeFileSync(RATCHET_FILE, next);
  console.log("已收紧 KNOWN_UI_STRUCTURE_CAP：");
  for (const c of changes) console.log(`  - ${c}`);
  console.log("请复核 diff 后提交。");
}

if (process.argv[1] && process.argv[1].endsWith("ratchetTighten.mjs")) main();
