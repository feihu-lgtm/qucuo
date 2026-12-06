// PAOMA-4c 纯规则：骑手坐骑（马厩同结构、骑手名下）、下料联动联赛/盘口、坐庄零和与赔付上限。
import { describe, expect, it } from "vitest";
import { RACE_FIELD, PAOMA_LEAGUE_FIELDS } from "../../data/festival/festivalData.js";
import { riderHorse, rollHorse, readStable } from "./horseStable.js";
import { riderHorses, riderHorseOf, horseFormDelta, competitorState, fieldStates, RIDER_HORSE_KEY } from "./paomaLeague.js";
import {
  oddsTable, bookWinner, isDopeItem, dopeCatchChance, dopeCaught, dopedHorse, DOPE_EFFECT,
  bankFloor, crowdStakes, bankLedger, bankWorstLoss, fitBankPool, HOUSE_EDGE,
} from "./paomaBook.js";
import { RENOWN_TIERS } from "../life/renown.js";
import { resolveNpcById } from "../npc/resolveNpcById.js";
import "../content/loadDefaultContent.js";
import { getContent } from "../content/registry.js";

const dopeRec = (m, npcId) => ({ [m]: { [RIDER_HORSE_KEY]: { [npcId]: dopedHorse(riderHorseOf({}, m, npcId)) } } });

describe("骑手坐骑", () => {
  it("七匹与 RACE_FIELD 一一对应，owner 均为名册真实 NPC", () => {
    const horses = riderHorses();
    expect(horses).toHaveLength(RACE_FIELD.length);
    expect(new Set(horses.map((h) => h.owner.npcId)).size).toBe(RACE_FIELD.length);
    RACE_FIELD.forEach((r, i) => {
      expect(horses[i].owner).toEqual({ npcId: r.npcId, name: r.name });
      expect(resolveNpcById(horses[i].owner.npcId)?.name).toBe(r.name);
    });
  });

  it("沿用马厩马匹结构（同字段同口径），不进玩家马厩", () => {
    const player = rollHorse("k", "马帮", [40, 60]);
    for (const h of riderHorses()) {
      for (const k of Object.keys(player)) expect(h).toHaveProperty(k);
      expect(h.伤病).toBe(0);
      expect(h.心情).toBe(60);
      expect(h.速度).toBeGreaterThanOrEqual(55);
      expect(h.速度).toBeLessThanOrEqual(75);
    }
    expect(readStable({}).horses).toEqual([]);
    expect(riderHorse(RACE_FIELD[0])).toEqual(riderHorse(RACE_FIELD[0]));
  });

  it("旧档无坐骑记录：底马、状态差 0，联赛状态与改前一致", () => {
    for (const r of RACE_FIELD) {
      expect(riderHorseOf({}, 3, r.npcId)).toEqual(riderHorse(r));
      expect(horseFormDelta({}, 3, r.npcId)).toBe(0);
      expect(horseFormDelta({ 3: { [RIDER_HORSE_KEY]: "坏账" } }, 3, r.npcId)).toBe(0);
    }
    expect(riderHorseOf({}, 3, "resident_nobody")).toBeNull();
  });
});

describe("下料联动（单一事实源）", () => {
  const id = "resident_aluozhaxi";
  const npc = PAOMA_LEAGUE_FIELDS.shicai.find((n) => n.npcId === id);

  it("下料写本届马况：伤病 +2、心情 −20，马上两项状态下降、非马项不动", () => {
    const rec = dopeRec(2, id);
    const h = riderHorseOf(rec, 2, id);
    expect(h.伤病).toBe(DOPE_EFFECT.伤病);
    expect(h.心情).toBe(60 + DOPE_EFFECT.心情);
    expect(horseFormDelta(rec, 2, id)).toBeLessThan(0);
    for (const c of ["saima", "shicai"]) {
      const base = competitorState(c, PAOMA_LEAGUE_FIELDS[c].find((n) => n.npcId === id), 2, {});
      expect(competitorState(c, PAOMA_LEAGUE_FIELDS[c].find((n) => n.npcId === id), 2, rec).form).toBeLessThan(base.form || 1);
    }
    const doujiu = PAOMA_LEAGUE_FIELDS.doujiu.find((n) => n.npcId === id);
    expect(competitorState("doujiu", doujiu, 2, rec)).toEqual(competitorState("doujiu", doujiu, 2, {}));
    expect(competitorState("shicai", npc, 3, rec)).toEqual(competitorState("shicai", npc, 3, {}));
  });

  it("赔率随下料单调上升，且该骑手夺魁次数不增", () => {
    let wins = [0, 0];
    for (let m = 1; m <= 60; m++) {
      if (fieldStates("shicai", m, {}).find((s) => s.npcId === id).withdrawn) continue;
      const rec = dopeRec(m, id);
      const before = oddsTable("shicai", m, {}).find((o) => o.npcId === id);
      const after = oddsTable("shicai", m, rec).find((o) => o.npcId === id);
      expect(after.odds).toBeGreaterThanOrEqual(before.odds);
      if (bookWinner("shicai", m, {}).npcId === id) wins[0]++;
      if (bookWinner("shicai", m, rec).npcId === id) wins[1]++;
    }
    expect(wins[1]).toBeLessThan(wins[0]);
  });

  it("毒药只认名录 tags 含「毒药」", () => {
    for (const n of ["见血封喉毒粉", "五步断肠散", "百花软筋粉", "摩呼罗迦蛇毒"]) expect(isDopeItem(getContent("item", n))).toBe(true);
    expect(isDopeItem(getContent("item", "淬毒判官铁笔"))).toBe(false);
    expect(isDopeItem(getContent("item", "黑豆健蹄料"))).toBe(false);
    expect(isDopeItem(undefined)).toBe(false);
  });

  it("被抓几率确定性：身法/气运越高越低，夹 10~80", () => {
    expect(dopeCatchChance({})).toBe(45);
    expect(dopeCatchChance({ 身法: 8 })).toBeLessThan(dopeCatchChance({ 身法: 5 }));
    expect(dopeCatchChance({ 气运: 9 })).toBeLessThan(dopeCatchChance({ 气运: 5 }));
    expect(dopeCatchChance({ 身法: 20, 气运: 20 })).toBe(10);
    expect(dopeCatchChance({ 身法: 0, 气运: 0 })).toBe(80);
    expect(dopeCaught(id, 4, {})).toBe(dopeCaught(id, 4, {}));
    const months = Array.from({ length: 40 }, (_, i) => i + 1).map((m) => dopeCaught(id, m, {}));
    expect(months).toContain(true);
    expect(months).toContain(false);
  });
});

describe("坐庄", () => {
  it("门槛读 renown.js「一方名手」档位", () => {
    expect(bankFloor()).toBe(RENOWN_TIERS.find((t) => t.label === "一方名手").floor);
  });

  it("庄家账零和：看客净额 + 庄家净额 = 0，赔率同 oddsTable", () => {
    for (let m = 1; m <= 24; m++) {
      for (const c of ["shuaijiao", "doujiu", "shicai"]) {
        const table = oddsTable(c, m, {});
        const stakes = crowdStakes(c, m, table, 200);
        stakes.forEach((s, i) => expect(s.odds).toBe(table[i].odds));
        expect(stakes.reduce((a, s) => a + s.stake, 0)).toBeLessThanOrEqual(200);
        const l = bankLedger(stakes, bookWinner(c, m, {}).npcId);
        expect(l.house + l.crowd).toBe(0);
        expect(l.house).toBe(l.takings - l.paid);
      }
    }
  });

  it("抽水账平：按真实胜率的期望赔付约为收注 / 1.1", () => {
    for (let m = 1; m <= 12; m++) {
      const table = oddsTable("shuaijiao", m, {});
      const stakes = crowdStakes("shuaijiao", m, table, 1000);
      const takings = stakes.reduce((a, s) => a + s.stake, 0);
      const expected = table.reduce((a, o, i) => a + o.chance * stakes[i].stake * o.odds, 0);
      expect(expected / takings).toBeGreaterThan(1 / (1 + HOUSE_EDGE) - 0.02);
      expect(expected / takings).toBeLessThan(1 / (1 + HOUSE_EDGE) + 0.05);
    }
  });

  it("赔付不足：盘口收小到最坏一门 ≤ 身上银两；撑不起则拒开", () => {
    let capped = 0;
    for (let m = 1; m <= 24; m++) {
      const table = oddsTable("shuaijiao", m, {});
      const full = crowdStakes("shuaijiao", m, table, 200);
      const worst = bankWorstLoss(full);
      if (worst === 0) continue;
      const money = Math.floor(worst / 2);
      const fit = fitBankPool("shuaijiao", m, table, 200, money);
      expect(fit.pool).toBeLessThan(200);
      expect(bankWorstLoss(fit.stakes)).toBeLessThanOrEqual(money);
      expect(fitBankPool("shuaijiao", m, table, 200, money)).toEqual(fit);
      capped++;
    }
    expect(capped).toBeGreaterThan(0);
    const table = oddsTable("shuaijiao", 1, {});
    expect(fitBankPool("shuaijiao", 1, table, table.length - 1, 1000)).toBeNull();
  });
});
