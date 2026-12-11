import { describe, expect, it } from "vitest";
import { failureNotice } from "./apiErrors.js";

// 设置页检测 / 测试失败的完整说明：每种失败都有标题、原因与可照做的步骤，不泄露密钥。
const err = (fields) => Object.assign(new Error(fields.message || ""), fields);
const KEY = "sk-secret-123456";

describe("failureNotice", () => {
  it("请求头含非法字符：说明请求尚未发出", () => {
    const n = failureNotice(err({ code: "headers", message: "请求头包含浏览器不支持的字符" }));
    expect(n.title).toContain("请求还没发出");
    expect(n.steps[0]).toContain("重新复制密钥");
  });

  it("401 / 403 分开说，并带上服务商名", () => {
    const provider = { id: "zhipu", label: "智谱 GLM" };
    expect(failureNotice(err({ httpStatus: 401, message: "x HTTP 401：bad" }), { provider }).title).toBe("密钥被拒（401）");
    const forbidden = failureNotice(err({ httpStatus: 403, message: "x HTTP 403：no" }), { provider });
    expect(forbidden.title).toBe("没有权限（403）");
    expect(forbidden.steps[0]).toContain("智谱 GLM");
  });

  it("400 带上厂商原话（脱敏）", () => {
    const n = failureNotice(err({ httpStatus: 400, message: "x HTTP 400：bad", vendorMessage: `model not found, key=${KEY}` }), { apiKey: KEY });
    expect(n.why).toContain("model not found");
    expect(JSON.stringify(n)).not.toContain(KEY);
  });

  it("404 指出请求发去的地址，查询串里的密钥被抹掉", () => {
    const n = failureNotice(err({ httpStatus: 404, message: "x HTTP 404", requestUrl: `https://api.example.com/v1/models?key=${KEY}` }), { apiKey: KEY });
    expect(n.why).toContain("https://api.example.com/v1/models");
    expect(JSON.stringify(n)).not.toContain(KEY);
  });

  it("429 区分额度用尽与限流；OpenRouter 限流给出免费档的次数", () => {
    expect(failureNotice(err({ httpStatus: 429, message: "HTTP 429 insufficient balance" })).title).toBe("额度用尽（429）");
    const rate = failureNotice(err({ httpStatus: 429, message: "HTTP 429 rate limit per minute" }), { provider: { id: "openrouter", label: "OpenRouter" } });
    expect(rate.title).toBe("请求太密，被限流（429）");
    expect(rate.why).toContain("每天限 50 次");
  });

  it("网络失败：跨域必经代理的厂商直接指向填代理；已经过代理时指向代理本身", () => {
    const blocked = failureNotice(err({ code: "network", message: "Failed to fetch" }), { provider: { label: "英伟达 NIM", corsProxyRequired: true } });
    expect(blocked.why).toContain("跨域");
    expect(blocked.steps.at(-1)).toContain("CORS 代理");
    const viaProxy = failureNotice(err({ code: "network", message: "Failed to fetch" }), { proxied: true });
    expect(viaProxy.title).toContain("经代理");
  });

  it("超时带秒数，空响应、网页、服务端错误各有说法", () => {
    expect(failureNotice(err({ code: "timeout", message: "请求超过 60 秒没有响应" })).title).toBe("等了 60 秒没有回音");
    expect(failureNotice(err({ code: "empty", message: "空" })).title).toContain("内容是空的");
    expect(failureNotice(err({ code: "html", message: "接口返回的是网页而不是数据" })).title).toContain("网页");
    expect(failureNotice(err({ httpStatus: 503, message: "x HTTP 503" })).title).toBe("对方服务出错（503）");
  });

  it("代理自身的拒绝沿用代理说明", () => {
    const n = failureNotice(err({ httpStatus: 403, proxyCode: "host_not_allowed", message: "x HTTP 403" }));
    expect(n.title).toBe("代理不放行这个接口地址");
  });

  it("认不出的失败也给出可照做的步骤", () => {
    const n = failureNotice(err({ message: "something odd" }));
    expect(n.title).toBe("请求失败");
    expect(n.why).toBe("something odd");
    expect(n.steps.length).toBeGreaterThan(0);
  });
});
