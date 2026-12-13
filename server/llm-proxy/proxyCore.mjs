// LLM 请求透传代理核心（CORS 中转）。
// ─────────────────────────────────────────────────────────────
// 一份实现三处用：vite dev 与 vite preview 的 /api/proxy 中间件（vite.config.js），
// 以及部署到托管服务器的独立服务（server/llm-proxy/server.mjs）。
//
// 请求格式与客户端 withProxy 的前缀拼接兼容：<代理地址>?url=<encodeURIComponent(目标地址)>。
// 代理无状态：玩家的 Key 只在请求头里过路，不存、不记。
//
// dev 模式放行任意目标（含 http 与本机地址，ComfyUI、本地中转都靠它）；
// 生产模式只放行 https + 允许主机列表，并对解析出的地址做私网拦截（防 SSRF）。
import http from "node:http";
import https from "node:https";
import { lookup as dnsLookup } from "node:dns";
import { BlockList, isIP } from "node:net";

// 转发给厂商的请求头白名单。providers.js 里任何 extraHeaders 的键都必须在这里
//（src/tests/llmProxyHosts.test.js 守门），否则经代理时会被静默丢掉。
export const FORWARD_REQUEST_HEADERS = Object.freeze([
  "content-type",
  "accept",
  "accept-language",
  "authorization",
  "x-api-key",
  "x-goog-api-key",
  "anthropic-version",
  "anthropic-beta",
  "anthropic-dangerous-direct-browser-access",
  "http-referer",
  "x-title",
]);

// 浏览器可能带上、预检必须放行、但不转发给厂商的头：采样归属头只给本地采样代理看。
export const PREFLIGHT_ONLY_HEADERS = Object.freeze(["x-qucuo-lane", "x-qucuo-turn", "x-qucuo-trace"]);

// 跨域响应默认只暴露安全列表头；客户端要读 retry-after 做退避、读 x-qucuo-proxy 区分代理自身报错。
export const EXPOSE_HEADERS = Object.freeze(["retry-after", "content-type", "x-qucuo-proxy"]);

// 代理自身产生的错误码（响应体 { error, code }，响应头 x-qucuo-proxy: 1）。
export const PROXY_ERROR_CODES = Object.freeze([
  "missing_url",
  "bad_url",
  "bad_request",
  "https_only",
  "host_not_allowed",
  "private_address",
  "origin_not_allowed",
  "method_not_allowed",
  "rate_limited",
  "body_too_large",
  "upstream_timeout",
  "upstream_failed",
]);

// undici 透明解压后 content-encoding 与实际字节不符；逐块转发不能保留 length/chunked；
// 上游 cookie 与上游自己的 CORS 头一律不透传。
const DROP_RESPONSE_HEADERS = new Set([
  "content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive",
  "proxy-authenticate", "proxy-authorization", "te", "trailer", "upgrade", "set-cookie", "set-cookie2",
]);

export const DEFAULT_USER_AGENT = "qucuo-llm-proxy";

const DEFAULTS = Object.freeze({
  maxBodyBytes: 20 * 1024 * 1024,
  headersTimeoutMs: 300_000,
  idleTimeoutMs: 300_000,
});

// ── 私网地址判定（SSRF 防护） ──────────────────────────────────
// v4 与 v6 分两张表、按地址族各查各的：Node 的 BlockList 会拿 IPv4 地址去匹配
// ::ffff:0:0/96 这类 v6 规则，混在一张表里会把所有公网 IPv4 都判成内网。
// IPv4 映射的 v6 地址（::ffff:a.b.c.d）整段拦下——正常厂商的域名不会解析到这里。
const PRIVATE_V4 = new BlockList();
for (const [addr, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
]) PRIVATE_V4.addSubnet(addr, prefix, "ipv4");
const PRIVATE_V6 = new BlockList();
for (const [addr, prefix] of [
  ["::", 128], ["::1", 128], ["::ffff:0:0", 96], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
]) PRIVATE_V6.addSubnet(addr, prefix, "ipv6");

export function isPrivateAddress(address) {
  const raw = String(address || "").replace(/^\[|\]$/g, "");
  const family = isIP(raw);
  if (!family) return true; // 认不出的地址按不安全处理
  return family === 4 ? PRIVATE_V4.check(raw, "ipv4") : PRIVATE_V6.check(raw, "ipv6");
}

function privateAddressError(host) {
  const err = new Error(`目标地址解析到内网或保留地址：${host}`);
  err.code = "PRIVATE_ADDRESS";
  return err;
}

// 带私网拦截的上游请求：用 node:http(s) + 自定义 lookup，连接用的正是校验过的那个地址，
// 不存在「先查 DNS 校验、连接时再解析一次被换成内网」的重绑定窗口。
// 返回值与 fetch 响应同形（status / 可迭代 headers / 异步可迭代 body），handler 不区分来源。
export function createGuardedFetch({ isBlocked = isPrivateAddress } = {}) {
  function guardedLookup(hostname, options, callback) {
    const opts = typeof options === "number" ? { family: options } : { ...(options || {}) };
    dnsLookup(hostname, { ...opts, all: true }, (err, addresses) => {
      if (err) return callback(err);
      if (!addresses.length || addresses.some((a) => isBlocked(a.address))) {
        return callback(privateAddressError(hostname));
      }
      if (opts.all) return callback(null, addresses);
      return callback(null, addresses[0].address, addresses[0].family);
    });
  }

  return function guardedFetch(url, init = {}) {
    return new Promise((resolve, reject) => {
      let target;
      try { target = new URL(url); } catch (e) { reject(e); return; }
      const literal = target.hostname.replace(/^\[|\]$/g, "");
      if (isIP(literal) && isBlocked(literal)) { reject(privateAddressError(target.hostname)); return; }
      const mod = target.protocol === "http:" ? http : https;
      const req = mod.request(target, {
        method: init.method || "GET",
        headers: init.headers || {},
        lookup: guardedLookup,
      }, (resp) => {
        const headers = new Map();
        for (const [k, v] of Object.entries(resp.headers)) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
        resolve({ status: resp.statusCode, headers, body: resp });
      });
      const signal = init.signal;
      const onAbort = () => {
        const reason = signal.reason instanceof Error ? signal.reason : new Error("aborted");
        req.destroy(reason);
      };
      if (signal) {
        if (signal.aborted) { onAbort(); }
        else signal.addEventListener("abort", onAbort, { once: true });
      }
      req.on("error", reject);
      if (init.body && init.body.length) req.end(init.body);
      else req.end();
    });
  };
}

// ── 主机与来源规则 ─────────────────────────────────────────────
export function compileHostRules(list = []) {
  const exact = new Set();
  const suffixes = [];
  for (const item of list) {
    const host = String(item || "").trim().toLowerCase().replace(/\.$/, "");
    if (!host) continue;
    if (host.startsWith("*.")) suffixes.push(host.slice(1)); // "*.example.com" → ".example.com"
    else exact.add(host);
  }
  return (hostname) => {
    const h = String(hostname || "").toLowerCase().replace(/\.$/, "");
    return exact.has(h) || suffixes.some((s) => h.endsWith(s));
  };
}

// 来源规则：精确来源，或 "http://localhost:*" 这样以 :* 结尾的任意端口写法。
export function compileOriginRules(list = []) {
  const matchers = [];
  for (const item of list) {
    const rule = String(item || "").trim().replace(/\/+$/, "");
    if (!rule) continue;
    if (rule.endsWith(":*")) {
      const base = rule.slice(0, -2).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`^${base}(:\\d+)?$`, "i");
      matchers.push((origin) => re.test(origin));
    } else {
      const lower = rule.toLowerCase();
      matchers.push((origin) => origin.toLowerCase() === lower);
    }
  }
  return (origin) => matchers.some((m) => m(origin));
}

function headerValue(req, name) {
  const v = req.headers?.[name];
  return Array.isArray(v) ? v[0] : v;
}

function isSameOrigin(origin, req) {
  try { return new URL(origin).host.toLowerCase() === String(headerValue(req, "host") || "").toLowerCase(); }
  catch { return false; }
}

// ── 限流 ───────────────────────────────────────────────────────
export function createRateLimiter({ max, windowMs = 60_000 }) {
  const buckets = new Map();
  return {
    hit(key, now = Date.now()) {
      let bucket = buckets.get(key);
      if (!bucket || now >= bucket.resetAt) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
      }
      bucket.count += 1;
      if (buckets.size > 10_000) {
        for (const [k, b] of buckets) if (now >= b.resetAt) buckets.delete(k);
      }
      if (bucket.count <= max) return { ok: true };
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
    },
  };
}

function clientKey(req, trustProxy) {
  if (trustProxy) {
    // 反代追加在最右边的那一段才是它亲眼看到的客户端地址；左边的可以被客户端伪造。
    const xff = String(headerValue(req, "x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket?.remoteAddress || "unknown";
}

// ── 请求体 ─────────────────────────────────────────────────────
function readBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      size += buf.length;
      if (size > maxBytes) { tooLarge = true; chunks.length = 0; return; }
      if (!tooLarge) chunks.push(buf);
    });
    req.on("end", () => resolve(tooLarge ? { tooLarge: true } : { body: Buffer.concat(chunks) }));
    req.on("error", reject);
  });
}

function waitDrainOrClose(res) {
  return new Promise((resolve) => {
    const done = () => { res.off?.("drain", done); res.off?.("close", done); resolve(); };
    res.on?.("drain", done);
    res.on?.("close", done);
  });
}

// ── 配置 ───────────────────────────────────────────────────────
// dev / preview：本机开发服务器，放行任意目标与本机地址，不限流、不记日志。
export function devProxyOptions() {
  return {
    allowAnyHost: true,
    allowHttp: true,
    blockPrivateAddresses: false,
    forwardSamplingHeaders: true,
    allowedOrigins: ["http://localhost:*", "http://127.0.0.1:*", "http://[::1]:*"],
    rateLimit: null,
    log: null,
  };
}

const truthy = (v) => /^(1|true|yes|on)$/i.test(String(v || "").trim());
const listOf = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
const intOr = (v, fallback) => {
  const n = Number.parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const DEFAULT_ALLOWED_ORIGINS = Object.freeze(["https://argonmeow.online", "https://feihu-lgtm.github.io"]);

function normalizeMount(mount) {
  const trimmed = String(mount || "").trim().replace(/^\/*|\/*$/g, "");
  return trimmed ? `/${trimmed}/` : "/";
}

// 生产服务的环境变量 → 监听参数 + handler 配置。变量含义见 server/llm-proxy/README.md。
export function optionsFromEnv(env = {}, allowedHosts = []) {
  const rateMax = intOr(env.LLM_PROXY_RATE_LIMIT, 120);
  return {
    host: env.LLM_PROXY_HOST || "127.0.0.1",
    port: intOr(env.LLM_PROXY_PORT, 8790),
    mount: normalizeMount(env.LLM_PROXY_MOUNT ?? "/qucuo-proxy/"),
    proxy: {
      allowedHosts: [...allowedHosts, ...listOf(env.LLM_PROXY_EXTRA_HOSTS)],
      allowAnyHost: truthy(env.LLM_PROXY_ALLOW_ANY_HTTPS),
      allowHttp: false,
      blockPrivateAddresses: true,
      allowedOrigins: env.LLM_PROXY_ALLOWED_ORIGINS != null
        ? listOf(env.LLM_PROXY_ALLOWED_ORIGINS) : [...DEFAULT_ALLOWED_ORIGINS],
      maxBodyBytes: intOr(env.LLM_PROXY_MAX_BODY_BYTES, DEFAULTS.maxBodyBytes),
      headersTimeoutMs: intOr(env.LLM_PROXY_HEADERS_TIMEOUT_MS, DEFAULTS.headersTimeoutMs),
      idleTimeoutMs: intOr(env.LLM_PROXY_IDLE_TIMEOUT_MS, DEFAULTS.idleTimeoutMs),
      rateLimit: rateMax > 0 ? { max: rateMax, windowMs: 60_000 } : null,
      trustProxy: truthy(env.LLM_PROXY_TRUST_PROXY),
    },
  };
}

// 日志只有方法、目标主机、状态码、耗时、字节数和错误码。
// 绝不出现路径与查询串（Gemini 的 key 曾经就在查询串里）、请求头或请求体。
export function formatLogLine(entry) {
  return [
    new Date(entry.at ?? Date.now()).toISOString(),
    entry.method || "-",
    entry.host || "-",
    entry.status ?? "-",
    `${entry.ms ?? 0}ms`,
    `${entry.bytes ?? 0}B`,
    entry.code || "",
  ].join(" ").trim();
}

function isLoopbackTarget(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "::1" || /^127\.\d+\.\d+\.\d+$/.test(host);
}

// ── handler ────────────────────────────────────────────────────
export function createLlmProxyHandler(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const hostAllowed = compileHostRules(opts.allowedHosts || []);
  const originAllowed = compileOriginRules(opts.allowedOrigins || []);
  const limiter = opts.rateLimit ? createRateLimiter(opts.rateLimit) : null;
  const guardedFetch = opts.blockPrivateAddresses ? createGuardedFetch() : null;
  const allowHeaders = [...FORWARD_REQUEST_HEADERS, ...PREFLIGHT_ONLY_HEADERS].join(", ");

  return async function llmProxy(req, res) {
    const startedAt = Date.now();
    const entry = { at: startedAt, method: req.method, host: "", status: 0, bytes: 0, code: "" };
    const finish = () => { entry.ms = Date.now() - startedAt; opts.log?.(entry); };

    const origin = headerValue(req, "origin");
    const originOk = !origin || isSameOrigin(origin, req) || originAllowed(origin);
    const cors = origin && originOk ? {
      "access-control-allow-origin": origin,
      "access-control-expose-headers": EXPOSE_HEADERS.join(", "),
      vary: "Origin",
    } : {};

    const fail = (status, code, message, extra = {}) => {
      entry.status = status;
      entry.code = code;
      if (!res.headersSent && !res.writableEnded && !res.destroyed) {
        res.writeHead(status, {
          ...cors, ...extra,
          "content-type": "application/json; charset=utf-8",
          "x-qucuo-proxy": "1",
        });
        res.end(JSON.stringify({ error: message, code }));
      }
      finish();
    };

    if (!originOk) return fail(403, "origin_not_allowed", "该来源不允许使用此代理");

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        ...cors,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": allowHeaders,
        "access-control-max-age": "86400",
      });
      res.end();
      entry.status = 204;
      return finish();
    }
    if (req.method !== "GET" && req.method !== "POST") {
      return fail(405, "method_not_allowed", "代理只转发 GET 与 POST", { allow: "GET, POST, OPTIONS" });
    }

    if (limiter) {
      const verdict = limiter.hit(clientKey(req, opts.trustProxy));
      if (!verdict.ok) return fail(429, "rate_limited", "请求过于频繁，请稍后再试", { "retry-after": String(verdict.retryAfterSec) });
    }

    // searchParams.get 已经解码一次；不要再 decodeURIComponent，否则目标地址里本身编码过的
    // 查询值（模型名、key 里的 %2B 等）会被二次解码而改变含义。
    const raw = new URL(req.url || "/", "http://proxy.local").searchParams.get("url");
    if (!raw) return fail(400, "missing_url", "缺少 ?url= 参数");
    let target;
    try { target = new URL(raw); } catch { return fail(400, "bad_url", "目标地址无法解析"); }
    if (target.username || target.password) return fail(400, "bad_url", "目标地址不能携带用户名或密码");
    entry.host = target.host;
    const protocolOk = target.protocol === "https:" || (opts.allowHttp && target.protocol === "http:");
    if (!protocolOk) return fail(403, "https_only", "代理只转发 https 地址");
    if (!opts.allowAnyHost && !hostAllowed(target.hostname)) {
      return fail(403, "host_not_allowed", `代理不放行这个接口地址：${target.hostname}`);
    }

    let body;
    if (req.method === "POST") {
      let read;
      try { read = await readBody(req, opts.maxBodyBytes); }
      catch { return fail(400, "bad_request", "请求体读取失败"); }
      if (read.tooLarge) return fail(413, "body_too_large", "请求体超过代理上限");
      body = read.body?.length ? read.body : undefined;
    }

    // User-Agent 是浏览器自动带的禁改头，不在预检白名单里，单独透传；没有时补一个固定值——
    // node:https 默认不带 UA，部分厂商的前置防护会直接拒绝无 UA 的请求。
    const forwardHeaders = {
      "accept-encoding": "identity",
      "user-agent": headerValue(req, "user-agent") || DEFAULT_USER_AGENT,
    };
    // 采样归属头只给本机的采样代理看：仅在显式打开（本地开发口径）且目标是本机时转发，绝不出到厂商。
    const toLoopback = opts.forwardSamplingHeaders && isLoopbackTarget(target.hostname);
    for (const name of toLoopback ? [...FORWARD_REQUEST_HEADERS, ...PREFLIGHT_ONLY_HEADERS] : FORWARD_REQUEST_HEADERS) {
      const value = headerValue(req, name);
      if (value != null && value !== "") forwardHeaders[name] = value;
    }

    // 下游（浏览器）中途断开时中止上游请求：否则浏览器端 idle 超时 / 取消后，
    // 上游仍挂着等厂商，重试会叠出同一回合的重复模型请求。
    // close 在正常完成后也会触发，用 writableFinished 区分，正常 SSE 收尾不误 abort。
    const upstreamCtrl = new AbortController();
    let downstreamGone = false;
    let timedOut = false;
    const onDownstreamClose = () => {
      if (!res.writableFinished) { downstreamGone = true; upstreamCtrl.abort(); }
    };
    res.on?.("close", onDownstreamClose);
    const timeoutAbort = () => { timedOut = true; upstreamCtrl.abort(); };
    let headersTimer = setTimeout(timeoutAbort, opts.headersTimeoutMs);
    let idleTimer = null;
    const armIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(timeoutAbort, opts.idleTimeoutMs); };

    try {
      const doFetch = opts.fetchImpl || guardedFetch || ((...args) => globalThis.fetch(...args));
      const upstream = await doFetch(target.toString(), {
        method: req.method,
        headers: forwardHeaders,
        body,
        signal: upstreamCtrl.signal,
      });
      clearTimeout(headersTimer);
      headersTimer = null;

      const outHeaders = {};
      for (const [k, v] of upstream.headers) {
        const key = String(k).toLowerCase();
        if (DROP_RESPONSE_HEADERS.has(key) || key.startsWith("access-control-")) continue;
        outHeaders[key] = v;
      }
      res.writeHead(upstream.status, { ...outHeaders, ...cors });
      entry.status = upstream.status;

      // 逐块转发而非整包缓冲：SSE 流式依赖增量到达。
      if (upstream.body) {
        armIdle();
        for await (const chunk of upstream.body) {
          armIdle();
          entry.bytes += chunk.byteLength ?? chunk.length ?? 0;
          if (res.write(chunk) === false) await waitDrainOrClose(res);
        }
      }
      clearTimeout(idleTimer);
      res.end();
      finish();
    } catch (e) {
      if (!res.headersSent) {
        if (downstreamGone) { entry.code = "client_closed"; finish(); return; }
        if (e?.code === "PRIVATE_ADDRESS") return fail(403, "private_address", "目标地址解析到内网或保留地址，代理拒绝转发");
        if (timedOut) return fail(504, "upstream_timeout", "上游接口长时间没有响应");
        return fail(502, "upstream_failed", `上游请求失败：${e?.message || "未知错误"}`);
      }
      // 流式转发途中上游断流：headers 早已发出，再 writeHead 会抛 ERR_HTTP_HEADERS_SENT。
      // 直接销毁响应，让浏览器读到连接中断，而不是干净结束半截正文。
      entry.code = timedOut ? "upstream_timeout" : (downstreamGone ? "client_closed" : "upstream_failed");
      res.destroy(e);
      finish();
    } finally {
      clearTimeout(headersTimer);
      clearTimeout(idleTimer);
      res.off?.("close", onDownstreamClose);
    }
  };
}
