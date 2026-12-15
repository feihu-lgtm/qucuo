import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";

// 崩溃救援的「确认落盘」写：IndexedDB 可用时以事务提交为准，刷新（重新 init）后读得回（Devin Review #1166）。
describe("可确认落盘的存档写", () => {
  it("自动存档与留存槽写完后，换一份新模块重新 init 仍读得到", async () => {
    vi.resetModules();
    const saves = await import("./saves.js");
    await saves.init();
    const snap = (name) => ({ preset: { id: "p", name: "曲措" }, char: { name }, savedAt: Date.now() });
    expect(await saves.autoSaveDurably(snap("续玩"))).toBe(true);
    const { ok, id } = await saves.saveToSlotDurably(snap("留存"), "出错留存·出错前一步", { rescueKind: "出错前一步" });
    expect(ok).toBe(true);

    vi.resetModules();
    const reloaded = await import("./saves.js");
    await reloaded.init();
    expect(reloaded.loadAutoSave().char.name).toBe("续玩");
    expect(reloaded.loadSlot(id).char.name).toBe("留存");
    expect(reloaded.listSlots().find((s) => s.id === id)).toMatchObject({ rescueKind: "出错前一步" });
  });
});
