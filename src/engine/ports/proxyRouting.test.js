import { afterEach, describe, expect, it, vi } from "vitest";
import { getEmbedding } from "./embeddingService.js";
import { rerank } from "./rerank.js";

// 记忆向量与召回精排此前直连，不经玩家的 CORS 代理；多数向量服务不放行浏览器直连。

afterEach(() => vi.unstubAllGlobals());

const PROXY = "https://argonmeow.online/qucuo-proxy/?url=";

describe("向量与精排经代理", () => {
  it("getEmbedding 按主配置的 corsProxy 改写地址", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ data: [{ embedding: [0.1, 0.2] }] }), { status: 200 });
    }));
    const cfg = {
      embeddingEnabled: true, embeddingKey: "k", embeddingModel: "BAAI/bge-m3",
      embeddingEndpoint: "https://api.siliconflow.cn/v1/embeddings", corsProxy: PROXY,
    };
    const vec = await getEmbedding(cfg, "少侠答应才旦找羊");
    expect(vec).toBeInstanceOf(Float32Array);
    expect(urls).toEqual([PROXY + encodeURIComponent("https://api.siliconflow.cn/v1/embeddings")]);
  });

  it("getEmbedding 没填代理、非本地页面时直连", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ data: [{ embedding: [1] }] }), { status: 200 });
    }));
    await getEmbedding({ embeddingEnabled: true, embeddingKey: "k", embeddingModel: "m", embeddingEndpoint: "https://e.example/v1/embeddings" }, "x");
    expect(urls).toEqual(["https://e.example/v1/embeddings"]);
  });

  it("rerank 按传入的 corsProxy 改写地址", async () => {
    const urls = [];
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ results: [{ index: 0, relevance_score: 0.9 }, { index: 1, relevance_score: 0.8 }] }), { status: 200 });
    }));
    const rows = await rerank("找羊", [{ id: "a", text: "甲" }, { id: "b", text: "乙" }], {
      endpoint: "https://api.siliconflow.cn/v1", apiKey: "k", corsProxy: PROXY,
    });
    expect(rows).not.toBeNull();
    expect(urls).toEqual([PROXY + encodeURIComponent("https://api.siliconflow.cn/v1/rerank")]);
  });
});
