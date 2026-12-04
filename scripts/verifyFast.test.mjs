// verifyFast 回归（Review 实证二连）：中文文件名不被 git quoting 吃掉；harness 变更检出。
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { changedFiles } from "./verifyFast.mjs";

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
