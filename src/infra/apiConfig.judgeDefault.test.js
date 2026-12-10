// 判官双调用出厂关（#522 曾改为默认开，按用户要求改回：每回合多一次调用、费用上涨）；
// 判官管线本身照旧默认开；用户显式存过的值一律尊重（不迁移不改写）。
import { describe, expect, it, beforeEach, vi } from "vitest";
import { defaultConfig, loadConfig } from "./apiConfig.js";

const mem = {};
vi.stubGlobal("localStorage", {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
  clear: () => { for (const k of Object.keys(mem)) delete mem[k]; },
});

describe("判官双调用出厂关", () => {
  beforeEach(() => localStorage.clear());

  it("出厂默认 extractionEnabled 关、judgePipelineEnabled 开", () => {
    const cfg = defaultConfig();
    expect(cfg.extractionEnabled).toBe(false);
    expect(cfg.judgePipelineEnabled).toBe(true);
  });

  it("无存档新用户走单调用", () => {
    expect(loadConfig().extractionEnabled).toBe(false);
  });

  it("老用户显式存过的 false 被尊重，不被翻案", () => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify({ ...defaultConfig(), extractionEnabled: false }));
    expect(loadConfig().extractionEnabled).toBe(false);
  });

  it("老用户显式存过的 true 保持 true", () => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify({ ...defaultConfig(), extractionEnabled: true }));
    expect(loadConfig().extractionEnabled).toBe(true);
  });
});
