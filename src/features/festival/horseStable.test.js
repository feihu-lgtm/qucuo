// PAOMA-2 状态桥：马厩动作返回 { changes } 交 applyResult，varTree 只动 世界.马厩；
// 喂料真扣背包、任务交付物不许喂、驯马每地每日一次、借马每届一次、赛马加成/惊马/彩头接入。
import { describe, expect, it } from "vitest";
import {
  stableBuyHorse, stableTameHorse, stableBorrowHorse, stableFeedHorse, stableRestHorse, stableSetActive,
  stableRecordTrip, stableAction, horseLoanFlag, judgeContest, settleEnterContest,
} from "./logic.js";
import { readStable, rollHorse, horsePrice, mountRaceBonus, spookCheck, normalizeHorse } from "../../domain/rules/festival/horseStable.js";
import { resolveHorseRace } from "../../domain/rules/festival/rules.js";
import { seededRand } from "../../utils/seededRandom.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";

const LANCUO = { name: "锅庄大掌柜兰措" };
const ZHABA = { name: "康巴总教头·扎巴" };
const mk = (over = {}) => ({
  time: 4 * 24 + 8, flags: [], inv: [], questProgress: {},
  char: { name: "主角", money: 500, special: { 身法: 9, 体魄: 9, 气运: 9 } },
  room: { name: "打箭炉", npcs: [] },
  varTree: { 世界: { 人情: [] } },
  ...over,
});
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const horse = (over = {}) => normalizeHorse({ id: "h1", label: "枣红康巴马", source: "马帮", 速度: 80, 耐力: 70, 胆气: 50, 性子: "稳", 伤病: 0, 心情: 60, grudges: {}, ...over });
const withHorse = (h, over = {}) => mk({ varTree: { 世界: { 人情: [], 马厩: { horses: [h], active: h.id } } }, ...over });

describe("买马/借马/驯马落账", () => {
  it("兰措在场：扣价、耗一时辰、马进 世界.马厩，其余 varTree 不动；不在场零变化", () => {
    expect(stableBuyHorse(mk()).changes).toBeUndefined();
    const state = mk({ room: { name: "打箭炉", npcs: [LANCUO] } });
    const r = stableBuyHorse(state);
    const next = apply(state, r);
    const h = rollHorse("马帮|4", "马帮", [40, 70]);
    expect(next.char.money).toBe(500 - horsePrice(h));
    expect(next.time).toBe(state.time + 1);
    expect(readStable(next.varTree)).toEqual({ horses: [h], active: h.id });
    expect(next.varTree.世界.人情).toEqual([]);
  });

  it("扎巴借马每届一次", () => {
    const state = mk({ room: { name: "打箭炉", npcs: [ZHABA] } });
    const next = apply(state, stableBorrowHorse(state));
    expect(next.flags).toContain(horseLoanFlag(getPaomaCycleInfo(state.time).monthIndex));
    expect(readStable(next.varTree).horses[0].source).toBe("暂借");
    expect(stableBorrowHorse(next).changes).toBeUndefined();
  });

  it("驯野马：成败都记当日该地尝试旗，失败马厩不变；同地同日不能再套", () => {
    const strong = mk({ room: { name: "草甸深处", npcs: [] }, char: { special: { 身法: 20, 体魄: 20, 气运: 20 } } });
    const won = apply(strong, stableTameHorse(strong));
    expect(won.flags).toEqual(["paoma_tame_4_草甸深处"]);
    expect(won.time).toBe(strong.time + 2);
    expect(readStable(won.varTree).horses).toHaveLength(1);
    expect(stableTameHorse(won).changes).toBeUndefined();
    const weak = mk({ room: { name: "草甸深处", npcs: [] }, char: { special: { 身法: 0, 体魄: 0, 气运: 0 } } });
    const r = stableTameHorse(weak);
    expect(r.changes.varTree).toBeUndefined();
    expect(apply(weak, r).varTree).toBe(weak.varTree);
  });
});

describe("喂料/歇蹄/出赛马/记仇落账", () => {
  it("喂料扣掉背包里那一份真草料并写回马的数值", () => {
    const state = withHorse(horse(), { room: { name: "溪边小屋", npcs: [] }, inv: [{ name: "一袋青稞精料", id: "a" }, { name: "一袋青稞精料", id: "b" }] });
    const next = apply(state, stableFeedHorse(state, "h1", "一袋青稞精料"));
    expect(next.inv).toEqual([{ name: "一袋青稞精料", id: "b" }]);
    expect(readStable(next.varTree).horses[0].耐力).toBe(72);
    expect(stableFeedHorse(next, "h1", "一袋青稞精料").changes).toBeUndefined();
  });

  it("包里没货零变化；进行中任务还要交付的黑豆健蹄料不许喂", () => {
    const state = withHorse(horse(), { room: { name: "溪边小屋", npcs: [] } });
    expect(stableFeedHorse(state, "h1", "黑豆健蹄料").changes).toBeUndefined();
    const busy = { ...state, inv: [{ name: "黑豆健蹄料" }], questProgress: { paoma_prep_meiduo: { status: "active", currentStageIndex: 1 } } };
    const r = stableFeedHorse(busy, "h1", "黑豆健蹄料");
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toMatch(/试马与暗桩/);
    const free = { ...busy, questProgress: { paoma_prep_meiduo: { status: "completed" } } };
    expect(apply(free, stableFeedHorse(free, "h1", "黑豆健蹄料")).inv).toEqual([]);
  });

  it("歇蹄、换出赛马、记仇都只写 世界.马厩", () => {
    const state = withHorse(horse({ 伤病: 2 }), { room: { name: "客栈后院大马厩", npcs: [] } });
    let next = apply(state, stableRestHorse(state, "h1"));
    expect(readStable(next.varTree).horses[0].伤病).toBe(1);
    next = apply(next, stableRecordTrip(next, "h1", "梅朵"));
    expect(readStable(next.varTree).horses[0].grudges).toEqual({ 梅朵: 1 });
    expect(stableSetActive(next, "nope").changes).toBeUndefined();
    expect(stableRecordTrip(next, "nope", "梅朵").changes).toBeUndefined();
    expect(apply(next, stableSetActive(next, "h1")).varTree.世界.马厩.active).toBe("h1");
  });

  it("到期借马在落账时被收回", () => {
    const loan = horse({ id: "loan", loanUntil: 10 });
    const state = withHorse(loan, { time: 20, room: { name: "溪边小屋", npcs: [] } });
    expect(stableRestHorse(state, "loan").changes).toBeUndefined();
  });
});

describe("赛马接入", () => {
  const raceDay = 29 * 24 + 8;
  const monthIndex = getPaomaCycleInfo(raceDay).monthIndex;
  const special = { 身法: 6, 体魄: 6, 气运: 6 };
  const base = (rng) => resolveHorseRace({ special, rng: rng || seededRand(0, `paomaRace|${monthIndex}`) });

  it("无坐骑与旧结算逐分一致，mount 为 null", () => {
    const j = judgeContest(mk({ time: raceDay, char: { special } }), "saima");
    expect(j.score).toBe(base().finalScore);
    expect(j.mount).toBeNull();
  });

  it("出赛马加成按 mountRaceBonus；记恨魁首梅朵时按 spookCheck 再扣 10", () => {
    const h = horse();
    const j = judgeContest(withHorse(h, { time: raceDay, char: { special } }), "saima");
    expect(j.mount).toEqual({ id: "h1", label: h.label, bonus: mountRaceBonus(h), spooked: false });
    expect(j.score).toBe(base().finalScore + mountRaceBonus(h));
    const g = horse({ grudges: { 梅朵: 3 }, 性子: "怯", 胆气: 0 });
    const s = spookCheck(g, "梅朵", monthIndex);
    const jg = judgeContest(withHorse(g, { time: raceDay, char: { special } }), "saima");
    expect(jg.mount.spooked).toBe(s.spooked);
    expect(jg.score).toBe(Math.min(100, Math.max(10, base().finalScore + mountRaceBonus(g) + s.delta)));
  });

  it("夺魁牵回彩头马；同届不重复，未夺魁不发", () => {
    const state = mk({ time: raceDay, questProgress: { paoma_saima: { status: "completed" } }, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场" });
    const won = apply(state, settleEnterContest(state, "saima", { judged: { score: 99, win: true } }));
    const prize = readStable(won.varTree).horses;
    expect(prize).toEqual([rollHorse(`彩头|${monthIndex}`, "彩头", [60, 85])]);
    const lost = apply(state, settleEnterContest(state, "saima", { judged: { score: 1, win: false } }));
    expect(readStable(lost.varTree).horses).toEqual([]);
    const again = settleEnterContest({ ...won, flags: [] }, "saima", { judged: { score: 99, win: true } });
    expect(readStable(apply(won, again).varTree).horses).toHaveLength(1);
  });
});

describe("马厩不受 AI 世界变量写入", () => {
  it("世界.马厩 及其子路径是受保护路径，叙事 _.set 不能覆盖马匹名册；世界其他剧情变量仍可写", () => {
    expect(isProtectedMvuPath("世界.马厩")).toBe(true);
    expect(isProtectedMvuPath("世界.马厩.horses")).toBe(true);
    expect(isProtectedMvuPath("世界.天气")).toBe(false);
  });
});

describe("stableAction 玩家入口（合龙自查 G1）", () => {
  it("六个 kind 各自落到对应函数，地点闸照旧", () => {
    const buyAt = mk({ room: { name: "打箭炉", npcs: [LANCUO] } });
    expect(apply(buyAt, stableAction(buyAt, "buy"))).toEqual(apply(buyAt, stableBuyHorse(buyAt)));
    const borrowAt = mk({ room: { name: "打箭炉", npcs: [ZHABA] } });
    expect(apply(borrowAt, stableAction(borrowAt, "borrow"))).toEqual(apply(borrowAt, stableBorrowHorse(borrowAt)));
    const wild = mk({ room: { name: "草甸边缘", npcs: [] } });
    expect(apply(wild, stableAction(wild, "tame"))).toEqual(apply(wild, stableTameHorse(wild)));
    const stable = withHorse(horse({ 伤病: 2 }), { room: { name: "溪边小屋", npcs: [] }, inv: [{ name: "一袋青稞精料" }] });
    expect(stableAction(stable, "feed", { horseId: "h1", itemName: "一袋青稞精料" }).changes.inv).toEqual([]);
    expect(readStable(apply(stable, stableAction(stable, "rest", { horseId: "h1" })).varTree).horses[0].伤病).toBe(1);
    expect(apply(stable, stableAction(stable, "setActive", { horseId: "h1" })).varTree.世界.马厩.active).toBe("h1");
  });

  it("不在据点/未知 kind/缺参一律零状态", () => {
    expect(stableAction(mk(), "buy").changes).toBeUndefined();
    expect(stableAction(mk(), "borrow").changes).toBeUndefined();
    expect(stableAction(mk(), "tame").changes).toBeUndefined();
    const away = withHorse(horse(), { inv: [{ name: "一袋青稞精料" }] });
    for (const kind of ["feed", "rest", "setActive"]) {
      expect(stableAction(away, kind, { horseId: "h1", itemName: "一袋青稞精料" }).changes, kind).toBeUndefined();
    }
    const stable = withHorse(horse(), { room: { name: "溪边小屋", npcs: [] } });
    for (const kind of ["recordTrip", "toString", "__proto__", undefined]) {
      expect(stableAction(stable, kind, { horseId: "h1" }).changes, String(kind)).toBeUndefined();
    }
    expect(stableAction(stable, "setActive").changes).toBeUndefined();
  });

  it("换出赛马须在马厩：别处零状态，马厩里照换", () => {
    const two = { horses: [horse(), horse({ id: "h2", label: "青骢马" })], active: "h1" };
    const out = mk({ varTree: { 世界: { 人情: [], 马厩: two } } });
    expect(stableSetActive(out, "h2").changes).toBeUndefined();
    const home = { ...out, room: { name: "客栈后院大马厩", npcs: [] } };
    expect(apply(home, stableSetActive(home, "h2")).varTree.世界.马厩.active).toBe("h2");
  });
});
