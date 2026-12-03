// 苏宛羁绊线 + 同镇两地时段表（照兰姐先例）行为测试。
import { describe, expect, it, vi, beforeEach } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { NPC_POOL, getScheduledNpcs, toRoomNpc } from "../../domain/data/npc/npcPool.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { getInnerRoomNames, getResidentRoomForNpc, isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { npcRoamRule } from "../../domain/rules/npc/roam.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { forceAdvanceQuest, playLocalQuestStage } from "../../features/quest/logic.js";
import { suwanWink, rollBidders } from "../../domain/rules/economy/gambleStone.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const { execQuestTrigger, runQuestChoice } = await import("./useQuestPanel.js");

const QUEST = QUCUO_QUESTS.find((q) => q.id === "suwan_bond");
const POOL = NPC_POOL.find((n) => n.id === "pool_bidder_suwan");
const suwanAt = (innerRoom) => ({ ...toRoomNpc(POOL), innerRoom, schedule: POOL.schedule, gambleBidder: true });
const favorOf = (state) => state.varTree?.角色?.苏宛?.好感度;
const resolve = (value, prev) => (typeof value === "function" ? value(prev) : value);
const applyChanges = (state, changes) => {
  const next = { ...state };
  for (const [key, value] of Object.entries(changes || {})) next[key] = resolve(value, state[key]);
  return next;
};
const mkState = ({ stage = 1, favor = 30, district = "天都镇", inner = "玉石料场", npcs, flags = ["quest_suwan_heard"] } = {}) => ({
  questProgress: stage == null ? {} : { suwan_bond: { questId: "suwan_bond", status: "active", currentStageIndex: stage } },
  flags, inv: [], char: { money: 100 }, time: 10,
  room: { name: district, npcs: npcs ?? [suwanAt(inner)] },
  innerRoomName: inner,
  varTree: { 角色: { 苏宛: { 好感度: favor } } },
});

describe("苏宛同镇两地：单一实体、按时段", () => {
  it("不进 RESIDENT_NPCS，只有游走池一个实体；茶货铺房间绑她为主人", () => {
    expect(getResidentNpcs("天都镇").some((n) => n.name === "苏宛")).toBe(false);
    expect(NPC_POOL.filter((n) => n.name === "苏宛")).toHaveLength(1);
    expect(getResidentRoomForNpc("天都镇", "苏宛")).toBe("苏记茶货铺");
  });

  it("时段边界：7 点茶货铺、8 点料场、17 点料场、18 点茶货铺、23 点茶货铺", () => {
    const spotAt = (hour) => {
      for (let day = 0; day < 200; day++) {
        const hit = getScheduledNpcs("天都镇", day * 24 + hour).find((n) => n.name === "苏宛");
        if (hit) return hit.lockInnerRoom;
      }
      return null;
    };
    expect(spotAt(7)).toBe("苏记茶货铺");
    expect(spotAt(8)).toBe("玉石料场");
    expect(spotAt(17)).toBe("玉石料场");
    expect(spotAt(18)).toBe("苏记茶货铺");
    expect(spotAt(23)).toBe("苏记茶货铺");
  });

  it("入夜进天都镇，苏宛每天都在苏记茶货铺（不吃当日抽样），白天每天都在料场", async () => {
    const { residentNpcRule } = await import("../../domain/rules/npc/rules.js");
    const ctx = { importedRegistry: { getImportedForDistrict: () => [], getImportedResidentNames: () => [] } };
    const spotOn = (time, 世界 = {}) => {
      const state = { room: { name: "天都镇", npcs: [] }, time, questProgress: {}, flags: [], char: { special: { 气运: 5 } }, companionState: {}, varTree: { 世界 }, innerRoomName: null };
      const res = residentNpcRule.run(state, ctx);
      const npcs = typeof res?.changes?.room === "function" ? res.changes.room(state.room).npcs : res?.changes?.room?.npcs || [];
      const su = npcs.filter((n) => n.name === "苏宛");
      expect(su.length).toBeLessThanOrEqual(1);
      return su[0]?.lockInnerRoom ?? null;
    };
    // 赴约在外（约会单 arrived/met）时不在铺子里补一个分身
    for (const status of ["arrived", "met"]) {
      expect(spotOn(20, { 约会: [{ npcName: "苏宛", status, district: "鱼定村" }] })).toBeNull();
    }
    for (let day = 0; day < 40; day++) {
      expect(spotOn(day * 24 + 20)).toBe("苏记茶货铺");
      expect(spotOn(day * 24 + 3)).toBe("苏记茶货铺");
      expect(spotOn(day * 24 + 10)).toBe("玉石料场");
    }
  });

  it("同一时刻只在一处可见", () => {
    for (const where of ["玉石料场", "苏记茶货铺"]) {
      const npc = suwanAt(where);
      const seen = getInnerRoomNames("天都镇").filter((room) => isNpcVisibleInInnerRoom("天都镇", room, npc));
      expect(seen).toEqual([where]);
    }
  });

  it("读档恢复：老存档里锁在料场、没带时段表的苏宛，入夜补上 schedule 并走回茶货铺", () => {
    const old = { ...toRoomNpc(POOL), innerRoom: "玉石料场", lockInnerRoom: "玉石料场", gambleBidder: true };
    let state = { time: 17, room: { name: "天都镇", npcs: [old] }, flags: [], questProgress: {}, companionState: {}, innerRoomName: null };
    for (let time = 18; time < 40 && state.room.npcs[0].innerRoom !== "苏记茶货铺"; time++) {
      const next = { ...state, time };
      const out = npcRoamRule.run(next, { importedRegistry: { getImportedResidentNames: () => [] }, firstRun: false, previousDeps: [time - 1, "天都镇"] });
      state = out ? { ...next, room: out.changes.room(next.room) } : next;
    }
    const npc = state.room.npcs[0];
    expect(Array.isArray(npc.schedule)).toBe(true);
    expect(npc.innerRoom).toBe("苏记茶货铺");
    expect(isNpcVisibleInInnerRoom("天都镇", "苏记茶货铺", npc)).toBe(true);
    expect(isNpcVisibleInInnerRoom("天都镇", "玉石料场", npc)).toBe(false);
  });
});

describe("好感/心账共用「苏宛」键，两地互读", () => {
  it("料场段涨的好感，到茶货铺的 60 档门槛读得到", () => {
    const yard = mkState({ stage: 1, favor: 55 });
    const after = applyChanges(yard, playLocalQuestStage(yard, QUEST, "帮她圆话").changes);
    expect(favorOf(after)).toBe(60);
    const shop = { ...after, innerRoomName: "苏记茶货铺", room: { name: "天都镇", npcs: [suwanAt("苏记茶货铺")] } };
    expect(getLocalQuestStage(QUEST, shop)?.id).toBe("dixi");
  });

  it("茶货铺段涨的好感，回到料场的使眼色读得到", () => {
    const shop = mkState({ stage: 2, favor: 60, inner: "苏记茶货铺", flags: ["quest_suwan_heard", "quest_suwan_cover"] });
    const after = applyChanges(shop, playLocalQuestStage(shop, QUEST, undefined).changes);
    expect(favorOf(after)).toBe(65);
    const stone = { id: "s", _seed: 99, slots: [{ pos: "top", grade: "chun", crack: false, opened: true, value: 1 }, { pos: "mid", grade: "chun", crack: false, opened: false }, { pos: "bot", grade: "za", crack: false, opened: false }], price: 200, quality: "紫" };
    const bidders = rollBidders(stone);
    expect(suwanWink(stone, bidders, favorOf(after))).toContain("苏宛示意：第 2 格有料");
  });
});

describe("情感线每段的真实条件", () => {
  it("村口引子：只在鱼定村村口，苏宛不必在场", () => {
    const atGate = mkState({ stage: null, flags: [], district: "鱼定村", inner: "村口", npcs: [] });
    expect(getLocalQuestStage(QUEST, atGate)?.id).toBe("heard");
    expect(getLocalQuestStage(QUEST, { ...atGate, innerRoomName: "老孙饭馆" })).toBeNull();
  });

  it("30 档：好感不足、不在料场、苏宛不在场，都不现身", () => {
    expect(getLocalQuestStage(QUEST, mkState({ favor: 29 }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState({ inner: "玉器轩" }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState({ npcs: [suwanAt("苏记茶货铺")] }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState())?.id).toBe("pozhan");
  });

  it("「借破绽套近乎」不过关：只回系统提示，不置旗、不改好感、不推进", () => {
    const state = mkState();
    const r = playLocalQuestStage(state, QUEST, "借破绽套近乎");
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].t).toBe("sys");
    expect(r.logs[0].text).toContain("没过这一关");
  });

  it("按钮/送礼/快捷输入不能跳段：直接塞后段或套近乎旗一律拒收", () => {
    const state = mkState();
    for (const flag of ["quest_suwan_exploit", "quest_suwan_trust", "quest_suwan_bond"]) {
      expect(forceAdvanceQuest(state, QUEST, flag).changes).toEqual({});
    }
    expect(forceAdvanceQuest(mkState({ favor: 29 }), QUEST, "quest_suwan_cover").changes).toEqual({});
  });

  it("茶货铺段：她此刻在料场（白天）就推不动，她回了铺子才行", () => {
    const base = { stage: 2, favor: 60, inner: "苏记茶货铺", flags: ["quest_suwan_heard", "quest_suwan_cover"] };
    expect(getLocalQuestStage(QUEST, mkState({ ...base, npcs: [suwanAt("玉石料场")] }))).toBeNull();
    expect(forceAdvanceQuest(mkState({ ...base, npcs: [suwanAt("玉石料场")] }), QUEST, "quest_suwan_trust").changes).toEqual({});
    expect(getLocalQuestStage(QUEST, mkState(base))?.id).toBe("dixi");
  });

  it("60 档与 100 档门槛读现有好感；100 档走完任务完结", () => {
    const flags = ["quest_suwan_heard", "quest_suwan_cover", "quest_suwan_trust"];
    expect(getLocalQuestStage(QUEST, mkState({ stage: 2, favor: 59, inner: "苏记茶货铺" }))).toBeNull();
    expect(getLocalQuestStage(QUEST, mkState({ stage: 3, favor: 99, inner: "苏记茶货铺", flags }))).toBeNull();
    const full = mkState({ stage: 3, favor: 100, inner: "苏记茶货铺", flags });
    const after = applyChanges(full, playLocalQuestStage(full, QUEST, undefined).changes);
    expect(after.flags).toContain("quest_suwan_bond");
    expect(after.questProgress.suwan_bond.status).toBe("completed");
  });

  it("新内容里不出现年龄字样", () => {
    expect(JSON.stringify(QUEST)).not.toMatch(/\d+岁|[一二三四五六七八九十]+岁|年龄/);
  });
});

describe("叙事先行：AI 失败/空输出不推进、不发奖、不改好感", () => {
  const deps = (actImpl) => {
    const logs = []; const cmds = [];
    return {
      logs, cmds,
      ctx: {
        act: async (cmd, _a, opts) => { cmds.push({ cmd, opts }); return actImpl(); },
        apiCfg: {}, addLog: (lines) => logs.push(...lines), captureUndo: () => {},
        forceAdvanceQuest: () => { throw new Error("本地任务不走非本地推进"); },
        setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn(), setActivePersuasion: vi.fn(),
      },
    };
  };
  const stage = QUEST.stages[1];
  const cover = stage.choices.find((c) => c.label === "帮她圆话");
  const exploit = stage.choices.find((c) => c.label === "借破绽套近乎");
  beforeEach(() => gameStore.setState(mkState()));

  for (const [label, impl] of [["失败", () => ({ ok: false })], ["空输出", () => ({ ok: true, narrated: false })]]) {
    it(`AI ${label}：不推进、不置旗、好感不变`, async () => {
      const { ctx, logs } = deps(impl);
      await runQuestChoice(ctx, { quest: QUEST, stage }, cover);
      const s = gameStore.getState();
      expect(s.flags).not.toContain("quest_suwan_cover");
      expect(s.questProgress.suwan_bond.currentStageIndex).toBe(1);
      expect(favorOf(s)).toBe(30);
      expect(logs.map((l) => l.text).join("\n")).toContain("天机暂阻");
    });
  }

  it("AI 写成：预制要点只进提示词，推进并 +5 好感", async () => {
    const { ctx, cmds, logs } = deps(() => ({ ok: true, narrated: true }));
    await runQuestChoice(ctx, { quest: QUEST, stage }, cover);
    const s = gameStore.getState();
    expect(cmds[0].opts.forcedEvent).toContain(cover.narration);
    expect(logs.map((l) => l.text).join("\n")).not.toContain(cover.narration);
    expect(s.flags).toContain("quest_suwan_cover");
    expect(s.questProgress.suwan_bond.currentStageIndex).toBe(2);
    expect(favorOf(s)).toBe(35);
  });

  it("套近乎：不请 AI、不推进、不扣不发", async () => {
    const { ctx, cmds } = deps(() => ({ ok: true, narrated: true }));
    await runQuestChoice(ctx, { quest: QUEST, stage }, exploit);
    const s = gameStore.getState();
    expect(cmds).toHaveLength(0);
    expect(s.flags).not.toContain("quest_suwan_exploit");
    expect(s.questProgress.suwan_bond.currentStageIndex).toBe(1);
    expect(favorOf(s)).toBe(30);
  });

  it("❢ 直接点 30 档（不选分支）不推进", async () => {
    const { ctx, cmds } = deps(() => ({ ok: true, narrated: true }));
    await execQuestTrigger(ctx, { quest: QUEST, stage, isNewlyGiven: false });
    expect(cmds).toHaveLength(0);
    expect(gameStore.getState().flags).not.toContain("quest_suwan_cover");
  });
});
