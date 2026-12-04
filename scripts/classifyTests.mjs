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
  // 注册表摧毁者：resetPromptRegistryForTest 会清空共享 TABLES——
  // isolate:false 下同 worker 的后续文件再 getPromptDef 全是 null（实测 4 败 2 文件），必须隔离。
  if (/^[^/\n]*\bresetPromptRegistryForTest\b/m.test(src) && !src.trimStart().startsWith("//")) {
    // 宽进：注释里提到也隔离——宁可错判方向永远是 stateful
    if (/import[^\n]*resetPromptRegistryForTest|resetPromptRegistryForTest\s*\(/.test(src)) return "stateful";
  }
  // fake-indexeddb 是全局单例：isolate:false 下同 worker 所有文件共用一个内存库，
  // 段落/存档计数互串（实测 savesFileDriver 计数失败）——凡是碰它的都隔离。
  if (src.includes("fake-indexeddb")) return "stateful";
  // defineContent 直接往共享内容注册表加条目——registry 自测会污染
  // contentEquality 的全表深等比对（实测多出一个 quest），调用者一律隔离。
  if (/\bdefineContent\s*\(/.test(src)) return "stateful";
  // 测试专用单例注入/重置钩子（_resetXxx / _setXxxForTest / _setXxxEnabledForTest）——
  // 调它们的就是在操作共享模块单例，isolate:false 下跨文件互串
  // （实测 releaseMetricsPersist 计数被同 worker 兄弟文件污染）。
  if (/\b_(reset|set)[A-Za-z]*(ForTest|EnabledForTest|StorageForTest)\b/.test(src)) return "stateful";
  // 替身/假时钟/全局污染者（协调者阻断修）：vi.spyOn 的 mock、useFakeTimers 的假时钟、
  // stubGlobal/stubEnv 与直接 globalThis.X = 赋值在 isolate:false 下都不会自动还原，
  // 会漏给同 worker 后续文件——全绿只是顺序侥幸，一律隔离。
  if (/\bvi\.(spyOn|useFakeTimers|stubGlobal|stubEnv)\b/.test(src)) return "stateful";
  if (/^[ \t]*globalThis\.[A-Za-z_$][\w$]*\s*=[^=]/m.test(src)) return "stateful";
  // setSeed 重置全局 rng 流：不隔离则同 worker 后续文件吃到的随机序列被改写（协调者 aside②）。
  if (/\bsetSeed\s*\(/.test(src)) return "stateful";
  return "logic";
}

export function classifyAll(root = process.cwd()) {
  // 仓库根目录的散件测试（如 vite.config.test.js cors-proxy 套件）也不能漏——
  // 只浅扫根目录一层，目录递归仍只走 src/scripts（Review 实证漏过它）。
  const rootFiles = readdirSync(root)
    .filter((name) => /\.test\.(js|jsx|mjs)$/.test(name))
    .map((name) => name);
  const files = [...rootFiles, ...walk(join(root, "src")), ...walk(join(root, "scripts"))].sort();
  const logic = [], stateful = [];
  for (const f of files) {
    // 统一成 root 相对路径 + 正斜杠——vitest include 的 glob 语义要求正斜杠，
    // Windows 的 path join 反斜杠会让 glob 全失配（Review 实证）。
    const rel = f.startsWith(root) ? f.slice(root.length).replace(/^[\/]+/, "") : f;
    const normalized = rel.replace(/\\/g, "/");
    (classifyTestFile(f) === "logic" ? logic : stateful).push(normalized);
  }
  return { logic, stateful, total: files.length };
}

if (process.argv[1] && process.argv[1].endsWith("classifyTests.mjs")) {
  const { logic, stateful, total } = classifyAll();
  console.log(`total=${total} logic=${logic.length} stateful=${stateful.length}`);
}
