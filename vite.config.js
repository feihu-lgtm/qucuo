import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import { configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { classifyAll } from "./scripts/classifyTests.mjs";
import { createLlmProxyHandler, devProxyOptions } from "./server/llm-proxy/proxyCore.mjs";

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// 构建指纹：CI 注入 GITHUB_SHA 短码，本地退 git rev-parse，兜底 dev——
// 经 define 打进包（version.js BUILD_SHA）并注入 <meta name="qucuo-build-sha">，
// 让线上页面能一眼分辨跑的是哪一卷，复盘 bug 不再靠猜部署时点。
const buildSha = process.env.GITHUB_SHA?.slice(0, 7)
  || (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim().slice(0, 7); } catch { return "dev"; } })()
  || "dev";

const buildShaMetaPlugin = {
  name: "build-sha-meta",
  transformIndexHtml(html) {
    return html.replace("</title>", `</title>\n    <meta name="qucuo-build-sha" content="${buildSha}" />`);
  },
};

export default defineConfig({
  define: {
    __BUILD_SHA__: JSON.stringify(buildSha),
  },
  // GitHub Pages 部署在 https://<user>.github.io/qucuo/ 子路径下，构建时需把资源引用
  // 前缀改成 /qucuo/，否则页面白屏。本地开发（dev）保持根路径 "/"。
  // 通过环境变量 DEPLOY_BASE 控制：构建 Pages 版时 DEPLOY_BASE=/qucuo/ npm run build。
  base: process.env.DEPLOY_BASE || "/",
  plugins: [
    react(),
    buildShaMetaPlugin,
    {
      // 本地开发与本地预览共用的 /api/proxy：实现在 server/llm-proxy/proxyCore.mjs，
      // 与部署到托管服务器的生产代理同一份代码；dev 口径放行任意目标（含 http 与本机，
      // ComfyUI、本地中转靠它），不限流、不记日志。
      name: "cors-proxy",
      configureServer(server) {
        server.middlewares.use("/api/proxy", createLlmProxyHandler(devProxyOptions()));
      },
      configurePreviewServer(server) {
        server.middlewares.use("/api/proxy", createLlmProxyHandler(devProxyOptions()));
      },
    },
  ],
  // 端口从 5171 起。不设 strictPort（默认 false）：若 5171 被占，Vite 会自动
  // 顺延到 5172、5173…… 直到找到空闲端口。配合启动脚本里的 `vite --open`，
  // Vite 会用它最终选定的那个端口去开浏览器，不会再出现"浏览器写死找 5171
  // 却打不开"的问题。
  server: { port: process.env.PORT ? Number(process.env.PORT) : 5171 },
  test: {
    exclude: [...configDefaults.exclude, "e2e/**", "server/**", "src/domain/invariants/**", "src/tests/shadowSampling.test.js"],
    // 分层提速（v0.x 提速第二批）：纯逻辑/数据测试 isolate:false 共享模块注册表——
    // 实测全量逻辑层 24.6s→6.0s；涉 gameStore/uiStore/jsdom/vi.mock/resetPromptRegistryForTest
    // 的进 stateful 层维持 isolate:true。分层名单由 classifyTests.mjs 全文扫描生成，
    // 错判方向恒为 stateful（保守）。threads 与 forks 实测几乎无差（24.6 vs 25.8），沿用默认池。
    projects: [
      {
        extends: true,
        test: {
          name: "logic",
          include: classifyAll().logic,
          // VITEST_FORCE_ISOLATE=1 可把 logic 层强切回 isolate:true——
          // 用于「两种配置各跑一遍结果一致」的不串状态实证与排障对照。
          isolate: process.env.VITEST_FORCE_ISOLATE ? true : false,
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "stateful",
          include: classifyAll().stateful,
          isolate: true,
        },
      },
    ],
  },
  // 多页入口：游戏主页 index.html + 调试台 debug.html。
  // dev 下 Vite 自动伺服根目录任意 .html（直接开 /debug.html 即可），
  // 这里加 input 是为了让 vite build 也把 debug.html 一并打包出来。
  build: {
    rolldownOptions: {
      input: {
        main: r("./index.html"),
        debug: r("./debug.html"),
        debugGamble: r("./debug-gamble.html"),
        debugItem: r("./debug-item.html"),
      },
      output: {
        advancedChunks: {
          groups: [
            { name: "vendor", test: /node_modules/ },
            { name: "content-quest", test: /src[\\/]content[\\/]quest[\\/]/ },
            { name: "content-misc", test: /src[\\/]content[\\/]/ },
            { name: "domain-data", test: /src[\\/]domain[\\/]data[\\/]/ },
            { name: "engine-act", test: /src[\\/]engine[\\/]act[\\/]/ },
            { name: "engine-core", test: /src[\\/]engine[\\/]/ },
            { name: "domain-combat", test: /src[\\/]domain[\\/]rules[\\/]combat[\\/]/ },
            { name: "domain-rules", test: /src[\\/]domain[\\/]/ },
            { name: "features", test: /src[\\/]features[\\/]/ },
            { name: "infra", test: /src[\\/]infra[\\/]/ },
            { name: "app", test: /src[\\/]app[\\/]/ },
          ],
        },
      },
    },
  },
});
