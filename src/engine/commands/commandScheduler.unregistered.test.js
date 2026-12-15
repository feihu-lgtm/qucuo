import { describe, expect, it, vi } from "vitest";
import { createScheduler } from "./commandScheduler.js";
import { turnMonitor } from "../../infra/turnMonitor.js";

// 回归：rdvMeet 漏登记时 dispatch 同步抛错，从界面副作用冒到顶层出错页，整局掀翻。
// 现在未登记命令只拒这一步：不抛、不执行、写一条 ERROR 轨迹并交回带报错原文的说明。
describe("调度器遇到未登记命令", () => {
  it("dispatch 不抛、不执行，返回 unregistered 并给出报错原文", async () => {
    const onUnregistered = vi.fn((id, error) => `跳过 ${id}：${error.message}`);
    const scheduler = createScheduler({ onUnregistered });
    const fn = vi.fn();
    let promise;
    expect(() => { promise = scheduler.dispatch("noSuchCommandForTest", fn); }).not.toThrow();
    const result = await promise;
    expect(fn).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "unregistered", id: "noSuchCommandForTest" });
    expect(result.error.message).toBe("Unregistered command: noSuchCommandForTest");
    expect(onUnregistered).toHaveBeenCalledWith("noSuchCommandForTest", expect.any(Error));
    expect(result.message).toContain("Unregistered command: noSuchCommandForTest");
    const trace = turnMonitor.getSnapshot().trees.find((t) => t.cmd === "未登记命令 noSuchCommandForTest");
    expect(trace?.phase).toBe("ERROR");
  });

  it("enqueue 与 canRun 同样不抛", async () => {
    const scheduler = createScheduler();
    await expect(scheduler.enqueue("noSuchQueued", () => {})).resolves.toMatchObject({ status: "unregistered" });
    expect(scheduler.canRun("noSuchQueued")).toBe(false);
  });

  it("说明回调自己出错也不连带掀桌", async () => {
    const scheduler = createScheduler({ onUnregistered: () => { throw new Error("log boom"); } });
    await expect(scheduler.dispatch("noSuchAgain", () => {})).resolves.toMatchObject({ status: "unregistered" });
  });

  it("已登记的 rdvMeet 照常执行", async () => {
    const scheduler = createScheduler();
    const fn = vi.fn(() => "ok");
    await expect(scheduler.dispatch("rdvMeet", fn)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
