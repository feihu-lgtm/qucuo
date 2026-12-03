// 建筑接入活世界·第一批（WO-26G/H/I/J）：客栈医馆、钱庄当铺、铁匠玉器、拍卖赌石。
// 每张工单两条铁律：无局势时与改前完全一致（回归）；有局势时规则生效且显示=实付（同源）。
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../../../data/livingWorld/index.js";
import { buildingLens } from "../buildingLens.js";
import { serviceQuote, serviceWorldMod, INN_SERVICE_CAT } from "./inn.js";
import { bankRateMult, pawnPledgeQuote, pawnRedeemQuote, BANK_RATE_MAX_MULT, BANK_RATE_MIN_MULT, bankNote, pawnNote } from "./finance.js";
import { craftCostMod, craftQuote, craftNote } from "./craft.js";
import { auctionExtraLotEvents, gambleStoneSupply, marketNote } from "./market.js";
import { restAtInn, healAtHospital } from "../../../../features/buildings/lodging.js";
import { withdraw, withdrawalSummary, pledge, redeem } from "../../../../features/bank/logic.js";
import { commissionForge } from "../../../../features/crafting/logic.js";

const registry = buildDefaultRegistry();
const worldOf = (situations, district = "打箭炉") => ({
  世界: { 据点局势: { [district]: situations } },
});
const lensOf = (situations, district = "打箭炉") => buildingLens(
  { time: 24 * 10 + 9, varTree: { 世界: { 据点局势: { [district]: situations } } }, room: { name: district, npcs: [] }, innerRoomName: null },
  { district },
  { registry, stats: { 智谋: 5, 魅力: 5 } },
);
const HERB = [{ id: "sit_herb_shortage", sinceDay: 9, expireDay: 12 }];
const GRAIN = [{ id: "sit_grain_cheap", sinceDay: 9, expireDay: 12 }];
const CARAVAN = [{ id: "sit_tea_horse_fair", sinceDay: 9, expireDay: 12 }];
const BLOCKADE = [{ id: "sit_road_blockade", sinceDay: 9, expireDay: 12 }];

const charState = (varTree, extra = {}) => ({
  time: 24 * 10 + 9,
  varTree,
  room: { name: "打箭炉", npcs: [] },
  innerRoomName: null,
  char: { money: 1000, hp: [50, 100], special: { 智谋: 5, 魅力: 5, 气运: 5 } },
  skills: {},
  inv: [],
  deposit: 0,
  depositedAt: null,
  flags: [],
  ...extra,
});

describe("WO-26G 客栈与医馆：服务价随局势", () => {
  it("无局势时倍率 1，报价与改前完全一致（回归）", () => {
    const lens = lensOf([]);
    expect(serviceWorldMod(lens, "medicine")).toBe(1);
    expect(serviceQuote(100, lens, INN_SERVICE_CAT.heal)).toBe(100);
    expect(serviceQuote(10, lens, INN_SERVICE_CAT.rest)).toBe(10);
  });

  it("伤药紧俏时治伤更贵、粮米平价时住店更便宜", () => {
    const herbLens = lensOf(HERB);
    expect(serviceQuote(100, herbLens, INN_SERVICE_CAT.heal)).toBeGreaterThan(100);
    const grainLens = lensOf(GRAIN);
    expect(serviceWorldMod(grainLens, INN_SERVICE_CAT.rest)).toBeLessThan(1);
  });

  it("显示=实付：住店结算扣款与 serviceQuote 同源，且结算以当下局势重算不信旧报价", () => {
    const vt = worldOf(GRAIN);
    const lens = lensOf(GRAIN);
    const base = 10;
    const shown = serviceQuote(base, lens, INN_SERVICE_CAT.rest);
    const state = charState(vt);
    // 界面传 base（原价）；结算内部重算局势倍率
    const r = restAtInn(state, { cost: base, roomType: "普通客房", buildingName: "康定客栈" });
    expect(r.changes.char.money).toBe(1000 - shown);
    // 无局势回归：结算价 = 原价
    const quiet = restAtInn(charState({}), { cost: base, roomType: "普通客房", buildingName: "康定客栈" });
    expect(quiet.changes.char.money).toBe(1000 - base);
  });

  it("医馆结算同源：伤药紧俏时按重算价扣款", () => {
    const vt = worldOf(HERB);
    const lens = lensOf(HERB);
    const base = 17;
    const shown = serviceQuote(base, lens, INN_SERVICE_CAT.heal);
    const r = healAtHospital(charState(vt), { cost: base, healAmt: 50, buildingName: "济世医馆" });
    expect(r.changes.char.money).toBe(1000 - shown);
  });
});

describe("WO-26I 钱庄与当铺：利率与当价", () => {
  it("无局势时利率倍率 1、当价与改前完全一致（回归）", () => {
    const lens = lensOf([]);
    expect(bankRateMult(lens)).toBe(1);
    expect(bankNote(lens)).toBeNull();
    expect(pawnNote(lens)).toBeNull();
    const item = { sellPrice: 100 };
    expect(pawnPledgeQuote(item, lens)).toBe(80);
    expect(pawnRedeemQuote(80, lens)).toBe(88);
  });

  it("利率微调封顶 ±10%：再多紧绷局势也不越界", () => {
    const manyTight = ["sit_road_blockade", "sit_herb_shortage", "sit_jianghu_alert", "sit_snowstorm_seal"]
      .map((id) => ({ id, sinceDay: 9, expireDay: 12 }));
    expect(bankRateMult(lensOf(manyTight))).toBe(BANK_RATE_MAX_MULT);
    const manyLoose = ["sit_tea_horse_fair", "sit_grain_cheap", "sit_pilgrim_crowded"]
      .map((id) => ({ id, sinceDay: 9, expireDay: 12 }));
    expect(bankRateMult(lensOf(manyLoose))).toBeLessThanOrEqual(1);
    expect(bankRateMult(lensOf(manyLoose))).toBeGreaterThanOrEqual(BANK_RATE_MIN_MULT);
  });

  it("山道封锁时取款利息按上限利率重算，显示=实付", () => {
    const vt = worldOf(BLOCKADE);
    const state = charState(vt, { deposit: 100, depositedAt: 24 * 9, time: 24 * 10 + 9 });
    const mult = bankRateMult(lensOf(BLOCKADE));
    const shown = withdrawalSummary({ time: state.time, deposit: 100, depositedAt: 24 * 9 }, { rateMult: mult });
    const r = withdraw(state);
    expect(r.changes.char.money).toBe(1000 + shown.total);
    // 无局势回归：2%/天整
    const quiet = withdraw(charState({}, { deposit: 100, depositedAt: 24 * 9, time: 24 * 10 + 9 }));
    expect(quiet.changes.char.money).toBe(1000 + 102);
  });

  it("封锁期质押压价、赎当加价，结算重算不信界面旧价", () => {
    const vt = worldOf(BLOCKADE);
    const item = { id: "jade1", name: "玉佩", sellPrice: 100, quality: "绿" };
    const state = charState(vt, { inv: [item] });
    const r = pledge(state, "jade1", 9999); // 界面乱传高价也不生效
    const expectPledge = pawnPledgeQuote(item, lensOf(BLOCKADE));
    expect(expectPledge).toBeLessThan(80); // 压价一成
    expect(r.changes.char.money).toBe(1000 + expectPledge);
    // 赎回：赎金 = 质押价 ×1.1×1.1
    const after = { ...state, inv: [], char: { ...state.char, money: 1000 + expectPledge }, pledgedItems: r.changes.pledgedItems };
    const rd = redeem(after, 0, 1);
    const expectRedeem = pawnRedeemQuote(expectPledge, lensOf(BLOCKADE));
    expect(rd.changes.char.money).toBe(1000 + expectPledge - expectRedeem);
  });
});

describe("WO-26J 铁匠：工料随局势", () => {
  it("无局势时倍率 1（回归）；茶马云集时 -10%", () => {
    expect(craftCostMod(lensOf([]))).toBe(1);
    expect(craftNote(lensOf([]))).toBeNull();
    expect(craftCostMod(lensOf(CARAVAN))).toBe(0.9);
    expect(craftQuote(120, lensOf(CARAVAN))).toBe(108);
    expect(craftNote(lensOf(CARAVAN))).toContain("茶马云集");
  });

  it("显示=实付：定制结算按当下局势重算工料价", () => {
    const vt = worldOf(CARAVAN);
    const state = charState(vt);
    const r = commissionForge(state, {
      chosen: { name: "试锋剑", category: "weapon", effect: {}, sixDim: {} },
      luck: 5, cost: 120, threeFields: { material: "", requirement: "" },
    });
    expect(r.changes.char.money).toBe(1000 - craftQuote(120, lensOf(CARAVAN)));
    // 无局势回归：扣原价 120
    const quiet = commissionForge(charState({}), {
      chosen: { name: "试锋剑", category: "weapon", effect: {}, sixDim: {} },
      luck: 5, cost: 120, threeFields: { material: "", requirement: "" },
    });
    expect(quiet.changes.char.money).toBe(1000 - 120);
  });
});

describe("WO-26H 拍卖与赌石：货源随局势", () => {
  it("无事件无局势时：无加拍、货源不变（回归）", () => {
    const lens = lensOf([]);
    expect(auctionExtraLotEvents(lens)).toEqual([]);
    expect(gambleStoneSupply(lens)).toEqual({ tierBonus: 0, priceMod: 1 });
    expect(marketNote(lens)).toBeNull();
  });

  it("掘藏类事件传到本地时出现加拍来由", () => {
    // 透镜 events 由 buildingLens 注入；直接构造带 events 的透镜验证规则
    const lens = { ...lensOf([]), events: [{ title: "苯门掘藏队挖出前朝伏藏", summary: "琼隆古墟掘藏出土" }] };
    const lots = auctionExtraLotEvents(lens);
    expect(lots.length).toBe(1);
    expect(lots[0].origin).toContain("掘藏");
  });

  it("茶马云集时赌石货源 +1 档、毛料降价", () => {
    const supply = gambleStoneSupply(lensOf(CARAVAN));
    expect(supply.tierBonus).toBe(1);
    expect(supply.priceMod).toBe(0.9);
    expect(marketNote(lensOf(CARAVAN))).toContain("茶马云集");
  });

  it("透镜 events 原对象已接入（buildingLens 补 events）", () => {
    const lens = lensOf(HERB);
    expect(Array.isArray(lens.events)).toBe(true);
  });
});

describe("Review 返工补强：利率公式/到站生命周期/医馆结算不信旧价", () => {
  it("F1：利率微调只作用于利率本身——+10% 上限时日息 2.2%，不是复利基数放大", () => {
    // 存 100 两 1 天，倍率 1.1：利息 = floor(100 × (1.022^1 - 1)) = 2（而非扭曲后的 12）
    const shown = withdrawalSummary({ time: 33, deposit: 100, depositedAt: 9 }, { rateMult: 1.1 });
    expect(shown.interest).toBe(2);
    expect(shown.total).toBe(102);
    // 倍率 0.9 不吃本金：total >= deposit 恒成立
    const low = withdrawalSummary({ time: 33, deposit: 100, depositedAt: 9 }, { rateMult: 0.9 });
    expect(low.total).toBeGreaterThanOrEqual(100);
  });

  it("c) 医馆结算：UI 传旧价/乱价一律不生效，按当下气血缺口与局势内部重算", async () => {
    const vt = worldOf(HERB);
    const lens = lensOf(HERB);
    const state = charState(vt); // hp 50/100 → 缺口 50 → base = ceil(50/3) = 17
    const base = 17;
    const authoritative = serviceQuote(base, lens, INN_SERVICE_CAT.heal);
    // UI 传一个过时价 999——结算不认，按现算 authoritative 扣
    const r = healAtHospital(state, { cost: 999, healAmt: 50, healPerLiang: 3, buildingName: "济世医馆" });
    expect(r.changes.char.money).toBe(1000 - authoritative);
    // 无局势回归：缺口 50 按 17 两整
    const quiet = healAtHospital(charState({}), { cost: 999, healAmt: 50, healPerLiang: 3, buildingName: "济世医馆" });
    expect(quiet.changes.char.money).toBe(1000 - 17);
  });

  it("F3：茶马帮挪进新节点触发到站账——茶马云集上板、伤药紧俏化解", async () => {
    const { stepHourlyBeat } = await import("../worldPulse.js");
    // 首激活落在路线起点打箭炉，prev 无位置账视为到站——确定性，不碰歇脚概率
    const state = {
      time: 24 * 10 + 4,
      varTree: { 世界: { 据点局势: { 打箭炉: [{ id: "sit_herb_shortage", sinceDay: 9, expireDay: 12 }] }, 编队册: {}, tension: {} } },
    };
    const out = stepHourlyBeat(state, registry);
    // 到/离站效果走 boardEffects 侧通道，不进事件录（防挤掉路遇冷却账）
    const arrivals = (out.boardEffects || []).filter((e) => e.squadId === "sq_chama_caravan" && e.addSituation);
    expect(arrivals.length).toBe(1);
    expect([].concat(arrivals[0].addSituation)).toContain("sit_tea_horse_fair");
    expect(arrivals[0].clearSituation).toBe("sit_herb_shortage");
    expect(arrivals[0].district).toBe(out.squadBook.sq_chama_caravan.node); // 到站节点与位置账一致
    expect((out.events || []).filter((e) => e.kind === "编队到站")).toEqual([]);
  });
});
