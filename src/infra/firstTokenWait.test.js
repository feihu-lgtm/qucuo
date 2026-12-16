import { afterEach, describe, expect, it } from "vitest";
import { firstByteWatchdogMs } from "./apiDiagnostics.js";
import { setRequestTimeout } from "./apiTransport.js";

afterEach(() => setRequestTimeout(60000));

const cfg = (model, extra = {}) => ({ provider: "custom", apiType: "openai", model, thinkingMode: "medium", ...extra });

describe("首字注定晚到的请求不被短看门狗误杀", () => {
  it("型号名带「假流式」：首包等待放宽到整包超时", () => {
    setRequestTimeout(180000);
    expect(firstByteWatchdogMs(cfg("假流式-pg-gemini-4-neon", { thinkingMode: "off" }))).toBe(180000);
  });

  it("自定义渠道上开着思考的 Gemini：放宽到整包超时", () => {
    setRequestTimeout(60000);
    expect(firstByteWatchdogMs(cfg("pg-gemini-3.8-flash"))).toBe(60000);
  });

  it("思考关、非 Gemini、内置服务商：保持原缩放口径", () => {
    setRequestTimeout(60000);
    expect(firstByteWatchdogMs(cfg("pg-gemini-3.8-flash", { thinkingMode: "off" }))).toBe(20000);
    expect(firstByteWatchdogMs(cfg("deepseek-chat"))).toBe(20000);
    expect(firstByteWatchdogMs({ provider: "gemini", apiType: "gemini", model: "gemini-3.8-flash", thinkingMode: "high" })).toBe(20000);
    expect(firstByteWatchdogMs()).toBe(20000);
  });
});
