// MAIL-4 邀约开支线：邀约池（COMP-3 优先、普通支线好感门槛）、每日至多 1 封、三按钮（应下落行程 / 婉拒冷却 /
// 回头再说 7 日）、会面开第一幕、失约两档（首次免罚回池 / 二次 -5 禁邀 60 日）、对方没到不算失约、信物定金守恒。
import { describe, expect, it } from "vitest";
import {
  INVITE_TUNE, answerInvite, invitePool, inviteAnswerable, questInviteReasons, settleInvites,
} from "./questInvite.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { collectLetterReasons } from "./reasons.js";

const DAY = 24;
const SIDE = QUCUO_QUESTS.find((q) => q.id === "wuxianjiao_side_2_xueshanhanlu"); // 乌婆婆 好感 ≥20，喇嘛庙·达摩药堂，无前置
// 陈狐飞支线：到过天都—打箭炉官道即可，信任 ≥ 60（随从注册表无 companionKey，按 imported_<名> 读）
const CHEN = (active = false) => ({ ["imported_陈狐飞"]: { unlocked: true, active, trust: 80, label: "陈狐飞", data: { name: "陈狐飞" } } });
const CHEN_FLAGS = ["road_tiandu_dajianlu_visited"];
const base = (patch = {}) => ({
  time: 10 * DAY, flags: [], questProgress: {}, inv: [], char: { money: 5 }, companionState: {},
  varTree: { 世界: {}, 角色: { 乌婆婆: { 好感度: 25 } } }, ...patch,
});
const apply = (s, r) => {
  const next = { ...s };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(s[k]) : v;
  return next;
};
const inviteLetter = (s, reason) => ({ id: "L1", letterId: "L1", npcName: reason.npcName, turn: s.time, reason: "invite", facts: reason.facts, meta: reason.meta });
const landed = (s) => {
  const [reason] = questInviteReasons(s);
  const letter = inviteLetter(s, reason);
  return { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 来信箱: [letter] } } };
};

describe("邀约池与事由", () => {
  it("普通支线：好感达标入池（会面地点取第一段地点、附定金）；好感不足、已接过、委托人已故不入", () => {
    const pool = invitePool(base());
    expect(pool.map((p) => p.questId)).toContain(SIDE.id);
    const p = pool.find((x) => x.questId === SIDE.id);
    expect(p).toMatchObject({ npcName: "乌婆婆", place: { district: "喇嘛庙", inner: "达摩药堂" }, kind: "side" });
    expect(p.variant.deposit).toBeGreaterThanOrEqual(10);
    expect(p.variant.deposit).toBeLessThanOrEqual(50);
    expect(invitePool(base({ varTree: { 世界: {}, 角色: { 乌婆婆: { 好感度: 5 } } } })).some((x) => x.questId === SIDE.id)).toBe(false);
    expect(invitePool(base({ questProgress: { [SIDE.id]: { status: "active" } } })).some((x) => x.questId === SIDE.id)).toBe(false);
    expect(invitePool(base({ varTree: { 世界: { 生死: { 乌婆婆: { status: "dead" } } }, 角色: { 乌婆婆: { 好感度: 25 } } } })).some((x) => x.questId === SIDE.id)).toBe(false);
  });
  it("COMP-3 随从支线资格达标优先入池、附信物；随从在队时不寄信", () => {
    const pool = invitePool(base({ companionState: CHEN(), flags: CHEN_FLAGS }));
    expect(pool[0]).toMatchObject({ npcName: "陈狐飞", kind: "companion" });
    expect(pool[0].variant.token).toBe("陈狐飞的信物");
    expect(invitePool(base({ companionState: CHEN(true), flags: CHEN_FLAGS })).some((x) => x.npcName === "陈狐飞")).toBe(false);
    expect(invitePool(base({ companionState: CHEN() })).some((x) => x.npcName === "陈狐飞")).toBe(false); // 前置标记未到
  });
  it("每日至多 1 封：今日已寄过邀约不再挑；登记进事由来源", () => {
    const s = base();
    const [r] = questInviteReasons(s);
    expect(r).toMatchObject({ reason: "invite", meta: { invite: true } });
    expect(r.reasonKey).toMatch(/^invite:/);
    expect(questInviteReasons(base({ varTree: { 世界: { 信件记忆: { [`invite:x:1`]: 10 } }, 角色: { 乌婆婆: { 好感度: 25 } } } }))).toEqual([]);
    expect(collectLetterReasons(s).some((c) => c.reason === "invite")).toBe(true);
  });
});

describe("三按钮", () => {
  it("应下：落 invite 会面单（挂 questId、半日后开始）、收定金、写信人回短笺；再答被拒", () => {
    const s = landed(base());
    const r = answerInvite(s, "L1", "accept");
    const s1 = apply(s, r);
    const rdv = s1.varTree.世界.约会[0];
    expect(rdv).toMatchObject({ kind: "invite", questId: SIDE.id, npcName: "乌婆婆", district: "喇嘛庙", inner: "达摩药堂", arriveAt: s.time + INVITE_TUNE.leadTicks, status: "pending" });
    const dep = s1.varTree.世界.邀约[SIDE.id].deposit;
    expect(s1.char.money).toBe(5 + dep);
    expect(r.logs.map((l) => l.text).join("")).toContain("回了张短笺");
    expect(answerInvite(s1, "L1", "accept").changes).toBeUndefined();
    expect(inviteAnswerable(s1.varTree, s1.varTree.世界.来信箱[0], s1.time)).toBe(false);
  });
  it("婉拒：好感 -2、回池冷却 30 日", () => {
    const s1 = apply(landed(base()), answerInvite(landed(base()), "L1", "decline"));
    expect(s1.varTree.角色.乌婆婆.好感度).toBe(25 + INVITE_TUNE.declineFavor);
    expect(s1.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "declined", cooldownUntil: 10 * DAY + 30 * DAY });
    expect(invitePool(s1).some((x) => x.questId === SIDE.id)).toBe(false);
  });
  it("回头再说：7 日内可应；过期视作婉拒但不扣好感", () => {
    const s0 = landed(base());
    const s1 = apply(s0, answerInvite(s0, "L1", "defer"));
    expect(inviteAnswerable(s1.varTree, s1.varTree.世界.来信箱[0], s1.time + 6 * DAY)).toBe(true);
    const later = { ...s1, time: s1.time + 7 * DAY };
    const s2 = apply(later, settleInvites(later));
    expect(s2.varTree.世界.邀约[SIDE.id].status).toBe("declined");
    expect(s2.varTree.角色.乌婆婆.好感度).toBe(25);
  });
});

describe("会面与失约", () => {
  const accepted = () => { const s = landed(base()); return apply(s, answerInvite(s, "L1", "accept")); };
  const withRdv = (s, status) => ({ ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => ({ ...r, status })) } } });
  it("会面成（met）：切入支线第一幕，任务进度第 0 段", () => {
    const s = withRdv(accepted(), "met");
    const s1 = apply(s, settleInvites(s));
    expect(s1.questProgress[SIDE.id]).toMatchObject({ status: "active", currentStageIndex: 0, startedVia: "invite" });
    expect(s1.varTree.世界.邀约[SIDE.id].status).toBe("started");
  });
  it("第一次失约：不扣好感、回池、定金退回；第二次：好感 -5、60 日禁邀", () => {
    const s = withRdv(accepted(), "missed");
    const money = s.char.money;
    const dep = s.varTree.世界.邀约[SIDE.id].deposit;
    const s1 = apply(s, settleInvites(s));
    expect(s1.varTree.角色.乌婆婆.好感度).toBe(25);
    expect(s1.char.money).toBe(money - dep);
    expect(s1.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "missed", misses: 1 });
    expect(invitePool(s1).some((x) => x.questId === SIDE.id)).toBe(true);
    // 第二次
    const again = { ...s1, char: { money: 999 }, varTree: { ...s1.varTree, 世界: { ...s1.varTree.世界, 邀约: { [SIDE.id]: { ...s.varTree.世界.邀约[SIDE.id], misses: 1 } } } } };
    const s2 = apply(again, settleInvites(again));
    expect(s2.varTree.角色.乌婆婆.好感度).toBe(25 + INVITE_TUNE.secondMissFavor);
    expect(s2.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "banned", misses: 2, cooldownUntil: s.time + 60 * DAY });
  });
  it("定金退不出：好感 -15 记欠；对方没能赶到（declined）不算玩家失约", () => {
    const s = withRdv(accepted(), "missed");
    const broke = { ...s, char: { money: 0 } };
    const s1 = apply(broke, settleInvites(broke));
    expect(s1.varTree.角色.乌婆婆.好感度).toBe(25 + INVITE_TUNE.unpaidDepositFavor);
    expect(s1.varTree.世界.邀约[SIDE.id].owed).toBeGreaterThan(0);
    const npcNoShow = withRdv(accepted(), "declined");
    const s2 = apply(npcNoShow, settleInvites(npcNoShow));
    expect(s2.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "missed", misses: 0 });
    expect(s2.varTree.角色.乌婆婆.好感度).toBe(25);
  });
  it("随从支线信物：应下入包（任务物、不可卖），失约交还", () => {
    const s0 = landed(base({ companionState: CHEN(), flags: CHEN_FLAGS }));
    const s1 = apply(s0, answerInvite(s0, "L1", "accept"));
    expect(s1.inv).toEqual([expect.objectContaining({ name: "陈狐飞的信物", unsellable: true, tags: ["任务物"] })]);
    const s2 = withRdv(s1, "missed");
    const s3 = apply(s2, settleInvites(s2));
    expect(s3.inv).toEqual([]);
  });
});

describe("重寄邀约可应答：首次失约 → 回池重寄 → 应答 → 二次失约（PR #967 Review）", () => {
  it("按当前信件 letterId 追踪：旧信不再能答、新信能答，累计失约次数保留", () => {
    // 第一封：应下后失约
    let s = landed(base());
    s = apply(s, answerInvite(s, "L1", "accept"));
    s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => ({ ...r, status: "missed" })) } } };
    s = apply(s, settleInvites(s));
    expect(s.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "missed", misses: 1 });
    // 回池重寄：第二天事由来源再出一封，reasonKey 递增
    s = { ...s, time: s.time + DAY, char: { money: 999 } };
    const [again] = questInviteReasons({ ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 信件记忆: { [`invite:${SIDE.id}:1`]: 10 } } } });
    expect(again.reasonKey).toBe(`invite:${SIDE.id}:2`);
    expect(again.meta.misses).toBe(1);
    const L2 = { id: "L2", letterId: "L2", npcName: again.npcName, turn: s.time, reason: "invite", facts: again.facts, meta: again.meta };
    s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 来信箱: [...s.varTree.世界.来信箱, L2] } } };
    // 旧信不能再答，新信能答
    expect(inviteAnswerable(s.varTree, s.varTree.世界.来信箱[0], s.time)).toBe(false);
    expect(inviteAnswerable(s.varTree, L2, s.time)).toBe(true);
    expect(answerInvite(s, "L1", "accept").changes).toBeUndefined();
    s = apply(s, answerInvite(s, "L2", "accept"));
    expect(s.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "accepted", letterId: "L2", misses: 1, answered: ["L1", "L2"] });
    // 二次失约：好感 -5、60 日禁邀
    s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => (r.id === s.varTree.世界.邀约[SIDE.id].rdvId ? { ...r, status: "missed" } : r)) } } };
    s = apply(s, settleInvites(s));
    expect(s.varTree.世界.邀约[SIDE.id]).toMatchObject({ status: "banned", misses: 2 });
    expect(s.varTree.角色.乌婆婆.好感度).toBe(25 + INVITE_TUNE.secondMissFavor);
  });
  it("另一封还在「回头再说」期内：别的信不能答", () => {
    let s = landed(base());
    s = apply(s, answerInvite(s, "L1", "defer"));
    const L2 = { ...s.varTree.世界.来信箱[0], id: "L2", letterId: "L2" };
    expect(inviteAnswerable(s.varTree, L2, s.time + DAY)).toBe(false);
    expect(inviteAnswerable(s.varTree, s.varTree.世界.来信箱[0], s.time + DAY)).toBe(true);
  });
});
