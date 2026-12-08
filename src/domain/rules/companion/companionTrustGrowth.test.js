// 随从信任正常游玩增长与随从邀约解锁的集成（PR #967 Review）：不手工灌 trust——随从同行逐日经 companionTrustRule
// 涨信任，到门槛后随从回驻地（不在队），邀约池才出随从个人支线；驻守随从能被约会放到约定处；任务栏列出已接随从支线。
import { describe, expect, it } from "vitest";
import { TRUST_TRAVEL_DAILY, companionTrustRule, companionTrustTick } from "./companionTrustGrowth.js";
import { readTrust } from "./coreCompanions.js";
import { invitePool } from "../letters/questInvite.js";
import { runRendezvous } from "../../../features/pigeon/rendezvous.js";
import { companionQuestCardsOf } from "../../../store/companionQuestView.js";

const DAY = 24;
const KEY = "imported_陈狐飞";
const CHEN = (active) => ({ [KEY]: { unlocked: true, active, label: "陈狐飞", data: { name: "陈狐飞" } } });
const apply = (s, r) => {
  if (!r) return s;
  const next = { ...s };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(s[k]) : v;
  return next;
};

describe("同行一日信任 +2", () => {
  it("每日每位随从只记一次；不在队不涨", () => {
    let s = { time: 0, companionState: CHEN(true), varTree: { 世界: {} } };
    const start = readTrust(s.companionState, KEY).score;
    s = apply(s, companionTrustTick(s));
    expect(readTrust(s.companionState, KEY).score).toBe(start + TRUST_TRAVEL_DAILY);
    expect(companionTrustTick(s)).toBeNull(); // 同日再跑不再涨
    expect(companionTrustTick({ ...s, time: DAY, companionState: CHEN(false) })).toBeNull();
    expect(companionTrustRule.id).toBe("companion.trust-travel");
  });
  it("真实游玩：同行逐日累积到门槛 → 随从回驻地 → 邀约池出随从支线（不手工改 trust）", () => {
    let s = { time: 0, flags: ["road_tiandu_dajianlu_visited"], questProgress: {}, inv: [], char: {}, companionState: CHEN(true), varTree: { 世界: {}, 角色: {} } };
    expect(invitePool({ ...s, companionState: CHEN(false) }).some((p) => p.npcName === "陈狐飞")).toBe(false); // 初始信任不够
    for (let d = 0; d < 25; d += 1) s = apply({ ...s, time: d * DAY + 1 }, companionTrustRule.run({ ...s, time: d * DAY + 1 }));
    expect(readTrust(s.companionState, KEY).score).toBeGreaterThanOrEqual(60);
    expect(invitePool(s).some((p) => p.npcName === "陈狐飞")).toBe(false); // 在队不寄信
    const home = { ...s, companionState: { [KEY]: { ...s.companionState[KEY], active: false } } };
    expect(invitePool(home).find((p) => p.npcName === "陈狐飞")).toMatchObject({ kind: "companion", questId: "comp_quest_chenhufei" });
  });
});

describe("驻守随从能赴约", () => {
  it("已解锁但不在队的随从：到点放到约定处；正随你同行的照旧不另放一份", () => {
    const rdv = { id: "r1", npcName: "陈狐飞", district: "鱼定村", inner: "灶房", sentAt: 0, arriveAt: 10, leaveAt: 34, status: "pending", kind: "invite", questId: "comp_quest_chenhufei" };
    const st = (active) => ({
      time: 10, room: { name: "鱼定村", npcs: [] }, innerRoomName: "灶房", companionState: CHEN(active),
      varTree: { 世界: { 约会: [rdv] }, 角色: {} },
    });
    const home = apply(st(false), runRendezvous(st(false), { roomMap: {} }));
    expect(home.varTree.世界.约会[0].status).toBe("met");
    const traveling = apply(st(true), runRendezvous(st(true), { roomMap: {} }));
    expect(traveling.varTree.世界.约会[0].status).toBe("declined");
  });
});

describe("任务栏随从支线", () => {
  it("进行中的随从支线列出标题、随从与当前一幕", () => {
    expect(companionQuestCardsOf({ comp_quest_chenhufei: { status: "active", currentStageIndex: 0 }, other: { status: "active" } }))
      .toEqual([expect.objectContaining({ id: "comp_quest_chenhufei", companionName: "陈狐飞", actIndex: 1 })]);
  });
});
