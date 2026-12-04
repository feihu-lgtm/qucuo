// BUILD_SHA 构建指纹（v0.x 提速改造）：vite define 注入 __BUILD_SHA__，
// version.js 导出给 TopBar/meta 展示；vitest 走同一 vite 管线故测试中也是七位短码。
import { describe, expect, it } from "vitest";
import { BUILD_SHA, CURRENT_VERSION } from "./version.js";

describe("BUILD_SHA 构建指纹", () => {
  it("导出为七位小写 hex 短码或 dev 兜底", () => {
    expect(BUILD_SHA).toMatch(/^([0-9a-f]{7}|dev)$/);
  });

  it("不影响 CURRENT_VERSION 原值", () => {
    expect(CURRENT_VERSION.version).toMatch(/^v\d+\.\d+\.\d+$/);
  });
});
