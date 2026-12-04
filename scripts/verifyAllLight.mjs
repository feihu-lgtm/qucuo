// verify 的轻量 lane：schemas + copy-gate + test:server 串行。
import { execFileSync } from "node:child_process";
for (const [cmd, args, label] of [
  ["node", ["scripts/checkStrictSchemas.mjs"], "schemas"],
  ["node", ["scripts/checkPromptCopy.mjs"], "copy-gate"],
  ["npm", ["run", "test:server"], "test:server"],
]) {
  console.log(`[light] ${label} 开始`);
  try {
    execFileSync(cmd, args, { stdio: "inherit", cwd: process.cwd(), shell: process.platform === "win32" });
  } catch {
    console.error(`[light] ${label} 失败`);
    process.exit(1);
  }
  console.log(`[light] ${label} 通过`);
}
