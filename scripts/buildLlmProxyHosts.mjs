// 生成 server/llm-proxy/allowedHosts.json：生产代理的允许主机列表。
// 来源是 src/infra/providers.js 每个厂商的 endpoint 与 altEndpoints（Vertex 走 Google OAuth、不经代理，排除）。
// 改了 providers.js 之后运行：node scripts/buildLlmProxyHosts.mjs
// src/tests/llmProxyHosts.test.js 会比对生成结果与仓库里的文件，漂移即 CI 失败。
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PROVIDERS } from "../src/infra/providers.js";

export const LLM_PROXY_HOSTS_PATH = new URL("../server/llm-proxy/allowedHosts.json", import.meta.url);

export function collectLlmProxyHosts(providers = PROVIDERS) {
  const hosts = new Set();
  for (const provider of Object.values(providers)) {
    if (provider.protocol === "vertex") continue;
    for (const url of [provider.endpoint, ...(provider.altEndpoints || []).map((alt) => alt.url)]) {
      try { hosts.add(new URL(url).hostname.toLowerCase()); } catch { /* 占位地址跳过 */ }
    }
  }
  return [...hosts].sort();
}

export function renderLlmProxyHostsFile(hosts = collectLlmProxyHosts()) {
  return JSON.stringify({
    _comment: "由 scripts/buildLlmProxyHosts.mjs 从 src/infra/providers.js 生成，勿手改；运维追加主机用环境变量 LLM_PROXY_EXTRA_HOSTS",
    hosts,
  }, null, 2) + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = renderLlmProxyHostsFile();
  writeFileSync(LLM_PROXY_HOSTS_PATH, text);
  process.stdout.write(`已写入 server/llm-proxy/allowedHosts.json（${collectLlmProxyHosts().length} 个主机）\n`);
}
