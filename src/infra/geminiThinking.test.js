import { describe, expect, it } from "vitest";
import { applyThinkingGemini, geminiMinThinkingLevel, isGemini25Model, isGeminiLevelThinkingModel, normalizeGeminiModelId } from "./providers.js";

describe("applyThinkingGemini", () => {
  it("disableThinking=true 时禁用或压低各代 Gemini 思考预算", () => {
    const g25Flash = {};
    applyThinkingGemini(g25Flash, { model: "gemini-2.5-flash", thinkingMode: "high" }, { disableThinking: true });
    expect(g25Flash.thinkingConfig).toEqual({ thinkingBudget: 0 });

    const g25Pro = {};
    applyThinkingGemini(g25Pro, { model: "gemini-2.5-pro", thinkingMode: "high" }, { disableThinking: true, thinkingBudget: 0 });
    expect(g25Pro.thinkingConfig).toEqual({ thinkingBudget: 128 });

    const g3Flash = {};
    applyThinkingGemini(g3Flash, { model: "gemini-3-flash-preview", thinkingMode: "high" }, { disableThinking: true });
    expect(g3Flash.thinkingConfig).toEqual({ thinkingLevel: "minimal" });

    const g3Pro = {};
    applyThinkingGemini(g3Pro, { model: "gemini-3-pro-preview", thinkingMode: "high" }, { disableThinking: true });
    expect(g3Pro.thinkingConfig).toEqual({ thinkingLevel: "low" });
  });

  it("未传 disableThinking 时：3.x 思考关也显式下最低档（WIRE-1B，省略会被服务端默认高思考吃光输出）", () => {
    const g3Off = {};
    applyThinkingGemini(g3Off, { model: "gemini-3-flash-preview", thinkingMode: "off" });
    expect(g3Off.thinkingConfig).toEqual({ thinkingLevel: "minimal" });

    const g25Med = {};
    applyThinkingGemini(g25Med, { model: "gemini-2.5-flash", thinkingMode: "medium" });
    expect(g25Med.thinkingConfig?.thinkingBudget).toBeGreaterThan(0);
  });
});

// WIRE-1B：2.5 → 3.0 → 3.5/3.6/3.7/3.8 → 4-argon/hydrogen/carbon 全谱系，按 main@5d29463 真 Key 探测结果钉住。
const LADDER = [
  // [模型, 关思考最低档]
  ["gemini-3-flash-preview", "minimal"], ["gemini-3.5-flash", "minimal"], ["gemini-3.6-flash", "minimal"],
  ["gemini-3.1-flash-lite", "minimal"], ["gemini-3.5-flash-lite", "minimal"],
  ["gemini-3.7-flash", "low"], ["gemini-3.8-flash", "low"], ["gemini-3.1-pro-preview", "low"],
  ["gemini-4-argon", "low"], ["gemini-4-hydrogen", "low"], ["gemini-4-carbon", "low"],
  ["gemini-2.5-flash", "low"], ["gemini-2.5-pro", "low"], ["gemini-5-unknown", "low"],
];

describe("WIRE-1B Gemini 型号口径", () => {
  it("normalizeGeminiModelId 去空白并剥任意多层服务商前缀", () => {
    for (const raw of ["gemini-3.8-flash", " google/gemini-3.8-flash ", "google-vertex/gemini-3.8-flash", "opencode-go/gemini-3.8-flash", "aistudio/pg/gemini-3.8-flash"]) {
      expect(normalizeGeminiModelId(raw)).toBe("gemini-3.8-flash");
    }
    expect(normalizeGeminiModelId(undefined)).toBe("");
  });

  it("2.5 与 3.x/4.x 分档互斥，2.0 两头都不算", () => {
    for (const m of ["gemini-2.5-flash", "google/gemini-2.5-pro", "gemini-2.5"]) {
      expect([isGemini25Model(m), isGeminiLevelThinkingModel(m)]).toEqual([true, false]);
    }
    for (const m of ["gemini-3-flash-preview", "gemini-3.8-flash", "gemini-4-carbon", "google/gemini-4.1-pro", "gemini-4"]) {
      expect([isGemini25Model(m), isGeminiLevelThinkingModel(m)]).toEqual([false, true]);
    }
    for (const m of ["gemini-2.0-flash", "gemini-30-x", "gpt-5.6", ""]) {
      expect([isGemini25Model(m), isGeminiLevelThinkingModel(m)]).toEqual([false, false]);
    }
  });

  it("geminiMinThinkingLevel：只有实测支持 minimal 的 flash 返回 minimal，其余一律 low", () => {
    for (const [m, want] of LADDER) {
      expect(geminiMinThinkingLevel(m)).toBe(want);
      expect(geminiMinThinkingLevel(`google/${m}`)).toBe(want);
    }
  });

  it("原生通道：3.x/4.x 关思考与短调用都下最低安全档，开思考透传档位", () => {
    for (const [m, want] of LADDER.filter(([id]) => isGeminiLevelThinkingModel(id))) {
      for (const [cfg, opts] of [[{ model: m, thinkingMode: "off" }, {}], [{ model: m, thinkingMode: "high" }, { disableThinking: true }]]) {
        const g = {};
        applyThinkingGemini(g, cfg, opts);
        expect(g.thinkingConfig).toEqual({ thinkingLevel: want });
      }
      const on = {};
      applyThinkingGemini(on, { model: m, thinkingMode: "medium" });
      expect(on.thinkingConfig).toEqual({ thinkingLevel: "medium" });
    }
  });

  it("原生通道：2.5 Pro 思考关也兜底 128，2.5 Flash 关思考为 0，custom 预算照给", () => {
    const pro = {};
    applyThinkingGemini(pro, { model: "gemini-2.5-pro", thinkingMode: "off" });
    expect(pro.thinkingConfig).toEqual({ thinkingBudget: 128 });
    const flash = {};
    applyThinkingGemini(flash, { model: "gemini-2.5-flash", thinkingMode: "off" });
    expect(flash.thinkingConfig).toEqual({ thinkingBudget: 0 });
    const custom = {};
    applyThinkingGemini(custom, { model: "gemini-2.5-flash", thinkingMode: "custom", thinkingBudget: 3000 });
    expect(custom.thinkingConfig).toEqual({ thinkingBudget: 3000 });
  });

  it("原生通道：2.0 等更早型号思考关且无显式预算时不注入 thinkingConfig", () => {
    for (const opts of [{}, { disableThinking: true }]) {
      const g = {};
      applyThinkingGemini(g, { model: "gemini-2.0-flash", thinkingMode: "off" }, opts);
      expect(g).not.toHaveProperty("thinkingConfig");
    }
    const explicit = {};
    applyThinkingGemini(explicit, { model: "gemini-2.0-flash", thinkingMode: "off" }, { disableThinking: true, thinkingBudget: 256 });
    expect(explicit.thinkingConfig).toEqual({ thinkingBudget: 256 });
    const medium = {};
    applyThinkingGemini(medium, { model: "gemini-2.0-flash", thinkingMode: "medium" });
    expect(medium.thinkingConfig).toEqual({ thinkingBudget: 2048 });
  });
});
