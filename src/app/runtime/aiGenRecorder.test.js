import { afterEach, describe, expect, it, vi } from "vitest";
import { installAiGenRecorder } from "./aiGenRecorder.js";
import { emitAiGeneration } from "../../engine/ports/aiGenSink.js";

let off = () => {};
afterEach(() => off());

describe("installAiGenRecorder", () => {
  it("把上报配上当时的游戏状态整理成记录交给持久层；没输出的不交", () => {
    const persist = vi.fn(async () => true);
    const state = { time: 8, room: { name: "鱼定村", npcs: [{ name: "苏唐" }] }, proseLineage: [{ b: "root", upTo: null }] };
    off = installAiGenRecorder(persist, { getState: () => state, now: () => 1797000000000 });
    emitAiGeneration({ callId: "ledger.detail", label: "心账具体内容", ok: true, text: "苏唐记下你替她解围那一回。" });
    emitAiGeneration({ callId: "ledger.detail", ok: true, text: "" });
    expect(persist).toHaveBeenCalledTimes(1);
    expect(persist.mock.calls[0][0]).toMatchObject({ category: "心账", names: ["苏唐"], turn: 8, branchId: "root", place: "鱼定村" });
  });

  it("持久层失败（返回被拒的 promise 或直接抛）不会冒泡", () => {
    off = installAiGenRecorder(() => Promise.reject(new Error("idb 挂了")), { getState: () => ({ time: 1 }) });
    expect(() => emitAiGeneration({ callId: "turn.main", ok: true, text: "正文" })).not.toThrow();
    off();
    off = installAiGenRecorder(() => { throw new Error("同步炸"); }, { getState: () => ({ time: 1 }) });
    expect(() => emitAiGeneration({ callId: "turn.main", ok: true, text: "正文" })).not.toThrow();
  });
});
