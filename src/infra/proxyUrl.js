// 模型与周边接口请求的地址改写，全仓唯一一处。
// 同源与本机目标直连；其余优先沿用显式代理，线上网页自动使用部署默认代理。
// 本地判断只认 hostname === "localhost"，刻意不含 127.0.0.1：e2e 夹具把 vite 起在
// 127.0.0.1 上，靠直连让 page.route("https://api.deepseek.com/**") 之类的拦截生效；
// 采样代理（scripts/sampling/proxy.mjs，127.0.0.1:5411）也靠直连才能收到 x-qucuo-* 归属头，
// 经 /api/proxy 这些头不会被转发。
export function isLocalDevHost(hostname) {
  const host = hostname ?? (typeof window !== "undefined" ? window.location?.hostname : "");
  return String(host || "").toLowerCase() === "localhost";
}

const BUILTIN_CORS_PROXY = "https://argonmeow.online/cors-proxy/?url=";
let defaultCorsProxy = BUILTIN_CORS_PROXY;

// argon-config.json 的部署默认值独立于玩家配置，旧配置的空串也能沿用。
export function setDefaultCorsProxy(value) {
  defaultCorsProxy = String(value || "").trim() || BUILTIN_CORS_PROXY;
}

function isLoopbackHost(hostname) {
  return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(String(hostname || "").toLowerCase());
}

function isOnlineWebPage() {
  if (typeof window === "undefined" || String(import.meta.env?.VITEST) === "true") return false;
  const { protocol, hostname } = window.location || {};
  const ua = window.navigator?.userAgent || "";
  const embedded = /Electron|WebView|; wv\)/i.test(ua)
    || window.chrome?.webview || window.webkit?.messageHandlers
    || window.ReactNativeWebView || window.__TAURI_INTERNALS__;
  return (protocol === "http:" || protocol === "https:")
    && Boolean(hostname) && !isLoopbackHost(hostname) && !embedded;
}

function isDirectTarget(url) {
  try {
    const origin = typeof window !== "undefined" ? window.location?.origin : undefined;
    const target = new URL(url, origin && origin !== "null" ? origin : undefined);
    return isLoopbackHost(target.hostname) || target.origin === origin;
  } catch {
    return false;
  }
}

const LOCAL_PROXY_PREFIX = "/api/proxy?url=";

// 只走本地开发代理、从不走玩家代理：ComfyUI 这类本机/自管服务用。
export function withLocalDevProxy(url) {
  return isLocalDevHost() ? LOCAL_PROXY_PREFIX + encodeURIComponent(url) : url;
}

export function withProxy(url, cfg) {
  if (isDirectTarget(url)) return url;
  const proxy = String(cfg?.corsProxy || "").trim() || (isOnlineWebPage() ? defaultCorsProxy : "");
  if (proxy) return proxy + encodeURIComponent(url);
  return withLocalDevProxy(url);
}
