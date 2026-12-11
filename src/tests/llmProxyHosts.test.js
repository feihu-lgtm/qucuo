import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROVIDERS } from "../infra/providers.js";
import { FORWARD_REQUEST_HEADERS } from "../../server/llm-proxy/proxyCore.mjs";
import { collectLlmProxyHosts, LLM_PROXY_HOSTS_PATH, renderLlmProxyHostsFile } from "../../scripts/buildLlmProxyHosts.mjs";

// 生产代理的两张清单都从 providers.js 推出来，这里守住「改了厂商忘了同步代理」。

describe("llm-proxy 与 providers.js 同步", () => {
  it("allowedHosts.json 与生成结果逐字一致（改 providers.js 后运行 node scripts/buildLlmProxyHosts.mjs）", () => {
    expect(readFileSync(LLM_PROXY_HOSTS_PATH, "utf8")).toBe(renderLlmProxyHostsFile());
  });

  it("除 Vertex 外每个厂商的主地址与备用地址都在允许列表里", () => {
    const hosts = new Set(collectLlmProxyHosts());
    for (const provider of Object.values(PROVIDERS)) {
      if (provider.protocol === "vertex") continue;
      for (const url of [provider.endpoint, ...provider.altEndpoints.map((a) => a.url)]) {
        expect(hosts.has(new URL(url).hostname), `${provider.id}: ${url}`).toBe(true);
      }
    }
  });

  it("每个厂商的 extraHeaders 都在代理转发白名单里", () => {
    for (const provider of Object.values(PROVIDERS)) {
      for (const name of Object.keys(provider.extraHeaders || {})) {
        expect(FORWARD_REQUEST_HEADERS, `${provider.id}: ${name}`).toContain(name.toLowerCase());
      }
    }
  });

  it("各协议鉴权头都在白名单里", () => {
    for (const name of ["authorization", "x-api-key", "x-goog-api-key", "anthropic-version", "content-type"]) {
      expect(FORWARD_REQUEST_HEADERS).toContain(name);
    }
  });
});
