// 地宫共屏叙事器：房间上下文与 forcedEvent、内层进房直出内置描写（专属底景保留、模板/空底景走十二宫分房型池）
// 且回走不复述（免调 AI）、细看与动作走 AI 写正文、未配 Key / 失败降级为系统事实、陈旧守卫与跨读档清理。
import { describe, expect, it, vi } from "vitest";
import { markGameReplaced } from "../../../store/gameStore.js";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { dungeonForcedEvent, narrateDungeonScene, newLogFacts, roomContext } from "./dungeonNarrator.js";
import { pickRoomProse } from "./roomProsePool.js";

const RUN = {
  districtKey: "白塔地宫", displayName: "白塔地宫", seed: "s", runId: "r1", current: "梵音甬道", step: 3,
  visited: ["塔底佛殿", "梵音甬道"],
  map: { anchor: "塔底佛殿", rooms: {
    塔底佛殿: { desc: "佛殿", exits: { n: "梵音甬道" }, isAnchor: true },
    梵音甬道: { desc: "经幡低垂，转经筒吱呀作响。", roomKind: "neutral", exits: { s: "塔底佛殿", n: "金漆经阁" }, residentNpcName: "守塔僧", groundLoot: [{ name: "残经" }, "铜铃"] },
    金漆经阁: { desc: "四壁金漆斑驳。", roomKind: "chest", exits: { s: "梵音甬道" } },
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

describe("内层进房内置描写（不调 AI、回走不复述）", () => {
  it("首次进房保留专属底景并拼可见信息，不调用 AI", async () => {
    const addLog = vi.fn();
    const override = vi.fn(async () => ({ ok: true, text: "不应触发" }));
    const run = { ...RUN, runId: "r-builtin-1", current: "梵音甬道", visited: ["塔底佛殿", "梵音甬道"] };
    const first = await narrateDungeonScene({ kind: "room_enter", facts: "玩家走进梵音甬道", mapRun: run, addLog, narrateOverride: override });
    expect(first).toEqual({ ok: true, builtin: true });
    expect(override).not.toHaveBeenCalled();
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: "经幡低垂，转经筒吱呀作响。场中可见守塔僧。地上散着残经、铜铃。去路：南·塔底佛殿、北·未探。" }]);

    // 再走回同一间或已探过的入口不再复述
    addLog.mockClear();
    const again = await narrateDungeonScene({ kind: "room_enter", facts: "玩家回到梵音甬道", mapRun: run, addLog, narrateOverride: override });
    expect(again).toEqual({ ok: true, builtin: true, revisit: true });
    expect(addLog).not.toHaveBeenCalled();
    const back = await narrateDungeonScene({ kind: "room_enter", facts: "玩家回到塔底佛殿", mapRun: { ...run, current: "塔底佛殿" }, addLog, narrateOverride: override });
    expect(back).toEqual({ ok: true, builtin: true, revisit: true });
    expect(addLog).not.toHaveBeenCalled();

    // 踏进新房仍会写新房内置底景
    const fresh = await narrateDungeonScene({ kind: "room_enter", facts: "玩家走进金漆经阁", mapRun: { ...run, current: "金漆经阁", visited: ["塔底佛殿", "梵音甬道", "金漆经阁"] }, addLog, narrateOverride: override });
    expect(fresh).toEqual({ ok: true, builtin: true });
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: "四壁金漆斑驳。去路：南·梵音甬道。" }]);
    expect(override).not.toHaveBeenCalled();
  });

  it("空底景与通用 descPool 模板房改走十二宫分房型确定性变体池", async () => {
    const tpl = DUNGEON_DISTRICTS_ALL["村口大集"].descPool[0].replaceAll("{name}", "扎堆套圈场");
    const run = {
      districtKey: "村口大集", displayName: "村口大集", seed: "fair-7", runId: "r-pool-1",
      current: "扎堆套圈场", visited: ["扎堆套圈场"],
      map: {
        anchor: "大集彩旗牌坊",
        rooms: {
          扎堆套圈场: { desc: tpl, roomKind: "specialty_trade", x: 4, y: 8, exits: { s: "大集彩旗牌坊" } },
          空棚茶角: { desc: "", roomKind: "supply", x: 5, y: 8, exits: { w: "扎堆套圈场" } },
        },
      },
      log: [],
    };
    const addLog = vi.fn();
    await narrateDungeonScene({ kind: "room_enter", facts: "走进扎堆套圈场", mapRun: run, addLog });
    const expectedTrade = pickRoomProse({ districtKey: "村口大集", roomKind: "specialty_trade", seed: "fair-7", x: 4, y: 8, roomName: "扎堆套圈场" });
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: `${expectedTrade}去路：南·未探。` }]);

    addLog.mockClear();
    const nextRun = { ...run, current: "空棚茶角", visited: ["扎堆套圈场", "空棚茶角"] };
    await narrateDungeonScene({ kind: "room_enter", facts: "走进空棚茶角", mapRun: nextRun, addLog });
    const expectedSupply = pickRoomProse({ districtKey: "村口大集", roomKind: "supply", seed: "fair-7", x: 5, y: 8, roomName: "空棚茶角" });
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: `${expectedSupply}去路：西·扎堆套圈场。` }]);
  });

  it("续进（resume）已在 visited 中的房间不重复写描述，也不调 AI", async () => {
    const addLog = vi.fn();
    const override = vi.fn(async () => ({ ok: true, text: "不应触发" }));
    const run = { ...RUN, runId: "r-resume-1", current: "梵音甬道", visited: ["塔底佛殿", "梵音甬道"] };
    const res = await narrateDungeonScene({ kind: "room_enter", moment: "resume", facts: "回到梵音甬道", mapRun: run, addLog, narrateOverride: override });
    expect(res).toEqual({ ok: true, builtin: true, revisit: true });
    expect(addLog).not.toHaveBeenCalled();
    expect(override).not.toHaveBeenCalled();
  });

  it("换档（markGameReplaced）清掉已写记录，新档同键首访重新写内置底景", async () => {
    const addLog = vi.fn();
    const run = { ...RUN, runId: "r-replace-1", current: "金漆经阁", visited: ["金漆经阁"] };
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "进入金漆经阁", mapRun: run, addLog })).toEqual({ ok: true, builtin: true });
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "再进金漆经阁", mapRun: run, addLog })).toEqual({ ok: true, builtin: true, revisit: true });
    markGameReplaced();
    addLog.mockClear();
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "新档进金漆经阁", mapRun: run, addLog })).toEqual({ ok: true, builtin: true });
    expect(addLog).toHaveBeenCalledTimes(1);
  });
});

describe("写进主聊天框", () => {
  it("AI 成功（细看 scene）：正文以 desc 写入，提示词带房间上下文与系统事实", async () => {
    const addLog = vi.fn();
    const override = vi.fn(async () => ({ ok: true, text: "转经筒还在吱呀，残经一角压在铜铃下。" }));
    const r = await narrateDungeonScene({ kind: "scene", facts: "玩家在梵音甬道里环顾四周", mapRun: RUN, addLog, narrateOverride: override });
    expect(r).toEqual({ ok: true });
    expect(addLog).toHaveBeenCalledWith([{ t: "desc", text: "转经筒还在吱呀，残经一角压在铜铃下。" }]);
    expect(override.mock.calls[0][0]).toMatchObject({ kind: "scene", prompt: "玩家在梵音甬道里环顾四周", roomName: "梵音甬道", npcName: "守塔僧" });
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
  it("陈旧：进房描写整条丢弃且不误标已访；动作结果退回系统事实", async () => {
    const a = vi.fn();
    const staleRun = { ...RUN, runId: "r-stale-1", current: "金漆经阁", visited: ["金漆经阁"] };
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "走进经阁", mapRun: staleRun, addLog: a, isStale: () => true, narrateOverride: async () => ({ ok: true, text: "x" }) })).toEqual({ drop: true });
    expect(a).not.toHaveBeenCalled();
    expect(await narrateDungeonScene({ kind: "room_enter", facts: "走进经阁", mapRun: staleRun, addLog: a })).toEqual({ ok: true, builtin: true });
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
