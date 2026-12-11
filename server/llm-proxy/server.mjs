#!/usr/bin/env node
// 曲措 LLM 透传代理（生产服务）。只用 Node 内置模块，无需 npm install。
// 用法与环境变量见同目录 README.md；部署示例见 docs/LLM代理部署.md。
import http from "node:http";
import { readFileSync } from "node:fs";
import { createLlmProxyHandler, formatLogLine, optionsFromEnv } from "./proxyCore.mjs";

const hostsFile = JSON.parse(readFileSync(new URL("./allowedHosts.json", import.meta.url), "utf8"));
const config = optionsFromEnv(process.env, hostsFile.hosts || []);
const quiet = /^(1|true|yes|on)$/i.test(String(process.env.LLM_PROXY_QUIET || ""));

const handler = createLlmProxyHandler({
  ...config.proxy,
  log: quiet ? null : (entry) => process.stdout.write(formatLogLine(entry) + "\n"),
});

const mount = config.mount;
const mountBare = mount.length > 1 ? mount.slice(0, -1) : mount;

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url || "/", "http://proxy.local").pathname;
  if (pathname === `${mount}healthz`) {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  if (pathname === mount || pathname === mountBare) {
    handler(req, res).catch((e) => {
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json; charset=utf-8", "x-qucuo-proxy": "1" });
        res.end(JSON.stringify({ error: "代理内部错误", code: "upstream_failed" }));
      } else {
        res.destroy(e);
      }
    });
    return;
  }
  res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ error: "not found" }));
});

// 长输出的非流式调用可能几分钟才回首字节；超时交给 handler 自己的 headers/idle 计时器。
server.requestTimeout = 0;

server.listen(config.port, config.host, () => {
  const p = config.proxy;
  process.stdout.write(
    `llm-proxy 已启动：http://${config.host}:${config.port}${mount}\n`
    + `  允许主机 ${p.allowAnyHost ? "任意 https（私网拦截开启）" : `${p.allowedHosts.length} 个`}；`
    + `允许来源 ${p.allowedOrigins.join(", ") || "（仅同源）"}；`
    + `限流 ${p.rateLimit ? `${p.rateLimit.max}/分钟` : "关闭"}；`
    + `信任反代 ${p.trustProxy ? "是" : "否"}\n`,
  );
});

const shutdown = () => server.close(() => process.exit(0));
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
