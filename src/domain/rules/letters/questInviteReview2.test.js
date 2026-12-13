// PR #967 Review（6300888a）回归：旧副本失效与冷却期满重发、欠款透传与抵扣、同行随从（含替补）都涨信任、
// 驻守白栖雪赴约、截止后才踩进据点判失约。
import { describe, expect, it } from "vitest";
import { INVITE_TUNE, answerInvite, inviteAnswerable, questInviteReasons, settleInvites } from "./questInvite.js";
import { companionTrustTick, TRUST_TRAVEL_DAILY } from "../companion/companionTrustGrowth.js";
import { readTrust } from "../companion/coreCompanions.js";
import { runRendezvous } from "../../../features/pigeon/rendezvous.js";

const DAY = 24;
const QID = "wuxianjiao_side_2_xueshanhanlu"; // 乌婆婆，喇嘛庙·达摩药堂
const apply = (s, r) => {
  if (!r) return s;
  const next = { ...s };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(s[k]) : v;
  return next;
};
const base = (patch = {}) => ({
  time: 10 * DAY, flags: [], questProgress: {}, inv: [], char: { money: 5 }, companionState: {},
  varTree: { 世界: {}, 角色: { 乌婆婆: { 好感度: 25 } } }, ...patch,
});
const letterFrom = (s, id, sentAt = s.time) => {
  const [r] = questInviteReasons(s);
  return { id, letterId: id, npcName: r.npcName, turn: sentAt, sentAt, reason: "invite", facts: r.facts, meta: r.meta };
};
const withInbox = (s, letters) => ({ ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 来信箱: letters } } });
const setRdv = (s, status) => ({ ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => ({ ...r, status })) } } });

describe("旧副本失效与冷却", () => {
  it("婉拒后冷却期内：信箱里同支线的旧副本与新副本都不能答，也不能领定金", () => {
    const s0 = base();
    const L1 = letterFrom(s0, "L1");
    const L1b = { ...L1, id: "L1b", letterId: "L1b" }; // 同时寄到的重复副本
    let s = withInbox(s0, [L1, L1b]);
    s = apply(s, answerInvite(s, "L1", "decline"));
    expect(inviteAnswerable(s.varTree, L1b, s.time)).toBe(false);
    expect(answerInvite(s, "L1b", "accept").changes).toBeUndefined();
    const L3 = { ...L1, id: "L3", letterId: "L3", turn: s.time + DAY, sentAt: s.time + DAY };
    expect(inviteAnswerable(s.varTree, L3, s.time + 2 * DAY)).toBe(false); // 冷却中
  });
  it("一次答复 / 结算后，此前寄出的旧副本作废；冷却期满后重发的新信可答", () => {
    const s0 = base();
    let s = withInbox(s0, [letterFrom(s0, "L1")]);
    s = apply(s, answerInvite(s, "L1", "decline"));
    const old = { ...s.varTree.世界.来信箱[0], id: "L0", letterId: "L0", sentAt: s.time - DAY, turn: s.time - DAY };
    const after = s.time + INVITE_TUNE.declineCooldownDays * DAY;
    expect(inviteAnswerable(s.varTree, old, after)).toBe(false); // 早于答复寄出
    const fresh = { ...old, id: "L5", letterId: "L5", sentAt: after, turn: after };
    expect(inviteAnswerable(s.varTree, fresh, after)).toBe(true);
    // 冷却期满：事由来源重新出邀约
    expect(questInviteReasons({ ...s, time: after, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 来信箱: [] } } }).map((r) => r.meta.questId)).toContain(QID);
  });
  it("已有在途或信箱里待答的副本：不再重复寄", () => {
    const s0 = base();
    const L1 = letterFrom(s0, "L1");
    const next = { ...s0, time: s0.time + DAY };
    expect(questInviteReasons(withInbox(next, [L1])).some((r) => r.meta.questId === QID)).toBe(false);
    const pending = { ...next, varTree: { ...next.varTree, 世界: { ...next.varTree.世界, 来信待发: [{ ...L1, id: "P1" }] } } };
    expect(questInviteReasons(pending).some((r) => r.meta.questId === QID)).toBe(false);
  });
});

describe("定金欠款透传与抵扣", () => {
  it("失约退不出定金记欠 → 重发邀约再答（婉拒 / 应下）不清零 → 应下时从新定金里抵", () => {
    // 好感给足：欠定金那一笔 -15 之后仍过邀约门槛（≥20），重发才会发生
    const s0 = base({ varTree: { 世界: {}, 角色: { 乌婆婆: { 好感度: 50 } } } });
    let s = withInbox(s0, [letterFrom(s0, "L1")]);
    s = apply(s, answerInvite(s, "L1", "accept"));
    const dep = s.varTree.世界.邀约[QID].deposit;
    s = { ...setRdv(s, "missed"), char: { money: 0 } };
    s = apply(s, settleInvites(s));
    expect(s.varTree.世界.邀约[QID].owed).toBe(dep);
    // 第二天重发：先「回头再说」，欠款不清零
    s = { ...s, time: s.time + DAY };
    const L2 = letterFrom(s, "L2");
    s = withInbox(s, [...s.varTree.世界.来信箱, L2]);
    s = apply(s, answerInvite(s, "L2", "defer"));
    expect(s.varTree.世界.邀约[QID].owed).toBe(dep);
    // 期内应下：新定金先抵旧欠，实收为 0、旧账结清
    const r = answerInvite(s, "L2", "accept");
    const s2 = apply(s, r);
    expect(s2.varTree.世界.邀约[QID].owed).toBeUndefined();
    expect(s2.char.money).toBe(0);
    expect(r.logs.map((l) => l.text).join("")).toContain("旧账结清");
  });
});

describe("同行随从都涨信任", () => {
  it("出战与同行替补各 +2；托管与自由驻地不涨", () => {
    const cs = {
      ["imported_甲"]: { unlocked: true, active: true, label: "甲", data: { name: "甲" } },
      ["imported_乙"]: { unlocked: true, reserve: true, label: "乙", data: { name: "乙" } },
      ["imported_丙"]: { unlocked: true, stationed: { at: "鱼定村" }, label: "丙", data: { name: "丙" } },
      ["imported_丁"]: { unlocked: true, label: "丁", data: { name: "丁" } },
    };
    const s = apply({ time: 0, companionState: cs, varTree: { 世界: {} } }, companionTrustTick({ time: 0, companionState: cs, varTree: { 世界: {} } }));
    const t = (k) => readTrust(s.companionState, k).score;
    const t0 = (k) => readTrust(cs, k).score;
    expect([t("imported_甲") - t0("imported_甲"), t("imported_乙") - t0("imported_乙"), t("imported_丙") - t0("imported_丙"), t("imported_丁") - t0("imported_丁")])
      .toEqual([TRUST_TRAVEL_DAILY, TRUST_TRAVEL_DAILY, 0, 0]);
    expect(s.varTree.世界.随从信任日).toEqual({ ["imported_甲"]: 0, ["imported_乙"]: 0 });
  });
});

describe("驻守白栖雪赴约", () => {
  it("随从名册里的人形白栖雪（不在普通 NPC 目录）：到点放到约定处、会面成", () => {
    const rdv = { id: "rb", npcName: "白栖雪", district: "鱼定村", inner: "灶房", sentAt: 0, arriveAt: 10, leaveAt: 34, status: "pending", kind: "invite", questId: "comp_quest_baiqixue" };
    const cs = { snowLeopard: { unlocked: true, active: false, stationed: { at: "鱼定村" }, form: "human", label: "白栖雪", data: { name: "雪豹", humanName: "白栖雪" } } };
    const s = { time: 10, room: { name: "鱼定村", npcs: [] }, innerRoomName: "灶房", companionState: cs, varTree: { 世界: { 约会: [rdv] }, 角色: {} } };
    const after = apply(s, runRendezvous(s, { roomMap: {} }));
    expect(after.varTree.世界.约会[0].status).toBe("met");
    const placed = after.room.npcs.find((n) => n.id === "snowLeopard");
    expect(placed).toMatchObject({ rendezvousId: "rb" });
    expect(placed.name).not.toBe("白栖雪"); // 名册规范名（槽位名）照留，不改给其他交互用的名字
    // 约会到期：按 rendezvousId 认出放置的副本，彻底撤走，不滞留灶房
    const end = { ...after, time: 34 };
    const ended = apply(end, runRendezvous(end, { roomMap: {} }));
    expect(ended.varTree.世界.约会[0].status).toBe("done");
    expect(ended.room.npcs.some((n) => n.id === "snowLeopard" || n.rendezvousId === "rb")).toBe(false);
    expect(ended.varTree.角色?.雪豹?.收到的礼).toBeUndefined(); // 随从副本不进散场寄存
  });
  it("驻场者赴约到期：仍按原样解钉留在原地（按 rendezvousId 认，不误删同名别人）", () => {
    // 已在底栏点过「告别」（farewell）：到期直接散场，不再转辞行
    const rdv = { id: "rz", npcName: "鱼丽", district: "鱼定村", inner: "灶房", sentAt: 0, arriveAt: 10, leaveAt: 34, status: "met", metAt: 10, farewell: true };
    const pinned = { name: "鱼丽", id: "npc_yuli", rendezvousId: "rz", pursuitInnerRoom: "灶房", innerRoom: "灶房" };
    const other = { name: "鱼丽", id: "npc_yuli_2" }; // 同名但不是这一约放上去的
    const s = { time: 34, room: { name: "鱼定村", npcs: [pinned, other] }, innerRoomName: "灶房", companionState: {}, varTree: { 世界: { 约会: [rdv] }, 角色: {} } };
    const ended = apply(s, runRendezvous(s, { roomMap: {} }));
    expect(ended.room.npcs.find((n) => n.id === "npc_yuli_2")).toEqual(other);
    expect(ended.room.npcs.some((n) => n.rendezvousId === "rz")).toBe(false);
  });
});

describe("截止时刻优先", () => {
  const cache = { 鱼定村: { npcs: [{ name: "鱼丽", id: "npc_yuli", carriedItems: [] }] } };
  const rdv = (extra = {}) => ({ id: "rl", npcName: "鱼丽", district: "喇嘛庙", inner: null, sentAt: 80, arriveAt: 100, leaveAt: 124, status: "pending", kind: "invite", questId: "q1", ...extra });
  it("截止时刻或之后才头一回踏进未缓存据点：判失约，不放人、不判会面", () => {
    const s = { time: 124, char: {}, room: { name: "喇嘛庙", npcs: [] }, innerRoomName: null, roomCache: cache, varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: { 约会: [rdv()] } } };
    const after = apply(s, runRendezvous(s, { roomMap: cache }));
    expect(after.varTree.世界.约会[0].status).toBe("missed");
    expect((after.room?.npcs || []).some((n) => n.name === "鱼丽")).toBe(false);
  });
  it("已到（arrived）在截止时刻才走进约定处：按失约结，不判会面", () => {
    const s = { time: 124, char: {}, room: { name: "喇嘛庙", npcs: [] }, innerRoomName: null, roomCache: cache, varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: { 约会: [rdv({ status: "arrived", arrivedAt: 100 })] } } };
    const after = apply(s, runRendezvous(s, { roomMap: cache }));
    expect(after.varTree.世界.约会[0].status).toBe("missed");
  });
});
