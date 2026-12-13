// 模型与周边接口请求的地址改写，全仓唯一一处。
// 同源目标直连。本机与局域网目标（玩家自己的模型服务）：本地运行（localhost 页）时交给同源
// /api/proxy，由 Node 代发、不带浏览器 Origin，本机服务按本机程序放行，不用另开跨域；
// 线上页与 127.0.0.1 页直连（托管代理连不到玩家的电脑，也拒转内网地址）。其余目标优先沿用
// 显式代理，线上网页自动使用部署默认代理。
// 本地判断只认 hostname === "localhost"，刻意不含 127.0.0.1：e2e 夹具把 vite 起在
// 127.0.0.1 上，靠直连让 page.route("https://api.deepseek.com/**") 之类的拦截生效。
// 采样代理（scripts/sampling/proxy.mjs，127.0.0.1:5411）要的 x-qucuo-* 归属头，
// 本地运行时由 /api/proxy 一并转给本机目标（devProxyOptions 的 forwardSamplingHeaders）。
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

function bareHost(hostname) {
  return String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
}

// 回环：localhost 与它的子域、整个 127.0.0.0/8、::1。
export function isLoopbackHost(hostname) {
  const host = bareHost(hostname);
  return host === "localhost" || host.endsWith(".localhost") || host === "::1" || /^127\.\d+\.\d+\.\d+$/.test(host);
}

// 局域网：RFC 1918 私有段、链路本地、IPv6 唯一本地与链路本地、.local 主机名。
export function isPrivateLanHost(hostname) {
  const host = bareHost(hostname);
  return /^10\.\d+\.\d+\.\d+$/.test(host)
    || /^192\.168\.\d+\.\d+$/.test(host)
    || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
    || /^169\.254\.\d+\.\d+$/.test(host)
    || /^f[cd][0-9a-f]{0,2}:/.test(host)
    || /^fe[89ab][0-9a-f]?:/.test(host)
    || host.endsWith(".local");
}

function pageOrigin() {
  const origin = typeof window !== "undefined" ? window.location?.origin : undefined;
  return origin && origin !== "null" ? origin : undefined;
}

function parseUrl(url) {
  if (typeof url !== "string" || !url.trim()) return null;
  try { return new URL(url, pageOrigin()); } catch { return null; }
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

// 请求实际要到达的地址：经 /api/proxy 或 CORS 代理改写过的，取 ?url= 里的原目标。
function finalTarget(url) {
  const parsed = parseUrl(url);
  if (!parsed) return null;
  const inner = parsed.searchParams.get("url");
  if (inner && (parsed.pathname.endsWith("/api/proxy") || parsed.pathname.endsWith("/cors-proxy/"))) {
    return parseUrl(inner) || parsed;
  }
  return parsed;
}

// 目标是玩家自己的机器或局域网：失败说明据此换成「你电脑上的模型服务」口径。
// 返回 "loopback" | "local" | ""。
export function localTargetOf(url) {
  const target = finalTarget(url);
  if (!target) return "";
  if (isLoopbackHost(target.hostname)) return "loopback";
  if (isPrivateLanHost(target.hostname)) return "local";
  return "";
}

// 线上页直连本机 / 局域网时要声明目标地址空间，Chrome 据此弹「访问本地网络」的询问。
export function targetAddressSpaceFor(url) {
  if (!isOnlineWebPage()) return "";
  const target = parseUrl(url);
  if (!target || target.origin === pageOrigin()) return "";
  if (isLoopbackHost(target.hostname)) return "loopback";
  if (isPrivateLanHost(target.hostname)) return "local";
  return "";
}

const LOCAL_PROXY_PREFIX = "/api/proxy?url=";

// 只走本地开发代理、从不走玩家代理：ComfyUI 这类本机/自管服务用。
export function withLocalDevProxy(url) {
  return isLocalDevHost() ? LOCAL_PROXY_PREFIX + encodeURIComponent(url) : url;
}

export function withProxy(url, cfg) {
  const target = parseUrl(url);
  if (target && target.origin === pageOrigin()) return url;
  if (target && (isLoopbackHost(target.hostname) || isPrivateLanHost(target.hostname))) return withLocalDevProxy(url);
  const proxy = String(cfg?.corsProxy || "").trim() || (isOnlineWebPage() ? defaultCorsProxy : "");
  if (proxy) return proxy + encodeURIComponent(url);
  return withLocalDevProxy(url);
}
