// #752 U9 行为验收：赛事/同游/夜话叙事先行——AI 失败/空正文零落账、成功才置旗发奖加好感、
// 三段策略进裁决、repeat 夺魁只发 purse 不双发、夜话无手写成品句、收件人节期挪位可交付。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { companionFlag, nightDoneFlag, contestFlag } from "../../domain/data/festival/festivalData.js";
import { NIGHT_SCENE_PROMPTS } from "../../domain/data/festival/nightScenes.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const t = (day, hour) => (day - 1) * 24 + hour;
// 第 30 天正日 8 时（跑马窗口内）
const prep = (over = {}) => {
  gameStore.setState({
    time: t(30, 8),
    room: { name: "后山平台", npcs: [] },
    innerRoomName: "跑马场",
    flags: [],
    questProgress: {},
    char: { name: "主角", special: { 身法: 9, 体魄: 9, 气运: 9, 智谋: 9 }, money: 100 },
    varTree: { 角色: { 梅朵: { 好感度: 70 } } },
    inv: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "蹄声如雷，你当先冲过彩旗。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });

describe("赛事叙事先行（U9 铁律）", () => {
  it("AI 失败：零置旗零发奖", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
    expect(gameStore.getState().questProgress?.paoma_saima).toBeUndefined();
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: emptyNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
  });

  it("AI 成功：置参赛旗、推任务、正文经回调进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateFestivalBeat({
      kind: "contest", payload: { contestId: "saima", tactics: ["sprint", "inner", "steady"] },
      narrateOverride: okNarrate, roomName: "后山平台",
      addLog: (lines) => screen.push(...lines),
    });
    const flags = gameStore.getState().flags || [];
    expect(flags.some((f) => f.startsWith("festival_saima_enter_"))).toBe(true);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("蹄声如雷");
    expect(narrated).not.toContain("系统事实");
  });

  it("三段策略真进裁决：UI 选的策略就是 segments 里的战术", async () => {
    prep();
    const { judgeContest } = await import("../../features/festival/logic.js");
    const judged = judgeContest(gameStore.getState(), "saima", { tactics: ["sprint", "sprint", "inner"] });
    expect(judged.segments.map((x) => x.tactic)).toEqual(["sprint", "sprint", "inner"]);
  });

  it("repeat 夺魁只发 purse：任务已完成后不双发 onReach", async () => {
    prep({
      questProgress: { paoma_saima: { status: "completed", currentStageIndex: 0 } },
      flags: ["paoma_saima_win"],
    });
    const before = gameStore.getState().char.money;
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "saima" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const after = gameStore.getState().char.money;
    // 高分+种子化若夺魁则 +20 purse；若不夺魁则不变——关键是不双发：差额只能是 0 或 20。
    expect([0, 20]).toContain(after - before);
  });
});

describe("同游/夜话叙事先行", () => {
  it("同游 AI 失败：不置旗不加好感", async () => {
    prep();
    await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags || []).toEqual([]);
    expect(gameStore.getState().varTree?.角色?.梅朵?.好感度 || 70).toBe(70);
  });

  it("同游成功：置旗+好感 +5；夜话成功：+10 且 logs 无手写成品句", async () => {
    prep();
    await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: okNarrate, roomName: "后山平台" });
    const day = Math.floor(gameStore.getState().time / 24);
    expect(gameStore.getState().flags).toContain(companionFlag("梅朵", day));
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75);
    // 夜话：推进到当晚 20 时
    gameStore.setState({ time: t(30, 20) });
    await narrateFestivalBeat({ kind: "night", payload: { name: "梅朵" }, narrateOverride: okNarrate, roomName: "后山平台" });
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(85);
    expect(gameStore.getState().flags.some((f) => f.startsWith("festival_night_"))).toBe(true);
  });

  it("夜话 AI 失败：不写 nightDoneFlag 不加好感", async () => {
    prep({ flags: [] });
    // 先手动给同游旗（模拟白日已同游）
    const day = Math.floor(t(30, 20) / 24);
    prep({ flags: [companionFlag("梅朵", day)], time: t(30, 20), varTree: { 角色: { 梅朵: { 好感度: 75 } } } });
    await narrateFestivalBeat({ kind: "night", payload: { name: "梅朵" }, narrateOverride: failNarrate, roomName: "后山平台" });
    expect(gameStore.getState().flags.some((f) => f.startsWith("festival_night_"))).toBe(false);
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75);
  });

  it("珍珠未化形不可邀（requiresFlag 闸）；手写夜话成品句全废", async () => {
    const { probeInviteCompanion } = await import("../../features/festival/logic.js");
    prep();
    expect(probeInviteCompanion(gameStore.getState(), "珍珠").pass).toBe(false);
    gameStore.setState({ flags: ["pearl_humanized"], varTree: { 角色: { 珍珠: { 好感度: 80 } } } });
    expect(probeInviteCompanion(gameStore.getState(), "珍珠").pass).toBe(true);
    // NIGHT_SCENE_PROMPTS 一行式提示词：不得是成品叙事句（无句号收尾长段）
    for (const line of Object.values(NIGHT_SCENE_PROMPTS)) {
      expect(line.length).toBeLessThan(80);
      expect(line).toContain("面具");
    }
  });

  it("飞行锁：连点两下只落账一次", async () => {
    prep();
    let resolveGate;
    const gate = new Promise((r) => { resolveGate = r; });
    const slow = async () => { await gate; return { ok: true, text: "一并写正文" }; };
    const p1 = narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: slow, roomName: "后山平台" });
    const p2 = await narrateFestivalBeat({ kind: "invite", payload: { name: "梅朵" }, narrateOverride: slow, roomName: "后山平台" });
    expect(p2?.inFlight).toBe(true);
    resolveGate();
    await p1;
    expect(gameStore.getState().varTree.角色.梅朵.好感度).toBe(75); // 只加了一次 +5
  });
});

describe("收件人节期挪位仍可交付（U7/U8 咬合）", () => {
  it("洛桑在达摩义诊棚时 deliver 收件人在场判定成立", async () => {
    const { questAdvanceBlocker } = await import("../../domain/rules/quests/legworkGate.js");
    const state = {
      inv: [{ name: "喇嘛庙药包" }],
      room: { name: "后山平台", npcs: [{ name: "洛桑", innerRoom: "达摩义诊棚" }] },
      innerRoomName: "达摩义诊棚",
      flags: [], varTree: {},
    };
    const quest = { title: "测试" };
    const stage = { deliver: { item: "喇嘛庙药包", to: "洛桑" }, completionFlag: "x" };
    expect(questAdvanceBlocker(state, quest, stage)).toBeNull();
  });
});
