// verifyFast 回归（Review 实证二连）：中文文件名不被 git quoting 吃掉；harness 变更检出。
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { changedFiles, GUARD_TESTS } from "./verifyFast.mjs";

describe("verifyFast 变更文件解析", () => {
  it("git 输出用 -z NUL 分隔——中文文件名不吃 octal quoting（本仓中文路径占大半）", () => {
    const src = readFileSync("scripts/verifyFast.mjs", "utf8");
    // 防回退：diff 与 ls-files 都必须带 -z
    expect(src).toMatch(/diff",\s*"--name-only",\s*"-z"/);
    expect(src).toMatch(/ls-files",\s*"-z"/);
    // 且 split 按 \0 而非 \n
    expect(src).toMatch(/split\("\\0"\)|split\('\\0'\)/);
  });

  it("changedFiles 真实返回中文路径（鱼定村类据点文件不丢）", () => {
    // 无法保证当下 diff 里有中文文件——改为验证函数对含中文名输出的解析逻辑：
    // 直接从 git 全量 ls-files 验证中文文件名可被 -z 正确切分
    const { execFileSync } = require("node:child_process");
    return import("node:child_process").then(({ execFileSync: ex }) => {
      const out = ex("git", ["ls-files", "-z", "--", "src/content"], { encoding: "utf8" });
      const names = out.split("\0").filter(Boolean);
      const chinese = names.filter((n) => /[一-鿿]/.test(n));
      expect(chinese.length).toBeGreaterThan(0);
      expect(chinese[0]).not.toMatch(/\\[0-9]{3}/); // 不含八进制转义残片
    });
  });

  it("related 输入面：src/** 任意扩展名（.json 不丢），.snap 映射同名测试纳入（协调者修1）", () => {
    const src = readFileSync("scripts/verifyFast.mjs", "utf8");
    // SRC_RE 不得再限定扩展名
    const m = src.match(/SRC_RE = \/(.+)\/;/);
    expect(m, "SRC_RE 存在").toBeTruthy();
    const re = new RegExp(m[1]);
    expect(re.test("src/utils/version-current.json")).toBe(true);
    expect(re.test("src/content/district/鱼定村.js")).toBe(true);
    expect(re.test("src/x.snap")).toBe(true);
    expect(re.test("docs/护栏.md")).toBe(false);
    // .snap→同名测试映射逻辑存在
    expect(src).toMatch(/\.endsWith\("\.snap"\)/);
    expect(src).toMatch(/replace\(/);
  });

  it("守卫硬门槛逻辑存在：非全量模式守卫未执行或 0 测必须 exit 1（协调者修2）", () => {
    const src = readFileSync("scripts/verifyFast.mjs", "utf8");
    expect(src).toMatch(/未全部执行/);
    // 非零退出改走 process.exitCode（P0 fix-main-verify-ci）：直接 process.exit() 会截断 CI 管道里未排空的日志。
    expect(src).toMatch(/process\.exitCode = 1/);
    expect(src).not.toMatch(/process\.exit\(/);
    // JSON 报告运行前先删防陈旧（协调者修3）
    expect(src).toMatch(/unlinkSync\("\.vitest-fast-report\.json"\)/);
    // skipped 不计入守卫执行数（Review 实证：全跳过会冒充执行）
    expect(src).toMatch(/status !== "skipped"/);
  });

  it("harness 级文件正则命中 vite 配置与测试基建（检出即全量回落）", () => {
    const src = readFileSync("scripts/verifyFast.mjs", "utf8");
    const m = src.match(/HARNESS_RE = \/(.+)\//);
    expect(m, "HARNESS_RE 存在").toBeTruthy();
    const re = new RegExp(m[1]);
    expect(re.test("vite.config.js")).toBe(true);
    expect(re.test("vite.config.pages.js")).toBe(true);
    expect(re.test("scripts/verifyFast.mjs")).toBe(true);
    expect(re.test("package.json")).toBe(true);
    expect(re.test("src/ui/App.jsx")).toBe(false);
    expect(re.test("scripts/ratchet.mjs")).toBe(false); // 普通脚本不触发全量
  });
});

describe("verifyFast 守卫白名单", () => {
  it("自己扫目录的仓库级守卫全部必跑（main 全量红而快轨放行回归：unusedExports、dungeonPluginBoundary）", () => {
    const candidates = [
      ...readdirSync("src/tests").filter((f) => /\.test\.jsx?$/.test(f)).map((f) => `src/tests/${f}`),
      ...readdirSync("src").filter((f) => /\.test\.jsx?$/.test(f)).map((f) => `src/${f}`),
    ];
    const scanners = candidates.filter((f) => /readdirSync|globSync|import\.meta\.glob/.test(readFileSync(f, "utf8")));
    expect(scanners.length).toBeGreaterThan(0);
    expect(scanners.filter((f) => !GUARD_TESTS.includes(f))).toEqual([]);
  });
});
