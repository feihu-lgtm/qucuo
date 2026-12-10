// 真快轨（v0.x 提速改造第二批重做、第三批并行化）：
//   lane-test  : vitest related <变更文件+守卫白名单> —— 单进程（消二次冷启动），
//                守卫文件作为字面参数直接纳入，绝不被 --changed 式过滤静默成 0 测；
//   lane-light : schemas + copy-gate + 变更文件 eslint + test:server + ratchet 串行。
// 两 lane 并行，任一失败整体非零退出并点名（runParallel）。
// 红线：基线解析失败绝不静默退化成 0 测试——lane-test 回落全量 vitest，并打印响亮证据行。
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { runParallel } from "./runParallel.mjs";

const t0 = Date.now();
const elapsed = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = (msg) => console.log(`[verify:fast ${elapsed()}s] ${msg}`);

function tryGit(args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function resolveBase() {
  for (const ref of ["origin/main", "main"]) {
    if (!tryGit(["rev-parse", "--verify", "--quiet", ref])) continue;
    const mb = tryGit(["merge-base", ref, "HEAD"]);
    if (mb) return { base: mb, via: `merge-base(${ref})` };
    if (tryGit(["rev-parse", ref])) return { base: ref, via: ref };
  }
  return null;
}

export function changedFiles(base) {
  // -z NUL 分隔：默认 quoting 会把中文文件名转成 "\351\261\244..." 八进制转义，
  // existsSync 对转义形全部落空——中文文件名占大半的本仓会被静默漏测（Review 实证）。
  const tracked = tryGit(["diff", "--name-only", "-z", "--diff-filter=ACMR", base]) || "";
  const untracked = tryGit(["ls-files", "-z", "--others", "--exclude-standard"]) || "";
  const split = (x) => x.split("\0").filter(Boolean);
  const files = [...new Set([...split(tracked), ...split(untracked)])];
  return files.filter((f) => existsSync(f));
}

const LINT_RE = /^(src\/.*\.(js|jsx)|e2e\/.*\.mjs)$/;
// src/** 任意扩展名都喂 related——.json/.snap 也是测试依赖（协调者修1）；
// .snap 变更另映射同名测试文件直接纳入（snap 本身不被任何文件 import，related 分析不到）。
const SRC_RE = /^(src|scripts)\//;
// 静态守卫白名单：无论变更什么都必跑——它们守的是仓库级红线而非单文件行为。
// 凡是自己扫目录（readdirSync/glob）的仓库级守卫，vitest related 都分析不到依赖，必须列在这里——
// 漏列会让 PR 快轨放行、main 全量才红（unusedExports、dungeonPluginBoundary 实证），verifyFast.test.mjs 锁住。
export const GUARD_TESTS = [
  "src/tests/repoGuards.test.js", "src/boundary.test.js", "src/tests/dependencyGuards.test.js",
  "src/tests/unusedExports.test.js", "src/tests/dungeonPluginBoundary.test.js", "src/tests/kitchenPluginBoundary.test.js", "src/tests/importCycles.test.js", "src/tests/tierNameGuard.test.js",
  "src/tests/liveStealablesQuestGuard.test.js", "src/tests/logTypes.test.js", "src/tests/noPrefabNarration.test.js",
  // noPrefabPools 自扫 src 拦成句的预制池（X6 收紧后改为目录扫描），related 分析不到
  "src/tests/noPrefabPools.test.js",
  "src/tests/signatureMovesetStable.test.js", "src/tests/uiTypeScale.test.js",
  // turnEntrance 自扫 hooks 目录枚举 handler 登记，related 分析不到——#875 漏登记 main 红实证
  "src/app/hooks/turnEntrance.test.js",
  // customs 自扫风俗包目录校验结构/名录/种子非正文，related 分析不到——设计稿 §6.4 验收锁
  "src/plugins/dungeon/data/customs/customs.test.js",
];
const ART_GUARD = "src/ui/art/hero54EdgeGuard.test.js";

async function main() {
  const resolved = resolveBase();
  const files = resolved ? changedFiles(resolved.base) : [];
  if (!resolved) {
    log("警告：比对基线不可解析（非 git 环境或无 main）——vitest 与 eslint 均回落全量，绝不空跑");
  } else {
    log(`base=${resolved.base.slice(0, 10)}（${resolved.via}）changed=${files.length}`);
  }

  const lintFiles = files.filter((f) => LINT_RE.test(f));
  const relatedInputs = files.filter((f) => SRC_RE.test(f));
  for (const f of files) {
    if (f.endsWith(".snap")) {
      // __snapshots__/x.test.js.snap → x.test.js；存在即纳入直跑
      const base = f.replace(/__snapshots__\//, "").replace(/\.snap$/, "");
      if (existsSync(base) && !relatedInputs.includes(base)) relatedInputs.push(base);
    }
  }
  const guardFiles = [...GUARD_TESTS];
  if (files.some((f) => f.startsWith("public/art/"))) guardFiles.push(ART_GUARD);

  // harness 级文件（vite 配置/测试基建脚本/package.json）改动=全部测试都可能受牵连，
  // 但它们不在 SRC_RE 的 related 输入里——检出即全量回落，不许只跑白名单（Review 实证）。
  const HARNESS_RE = /^(vite\.config[^/]*\.js|scripts\/(verifyFast|verifyFastLight|verifyAll|verifyAllLight|classifyTests|runParallel)\.mjs|package\.json|package-lock\.json)$/;
  const harnessHit = files.filter((f) => HARNESS_RE.test(f));

  // ── lane-test 命令组装 ──
  let testArgs;
  let testMode;
  // 防陈旧证据：先删 JSON 报告——vitest 早期崩溃时若读到上次计数就是假证据（协调者修3）。
  try { unlinkSync(".vitest-fast-report.json"); } catch { /* 不存在正好 */ }
  const REPORTER_ARGS = ["--reporter=default", "--reporter=json", "--outputFile=.vitest-fast-report.json"];
  if (!resolved || harnessHit.length) {
    if (harnessHit.length) log(`harness 级变更 ${harnessHit.length} 个（${harnessHit.slice(0, 3).join("、")}）——vitest 全量回落`);
    testArgs = ["vitest", "run", "--passWithNoTests", ...REPORTER_ARGS];
    testMode = "全量回落";
  } else {
    // 单进程：related 对源码参数做静态引用分析、对测试文件参数直接纳入——
    // 守卫因此必然执行（不经过 --changed 的交集过滤）。
    testArgs = ["vitest", "related", ...relatedInputs, ...guardFiles, "--passWithNoTests", ...REPORTER_ARGS];
    testMode = `related 变更${relatedInputs.length}+守卫${guardFiles.length}`;
  }
  log(`lane-test: vitest ${testMode}；lane-light: schemas/copy/eslint${lintFiles.length ? `(变更${lintFiles.length})` : ""}/server/ratchet 并行`);

  const { failed, outputs } = await runParallel([
    { label: "vitest", cmd: "npx", args: testArgs },
    {
      label: "light-checks",
      cmd: "node",
      args: ["scripts/verifyFastLight.mjs", ...(resolved ? lintFiles : ["--full-eslint"])],
      env: resolved ? {} : { VERIFY_FAST_FULL: "1" },
    },
  ]);

  // 按 lane 整段回放，日志清晰
  for (const [label, out] of outputs) {
    console.log(`\n===== [verify:fast:${label}] =====`);
    process.stdout.write(out);
    if (!out.endsWith("\n")) process.stdout.write("\n");
  }

  // ── 守卫执行证据：JSON reporter 逐文件计数（协调者令④）——非 TTY 下 default
  // reporter 不打印单行文件计数，故用 --reporter=json 落盘解析，抓不到即告警不静默。
  const vitestOut = outputs.get("vitest") || "";
  const clean = vitestOut.replace(/\u001b\[[0-9;]*m/g, "");
  const evidence = [];
  let jsonCounts = null;
  try {
    const report = JSON.parse(readFileSync(".vitest-fast-report.json", "utf8"));
    // 只计非 skipped——全跳过的守卫等于没跑（repo 铁律零跳过，Review 实证计数会虚胖）
    jsonCounts = new Map((report.testResults || []).map((t) => [
      t.name,
      (t.assertionResults || []).filter((a) => a.status !== "skipped").length,
    ]));
  } catch { /* 极早期失败时无报告 */ }
  for (const g of guardFiles) {
    let hit = null;
    if (jsonCounts) {
      for (const [name, count] of jsonCounts) {
        if (name.endsWith(g)) { hit = count; break; }
      }
    }
    evidence.push(hit !== null ? `${g}: ${hit} tests` : `${g}: 未执行（告警！）`);
  }
  const filesLine = clean.match(/Test Files\s+(.+)/);
  const affectedLine = clean.match(/Affected\s+(.+)/);
  log(`vitest 证据：${filesLine ? `Test Files ${filesLine[1].trim()}` : "无"}${affectedLine ? `，Affected ${affectedLine[1].trim()}` : ""}；守卫计数 ${evidence.join(" | ")}`);

  // 守卫硬门槛（协调者修2）：非全量模式下任一守卫未执行或 0 测=门禁失效，必须失败。
  const guardMissing = evidence.filter((e) => e.includes("未执行") || /: 0 tests/.test(e));
  if (!testMode.includes("全量") && guardMissing.length) {
    console.error(`[verify:fast] 守卫白名单未全部执行：${guardMissing.join("、")}——拒绝放行`);
    process.exitCode = 1; // 只设退出码、不立即结束进程：CI 管道里未排空的回放日志会被截断
    return;
  }
  if (failed.length) {
    console.error(`[verify:fast] 失败 ${failed.length} 个并行子任务：${failed.map((f) => f.label).join("、")}`);
    process.exitCode = 1;
    return;
  }
  log(`全部通过，墙钟 ${elapsed()}s`);
}

// 入口守卫：verifyFast.test.mjs 只 import changedFiles——无守卫会在全量套件里
// 递归引爆整套验证（Review 实证），main 只在直接执行时跑。
if (process.argv[1] && process.argv[1].endsWith("verifyFast.mjs")) main();
