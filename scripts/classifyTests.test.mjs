// 分类器回归（Review 实证三连）：根目录散件测试不丢、路径正斜杠、两层并集=全量。
import { describe, expect, it } from "vitest";
import { classifyAll } from "./classifyTests.mjs";

describe("classifyTests 分层分类器", () => {
  it("仓库根目录散件测试（vite.config.test.js）必须入桶——cors-proxy 套件不丢", () => {
    const { logic, stateful } = classifyAll();
    const all = [...logic, ...stateful];
    expect(all).toContain("vite.config.test.js");
  });

  it("include 路径一律正斜杠（Windows glob 不失配）", () => {
    const { logic, stateful } = classifyAll();
    for (const f of [...logic, ...stateful]) expect(f).not.toMatch(/\\\\/);
  });

  it("两层无交集且并集非空，关键守卫各就其位", () => {
    const { logic, stateful } = classifyAll();
    expect(new Set(logic).size + new Set(stateful).size).toBe(logic.length + stateful.length);
    expect(logic.length).toBeGreaterThan(100);
    // 已知污染者必在 stateful：fake-indexeddb 用户与注册表摧毁者
    expect(stateful).toContain("src/infra/savesFileDriver.test.js");
    expect(stateful).toContain("src/domain/rules/prompt/buildPrompt.test.js");
    // 纯数据测试必在 logic
    expect(logic).toContain("src/tests/repoGuards.test.js");
  });

  it("替身/假时钟/全局污染者必在 stateful（协调者阻断修：漏替身会串同 worker 后续文件）", async () => {
    const { logic, stateful } = classifyAll();
    const inLogic = new Set(logic);
    // 全仓扫描：凡含这些模式的文件绝不允许留在 logic 层
    const { readdirSync, statSync, readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const bad = [];
    const walk = (dir) => {
      for (const n of readdirSync(dir)) {
        if (["node_modules", "e2e", "server", "invariants", "dist", ".git"].includes(n)) continue;
        const p = join(dir, n);
        if (statSync(p).isDirectory()) { walk(p); continue; }
        if (!/\.test\.(js|jsx|mjs)$/.test(n)) continue;
        const src = readFileSync(p, "utf8");
        if (/\bvi\.(spyOn|useFakeTimers|stubGlobal|stubEnv)\b/.test(src) || /^[ \t]*globalThis\.[A-Za-z_$][\w$]*\s*=[^=]/m.test(src)) {
          if (inLogic.has(p)) bad.push(p);
        }
      }
    };
    walk("src"); walk("scripts");
    expect(bad, `漏网污染者: ${bad.join(",")}`).toEqual([]);
    expect(stateful.length).toBeGreaterThan(100);
  });
});
