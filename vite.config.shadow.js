// shadow:sample 专用：抽样回归慢（约 18 秒）且往仓库根写 shadow-report.json，
// 已从主套件 exclude（vite.config.js）——本配置显式 include 它独立跑。
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/tests/shadowSampling.test.js"],
  },
});
