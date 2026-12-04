// verify:fast 的轻量 lane：schemas + copy-gate + 变更文件 eslint + test:server + ratchet 串行。
// 参数为待 lint 文件清单；"--full-eslint" 表示基线不可解析的全量回落。
import { execFileSync } from "node:child_process";

const steps = [];
const lintFiles = process.argv.slice(2).filter((f) => f !== "--full-eslint");
const fullEslint = process.argv.includes("--full-eslint") || process.env.VERIFY_FAST_FULL === "1";

steps.push(["node", ["scripts/checkStrictSchemas.mjs"], "schemas"]);
steps.push(["node", ["scripts/checkPromptCopy.mjs"], "copy-gate"]);
if (fullEslint) steps.push(["npx", ["eslint", "src/**/*.{js,jsx}", "e2e/**/*.mjs"], "eslint(全量回落)"]);
else if (lintFiles.length) steps.push(["npx", ["eslint", ...lintFiles], `eslint(变更${lintFiles.length})`]);
steps.push(["npm", ["run", "test:server"], "test:server"]);
steps.push(["node", ["scripts/ratchet.mjs"], "ratchet"]);

for (const [cmd, args, label] of steps) {
  console.log(`[light] ${label} 开始`);
  try {
    execFileSync(cmd, args, { stdio: "inherit", cwd: process.cwd(), shell: process.platform === "win32" });
  } catch {
    console.error(`[light] ${label} 失败`);
    process.exit(1);
  }
  console.log(`[light] ${label} 通过`);
}
if (!lintFiles.length && !fullEslint) console.log("[light] eslint：无 src/e2e 变更文件，跳过（有证据非静默）");
