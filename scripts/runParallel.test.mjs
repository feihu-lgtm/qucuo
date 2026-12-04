// runParallel 单测（协调者令③）：任一失败必非零退出并打印失败子任务名；全过则零。
import { describe, expect, it } from "vitest";
import { runParallel, reportParallel } from "./runParallel.mjs";

describe("runParallel 并行调度", () => {
  it("全部成功：failed 为空、reportParallel 返回 0、输出按任务捕获", async () => {
    const r = await runParallel([
      { label: "a", cmd: "node", args: ["-e", "console.log('out-a')"] },
      { label: "b", cmd: "node", args: ["-e", "console.log('out-b')"] },
    ]);
    expect(r.failed).toEqual([]);
    expect(r.outputs.get("a")).toContain("out-a");
    expect(reportParallel(r, { echo: false })).toBe(0);
  });

  it("任一失败：failed 含失败子任务名与退出码，reportParallel 非零", async () => {
    const r = await runParallel([
      { label: "good", cmd: "node", args: ["-e", "process.exit(0)"] },
      { label: "bad-task", cmd: "node", args: ["-e", "process.exit(3)"] },
    ]);
    expect(r.failed).toHaveLength(1);
    expect(r.failed[0].label).toBe("bad-task");
    expect(r.failed[0].code).toBe(3);
    expect(reportParallel(r, { echo: false })).toBe(1);
  });

  it("并行性实证：两个 300ms 任务总墙钟显著低于串行 600ms", async () => {
    const t0 = Date.now();
    await runParallel([
      { label: "s1", cmd: "node", args: ["-e", "setTimeout(()=>{},300)"] },
      { label: "s2", cmd: ["-e"], cmd2: null, args: ["-e", "setTimeout(()=>{},300)"] },
    ].map(({ label, args }) => ({ label, cmd: "node", args })));
    expect(Date.now() - t0).toBeLessThan(550);
  });
});
