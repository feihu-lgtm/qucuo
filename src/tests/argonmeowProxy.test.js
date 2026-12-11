import http from "node:http";
import { once } from "node:events";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { resolveAllowedOrigin, server } from "../../server/llm-proxy/argonmeow/server.mjs";
import { readJsonOrThrow } from "../infra/apiTransport.js";
import { classifyError } from "../utils/apiErrors.js";

const ORIGIN = "https://argonmeow.online";
const SAME_ORIGIN = { host: "argonmeow.online", "sec-fetch-site": "same-origin" };
let port;
beforeAll(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  port = server.address().port;
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function request({ headers = SAME_ORIGIN, method = "GET", target = "https://1.1.1.1/models", body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: "127.0.0.1", port, path: `/?url=${encodeURIComponent(target)}`, method, headers }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { text += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

describe("已部署 argonmeow CORS 代理", () => {
  it("无 Origin/Referer 的本站同源 GET 合法，任意 Host 或外站不能借此放行", () => {
    expect(resolveAllowedOrigin({ headers: SAME_ORIGIN })).toBe(ORIGIN);
    for (const headers of [
      { ...SAME_ORIGIN, host: "evil.example" },
      { ...SAME_ORIGIN, "sec-fetch-site": "cross-site" },
      { ...SAME_ORIGIN, "sec-fetch-site": "same-site" },
      { host: "argonmeow.online" },
      { ...SAME_ORIGIN, origin: "https://evil.example" },
      { ...SAME_ORIGIN, origin: "null" },
      { ...SAME_ORIGIN, referer: "https://evil.example/" },
    ]) expect(resolveAllowedOrigin({ headers })).toBeNull();
    expect(resolveAllowedOrigin({ headers: { origin: "https://feihu-lgtm.github.io" } })).toBe("https://feihu-lgtm.github.io");
    expect(resolveAllowedOrigin({ headers: { referer: `${ORIGIN}/qucuo/` } })).toBe(ORIGIN);
  });

  it.each(["GET", "POST"])("%s 请求完成不提前中断上游响应，保留白名单头且不转发 cookie", async (method) => {
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
      const body = init.body ? await new Response(init.body).text() : "";
      await new Promise((resolve) => setTimeout(resolve, 15));
      expect(init.signal.aborted).toBe(false);
      expect(init.headers.get("x-title")).toBe("Qucuo");
      expect(init.headers.has("cookie")).toBe(false);
      expect(init.redirect).toBe("manual");
      expect(body).toBe(method === "POST" ? "test" : "");
      return new Response('{"data":[{"id":"openrouter/free"}]}', { headers: { "content-type": "application/json" } });
    }));
    const res = await request({ method, headers: { ...SAME_ORIGIN, "x-title": "Qucuo", cookie: "ignored=1" }, body: method === "POST" ? "test" : undefined });
    expect(res.status).toBe(200);
    expect(JSON.parse(res.text).data).toHaveLength(1);
    expect(res.headers["x-qucuo-proxy"]).toBeUndefined();
  });

  it("代理拒绝标为代理错误，上游 403 仍保留为厂商鉴权错误", async () => {
    const denied = await request({ headers: { host: "argonmeow.online", origin: "https://evil.example" } });
    expect(denied.status).toBe(403);
    expect(denied.headers["x-qucuo-proxy"]).toBe("1");
    const response = new Response(denied.text, { status: denied.status, headers: denied.headers });
    const err = await readJsonOrThrow(response, "模型列表").catch((e) => e);
    expect(classifyError(err, { connection: true }).connection.code).toBe("代理");
    expect(classifyError(err).kind).toBe("request");
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"message":"Invalid API key"}}', { status: 403 })));
    const upstream = await request();
    expect(upstream.status).toBe(403);
    expect(upstream.headers["x-qucuo-proxy"]).toBeUndefined();
    const upstreamError = await readJsonOrThrow(new Response(upstream.text, { status: 403, headers: upstream.headers }), "模型列表").catch((e) => e);
    expect(classifyError(upstreamError).kind).toBe("auth");
  });

  it.each(["http://127.0.0.1:2019/", "http://[::1]/", "http://localhost/", "https://8.208.99.252/api/qucuo/", "http://192.168.0.1/"])("仍拒绝 SSRF 目标：%s", async (target) => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    const res = await request({ target });
    expect(res.status).toBe(403);
    expect(res.headers["x-qucuo-proxy"]).toBe("1");
    expect(spy).not.toHaveBeenCalled();
  });

  it("预检只放行白名单来源，重定向仍拒绝跟随", async () => {
    expect((await request({ method: "OPTIONS", headers: { origin: ORIGIN } })).status).toBe(204);
    expect((await request({ method: "OPTIONS", headers: { origin: "https://evil.example" } })).status).toBe(403);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 302, headers: { location: "http://127.0.0.1/" } })));
    const res = await request();
    expect(res.status).toBe(502);
    expect(JSON.parse(res.text).code).toBe("upstream_failed");
  });
});
