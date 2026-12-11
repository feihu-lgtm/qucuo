// 模型与周边接口请求的地址改写，全仓唯一一处。
// ─────────────────────────────────────────────────────────────
// · 玩家填了 CORS 代理：前缀拼接 <代理地址><encodeURIComponent(目标地址)>，
//   代理地址形如 https://<域名>/qucuo-proxy/?url=（server/llm-proxy）。
// · 没填、且页面开在 localhost：走 vite dev / preview 的 /api/proxy（同一份 proxyCore）。
// · 其余直连。
//
// 本地判断只认 hostname === "localhost"，刻意不含 127.0.0.1：e2e 夹具把 vite 起在
// 127.0.0.1 上，靠直连让 page.route("https://api.deepseek.com/**") 之类的拦截生效；
// 采样代理（scripts/sampling/proxy.mjs，127.0.0.1:5411）也靠直连才能收到 x-qucuo-* 归属头，
// 经 /api/proxy 这些头不会被转发。
export function isLocalDevHost(hostname) {
  const host = hostname ?? (typeof window !== "undefined" ? window.location?.hostname : "");
  return String(host || "").toLowerCase() === "localhost";
}

const LOCAL_PROXY_PREFIX = "/api/proxy?url=";

// 只走本地开发代理、从不走玩家代理：ComfyUI 这类本机/自管服务用。
export function withLocalDevProxy(url) {
  return isLocalDevHost() ? LOCAL_PROXY_PREFIX + encodeURIComponent(url) : url;
}

export function withProxy(url, cfg) {
  const proxy = String(cfg?.corsProxy || "").trim();
  if (proxy) return proxy + encodeURIComponent(url);
  return withLocalDevProxy(url);
}
