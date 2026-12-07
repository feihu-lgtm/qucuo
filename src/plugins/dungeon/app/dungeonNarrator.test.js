// 地宫共屏叙事器：房间上下文与 forcedEvent、AI 写正文进主聊天框、未配 Key / 失败降级为系统事实、陈旧守卫。
import { describe, expect, it, vi } from "vitest";
import { dungeonForcedEvent, narrateDungeonScene, newLogFacts, roomContext } from "./dungeonNarrator.js";

const RUN = {
  districtKey: "白塔地宫", displayName: "白塔地宫", seed: "s", runId: "r1", current: "梵音甬道", step: 3,
  visited: ["塔底佛殿", "梵音甬道"],
  map: { anchor: "塔底佛殿", rooms: {
    塔底佛殿: { desc: "佛殿", exits: { n: "梵音甬道" }, isAnchor: true },
    梵音甬道: { desc: "经幡低垂，转经筒吱呀作响。", roomKind: "neutral", exits: { s: "塔底佛殿", n: "金漆经阁" }, residentNpcName: "守塔僧", groundLoot: [{ name: "残经" }, "铜铃"] },
  } },
  log: ["进入梵音甬道"],
};

describe("房间上下文", () => {
  it("房名、房型、底景、人物、地上之物、出口（未探的写未探）", () => {
    expect(roomContext(RUN)).toMatchObject({
      districtName: "白塔地宫", roomName: "梵音甬道", roomKindLabel: "通廊", roomDesc: "经幡低垂，转经筒吱呀作响。",
      npcName: "守塔僧", groundItems: "残经、铜铃", exits: "南·塔底佛殿、北·未探",
    });
    expect(roomContext(null)).toBeNull();
  });
  it("forcedEvent 说清人在哪座地宫哪间房，不在外城", () => {
    const text = dungeonForcedEvent(RUN);
    expect(text).toContain("地宫「白塔地宫」内层的「梵音甬道」");
    expect(text).toContain("不在外城街面上");
    expect(text).toContain("在场人物：守塔僧");
    expect(text).toContain("出口：南·塔底佛殿、北·未探");
    expect(dungeonForcedEvent(null)).toBe("");
  });
  it("newLogFacts：只取这一下新落的 run.log 行", () => {
    expect(newLogFacts({ log: ["a"] }, { log: ["a", "拾得残经", "铜铃轻响"] }, "拾取")).toBe("玩家「拾取」：拾得残经；铜铃轻响");
    expect(newLogFacts({ log: ["a"] }, { log: ["a"] }, "张望")).toBe("玩家「张望」。");
  });
});

describe("写进主聊天框", () => {
  it("AI 成功：正文以 desc 写入，提示词带房间上下文与系统事实", async () => {
    const addLog = vi.fn();
    const override = vi.fn(async () => ({ ok: true, text: "转经筒还在吱呀，残经一角压在铜铃下。" }));
    const r = await narrateDungeonScene({ kind: "room_enter", facts: "玩家走进梵音甬道", mapRun: RUN, addLog, narrateOverride: override });
    expect(r).toEqual({ ok: true });
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: "转经筒还在吱呀，残经一角压在铜铃下。" }]);
    expect(override.mock.calls[0][0]).toMatchObject({ kind: "room_enter", prompt: "玩家走进梵音甬道", roomName: "梵音甬道", npcName: "守塔僧" });
  });
  it("未配 Key / 失败 / 空正文：降级写系统事实，不卡不吞", async () => {
    for (const out of [{ ok: false }, { ok: true, text: "  " }, null]) {
      const addLog = vi.fn();
      const r = await narrateDungeonScene({ facts: "玩家拾得残经", mapRun: RUN, addLog, narrateOverride: async () => out });
      expect(r).toEqual({ fallback: true });
      expect(addLog).toHaveBeenCalledWith([{ t: "sys", text: "  【地宫】玩家拾得残经" }]);
    }
    const addLog = vi.fn();
    await narrateDungeonScene({ facts: "玩家拾得残经", mapRun: RUN, addLog, narrateOverride: async () => { throw new Error("timeout"); } });
    expect(addLog).toHaveBeenCalledWith([{ t: "sys", text: "  【地宫】玩家拾得残经" }]);
  });
  it("陈旧：进房描写整条丢弃；动作结果退回系统事实", async () => {
    const a = vi.fn();
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "走进甬道", mapRun: RUN, addLog: a, isStale: () => true, narrateOverride: async () => ({ ok: true, text: "x" }) })).toEqual({ drop: true });
    expect(a).not.toHaveBeenCalled();
    const b = vi.fn();
    await narrateDungeonScene({ kind: "action_outcome", facts: "拾得残经", mapRun: RUN, addLog: b, isStale: () => true, onStale: "facts", narrateOverride: async () => ({ ok: true, text: "x" }) });
    expect(b).toHaveBeenCalledWith([{ t: "sys", text: "  【地宫】拾得残经" }]);
  });
  it("没有 addLog 或没有事实：什么都不做", async () => {
    expect(await narrateDungeonScene({ facts: "x" })).toEqual({ skip: true });
    expect(await narrateDungeonScene({ facts: " ", addLog: vi.fn() })).toEqual({ skip: true });
  });
});

describe("跨读档硬丢弃（Review 修）", () => {
  it("存档代次变了：正文与事实摘要一概不写（onStale=facts 也不写）", async () => {
    const addLog = vi.fn();
    let dead = false;
    const r = narrateDungeonScene({
      kind: "action_outcome", facts: "拾得残经", mapRun: RUN, addLog, onStale: "facts", isDead: () => dead,
      narrateOverride: async () => { dead = true; return { ok: true, text: "旧档的回包" }; },
    });
    expect(await r).toEqual({ drop: true, dead: true });
    expect(addLog).not.toHaveBeenCalled();
    expect(await narrateDungeonScene({ facts: "x", mapRun: RUN, addLog, isDead: () => true })).toEqual({ drop: true, dead: true });
    expect(addLog).not.toHaveBeenCalled();
  });
});
