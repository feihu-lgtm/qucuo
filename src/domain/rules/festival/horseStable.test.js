// PAOMA-2 行为验收：坐骑六维夹取、四来源溯源真实地点/NPC、驯野马确定性与边界、
// 喂料只吃真实草料、歇蹄、记仇与再遇惊马、出赛加成、借马到期收回。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HORSE_TEMPERS, STABLE_CAP, STABLE_ROOMS, WILD_HORSE_ROOMS, HORSE_SOURCES, HORSE_FEEDS, GRUDGE_MAX,
  BUY_BASE_PRICE, LOAN_DAYS, SPOOK_RACE_PENALTY,
  normalizeHorse, rollHorse, readStable, horsePrice, buyHorse, tameWildHorse, borrowHorse, expireLoans,
  grantPrizeHorse, setActiveHorse, feedHorse, restHorse, recordTrip, spookCheck, mountRaceBonus, activeHorse,
} from "./horseStable.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { isQuestExclusiveItem } from "../../../tests/questItemGuard.js";
import { seededRand } from "../../../utils/seededRandom.js";

const EMPTY = { horses: [], active: null };
const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const horse = (over = {}) => normalizeHorse({ id: "h1", label: "枣红康巴马", source: "马帮", 速度: 50, 耐力: 50, 胆气: 50, 性子: "稳", 伤病: 0, 心情: 50, grudges: {}, ...over });
const zero = (extra = {}) => ({ 身法: 0, 体魄: 0, 气运: 0, ...extra });

describe("坐骑六维", () => {
  it("normalizeHorse 夹取：速度/耐力/胆气/心情 0~100、伤病 0~5、性子非法回落稳、仇数 0~3", () => {
    const h = normalizeHorse({ 速度: 130, 耐力: -5, 胆气: "x", 伤病: 9, 心情: 101, 性子: "疯", grudges: { 梅朵: 7, 某人: 0, "": 2 } });
    expect([h.速度, h.耐力, h.胆气, h.伤病, h.心情, h.性子]).toEqual([100, 0, 0, 5, 100, "稳"]);
    expect(h.grudges).toEqual({ 梅朵: GRUDGE_MAX });
  });

  it("rollHorse 同 key 同马、不同 key 不同马；数值落在区间内，性子取四种之一，名字留空给叙事", () => {
    const a = rollHorse("k1", "驯野", [45, 85]);
    expect(rollHorse("k1", "驯野", [45, 85])).toEqual(a);
    expect(rollHorse("k2", "驯野", [45, 85]).id).not.toBe(a.id);
    for (const k of ["速度", "耐力", "胆气"]) expect(a[k]).toBeGreaterThanOrEqual(45), expect(a[k]).toBeLessThanOrEqual(85);
    expect(HORSE_TEMPERS).toContain(a.性子);
    expect(a.name).toBeNull();
    expect(() => rollHorse("k", "天降", [1, 2])).toThrow();
  });

  it("readStable 对空档/坏档兜底为空马厩", () => {
    expect(readStable(undefined)).toEqual(EMPTY);
    expect(readStable({ 世界: { 马厩: { horses: true } } })).toEqual(EMPTY);
  });
});

describe("来源与地点真实存在（不虚构）", () => {
  it("卖家/借马人是现有 resident，地点是现有 district 房间", () => {
    expect(read("../../../content/residentGroup/打箭炉.js")).toMatch(/name: "锅庄大掌柜兰措", id: "resident_lancuo"/);
    expect(read("../../../content/residentGroup/打箭炉.js")).toMatch(/name: "康巴总教头·扎巴", id: "resident_zhaba"/);
    expect(HORSE_SOURCES.马帮.npcId).toBe("resident_lancuo");
    expect(HORSE_SOURCES.暂借.npcId).toBe("resident_zhaba");
    const meadow = read("../../../content/district/大草甸.js");
    for (const room of WILD_HORSE_ROOMS) expect(meadow).toContain(`${room}: {`);
    expect(read("../../../content/district/鱼定村.js")).toContain("溪边小屋: {");
    expect(read("../../../content/district/后山平台.js")).toContain("客栈后院大马厩: {");
    expect(STABLE_ROOMS).toEqual(["溪边小屋", "客栈后院大马厩"]);
  });

  it("草料全是名录真货；除设计稿点名复用的黑豆健蹄料（梅朵试马线交付物，喂料侧另有任务闸）外都不是任务专属物", () => {
    expect(isQuestExclusiveItem("旧界石泥拓")).toBe(true);
    expect(isQuestExclusiveItem("黑豆健蹄料")).toBe(true);
    for (const name of Object.keys(HORSE_FEEDS)) {
      expect(CATALOG_INDEX[name]?.name).toBe(name);
      if (name !== "黑豆健蹄料") expect(isQuestExclusiveItem(name)).toBe(false);
    }
  });
});

describe("康巴马帮购入", () => {
  it("兰措不在场拒绝；钱差 1 两拒绝；正好够买入，当日同一匹，价 = 60+速度+耐力", () => {
    expect(buyHorse(EMPTY, { time: 30, money: 999, sellerPresent: false }).ok).toBe(false);
    const h = rollHorse("马帮|1", "马帮", [40, 70]);
    const price = horsePrice(h);
    expect(price).toBe(BUY_BASE_PRICE + h.速度 + h.耐力);
    expect(buyHorse(EMPTY, { time: 30, money: price - 1, sellerPresent: true }).ok).toBe(false);
    const r = buyHorse(EMPTY, { time: 30, money: price, sellerPresent: true });
    expect(r).toMatchObject({ ok: true, price, horse: h });
    expect(r.stable).toEqual({ horses: [h], active: h.id });
    expect(r.horse.origin).toEqual({ npcId: "resident_lancuo", npcName: "锅庄大掌柜兰措", district: "打箭炉" });
    expect(buyHorse(r.stable, { time: 40, money: 999, sellerPresent: true }).ok).toBe(false);
  });

  it(`马厩满 ${STABLE_CAP} 匹拒收`, () => {
    const full = { horses: [horse({ id: "a" }), horse({ id: "b" }), horse({ id: "c" })], active: "a" };
    expect(buyHorse(full, { time: 0, money: 999, sellerPresent: true }).reason).toMatch(/3 匹/);
  });
});

describe("大草甸驯野马", () => {
  const day = 5, time = day * 24 + 8, room = "草甸深处";
  const wild = rollHorse(`驯野|${day}|${room}`, "驯野", [45, 85]);
  const roll = Math.floor(seededRand(day, `驯野判|${room}`)() * 20);
  const dc = 30 + { 烈: 15, 狡: 10, 怯: 5, 稳: 0 }[wild.性子] + Math.floor(wild.胆气 / 4);

  it("只在大草甸野地", () => {
    expect(tameWildHorse(EMPTY, { time, roomName: "温泉", special: zero() }).ok).toBe(false);
  });

  it("边界：力 + 骰 = 难度即套住，差 1 则脱套；同日重算结果一致", () => {
    const hit = tameWildHorse(EMPTY, { time, roomName: room, special: zero({ 气运: dc - roll }) });
    expect(hit).toMatchObject({ ok: true, tamed: true, dc, roll, attemptKey: `paoma_tame_${day}_${room}` });
    expect(hit.stable.horses).toEqual([wild]);
    const miss = tameWildHorse(EMPTY, { time, roomName: room, special: zero({ 气运: dc - roll - 1 }) });
    expect(miss).toMatchObject({ ok: true, tamed: false });
    expect(miss.stable).toBe(EMPTY);
    expect(tameWildHorse(EMPTY, { time: time + 3, roomName: room, special: zero({ 气运: dc - roll }) })).toEqual(hit);
  });

  it("零属性必脱套，满属性必套住；缺失维度按 5 计", () => {
    expect(tameWildHorse(EMPTY, { time, roomName: room, special: zero() }).tamed).toBe(false);
    expect(tameWildHorse(EMPTY, { time, roomName: room, special: { 身法: 20, 体魄: 20, 气运: 20 } }).tamed).toBe(true);
    expect(tameWildHorse(EMPTY, { time, roomName: room, special: {} }).power).toBe(30);
  });
});

describe("跑马山暂借与赛事彩头", () => {
  it("扎巴在场才借；借期 7 天，到点收回并改换出赛马", () => {
    expect(borrowHorse(EMPTY, { time: 0, monthIndex: 1, lenderPresent: false }).ok).toBe(false);
    const own = horse({ id: "own" });
    const r = borrowHorse({ horses: [own], active: null }, { time: 100, monthIndex: 1, lenderPresent: true });
    const loan = r.stable.horses[1];
    expect(loan.loanUntil).toBe(100 + LOAN_DAYS * 24);
    expect(loan.origin.npcId).toBe("resident_zhaba");
    const withLoanActive = setActiveHorse(r.stable, loan.id).stable;
    expect(expireLoans(withLoanActive, loan.loanUntil - 1)).toBe(withLoanActive);
    expect(expireLoans(withLoanActive, loan.loanUntil)).toEqual({ horses: [own], active: "own" });
    expect(activeHorse(withLoanActive, loan.loanUntil)).toEqual(own);
    expect(activeHorse(EMPTY, 0)).toBeNull();
  });

  it("彩头每届一匹，同届重复不再发", () => {
    const r = grantPrizeHorse(EMPTY, { monthIndex: 2 });
    expect(r.horse.source).toBe("彩头");
    expect(r.horse.速度).toBeGreaterThanOrEqual(60);
    expect(grantPrizeHorse(r.stable, { monthIndex: 2 }).ok).toBe(false);
    expect(grantPrizeHorse(r.stable, { monthIndex: 3 }).ok).toBe(true);
  });

  it("setActiveHorse 只认马厩里有的马", () => {
    expect(setActiveHorse(EMPTY, "nope").ok).toBe(false);
  });
});

describe("喂料与歇蹄", () => {
  const stable = { horses: [horse({ 速度: 99, 心情: 97 })], active: "h1" };
  const inv = [{ name: "风干牦牛肉" }, { name: "黑豆健蹄料" }];

  it("在马厩喂真实草料：加成按表、夹到上限、返回背包下标；同日第二顿拒绝", () => {
    const r = feedHorse(stable, "h1", { itemName: "黑豆健蹄料", inv, time: 48, roomName: "溪边小屋" });
    expect(r).toMatchObject({ ok: true, invIndex: 1 });
    expect([r.horse.速度, r.horse.心情, r.horse.fedDay]).toEqual([100, 100, 2]);
    expect(feedHorse(r.stable, "h1", { itemName: "黑豆健蹄料", inv, time: 60, roomName: "溪边小屋" }).ok).toBe(false);
    expect(feedHorse(r.stable, "h1", { itemName: "黑豆健蹄料", inv, time: 72, roomName: "客栈后院大马厩" }).ok).toBe(true);
  });

  it("拒绝：不在马厩、没这匹马、包里没货、非草料", () => {
    const base = { inv, time: 0, roomName: "溪边小屋" };
    expect(feedHorse(stable, "h1", { ...base, itemName: "黑豆健蹄料", roomName: "村口" }).ok).toBe(false);
    expect(feedHorse(stable, "x", { ...base, itemName: "黑豆健蹄料" }).ok).toBe(false);
    expect(feedHorse(stable, "h1", { ...base, itemName: "一袋青稞精料" }).reason).toMatch(/包里没有/);
    expect(feedHorse(stable, "h1", { ...base, itemName: "风干牦牛肉" }).reason).toMatch(/不是马吃的草料/);
  });

  it("每种草料加成锁死", () => {
    for (const [name, gain] of Object.entries(HORSE_FEEDS)) {
      const r = feedHorse({ horses: [horse()], active: "h1" }, "h1", { itemName: name, inv: [{ name }], time: 0, roomName: "溪边小屋" });
      for (const [k, v] of Object.entries(gain)) expect(r.horse[k]).toBe(50 + v);
    }
  });

  it("歇蹄伤病 -1（不低于 0）、心情 +10，每日一次", () => {
    const st = { horses: [horse({ 伤病: 1, 心情: 95 })], active: "h1" };
    const r = restHorse(st, "h1", { time: 0, roomName: "溪边小屋" });
    expect([r.horse.伤病, r.horse.心情]).toEqual([0, 100]);
    expect(restHorse(r.stable, "h1", { time: 5, roomName: "溪边小屋" }).ok).toBe(false);
    expect(restHorse(r.stable, "h1", { time: 24, roomName: "溪边小屋" }).horse.伤病).toBe(0);
    expect(restHorse(st, "h1", { time: 0, roomName: "村口" }).ok).toBe(false);
    expect(restHorse(st, "x", { time: 0, roomName: "溪边小屋" }).ok).toBe(false);
  });
});

describe("马也会记仇", () => {
  it("被使绊子：仇数 +1（封顶 3）、伤病 +1、心情 -10；缺骑手/缺马拒绝", () => {
    let st = { horses: [horse()], active: "h1" };
    for (let i = 0; i < 4; i++) st = recordTrip(st, "h1", "梅朵").stable;
    expect(st.horses[0].grudges).toEqual({ 梅朵: 3 });
    expect([st.horses[0].伤病, st.horses[0].心情]).toEqual([4, 10]);
    expect(recordTrip(st, "h1", "").ok).toBe(false);
    expect(recordTrip(st, "x", "梅朵").ok).toBe(false);
  });

  it("无仇恒不惊；有仇按 25×仇数+性子−胆气/5 夹 5~95，同 key 同结果", () => {
    expect(spookCheck(horse(), "梅朵", 1)).toEqual({ spooked: false, chance: 0, delta: 0 });
    expect(spookCheck(null, "梅朵", 1).spooked).toBe(false);
    expect(spookCheck(horse({ grudges: { 梅朵: 3 }, 性子: "怯", 胆气: 0 }), "梅朵", 1).chance).toBe(95);
    expect(spookCheck(horse({ grudges: { 梅朵: 1 }, 性子: "稳", 胆气: 100 }), "梅朵", 1).chance).toBe(5);
    expect(spookCheck(horse({ grudges: { 梅朵: 2 }, 性子: "烈", 胆气: 50 }), "梅朵", 1).chance).toBe(60);
    const h = horse({ grudges: { 梅朵: 2 } });
    const a = spookCheck(h, "梅朵", 7);
    expect(spookCheck(h, "梅朵", 7)).toEqual(a);
    expect(a.delta).toBe(a.spooked ? SPOOK_RACE_PENALTY : 0);
    expect(spookCheck(h, "旁人", 7).spooked).toBe(false);
  });
});

describe("出赛加成", () => {
  it("50 均值为 0；速度/耐力/心情/伤病按式计并夹在 ±15；无马 0", () => {
    expect(mountRaceBonus(null)).toBe(0);
    expect(mountRaceBonus(horse())).toBe(0);
    expect(mountRaceBonus(horse({ 速度: 75, 耐力: 70, 心情: 60 }))).toBe(8);
    expect(mountRaceBonus(horse({ 伤病: 2 }))).toBe(-6);
    expect(mountRaceBonus(horse({ 速度: 100, 耐力: 100, 心情: 100 }))).toBe(15);
    expect(mountRaceBonus(horse({ 速度: 0, 耐力: 0, 心情: 0, 伤病: 5 }))).toBe(-15);
  });
});
