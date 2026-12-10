import { describe, expect, it } from "vitest";
import { validateArgonConfig } from "./verifyArgonDeployment.mjs";

describe("verifyArgonDeployment argon-config 校验", () => {
  it("兼容公开 BYOK 模式（{}、仅 defaultCorsProxy、publicByok:true）与旧托管模式", () => {
    expect(validateArgonConfig({})).toBeNull();
    expect(validateArgonConfig({
      publicByok: true,
      defaultCorsProxy: "https://argonmeow.online/cors-proxy/?url=",
    })).toBeNull();
    expect(validateArgonConfig({
      provider: "custom",
      apiType: "openai",
      endpoint: "https://argonmeow.online/api/qucuo/v1/chat/completions",
      model: "gemini-3.8-flash",
    })).toBeNull();
  });

  it("拦截非对象 JSON 与误带 apiKey", () => {
    expect(validateArgonConfig(null)).toBeTruthy();
    expect(validateArgonConfig([])).toBeTruthy();
    expect(validateArgonConfig("ok")).toBeTruthy();
    expect(validateArgonConfig({ apiKey: "sk-leaked" })).toBeTruthy();
    expect(validateArgonConfig({ publicByok: true, apiKey: "sk-leaked" })).toBeTruthy();
  });
});
