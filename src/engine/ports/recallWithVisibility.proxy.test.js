import { describe, expect, it, vi } from "vitest";

// 召回入口把主配置的 corsProxy 带给精排；向量与记忆库在这里替身掉，只看传参。
const rerankCalls = [];
vi.mock("./embeddingService.js", () => ({
  embeddingReady: () => true,
  embeddingFingerprint: () => "fp",
  getEmbedding: async () => Float32Array.from([1, 0]),
}));
vi.mock("../../infra/memoryStore.js", () => ({
  getAllMemories: async () => [
    { id: "a", text: "少侠答应才旦帮他找回丢的羊。", fingerprint: "fp", embedding: [1, 0], visibility: "public", turn: 1 },
    { id: "b", text: "少侠答应梅朵去看赛马。", fingerprint: "fp", embedding: [0.9, 0.1], visibility: "public", turn: 2 },
    { id: "c", text: "少侠在茶铺歇脚。", fingerprint: "fp", embedding: [0.8, 0.2], visibility: "public", turn: 3 },
  ],
}));
vi.mock("./rerank.js", () => ({
  rerank: async (_q, _cands, cfg) => { rerankCalls.push(cfg); return null; },
  applyRerank: (hits) => hits,
}));

const { recallWithVisibility } = await import("./recallWithVisibility.js");

describe("召回精排沿用主配置的 CORS 代理", () => {
  it("rerank 收到 cfg.corsProxy", async () => {
    const proxy = "https://argonmeow.online/qucuo-proxy/?url=";
    const out = await recallWithVisibility({
      cfg: { rerankEnabled: true, rerankEndpoint: "https://api.siliconflow.cn/v1", rerankApiKey: "k", corsProxy: proxy },
      queryText: "找羊", contextText: "", topK: 2,
    });
    expect(out).not.toBeNull();
    expect(rerankCalls).toHaveLength(1);
    expect(rerankCalls[0].corsProxy).toBe(proxy);
  });
});
