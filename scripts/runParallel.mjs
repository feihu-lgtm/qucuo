// 并行任务调度器（提速第三批）：多任务同跑，任一失败整体非零退出并打印失败子任务名。
// 用法：node scripts/runParallel.mjs -- label1=cmd arg1 arg2 -- label2=cmd2 ...
// 退出口径：只设 process.exitCode、不调 process.exit()——stdout 是非 TTY 管道（CI）时写入是异步的，
// 大段回放后立刻 process.exit() 会把尚未排空的日志截断（曾在 64KB 附近切断、吞掉真实报错行）。
// 或作库：import { runParallel } from "./runParallel.mjs"; await runParallel([{label, cmd, args}])
import { spawn } from "node:child_process";

export function runParallel(tasks, { onLine } = {}) {
  return new Promise((resolve) => {
    let pending = tasks.length;
    const failed = [];
    const outputs = new Map(tasks.map((t) => [t.label, ""]));
    for (const task of tasks) {
      const child = spawn(task.cmd, task.args, {
        cwd: process.cwd(),
        shell: process.platform === "win32",
        env: { ...process.env, ...(task.env || {}) },
      });
      const capture = (chunk) => {
        outputs.set(task.label, outputs.get(task.label) + chunk.toString());
        if (onLine) onLine(task.label, chunk.toString());
      };
      child.stdout.on("data", capture);
      child.stderr.on("data", capture);
      child.on("close", (code) => {
        if (code !== 0) failed.push({ label: task.label, code });
        pending -= 1;
        if (pending === 0) resolve({ failed, outputs });
      });
    }
  });
}

// 打印各任务日志（带标签前缀，失败的任务整段重放到末尾显眼处）
export function reportParallel({ failed, outputs }, { echo = true } = {}) {
  for (const [label, out] of outputs) {
    if (echo) process.stdout.write(out);
    if (!out.endsWith("\n")) process.stdout.write("\n");
  }
  if (failed.length) {
    console.error(`并行任务失败 ${failed.length} 个：${failed.map((f) => `${f.label}(exit ${f.code})`).join("、")}`);
    return 1;
  }
  return 0;
}

function parseArgv(argv) {
  const tasks = [];
  let cur = null;
  for (const tok of argv) {
    if (tok === "--") { if (cur) tasks.push(cur); cur = null; continue; }
    if (!cur) {
      const eq = tok.indexOf("=");
      cur = { label: tok.slice(0, eq), cmd: tok.slice(eq + 1), args: [] };
    } else {
      cur.args.push(tok);
    }
  }
  if (cur) tasks.push(cur);
  return tasks;
}

async function main() {
  const tasks = parseArgv(process.argv.slice(2));
  if (!tasks.length) {
    console.error("用法: node scripts/runParallel.mjs -- label=cmd args... -- label2=cmd2 ...");
    process.exitCode = 2;
    return;
  }
  console.log(`[parallel] 启动 ${tasks.length} 个任务：${tasks.map((t) => t.label).join("、")}`);
  const t0 = Date.now();
  const result = await runParallel(tasks);
  const rc = reportParallel(result, { echo: false });
  // 交错输出太乱——改成按任务整段回放
  for (const [label, out] of result.outputs) {
    console.log(`\n===== [parallel:${label}] =====`);
    process.stdout.write(out);
    if (!out.endsWith("\n")) process.stdout.write("\n");
  }
  console.log(`[parallel] 墙钟 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exitCode = rc;
}

if (process.argv[1] && process.argv[1].endsWith("runParallel.mjs")) main();
