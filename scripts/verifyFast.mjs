// 真快轨（v0.x 提速改造第二批）：PR 迭代与 PR CI 用——只跑与变更相关的测试，全量回归留给 main push。
// 构成：checkStrictSchemas + checkPromptCopy + 变更文件 eslint + vitest --changed(merge-base)
//      + 静态守卫必跑白名单（repoGuards/boundary/dependencyGuards，diff 命中 public/art/** 追加 hero54EdgeGuard）
//      + test:server + ratchet。
// 红线：基线解析失败绝不静默退化成 0 测试——回落全量 vitest + 全量 eslint，并打印响亮证据行。
import { execFileSync, execSync } from "node:child_process";
import { existsSync } from "node:fs";

const t0 = Date.now();
const elapsed = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = (msg) => console.log(`[verify:fast ${elapsed()}s] ${msg}`);

function run(cmd, args, label) {
  log(`${label} 开始`);
  // Windows 上 npx/npm 是 .cmd 批处理垫片，不走 shell 起不来（Review 实证）。
  execFileSync(cmd, args, { stdio: "inherit", cwd: process.cwd(), shell: process.platform === "win32" });
  log(`${label} 通过`);
}

function tryGit(args) {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

// ── 1) 解析比对基线：merge-base(origin/main, HEAD)。找不到也不许静默——回落全量。 ──
function resolveBase() {
  const candidates = ["origin/main", "main"];
  for (const ref of candidates) {
    if (!tryGit(["rev-parse", "--verify", "--quiet", ref])) continue;
    const mb = tryGit(["merge-base", ref, "HEAD"]);
    if (mb) return { base: mb, via: `merge-base(${ref})` };
    if (tryGit(["rev-parse", ref])) return { base: ref, via: ref };
  }
  return null;
}

// 变更文件清单：工作树相对基线（含未提交改动，本地迭代才不虚跑）+ 未跟踪新文件。
function changedFiles(base) {
  const tracked = tryGit(["diff", "--name-only", "--diff-filter=ACMR", base]) || "";
  const untracked = tryGit(["ls-files", "--others", "--exclude-standard"]) || "";
  const files = [...new Set([...tracked.split("\n"), ...untracked.split("\n")].filter(Boolean))];
  return files.filter((f) => existsSync(f));
}

const LINT_RE = /^(src\/.*\.(js|jsx)|e2e\/.*\.mjs)$/;
// 静态守卫白名单：无论变更什么都必跑——它们守的是仓库级红线而非单文件行为。
const GUARD_TESTS = ["src/tests/repoGuards.test.js", "src/boundary.test.js", "src/tests/dependencyGuards.test.js"];
const ART_GUARD = "src/ui/art/hero54EdgeGuard.test.js";

function main() {
  const started = Date.now();
  run("node", ["scripts/checkStrictSchemas.mjs"], "schemas");
  run("node", ["scripts/checkPromptCopy.mjs"], "copy-gate");

  const resolved = resolveBase();
  const files = resolved ? changedFiles(resolved.base) : [];
  if (!resolved) {
    log("警告：比对基线不可解析（非 git 环境或无 main）——回落全量 vitest + 全量 eslint，绝不空跑");
  } else {
    log(`base=${resolved.base.slice(0, 10)}（${resolved.via}）changed=${files.length}`);
  }

  // ── 2) eslint：只查变更的 src/e2e 文件；无基线或无变更时分别回落/跳过，都打印证据 ──
  const lintFiles = files.filter((f) => LINT_RE.test(f));
  if (!resolved) {
    run("npx", ["eslint", "src/**/*.{js,jsx}", "e2e/**/*.mjs"], "eslint(全量回落)");
  } else if (lintFiles.length) {
    log(`eslint 变更文件 ${lintFiles.length} 个`);
    run("npx", ["eslint", ...lintFiles], "eslint(changed)");
  } else {
    log("eslint：无 src/e2e 变更文件，跳过（有证据非静默）");
  }

  // ── 3) vitest --changed + 守卫白名单 ──
  const guardFiles = [...GUARD_TESTS];
  if (files.some((f) => f.startsWith("public/art/"))) guardFiles.push(ART_GUARD);
  if (!resolved) {
    run("npx", ["vitest", "run", "--passWithNoTests"], "vitest(全量回落)");
  } else {
    // 分两次调用：--changed 与位置参数是交集而非并集——同次调用会把守卫静默过滤成 0 测试。
    log(`vitest --changed ${resolved.base.slice(0, 10)}`);
    run("npx", ["vitest", "run", "--changed", resolved.base, "--passWithNoTests"], "vitest(--changed)");
    // 守卫白名单必跑：不带 --passWithNoTests，过滤不到就直接失败——不许静默少跑。
    log(`静态守卫白名单 ${guardFiles.length} 个必跑`);
    run("npx", ["vitest", "run", ...guardFiles], "vitest(守卫白名单)");
  }

  run("npm", ["run", "test:server"], "test:server");
  run("node", ["scripts/ratchet.mjs"], "ratchet");
  log(`全部通过，墙钟 ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

main();
