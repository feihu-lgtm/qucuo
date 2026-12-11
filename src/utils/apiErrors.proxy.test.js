import { describe, expect, it } from "vitest";
import { classifyError, isRetryableError, presentError, proxyErrorInfo } from "./apiErrors.js";
import { readJsonOrThrow } from "../infra/apiTransport.js";

// 代理自身的拒绝（server/llm-proxy：x-qucuo-proxy: 1 + { error, code }）要和厂商报错分开说：
// 代理回 403 时不该叫玩家去查 Key，代理回 429 也不是厂商额度用尽。

const proxyResponse = (status, code, error = "代理拒绝") => new Response(JSON.stringify({ error, code }), {
  status, headers: { "content-type": "application/json; charset=utf-8", "x-qucuo-proxy": "1" },
});

async function thrown(res) {
  try { await readJsonOrThrow(res, "OpenAI 兼容调用", "https://p/?url=x"); }
  catch (e) { return e; }
  throw new Error("应当抛错");
}

describe("传输层识别代理报错", () => {
  it("带 x-qucuo-proxy 的响应记下 proxyCode 与代理给的说明", async () => {
    const err = await thrown(proxyResponse(403, "host_not_allowed", "代理不放行这个接口地址：relay.example"));
    expect(err.proxyCode).toBe("host_not_allowed");
    expect(err.httpStatus).toBe(403);
    expect(err.message).toContain("代理不放行这个接口地址");
  });

  it("厂商自己的报错即使体里有 code 字段也不算代理报错", async () => {
    const res = new Response(JSON.stringify({ error: { message: "bad key" }, code: "host_not_allowed" }), {
      status: 401, headers: { "content-type": "application/json" },
    });
    const err = await thrown(res);
    expect(err.proxyCode).toBeUndefined();
    expect(classifyError(err).kind).toBe("auth");
  });
});

describe("代理报错归类", () => {
  it("代理 403 host_not_allowed 归为地址问题、不重试，而不是密钥问题", async () => {
    const err = await thrown(proxyResponse(403, "host_not_allowed"));
    const ec = classifyError(err);
    expect(ec.kind).toBe("endpoint");
    expect(ec.title).toBe("代理不放行这个接口地址");
    expect(ec.retryable).toBe(false);
    expect(presentError(err).line).toBe("天机不畅（接口地址或模型名有误）");
  });

  it("代理 429 rate_limited 是限流、可重试，不是额度用尽", async () => {
    const err = await thrown(proxyResponse(429, "rate_limited", "请求过于频繁，请稍后再试"));
    expect(classifyError(err).kind).toBe("rateLimit");
    expect(isRetryableError(err)).toBe(true);
  });

  it("代理 413 body_too_large 提示调小上下文", async () => {
    const ec = classifyError(await thrown(proxyResponse(413, "body_too_large")));
    expect(ec.kind).toBe("parameter");
    expect(ec.hint).toContain("保留轮数");
  });

  it("代理 504 / 502 分别归为超时与网络，可重试", async () => {
    expect(classifyError(await thrown(proxyResponse(504, "upstream_timeout")))).toMatchObject({ kind: "timeout", retryable: true });
    expect(classifyError(await thrown(proxyResponse(502, "upstream_failed")))).toMatchObject({ kind: "network", retryable: true });
  });

  it("代理地址格式类错误统一提示以 ?url= 结尾", async () => {
    for (const code of ["missing_url", "bad_url", "bad_request", "method_not_allowed"]) {
      const ec = classifyError(await thrown(proxyResponse(400, code)));
      expect(ec.title).toBe("CORS 代理地址格式不对");
      expect(ec.hint).toContain("?url=");
    }
  });

  it("每个代理错误码都有对应说明（与 server/llm-proxy 的 PROXY_ERROR_CODES 对齐）", async () => {
    const { PROXY_ERROR_CODES } = await import("../../server/llm-proxy/proxyCore.mjs");
    for (const code of PROXY_ERROR_CODES) expect(proxyErrorInfo({ proxyCode: code }), code).not.toBeNull();
  });

  it("不认识的代理码回落到按状态码归类", () => {
    expect(proxyErrorInfo({ proxyCode: "future_code" })).toBeNull();
    const err = Object.assign(new Error("x HTTP 403：?"), { httpStatus: 403, proxyCode: "future_code" });
    expect(classifyError(err).kind).toBe("auth");
  });

  it("设置页连接测试显示代理原因", async () => {
    const err = await thrown(proxyResponse(403, "origin_not_allowed"));
    const { connection } = classifyError(err, { connection: true });
    expect(connection).toEqual({ code: "代理", cause: "代理不接受来自本页面的请求", fix: "请站点维护者放行本网址", kind: "request" });
  });

  it("网络错误提示检查连接，不引导玩家填写代理", () => {
    const ec = classifyError(Object.assign(new Error("Failed to fetch"), { code: "network" }));
    expect(ec.kind).toBe("network");
    expect(ec.hint).toContain("检查网络");
    expect(ec.hint).not.toMatch(/设置.*代理|填写.*代理/);
  });
});
