// 测试分层分类器（提速第二批）：把测试文件分成两层——
//   logic:    纯逻辑/数据测试——无 jsdom  pragma、无顶层 vi.mock、不碰 gameStore/uiStore/不是 jsx。
//             可安全 isolate:false（同 worker 内共享模块注册表也不会串状态）。
//   stateful: 涉及 gameStore/uiStore/jsdom/顶层 vi.mock 的测试——维持 isolate:true 各文件隔离。
// 分类依据是全文扫描（不是前几行），宁可错判进 stateful 也不放过：保守方向才安全。
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const EXCLUDE_DIRS = new Set(["node_modules", "e2e", "server", "invariants", "dist"]);
const EXCLUDE_FILES = new Set(["src/tests/shadowSampling.test.js"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (EXCLUDE_DIRS.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { walk(path, out); continue; }
    if (/\.test\.(js|jsx|mjs)$/.test(name) && !EXCLUDE_FILES.has(path)) out.push(path);
  }
  return out;
}

export function classifyTestFile(path) {
  const src = readFileSync(path, "utf8");
  if (path.endsWith(".jsx")) return "stateful";
  if (src.includes("@vitest-environment jsdom")) return "stateful";
  if (/\bvi\.mock\s*\(/.test(src)) return "stateful";
  if (/\b(gameStore|uiStore)\b/.test(src)) return "stateful";
  return "logic";
}

export function classifyAll(root = process.cwd()) {
  const files = [...walk(join(root, "src")), ...walk(join(root, "scripts"))].sort();
  const logic = [], stateful = [];
  for (const f of files) (classifyTestFile(f) === "logic" ? logic : stateful).push(f);
  return { logic, stateful, total: files.length };
}

if (process.argv[1] && process.argv[1].endsWith("classifyTests.mjs")) {
  const { logic, stateful, total } = classifyAll();
  console.log(`total=${total} logic=${logic.length} stateful=${stateful.length}`);
}
