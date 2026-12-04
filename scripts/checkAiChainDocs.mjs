import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";

// docs-gate（DOCS-1 口径）：编码必读文本 = AGENTS.md + docs/架构指针图.md。
//   硬拦截（exit 1）只管能机器判定的三件事：
//     ① 必读文本合计字节超出预算（文字膨胀本身就是缺陷，转代码或删文）；
//     ② 必读文本里反引号标出的仓库路径不存在（指针漂移）；
//     ③ 非 PR 上下文的指针图残留草稿字「本 PR」。
//   软提醒（exit 0）：本轮动了调用链关键面但指针图未同轮更新——只警告，
//     v0.x 提速口径不变：PR 绿合后 main 红的倒挂不可接受。
//   历史长文 docs/_archive/AI调用链架构说明.md 已归档，不再被本门禁绑定。
export const DOC_PATH = "docs/架构指针图.md";
export const REQUIRED_TEXTS = ["AGENTS.md", DOC_PATH];
export const REQUIRED_TEXT_BUDGET_BYTES = 15 * 1024;

const WATCHED_PATHS = [
  /^src\/engine\/ports\//,
  /^src\/engine\/turn\//,
  /^src\/engine\/runTurn\.js$/,
  /^src\/engine\/playTurn\.js$/,
  /^src\/engine\/act\//,
  /^src\/engine\/intent\//,
  /^src\/engine\/prompt\//,
  /^src\/domain\/rules\/clapboard\//,
  /^src\/domain\/rules\/effects\//,
  /^src\/domain\/rules\/judge\//,
  /^src\/domain\/rules\/prompt\//,
  /^src\/domain\/rules\/state\//,
  /^src\/infra\/apiConfig\.js$/,
  /^src\/infra\/apiSse\.js$/,
  /^src\/infra\/apiTransport\.js$/,
  /^src\/infra\/providers\.js$/,
];

const TEST_FILE = /\.test\.jsx?$/;
// 反引号里的整段内容满足以下三种形状之一，才算仓库路径指针：
//   ① 以这些根目录开头、带扩展名或以 / 结尾的子目录路径；
//   ② 仓库根级 dotfile（如 .devinignore）；
//   ③ 带白名单扩展名的根级文件（如 package.json、AGENTS.md）。
// 命令（npm run verify）、裸符号（commitRound、isStale()）与带点号的非文件标识符
// （turn.intake、roam.reaction、v0.x）都不满足，不会被误抽。
const SUBDIR_POINTER = String.raw`(?:src|scripts|server|docs|e2e|\.github|\.claude)\/[^\x60\s]*?(?:\.[A-Za-z0-9]+|\/)`;
const ROOT_DOTFILE = String.raw`\.[A-Za-z0-9][A-Za-z0-9._-]*`;
const ROOT_FILE = String.raw`[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:json|md|mjs|cjs|js|jsx|ts|tsx|yml|yaml|toml|html|css|txt|lock|sh)`;
const POINTER_RE = new RegExp(`\x60(${SUBDIR_POINTER}|${ROOT_DOTFILE}|${ROOT_FILE})\x60`, "g");

function runGit(args) {
  return execFileSync("git", ["-c", "core.quotePath=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseArgs(argv) {
  const args = { base: null, head: "HEAD" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base") args.base = argv[i + 1];
    if (argv[i] === "--head") args.head = argv[i + 1];
  }
  return args;
}

export function isWatchedChainFile(file) {
  return !TEST_FILE.test(file) && WATCHED_PATHS.some((pattern) => pattern.test(file));
}

export function evaluateChangedFiles(files, { docExists = true } = {}) {
  const watched = files.filter(isWatchedChainFile);
  const docUpdated = files.includes(DOC_PATH) && docExists;
  return { watched, docUpdated, pass: watched.length === 0 || docUpdated };
}

// 从必读文本里抽出仓库路径指针（去重，保持出现顺序）。
export function extractPointers(text) {
  const out = [];
  for (const m of String(text || "").matchAll(POINTER_RE)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

// 逐份必读文本抽指针并校验存在性（纯函数，存在性判断可注入，供单测串联）。
// entries: [{ file, text }]；返回「文件 → 指针」形式的缺失清单。
export function findMissingPointers(entries, pathExists = existsSync) {
  return (entries || []).flatMap(({ file, text }) =>
    extractPointers(text).filter((ptr) => !pathExists(ptr)).map((ptr) => `${file} → ${ptr}`));
}

// 门禁决策纯函数（单测直接覆盖）。
export function decideDocsGate({
  watched = [], docUpdated = false, docHasDraft = false, prContext = false,
  requiredBytes = 0, missingPointers = [],
}) {
  if (requiredBytes > REQUIRED_TEXT_BUDGET_BYTES) return { verdict: "fail-budget", exitCode: 1 };
  if (missingPointers.length) return { verdict: "fail-pointer", exitCode: 1 };
  if (!prContext && docHasDraft) return { verdict: "fail-draft", exitCode: 1 };
  if (watched.length === 0 || docUpdated) return { verdict: "pass", exitCode: 0 };
  return { verdict: "warn-missing", exitCode: 0 };
}

function changedFiles({ base, head }) {
  if (base) return runGit(["diff", "--name-only", `${base}...${head}`]);
  if (process.env.GITHUB_BASE_REF) {
    return runGit(["diff", "--name-only", `origin/${process.env.GITHUB_BASE_REF}...${head}`]);
  }
  if (process.env.GITHUB_EVENT_NAME === "push") {
    try {
      const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
      const before = event.before && !/^0+$/.test(event.before) ? event.before : `${head}^`;
      return runGit(["diff", "--name-only", before, head]);
    } catch { return []; }
  }
  return [];
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const files = changedFiles(args);
  const result = evaluateChangedFiles(files, { docExists: existsSync(DOC_PATH) });
  const prContext = Boolean(args.base || process.env.GITHUB_BASE_REF);
  const present = REQUIRED_TEXTS.filter((p) => existsSync(p));
  const requiredBytes = present.reduce((n, p) => n + statSync(p).size, 0);
  const missingTexts = REQUIRED_TEXTS.filter((p) => !existsSync(p));
  const missingPointers = [
    ...missingTexts,
    ...findMissingPointers(present.map((file) => ({ file, text: readFileSync(file, "utf8") }))),
  ];
  const decision = decideDocsGate({
    watched: result.watched,
    docUpdated: result.docUpdated,
    docHasDraft: existsSync(DOC_PATH) && readFileSync(DOC_PATH, "utf8").includes("本 PR"),
    prContext,
    requiredBytes,
    missingPointers,
  });
  if (decision.verdict === "fail-budget") {
    console.error(`文档门禁：失败——编码必读文本合计 ${requiredBytes} 字节，超出预算 ${REQUIRED_TEXT_BUDGET_BYTES}。`);
    console.error("能用 lint/测试/类型表达的规则请转成代码后删文；其余只留指针。");
    process.exit(decision.exitCode);
  }
  if (decision.verdict === "fail-pointer") {
    console.error("文档门禁：失败——必读文本缺失或指向不存在的路径：");
    for (const m of missingPointers) console.error(`  - ${m}`);
    process.exit(decision.exitCode);
  }
  if (decision.verdict === "fail-draft") {
    console.error("文档门禁：失败——main/非 PR 上下文中的架构指针图不得残留状态草稿「本 PR」。");
    console.error("请按 git 历史改成“已合并 #编号”；仍在开的 PR 写“待合 #编号”。");
    process.exit(decision.exitCode);
  }
  if (decision.verdict === "warn-missing") {
    console.warn("文档门禁：警告（不阻断）——本轮改动了调用链关键文件：");
    for (const file of result.watched) console.warn(`  - ${file}`);
    console.warn(`如架构走向或文件职责有变，请同轮更新 ${DOC_PATH}；v0.x 提速期不阻断。`);
    return;
  }
  const tail = result.watched.length ? "指针图已随本轮更新" : "本轮未触碰调用链关键文件";
  console.log(`文档门禁：通过（${tail}；必读文本 ${requiredBytes}/${REQUIRED_TEXT_BUDGET_BYTES} 字节）`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
