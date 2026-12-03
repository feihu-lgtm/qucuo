// verify:props 专用：只跑核心不变量属性测试（fast-check），与 verify:fast 分离——
// 属性测试耗时独立计量，CI 单跑一步，主套件耗时不涨。
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/domain/invariants/**/*.test.js"],
  },
});
