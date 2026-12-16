import { describe, expect, it } from "vitest";
import { keyCfg, keyringOf, newKeyId, removeKey, upsertKey } from "./keyring.js";

const base = { provider: "custom", apiType: "openai", endpoint: "https://gcli.ggchan.dev/v1/chat/completions", apiKey: "gg", model: "pg-gemini-4-hydrogen", vertexModel: "x" };
const k1 = { id: "k1", name: "智谱", provider: "zhipu", apiType: "openai", endpoint: "", apiKey: "z", model: "glm-4.7-flash", models: ["glm-4.7-flash"] };

describe("钥匙匣", () => {
  it("主钥匙、小钥匙在前，自添钥匙在后", () => {
    const keys = keyringOf({ ...base, keyring: [k1] });
    expect(keys.map((k) => k.id)).toEqual(["main", "small", "k1"]);
    expect(keys[0]).toMatchObject({ name: "主钥匙", ready: true, model: "pg-gemini-4-hydrogen" });
    expect(keys[1]).toMatchObject({ name: "小钥匙", ready: false });
    expect(keys[2]).toMatchObject({ name: "智谱", ready: true });
  });

  it("按钥匙取配置：主钥匙原样；自添钥匙换掉服务商、地址、密钥、型号并剥掉主配置专属字段；缺了回落主钥匙", () => {
    const cfg = { ...base, keyring: [k1] };
    expect(keyCfg(cfg, "main")).toBe(cfg);
    const z = keyCfg(cfg, "k1");
    expect(z).toMatchObject({ provider: "zhipu", apiKey: "z", model: "glm-4.7-flash", keyId: "k1" });
    expect(z).not.toHaveProperty("vertexModel");
    expect(keyCfg(cfg, "k9")).toBe(cfg);
    expect(keyCfg(cfg, "small")).toBe(cfg);
  });

  it("添、改、删钥匙", () => {
    let cfg = { ...base, keyring: [k1] };
    expect(newKeyId(cfg)).toBe("k2");
    cfg = { ...cfg, keyring: upsertKey(cfg, { id: "k2", name: "DeepSeek" }) };
    cfg = { ...cfg, keyring: upsertKey(cfg, { id: "k1", model: "glm-4-flash" }) };
    expect(cfg.keyring.map((k) => [k.id, k.name, k.model])).toEqual([["k1", "智谱", "glm-4-flash"], ["k2", "DeepSeek", undefined]]);
    expect(removeKey(cfg, "k1").map((k) => k.id)).toEqual(["k2"]);
  });
});
