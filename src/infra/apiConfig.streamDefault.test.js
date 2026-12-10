// 流式输出默认打开（v0.30）：出厂开；旧配置与旧配置档里存的 false 统一打开一次；
// 打过标记之后玩家再手动关掉，照旧尊重。
import { describe, expect, it, beforeEach, vi } from "vitest";
import { defaultConfig, loadConfig, loadConfigProfile, saveConfig } from "./apiConfig.js";

const mem = {};
vi.stubGlobal("localStorage", {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
  clear: () => { for (const k of Object.keys(mem)) delete mem[k]; },
});

const legacy = (fields) => {
  const cfg = { ...defaultConfig(), ...fields };
  delete cfg.streamDefaultMigrated;
  return cfg;
};

describe("流式输出默认打开", () => {
  beforeEach(() => localStorage.clear());

  it("出厂与无存档新用户都是开", () => {
    expect(defaultConfig().streamEnabled).toBe(true);
    expect(loadConfig().streamEnabled).toBe(true);
  });

  it("旧配置里存的 false 统一打开一次，并补上标记", () => {
    localStorage.setItem("wuxia_mud_api_config", JSON.stringify(legacy({ streamEnabled: false })));
    const cfg = loadConfig();
    expect(cfg.streamEnabled).toBe(true);
    expect(cfg.streamDefaultMigrated).toBe(1);
  });

  it("打过标记后玩家再关掉，读回仍是关", () => {
    saveConfig({ ...loadConfig(), streamEnabled: false });
    expect(loadConfig().streamEnabled).toBe(false);
  });

  it("旧配置档取用时同样打开", () => {
    localStorage.setItem("wuxia_mud_api_config_profiles", JSON.stringify({ profiles: [{ name: "旧档", cfg: legacy({ streamEnabled: false }), savedAt: 1 }] }));
    expect(loadConfigProfile("旧档").streamEnabled).toBe(true);
  });
});
