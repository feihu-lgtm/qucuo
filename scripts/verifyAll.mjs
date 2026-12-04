// 全量回归（提速第三批并行化）：npm run verify 的实现——
// 四条 lane 并行：vitest 全量 / eslint 全量 / Pages 构建 / 轻量串行(schemas+copy+test:server)。
// 任一失败整体非零退出并点名；日志按 lane 整段回放。
// 只设 process.exitCode 不调 process.exit()：回放日志动辄上百 KB，CI 管道异步写未排空就退出会截断报错。
import { runParallel } from "./runParallel.mjs";

const t0 = Date.now();
const { failed, outputs } = await runParallel([
  { label: "vitest-full", cmd: "npx", args: ["vitest", "run"] },
  { label: "eslint-full", cmd: "npx", args: ["eslint", "src/**/*.{js,jsx}", "e2e/**/*.mjs"] },
  { label: "pages-build", cmd: "npx", args: ["vite", "build", "--config", "vite.config.pages.js"], env: { DEPLOY_BASE: "/qucuo/" } },
  { label: "light", cmd: "node", args: ["scripts/verifyAllLight.mjs"] },
]);
for (const [label, out] of outputs) {
  console.log(`\n===== [verify:${label}] =====`);
  process.stdout.write(out);
  if (!out.endsWith("\n")) process.stdout.write("\n");
}
if (failed.length) {
  console.error(`[verify] 失败 ${failed.length} 个并行子任务：${failed.map((f) => f.label).join("、")}`);
  process.exitCode = 1;
} else {
  console.log(`[verify] 全部通过，墙钟 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
