// GitHub Pages 专用构建配置：只打包游戏主入口 index.html（不含调试页），
// base 固定为 /qucuo/ 以适配 https://feihu-lgtm.github.io/qucuo/ 子路径。
// 用法：npx vite build --config vite.config.pages.js
import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 构建指纹同 vite.config.js：GITHUB_SHA 短码 → git rev-parse → dev。
const buildSha = process.env.GITHUB_SHA?.slice(0, 7)
  || (() => { try { return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim().slice(0, 7); } catch { return "dev"; } })()
  || "dev";

export default defineConfig({
  base: "/qucuo/",
  define: {
    __BUILD_SHA__: JSON.stringify(buildSha),
  },
  plugins: [
    react(),
    {
      name: "build-sha-meta",
      transformIndexHtml(html) {
        return html.replace("</title>", `</title>\n    <meta name="qucuo-build-sha" content="${buildSha}" />`);
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
