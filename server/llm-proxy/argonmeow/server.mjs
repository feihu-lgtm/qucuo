// 已上线 /cors-proxy/ 的运维镜像；仍只运行 qucuo-cors-proxy.service，不新建服务。
import { pathToFileURL } from "node:url";
import http from "node:http";
import dns from "node:dns/promises";
import net from "node:net";
import { Readable } from "node:stream";

const PORT = Number(process.env.PORT || 38080);
const HOST = "127.0.0.1";
const ALLOWED_ORIGINS = new Set([
  "https://argonmeow.online",
  "https://feihu-lgtm.github.io",
]);
const BLOCKED_PUBLIC_IPS = new Set(["8.208.99.252"]);
const ALLOWED_REQ_HEADERS = [
  "content-type",
  "authorization",
  "x-api-key",
  "anthropic-version",
  "anthropic-beta",
  "x-goog-api-key",
  "accept",
  "http-referer",
  "x-title",
];
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 180;
const rateBuckets = new Map();

function checkRate(ip) {
  const now = Date.now();
  let b = rateBuckets.get(ip);
  if (!b || now - b.start >= RATE_WINDOW_MS) {
    b = { start: now, count: 0 };
    rateBuckets.set(ip, b);
  }
  b.count += 1;
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (now - v.start >= RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  return b.count <= RATE_LIMIT;
}

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (BLOCKED_PUBLIC_IPS.has(ip)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(addr) {
  const ip = String(addr || "").toLowerCase();
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("::ffff:")) return isPrivateIpv4(ip.slice(7));
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) return true;
    if (ip.startsWith("ff")) return true;
    return false;
  }
  return true;
}

export function resolveAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (origin) {
    return ALLOWED_ORIGINS.has(origin) ? origin : null;
  }
  const referer = req.headers.referer || "";
  for (const allowed of ALLOWED_ORIGINS) {
    if (referer === allowed || referer.startsWith(allowed + "/")) return allowed;
  }
  // 站点使用 no-referrer；同源 GET 可同时没有 Origin 和 Referer。
  // 仅信任浏览器的 same-origin 元数据，并核对 Caddy 保留的原始 Host。
  if (!referer && req.headers["sec-fetch-site"] === "same-origin") {
    for (const allowed of ALLOWED_ORIGINS) {
      if (req.headers.host === new URL(allowed).host) return allowed;
    }
  }
  return null;
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin || "https://argonmeow.online",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": ALLOWED_REQ_HEADERS.join(", "),
    "Access-Control-Max-Age": "86400",
    "Access-Control-Expose-Headers": "retry-after, x-qucuo-proxy",
    "Vary": "Origin, Referer, Sec-Fetch-Site",
  };
}

function sendJson(res, status, obj, origin, code) {
  res.writeHead(status, { ...corsHeaders(origin), "x-qucuo-proxy": "1", "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ ...obj, code }));
}

export const server = http.createServer(async (req, res) => {
  const origin = resolveAllowedOrigin(req);

  if (req.method === "OPTIONS") {
    if (!origin) {
      sendJson(res, 403, { error: "Origin not allowed" }, null, "origin_not_allowed");
      return;
    }
    res.writeHead(204, corsHeaders(origin));
    res.end();
    return;
  }

  if (!origin) {
    sendJson(res, 403, { error: "Origin not allowed" }, null, "origin_not_allowed");
    return;
  }

  const clientIp = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (!checkRate(clientIp)) {
    sendJson(res, 429, { error: "Too many requests" }, origin, "rate_limited");
    return;
  }

  if (req.method !== "GET" && req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" }, origin, "method_not_allowed");
    return;
  }

  const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  const rawTarget = reqUrl.searchParams.get("url") || reqUrl.searchParams.get("target") || "";
  if (!rawTarget) {
    sendJson(res, 400, { error: "Missing ?url= parameter" }, origin, "missing_url");
    return;
  }

  let targetUrl;
  try {
    targetUrl = new URL(rawTarget);
  } catch {
    sendJson(res, 400, { error: "Invalid target URL" }, origin, "bad_url");
    return;
  }

  if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
    sendJson(res, 403, { error: "Protocol not allowed" }, origin, "bad_url");
    return;
  }

  const hostname = targetUrl.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    sendJson(res, 403, { error: "Target host not allowed" }, origin, "host_not_allowed");
    return;
  }

  try {
    if (net.isIP(hostname)) {
      if (isPrivateIp(hostname)) {
        sendJson(res, 403, { error: "Private IP not allowed" }, origin, "private_address");
        return;
      }
    } else {
      const records = await dns.lookup(hostname, { all: true });
      if (!records.length || records.some((r) => isPrivateIp(r.address))) {
        sendJson(res, 403, { error: "Target resolves to disallowed IP" }, origin, "private_address");
        return;
      }
    }
  } catch {
    sendJson(res, 502, { error: "Target DNS lookup failed" }, origin, "upstream_failed");
    return;
  }

  const forwardHeaders = new Headers();
  for (const h of ALLOWED_REQ_HEADERS) {
    const val = req.headers[h];
    if (typeof val === "string" && val) forwardHeaders.set(h, val);
  }

  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const init = {
      method: req.method,
      headers: forwardHeaders,
      redirect: "manual",
      signal: controller.signal,
    };
    if (req.method === "POST") {
      init.body = Readable.toWeb(req);
      init.duplex = "half";
    }
    const upstream = await fetch(targetUrl.toString(), init);

    if (upstream.status >= 300 && upstream.status < 400) {
      sendJson(res, 502, { error: "Upstream redirect blocked" }, origin, "upstream_failed");
      return;
    }

    const outHeaders = { ...corsHeaders(origin) };
    const ct = upstream.headers.get("content-type");
    if (ct) outHeaders["Content-Type"] = ct;
    const cc = upstream.headers.get("cache-control");
    if (cc) outHeaders["Cache-Control"] = cc;

    res.writeHead(upstream.status, outHeaders);
    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (!res.headersSent) {
      sendJson(res, 502, { error: "Upstream request failed" }, origin, "upstream_failed");
    } else {
      res.end();
    }
  }
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  server.listen(PORT, HOST, () => {
    console.log(`qucuo-cors-proxy listening on http://${HOST}:${PORT}`);
  });
}
