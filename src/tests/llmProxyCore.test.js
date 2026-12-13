import http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import {
  createGuardedFetch, createLlmProxyHandler, devProxyOptions, EXPOSE_HEADERS,
  formatLogLine, isPrivateAddress, optionsFromEnv, PROXY_ERROR_CODES,
} from "../../server/llm-proxy/proxyCore.mjs";

// 生产代理（server/llm-proxy）的行为测试：上游与代理都是真实的本机 http 服务，
// 请求用 node:http 发（Origin、Cookie 这类头 fetch 不一定让设）。

const servers = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((r) => { s.closeAllConnections?.(); s.close(() => r()); })));
});

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    servers.push(server);
    server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

// 生产口径的代理，但上游是本机 http：测试里放行 http、关掉私网拦截，其余与生产一致。
async function startProxy(overrides = {}) {
  const handler = createLlmProxyHandler({
    allowedHosts: ["127.0.0.1"],
    allowAnyHost: false,
    allowHttp: true,
    blockPrivateAddresses: false,
    allowedOrigins: ["https://argonmeow.online"],
    rateLimit: null,
    ...overrides,
  });
  return listen((req, res) => { handler(req, res); });
}

function send(base, target, { method = "POST", headers = {}, body, signal } = {}) {
  const url = `${base}/?url=${encodeURIComponent(target)}`;
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers, signal }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let json = null;
        try { json = JSON.parse(text); } catch { /* 非 JSON 响应 */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end(body);
  });
}

const echoUpstream = () => listen((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ headers: req.headers, body: Buffer.concat(chunks).toString("utf8"), url: req.url }));
  });
});

describe("llm-proxy 拒绝路径", () => {
  it("缺 url 参数 → 400 missing_url，带 x-qucuo-proxy", async () => {
    const proxy = await startProxy();
    const r = await new Promise((resolve) => {
      http.get(`${proxy}/`, (res) => { res.resume(); res.on("end", () => resolve(res)); });
    });
    expect(r.statusCode).toBe(400);
    expect(r.headers["x-qucuo-proxy"]).toBe("1");
  });

  it("生产口径只转发 https", async () => {
    const proxy = await startProxy({ allowHttp: false });
    const r = await send(proxy, "http://127.0.0.1:9/v1");
    expect(r.status).toBe(403);
    expect(r.json.code).toBe("https_only");
  });

  it("不在允许列表的主机 → 403 host_not_allowed", async () => {
    const proxy = await startProxy({ allowHttp: false });
    const r = await send(proxy, "https://evil.example.com/v1");
    expect(r.status).toBe(403);
    expect(r.json.code).toBe("host_not_allowed");
    expect(r.headers["x-qucuo-proxy"]).toBe("1");
  });

  it("允许列表支持 *.域名 通配", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy({ allowedHosts: ["*.0.0.1"] });
    const r = await send(proxy, `${upstream}/v1`, { body: "{}" });
    expect(r.status).toBe(200);
  });

  it("目标地址带用户名密码 → 400 bad_url", async () => {
    const proxy = await startProxy();
    const r = await send(proxy, "https://user:pw@127.0.0.1/v1");
    expect(r.json.code).toBe("bad_url");
  });

  it("不允许的来源：普通请求与预检都 403，且不带 CORS 头", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1`, { headers: { origin: "https://evil.example" }, body: "{}" });
    expect(r.status).toBe(403);
    expect(r.json.code).toBe("origin_not_allowed");
    expect(r.headers["access-control-allow-origin"]).toBeUndefined();
    const pre = await send(proxy, `${upstream}/v1`, { method: "OPTIONS", headers: { origin: "https://evil.example" } });
    expect(pre.status).toBe(403);
    expect(pre.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("只转发 GET 与 POST", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1`, { method: "DELETE" });
    expect(r.status).toBe(405);
    expect(r.json.code).toBe("method_not_allowed");
  });

  it("请求体超限 → 413 body_too_large", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy({ maxBodyBytes: 16 });
    const r = await send(proxy, `${upstream}/v1`, { body: "x".repeat(64) });
    expect(r.status).toBe(413);
    expect(r.json.code).toBe("body_too_large");
  });

  it("限流：超过上限回 429 并带 retry-after", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy({ rateLimit: { max: 2, windowMs: 60_000 } });
    expect((await send(proxy, `${upstream}/v1`, { body: "{}" })).status).toBe(200);
    expect((await send(proxy, `${upstream}/v1`, { body: "{}" })).status).toBe(200);
    const third = await send(proxy, `${upstream}/v1`, { body: "{}" });
    expect(third.status).toBe(429);
    expect(third.json.code).toBe("rate_limited");
    expect(Number(third.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("上游迟迟不回首字节 → 504 upstream_timeout", async () => {
    const upstream = await listen(() => { /* 永不响应 */ });
    const proxy = await startProxy({ headersTimeoutMs: 80 });
    const r = await send(proxy, `${upstream}/v1`, { body: "{}" });
    expect(r.status).toBe(504);
    expect(r.json.code).toBe("upstream_timeout");
  });

  it("所有代理错误码都在公开列表里", () => {
    for (const code of ["missing_url", "bad_url", "https_only", "host_not_allowed", "private_address",
      "origin_not_allowed", "method_not_allowed", "rate_limited", "body_too_large", "upstream_timeout", "upstream_failed"]) {
      expect(PROXY_ERROR_CODES).toContain(code);
    }
  });
});

describe("llm-proxy CORS 与头处理", () => {
  it("允许的来源：预检 204，回显来源，放行转发头与采样头", async () => {
    const proxy = await startProxy();
    const r = await send(proxy, "http://127.0.0.1:9/v1", {
      method: "OPTIONS",
      headers: { origin: "https://argonmeow.online", "access-control-request-method": "POST" },
    });
    expect(r.status).toBe(204);
    expect(r.headers["access-control-allow-origin"]).toBe("https://argonmeow.online");
    expect(r.headers.vary).toMatch(/Origin/);
    const allowed = r.headers["access-control-allow-headers"];
    for (const h of ["authorization", "x-api-key", "x-goog-api-key", "accept-language", "http-referer", "x-title", "x-qucuo-lane"]) {
      expect(allowed).toContain(h);
    }
  });

  it("同源请求不在来源列表里也放行", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy({ allowedOrigins: [] });
    const r = await send(proxy, `${upstream}/v1`, { headers: { origin: proxy }, body: "{}" });
    expect(r.status).toBe(200);
  });

  it("只转发白名单请求头，cookie / 采样头 / 杂项头不出代理", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1`, {
      headers: {
        origin: "https://argonmeow.online",
        authorization: "Bearer sk-test",
        "x-goog-api-key": "g-test",
        "accept-language": "en-US,en",
        "http-referer": "https://feihu-lgtm.github.io/qucuo/",
        "x-title": "qucuo",
        "content-type": "application/json",
        cookie: "session=secret",
        "x-qucuo-lane": "main",
        "x-random": "1",
      },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(r.status).toBe(200);
    const seen = JSON.parse(r.text).headers;
    expect(seen.authorization).toBe("Bearer sk-test");
    expect(seen["x-goog-api-key"]).toBe("g-test");
    expect(seen["accept-language"]).toBe("en-US,en");
    expect(seen["http-referer"]).toBe("https://feihu-lgtm.github.io/qucuo/");
    expect(seen["x-title"]).toBe("qucuo");
    expect(seen.cookie).toBeUndefined();
    expect(seen["x-qucuo-lane"]).toBeUndefined();
    expect(seen["x-random"]).toBeUndefined();
    expect(seen["user-agent"]).toBe("qucuo-llm-proxy"); // 客户端没带 UA 时补固定值
    expect(JSON.parse(r.text).body).toBe(JSON.stringify({ hello: "world" }));
  });

  it("透传浏览器自带的 User-Agent", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1`, { headers: { "user-agent": "Mozilla/5.0 test" }, body: "{}" });
    expect(JSON.parse(r.text).headers["user-agent"]).toBe("Mozilla/5.0 test");
  });

  it("目标地址里编码过的查询值不被二次解码", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1/models/a%2Fb:generate?key=k%2B1`, { body: "{}" });
    expect(JSON.parse(r.text).url).toBe("/v1/models/a%2Fb:generate?key=k%2B1");
  });

  it("响应去掉 set-cookie 与上游 CORS 头，暴露 retry-after", async () => {
    const upstream = await listen((req, res) => {
      res.writeHead(429, {
        "content-type": "application/json",
        "set-cookie": "a=b",
        "access-control-allow-origin": "*",
        "retry-after": "7",
      });
      res.end("{}");
    });
    const proxy = await startProxy();
    const r = await send(proxy, `${upstream}/v1`, { headers: { origin: "https://argonmeow.online" }, body: "{}" });
    expect(r.status).toBe(429);
    expect(r.headers["set-cookie"]).toBeUndefined();
    expect(r.headers["access-control-allow-origin"]).toBe("https://argonmeow.online");
    expect(r.headers["retry-after"]).toBe("7");
    for (const h of EXPOSE_HEADERS) expect(r.headers["access-control-expose-headers"]).toContain(h);
    expect(r.headers["x-qucuo-proxy"]).toBeUndefined(); // 厂商自己的报错不打代理标记
  });
});

describe("llm-proxy 流式与断连", () => {
  it("SSE 逐块到达：第二块发出前客户端已收到第一块", async () => {
    let releaseSecond;
    const secondGate = new Promise((r) => { releaseSecond = r; });
    const upstream = await listen(async (req, res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("data: one\n\n");
      await secondGate;
      res.end("data: two\n\n");
    });
    const proxy = await startProxy();
    const received = [];
    await new Promise((resolve, reject) => {
      const req = http.request(`${proxy}/?url=${encodeURIComponent(`${upstream}/v1`)}`, { method: "POST" }, (res) => {
        res.on("data", (c) => {
          received.push(c.toString("utf8"));
          if (received.length === 1) releaseSecond();
        });
        res.on("end", resolve);
        res.on("error", reject);
      });
      req.end("{}");
    });
    expect(received.join("")).toBe("data: one\n\ndata: two\n\n");
    expect(received[0]).toBe("data: one\n\n");
  });

  it("浏览器中途断开 → 上游请求被中止", async () => {
    let upstreamClosed;
    const closed = new Promise((r) => { upstreamClosed = r; });
    const upstream = await listen((req, res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("data: first\n\n");
      res.on("close", () => upstreamClosed(true));
    });
    const proxy = await startProxy();
    const ctrl = new AbortController();
    await new Promise((resolve) => {
      const req = http.request(`${proxy}/?url=${encodeURIComponent(`${upstream}/v1`)}`,
        { method: "POST", signal: ctrl.signal }, (res) => {
          res.once("data", () => { ctrl.abort(); resolve(); });
          res.on("error", () => {});
        });
      req.on("error", () => {});
      req.end("{}");
    });
    await expect(closed).resolves.toBe(true);
  });

  it("日志只有主机与状态，不含路径、查询串和密钥", async () => {
    const upstream = await echoUpstream();
    const lines = [];
    const proxy = await startProxy({ log: (e) => lines.push(formatLogLine(e)) });
    await send(proxy, `${upstream}/v1beta/models/x:generateContent?key=SECRET-KEY`, {
      headers: { authorization: "Bearer SECRET-BEARER" }, body: "{\"prompt\":\"SECRET-BODY\"}",
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("127.0.0.1");
    expect(lines[0]).toContain(" 200 ");
    for (const secret of ["SECRET-KEY", "SECRET-BEARER", "SECRET-BODY", "v1beta", "generateContent"]) {
      expect(lines[0]).not.toContain(secret);
    }
  });
});

describe("llm-proxy 私网拦截", () => {
  it.each([
    ["10.1.2.3", true], ["127.0.0.1", true], ["169.254.169.254", true], ["172.20.0.1", true],
    ["192.168.1.1", true], ["100.64.0.1", true], ["::1", true], ["::ffff:127.0.0.1", true],
    ["fd00::1", true], ["fe80::1", true], ["not-an-ip", true],
    ["8.8.8.8", false], ["1.1.1.1", false], ["2001:4860:4860::8888", false],
  ])("isPrivateAddress(%s) = %s", (addr, expected) => {
    expect(isPrivateAddress(addr)).toBe(expected);
  });

  it("IP 字面量与解析到本机的域名都被拦下", async () => {
    const guarded = createGuardedFetch();
    await expect(guarded("http://127.0.0.1:9/")).rejects.toMatchObject({ code: "PRIVATE_ADDRESS" });
    await expect(guarded("http://[::1]:9/")).rejects.toMatchObject({ code: "PRIVATE_ADDRESS" });
    await expect(guarded("http://localhost:9/")).rejects.toMatchObject({ code: "PRIVATE_ADDRESS" });
  });

  it("经 handler 打内网地址 → 403 private_address", async () => {
    const proxy = await startProxy({ allowAnyHost: true, blockPrivateAddresses: true });
    const r = await send(proxy, "http://localhost:9/v1", { body: "{}" });
    expect(r.status).toBe(403);
    expect(r.json.code).toBe("private_address");
  });

  it("放行的地址照常流式转发（与 fetch 同形的响应）", async () => {
    const upstream = await listen((req, res) => {
      res.writeHead(201, { "content-type": "text/plain", "x-up": "1" });
      res.write("a");
      res.end("b");
    });
    const guarded = createGuardedFetch({ isBlocked: () => false });
    const resp = await guarded(`${upstream}/x`, { method: "GET" });
    expect(resp.status).toBe(201);
    expect(resp.headers.get("x-up")).toBe("1");
    let text = "";
    for await (const c of resp.body) text += c.toString("utf8");
    expect(text).toBe("ab");
  });
});

describe("llm-proxy 配置", () => {
  it("环境变量缺省值", () => {
    const o = optionsFromEnv({}, ["api.openai.com"]);
    expect(o.host).toBe("127.0.0.1");
    expect(o.port).toBe(8790);
    expect(o.mount).toBe("/qucuo-proxy/");
    expect(o.proxy.allowHttp).toBe(false);
    expect(o.proxy.blockPrivateAddresses).toBe(true);
    expect(o.proxy.allowAnyHost).toBe(false);
    expect(o.proxy.allowedOrigins).toEqual(["https://argonmeow.online", "https://feihu-lgtm.github.io"]);
    expect(o.proxy.rateLimit).toEqual({ max: 120, windowMs: 60_000 });
    expect(o.proxy.trustProxy).toBe(false);
  });

  it("环境变量覆盖", () => {
    const o = optionsFromEnv({
      LLM_PROXY_MOUNT: "llm", LLM_PROXY_EXTRA_HOSTS: "relay.example.com, *.foo.dev",
      LLM_PROXY_ALLOW_ANY_HTTPS: "1", LLM_PROXY_ALLOWED_ORIGINS: "https://a.example",
      LLM_PROXY_RATE_LIMIT: "0", LLM_PROXY_TRUST_PROXY: "true", LLM_PROXY_PORT: "9000",
    }, ["api.openai.com"]);
    expect(o.mount).toBe("/llm/");
    expect(o.port).toBe(9000);
    expect(o.proxy.allowedHosts).toEqual(["api.openai.com", "relay.example.com", "*.foo.dev"]);
    expect(o.proxy.allowAnyHost).toBe(true);
    expect(o.proxy.allowedOrigins).toEqual(["https://a.example"]);
    expect(o.proxy.rateLimit).toBeNull();
    expect(o.proxy.trustProxy).toBe(true);
  });

  it("dev 口径放行任意目标与 http，不限流", () => {
    const d = devProxyOptions();
    expect(d.allowAnyHost).toBe(true);
    expect(d.allowHttp).toBe(true);
    expect(d.blockPrivateAddresses).toBe(false);
    expect(d.forwardSamplingHeaders).toBe(true);
    expect(d.rateLimit).toBeNull();
  });

  it("本地开发口径把采样归属头转给本机目标（采样代理靠它记账），默认口径不转", async () => {
    const upstream = await echoUpstream();
    const tags = { "x-qucuo-lane": "main", "x-qucuo-turn": "3", "x-qucuo-trace": "t1" };
    const dev = await startProxy({ ...devProxyOptions(), allowedOrigins: [] });
    const viaDev = await send(dev, `${upstream}/v1`, { headers: tags, body: "{}" });
    expect(viaDev.json.headers["x-qucuo-lane"]).toBe("main");
    expect(viaDev.json.headers["x-qucuo-trace"]).toBe("t1");
    const plain = await startProxy({ allowAnyHost: true, allowHttp: true, blockPrivateAddresses: false });
    const viaPlain = await send(plain, `${upstream}/v1`, { headers: tags, body: "{}" });
    expect(viaPlain.json.headers["x-qucuo-lane"]).toBeUndefined();
  });

  it("信任反代时按 x-forwarded-for 最右一段限流", async () => {
    const upstream = await echoUpstream();
    const proxy = await startProxy({ rateLimit: { max: 1, windowMs: 60_000 }, trustProxy: true });
    const a = await send(proxy, `${upstream}/v1`, { headers: { "x-forwarded-for": "6.6.6.6, 1.1.1.1" }, body: "{}" });
    const b = await send(proxy, `${upstream}/v1`, { headers: { "x-forwarded-for": "6.6.6.6, 2.2.2.2" }, body: "{}" });
    const c = await send(proxy, `${upstream}/v1`, { headers: { "x-forwarded-for": "9.9.9.9, 1.1.1.1" }, body: "{}" });
    expect([a.status, b.status, c.status]).toEqual([200, 200, 429]);
  });
});
