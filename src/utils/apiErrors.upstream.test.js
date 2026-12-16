import { describe, expect, it } from "vitest";
import { classifyError, presentError } from "./apiErrors.js";

const httpErr = (status, text) => Object.assign(new Error(`OpenAI 兼容调用失败：HTTP ${status} ${text}`), { httpStatus: status });

describe("上游原话认得出的报错给针对性办法", () => {
  it("账号需验证：不再笼统说密钥无效，主栏一句也说清", () => {
    const r = classifyError(httpErr(403, "Your account must be verified before using this model"));
    expect(r.title).toContain("Google 账号需要验证");
    expect(r.hint).toContain("verify-account");
    expect(r.line).toBe("天机不畅（Google 账号需要验证）");
    expect(r.retryable).toBe(false);
    expect(r.detail).toContain("must be verified");
  });

  it("地区不支持、没有模型权限、不能关思考、执行端没就绪、额度用完、审查拦截", () => {
    expect(classifyError(httpErr(400, "User location is not supported for the API use")).title).toContain("地区");
    expect(classifyError(httpErr(403, "The caller does not have permission")).title).toContain("权限");
    expect(classifyError(httpErr(400, "Budget 0 is invalid. This model only works in thinking mode.")).hint).toContain("低、中或高");
    expect(classifyError(httpErr(504, "bootstrap_timeout")).hint).toContain("重新打开");
    const quota = classifyError(httpErr(429, "You exceeded your current quota"));
    expect(quota.kind).toBe("quota");
    expect(quota.hint).toContain("下午四点");
    expect(classifyError(httpErr(200, "PROHIBITED_CONTENT")).title).toContain("审查");
  });

  it("vendorMessage 里的原话也认", () => {
    const err = Object.assign(new Error("HTTP 403"), { httpStatus: 403, vendorMessage: "region not supported." });
    expect(classifyError(err).title).toContain("地区");
  });

  it("499 当作可重试的超时，提示流式与保活", () => {
    const r = presentError(httpErr(499, "请求已取消"));
    expect(r.kind).toBe("timeout");
    expect(r.retryable).toBe(true);
    expect(r.hint).toContain("假流式");
  });

  it("连接测试路径同样给出针对性办法", () => {
    const r = classifyError(httpErr(403, "Your account must be verified"), { connection: true });
    expect(r.connection.cause).toContain("Google 账号需要验证");
    expect(r.connection.fix).toContain("verify-account");
  });

  it("认不出的报错照旧走原口径", () => {
    expect(classifyError(httpErr(401, "invalid api key")).line).toBe("天机不畅（接口密钥无效）");
    expect(classifyError(httpErr(429, "Too Many Requests, retry after 3s")).kind).toBe("rateLimit");
  });
});
