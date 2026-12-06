// PAOMA-5b 六路子夜之变行为回归：权重（人情账/暗流/安保/在世骑手）、世界规则只钉签、
// 玩家主动化解（文解/赔银/武解车轮战）当届防重、银两不为负、骑手横死落既有生死簿。
import { describe, expect, it } from "vitest";
import { midnightWeights, pinMidnightDraw, livingRiders, MIDNIGHT_DRAW_KEEP } from "../../domain/rules/festival/rules.js";
import { RACE_FIELD, MIDNIGHT_RESOLVE } from "../../domain/data/festival/festivalData.js";
import { recordFavor } from "../../domain/rules/life/favorLedger.js";
import { slainNames } from "../../domain/rules/combat/lethal.js";
import { pendingMidnightEvent, resolveMidnightYield } from "./logic.js";
import { probeMidnightResolve, settleMidnightResolve, midnightFoes } from "./paomaMidnight.js";

const t = (day, hour) => (day - 1) * 24 + hour;
const NIGHT = t(30, 23);
const ATTACK = { id: "mv_tiequan", name: "铁拳", type: "攻击" };
const strongChar = {
  name: "测试侠", money: 200, hp: [3000, 3000], waigong: 400, neigong: 200,
  special: { 体魄: 10, 悟性: 10, 口才: 8, 魅力: 8, 根骨: 10, 身法: 10, 福缘: 10 }, moveset: [ATTACK],
};
const weakChar = {
  name: "测试弱", money: 30, hp: [30, 30], waigong: 0, neigong: 0,
  special: { 体魄: 0, 悟性: 0, 口才: 0, 魅力: 0, 根骨: 0, 身法: 0, 福缘: 0 }, moveset: [ATTACK],
};
// 会首后台安保档形状（organizerBackend.SECURITY_TIERS 同口径；主干测试不越界引地宫插件）
const SECURITY_TIERS = { 无: { suppress: 0 }, 土司兵: { suppress: 0.85 }, 撤空设伏: { suppress: 0, hongmen: true } };
const pinned = (eventId, extra = {}) => ({ authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId, ...extra } } });
const mk = (over = {}) => ({
  time: NIGHT, room: { name: "后山平台", npcs: [] }, flags: [], questProgress: {}, inv: [], skills: [],
  varTree: {}, companionState: {}, char: strongChar, paomaFestival: pinned("guan"), ...over,
});
const apply = (st, ch) => {
  const n = { ...st };
  for (const [k, v] of Object.entries(ch || {})) n[k] = typeof v === "function" ? v(st[k]) : v;
  return n;
};
const w = (list) => Object.fromEntries(list);
const deadBook = (names) => ({ 世界: { 生死: Object.fromEntries(names.map((n) => [n, { status: "dead", turn: 1 }])) } });

describe("六路权重（人情账/暗流/安保/在世骑手）", () => {
  it("安保 suppress 压劫/乱/偷/凶四路，官府与赌坊不压；撤空设伏反抬 1.5 倍；缺省视同无安保", () => {
    const none = w(midnightWeights({}));
    expect(w(midnightWeights({ security: SECURITY_TIERS.无 }))).toEqual(none);
    const guard = w(midnightWeights({ security: SECURITY_TIERS.土司兵 }));
    for (const k of ["zei", "xie", "caitou", "hengsi"]) expect(guard[k]).toBeLessThan(none[k]);
    expect(guard.guan).toBe(none.guan);
    expect(guard.dupan).toBe(none.dupan);
    const ambush = w(midnightWeights({ security: SECURITY_TIERS.撤空设伏 }));
    expect(ambush.caitou).toBeCloseTo(none.caitou * 1.5);
  });

  it("人情账逾期欠债人数抬赌坊翻脸（封顶 40）", () => {
    let ledger = [];
    for (const from of ["甲", "乙", "丙", "丁", "戊"]) ledger = recordFavor(ledger, { from, to: "玩家", kind: "loan", day: 0 });
    const vt = { 世界: { 人情: ledger } };
    expect(w(midnightWeights({ varTree: vt, day: 10 })).dupan).toBe(10); // 宽限期内不算逾期
    expect(w(midnightWeights({ varTree: vt, day: 100 })).dupan).toBe(40);
  });

  it("暗流断线压低雪棒棒劫会", () => {
    const cut = { 世界: { 暗流断线: ["xuebangbang"] } };
    const base = w(midnightWeights({}));
    const after = w(midnightWeights({ varTree: cut }));
    expect(after.zei).toBeLessThanOrEqual(base.zei);
  });

  it("骑手横死只取真实在世、未入队骑手；全员已死则不入池", () => {
    const allDead = deadBook(RACE_FIELD.map((r) => r.name));
    expect(livingRiders(allDead, {})).toEqual([]);
    expect(w(midnightWeights({ varTree: allDead })).hengsi).toBe(0);
    const oneDead = deadBook(["梅朵"]);
    expect(livingRiders(oneDead, {}).map((r) => r.name)).not.toContain("梅朵");
  });
});

describe("世界规则只钉签", () => {
  it("只在正日子时钉一次、不动权威与当届记录；同届再跑返 null；只留近 3 届", () => {
    expect(pinMidnightDraw(mk({ time: t(30, 22), paomaFestival: undefined }))).toBeNull();
    const fest = pinMidnightDraw(mk({ paomaFestival: undefined }));
    expect(Object.keys(fest.midnightDraw)).toEqual(["1"]);
    expect(fest.midnight).toEqual({});
    expect(fest.authorityScore).toBe(60);
    expect(pinMidnightDraw(mk({ paomaFestival: fest }))).toBeNull();
    // 同届同种子：两次独立钉签同一路
    expect(pinMidnightDraw(mk({ paomaFestival: undefined })).midnightDraw[1]).toEqual(fest.midnightDraw[1]);
    const old = { ...fest, midnightDraw: { [-5]: { eventId: "guan" }, 0: { eventId: "zei" } } };
    const kept = pinMidnightDraw(mk({ paomaFestival: old }));
    expect(Object.keys(kept.midnightDraw).map(Number).every((k) => k > 1 - MIDNIGHT_DRAW_KEEP)).toBe(true);
  });

  it("钉签为准：后续人情/暗流变化不改当届抽中的一路", () => {
    const st = mk({ paomaFestival: pinned("caitou") });
    expect(pendingMidnightEvent(st).id).toBe("caitou");
    expect(pendingMidnightEvent({ ...st, varTree: { 世界: { 势力声誉: { 锦官城: -50 } } } }).id).toBe("caitou");
  });
});

describe("玩家主动化解", () => {
  it("不在会场 / 非子时 / 当届已了：拒且零状态", () => {
    for (const st of [
      mk({ room: { name: "鱼定村" } }),
      mk({ time: t(30, 22) }),
      mk({ paomaFestival: { ...pinned("guan"), midnight: { 1: { eventId: "guan", outcome: "yielded" } } } }),
    ]) {
      expect(probeMidnightResolve(st, { mode: "talk" }).pass).toBe(false);
      expect(settleMidnightResolve(st, { mode: "talk" }).changes).toEqual({});
    }
  });

  it("文解：口才/魅力达标 +20 当届防重、耗 1 时辰；不达标拒零状态", () => {
    const out = settleMidnightResolve(mk(), { mode: "talk" });
    expect(out.changes.paomaFestival.authorityScore).toBe(80);
    expect(out.changes.paomaFestival.midnight[1]).toEqual({ eventId: "guan", outcome: "defended" });
    expect(out.changes.time).toBe(NIGHT + 1);
    const again = apply(mk(), out.changes);
    expect(probeMidnightResolve({ ...again, time: NIGHT }, { mode: "talk" }).pass).toBe(false);
    expect(settleMidnightResolve(mk({ char: weakChar }), { mode: "talk" }).changes).toEqual({});
  });

  it("赔银：照数真扣、不为负；银不足或该路不收银拒零状态", () => {
    const out = settleMidnightResolve(mk({ paomaFestival: pinned("dupan") }), { mode: "pay" });
    expect(out.changes.char.money).toBe(200 - MIDNIGHT_RESOLVE.dupan.pay);
    expect(out.changes.paomaFestival.midnight[1].outcome).toBe("paid");
    expect(out.changes.paomaFestival.authorityScore).toBe(65);
    expect(settleMidnightResolve(mk({ char: { ...strongChar, money: 79 }, paomaFestival: pinned("dupan") }), { mode: "pay" }).changes).toEqual({});
    expect(settleMidnightResolve(mk({ paomaFestival: pinned("xie") }), { mode: "pay" }).changes).toEqual({});
  });

  it("武解走 gauntlet：强者胜 +20；弱者败 −25，气血照实损耗保底 1、耗 2 时辰", () => {
    const win = settleMidnightResolve(mk(), { mode: "fight" });
    expect(win.changes.paomaFestival.midnight[1].outcome).toBe("defended");
    expect(win.changes.time).toBe(NIGHT + 2);
    const lose = settleMidnightResolve(mk({ char: weakChar, paomaFestival: pinned("dupan") }), { mode: "fight" });
    expect(lose.changes.paomaFestival.midnight[1].outcome).toBe("lost");
    expect(lose.changes.char.hp[0]).toBeGreaterThanOrEqual(1);
    expect(lose.changes.char.hp[0]).toBeLessThan(30);
    // 同输入同战果（确定性）
    expect(settleMidnightResolve(mk(), { mode: "fight" }).changes.char.hp).toEqual(win.changes.char.hp);
  });

  it("暗流两路敌队取该帮真生成徒众，同届同人", () => {
    const a = midnightFoes("zei", { monthIndex: 1, time: NIGHT });
    expect(a).toHaveLength(2);
    expect(a.every((f) => f.name.startsWith("雪棒棒"))).toBe(true);
    expect(midnightFoes("zei", { monthIndex: 1, time: NIGHT }).map((f) => f.name)).toEqual(a.map((f) => f.name));
  });

  it("骑手横死：武解落败 / 避让 → 骑手死讯落生死簿；武解打赢骑手无恙", () => {
    const rider = { name: "梅朵", npcId: "resident_meiduo" };
    const hs = pinned("hengsi", { rider });
    const lose = settleMidnightResolve(mk({ char: weakChar, paomaFestival: hs }), { mode: "fight" });
    const after = apply(mk({ char: weakChar, paomaFestival: hs }), lose.changes);
    expect(after.varTree.世界.生死.梅朵).toMatchObject({ status: "dead", turn: NIGHT, place: "后山平台" });
    expect(slainNames(after.varTree).has("梅朵")).toBe(true);
    const yieldOut = resolveMidnightYield(mk({ paomaFestival: hs, flags: ["festival_midnight_done"] }), "hengsi");
    const afterYield = apply(mk({ paomaFestival: hs }), yieldOut.changes);
    expect(afterYield.varTree.世界.生死.梅朵.status).toBe("dead");
    const win = settleMidnightResolve(mk({ paomaFestival: hs }), { mode: "fight" });
    expect(slainNames(apply(mk({ paomaFestival: hs }), win.changes).varTree).has("梅朵")).toBe(false);
    // 已死之人不再被救/不重写生死簿
    const already = mk({ paomaFestival: hs, varTree: deadBook(["梅朵"]) });
    expect(probeMidnightResolve(already, { mode: "fight" }).pass).toBe(false);
  });
});

describe("PAOMA-5b 六路选项：每路玩家都有非避让的化解入口", () => {
  it("每路至少一项 resolve，mode 合法，赔银只出在收银的路，flag 不重复", async () => {
    const { MIDNIGHT_EVENTS } = await import("../../domain/data/festival/festivalData.js");
    const { MIDNIGHT_MODES } = await import("./paomaMidnight.js");
    expect(Object.keys(MIDNIGHT_EVENTS).sort()).toEqual(["caitou", "dupan", "guan", "hengsi", "xie", "zei"]);
    for (const [id, ev] of Object.entries(MIDNIGHT_EVENTS)) {
      const resolves = ev.choices.filter((c) => c.kind === "resolve");
      expect(resolves.length, id).toBeGreaterThan(0);
      for (const c of resolves) expect(MIDNIGHT_MODES, id).toContain(c.mode);
      expect(resolves.some((c) => c.mode === "pay"), id).toBe(MIDNIGHT_RESOLVE[id].pay != null);
      const flags = ev.choices.map((c) => c.flag);
      expect(new Set(flags).size, id).toBe(flags.length);
    }
    expect(MIDNIGHT_EVENTS.hengsi.choices.map((c) => c.mode).filter(Boolean)).toEqual(["talk", "fight"]);
  });
});

describe("PAOMA-5b Review：横死不碰任务关键人；死者不再上场、不开奖", () => {
  const T30 = (h) => 29 * 24 + h;
  it("牵扯未了任务的骑手（questCriticalNpcNames 同口径）不入横死池；任务全了才入池", async () => {
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    expect(livingRiders({}, null, {}).map((r) => r.name)).not.toContain("梅朵");
    const done = Object.fromEntries(QUCUO_QUESTS.filter((q) => q.giver === "梅朵").map((q) => [q.id, { status: "completed" }]));
    expect(livingRiders({}, null, done).map((r) => r.name)).toContain("梅朵");
  });

  it("钉签权威：传入 rng 也返回当届钉签，不重抽", () => {
    const st = { time: T30(23), flags: [], varTree: {}, paomaFestival: { authorityScore: 60, contests: {}, midnight: {}, midnightDraw: { 1: { eventId: "caitou" } } } };
    expect(pendingMidnightEvent(st, () => 0).id).toBe("caitou");
  });

  it("生死簿上的骑手：联赛场次按伤退出场、盘口不列、赛果不取、旧注表不收注", async () => {
    const { fieldStates } = await import("../../domain/rules/festival/paomaLeague.js");
    const { bookWinner } = await import("../../domain/rules/festival/paomaBook.js");
    const { liveOdds, probeBet } = await import("./logic.js");
    const records = {};
    const winner = bookWinner("shicai", 1, records);
    const gone = new Set([winner.name]);
    expect(fieldStates("shicai", 1, records, gone).find((s) => s.name === winner.name).withdrawn).toBe(true);
    expect(bookWinner("shicai", 1, records, gone).name).not.toBe(winner.name);
    expect(fieldStates("shicai", 1, records).find((s) => s.name === winner.name).withdrawn).toBeFalsy();
    const vt = deadBook([winner.name]);
    const st = { time: T30(8), flags: [], varTree: vt, char: { money: 500 }, room: { name: "后山平台" }, innerRoomName: "跑马场" };
    expect(liveOdds(st, "shicai").map((o) => o.name)).not.toContain(winner.name);
    expect(liveOdds({ ...st, varTree: {} }, "shicai").map((o) => o.name)).toContain(winner.name);
    expect(probeBet({ ...st, varTree: {} }, "saima", "梅朵", 10, 0).pass).toBe(true);
    expect(probeBet({ ...st, varTree: deadBook(["梅朵"]) }, "saima", "梅朵", 10, 0).pass).toBe(false);
  });
});

describe("PAOMA-5b 主审：打输不领化解赏，首届与避让同口径推 yield", () => {
  const RIDER = { name: "扎西", npcId: "zx" };
  it("首届六路武解打输 → 推 yield 分支、无成功赏、侠名(威望) −8；hengsi 骑手入生死簿", () => {
    for (const id of Object.keys(MIDNIGHT_RESOLVE)) {
      const st = mk({ char: weakChar, paomaFestival: pinned(id, id === "hengsi" ? { rider: RIDER } : {}) });
      const out = settleMidnightResolve(st, { mode: "fight" });
      expect(out.changes.paomaFestival.midnight[1].outcome, id).toBe("lost");
      const after = apply(st, out.changes);
      expect(after.questProgress.paoma_ziye.status, id).toBe("completed");
      expect(after.flags, id).toEqual(expect.arrayContaining(["festival_midnight_done", "paoma_ziye_yield", "paoma_festival_diminished"]));
      expect(after.flags, id).not.toContain(`paoma_ziye_${id}`);
      expect(after.flags, id).not.toContain("paoma_festival_held_next");
      expect(after.varTree.世界.威望, id).toBe(-8);
      if (id === "hengsi") expect(slainNames(after.varTree).has(RIDER.name)).toBe(true);
    }
  });

  it("打赢/文解/赔银仍推本路成功分支", () => {
    const cases = [["dupan", "fight", strongChar], ["caitou", "talk", strongChar], ["guan", "pay", strongChar]];
    for (const [id, mode, char] of cases) {
      const st = mk({ char, paomaFestival: pinned(id) });
      const after = apply(st, settleMidnightResolve(st, { mode }).changes);
      expect(after.flags, id).toEqual(expect.arrayContaining([`paoma_ziye_${id}`, "paoma_festival_held_next"]));
      expect(after.flags, id).not.toContain("paoma_ziye_yield");
    }
  });

  it("旧三路武解旧链（midnightDuelSettle）：首届打输推 yield，打赢不在此发赏，次届只记权威", async () => {
    const { midnightDuelSettle } = await import("./logic.js");
    const st = mk({ flags: ["festival_midnight_done"] });
    const lost = apply(st, midnightDuelSettle(st, "paoma_ziye_guan", false, "paoma_ziye").changes);
    expect(lost.paomaFestival.midnight[1].outcome).toBe("lost");
    expect(lost.flags).toEqual(expect.arrayContaining(["paoma_ziye_yield", "paoma_festival_diminished"]));
    expect(lost.flags).not.toContain("paoma_ziye_guan");
    const won = midnightDuelSettle(st, "paoma_ziye_guan", true, "paoma_ziye");
    expect(Object.keys(won.changes)).toEqual(["paomaFestival"]);
    const later = midnightDuelSettle(st, "paoma_ziye_guan", false, null);
    expect(Object.keys(later.changes)).toEqual(["paomaFestival"]);
  });
});
