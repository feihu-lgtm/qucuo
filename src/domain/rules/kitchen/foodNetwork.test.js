// COOK-9a 食业网纯规则：单店上限、全网 120、账房上限、欠租链、断供、雪封、按日幂等、跳日补算上限、固定种子可复现。
import { describe, expect, it } from "vitest";
import {
  SHOP_SITES, SHOP_SITE_BY_KEY, SHOP_NET_MIN, SHOP_NET_MAX, NETWORK_DAILY_CAP, TILL_MAX, BACKFILL_DAYS_CAP,
  ARREARS_HELP_DAYS, HELPERS_MIN, HELPERS_MAX, CUTOFF_REP_BELOW,
  shopDayNet, capNetworkDay, applyDayToTill, settleNetwork, tillCap, seedApprenticeDims, isGraduated,
  trainApprentice, helpersFor, menuDishOf, isMeatDish, readFoodNetwork, siteAt,
} from "./foodNetwork.js";
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";

const strong = { npcId: "m", 厨艺: 100, 掌柜: 100, 胆气: 100 };
const weak = { npcId: "w", 厨艺: 0, 掌柜: 0, 胆气: 0 };
const shopOf = (key, extra = {}) => ({
  siteKey: key, managerId: "m", pots: [{ name: "a" }, { name: "b" }], dishes: [],
  lastSettledDay: 0, till: 0, arrears: 0, arrearsDays: 0, ...extra,
});

describe("分号据点", () => {
  it("七处候选都是真实据点里真实存在的饭馆房间", () => {
    for (const s of SHOP_SITES) {
      const names = (BUILDINGS_BY_LOCATION[s.district] || []).map((b) => b.name);
      expect(names, s.district).toContain(s.room);
    }
    expect(siteAt("锦官城", "醉仙楼")).toBe(SHOP_SITE_BY_KEY.jinguan);
    expect(siteAt("锦官城", "清风茶馆")).toBeNull();
  });
});

describe("徒弟", () => {
  it("三维按 npcId 固定种子派生，可复现", () => {
    expect(seedApprenticeDims("resident_laosun")).toEqual(seedApprenticeDims("resident_laosun"));
    const d = seedApprenticeDims("resident_laosun");
    expect(isGraduated(d)).toBe(false);
  });
  it("厨艺 60 且掌柜 50 才出师；带徒封顶 100", () => {
    expect(isGraduated({ 厨艺: 60, 掌柜: 49 })).toBe(false);
    expect(isGraduated({ 厨艺: 59, 掌柜: 50 })).toBe(false);
    expect(isGraduated({ 厨艺: 60, 掌柜: 50 })).toBe(true);
    expect(trainApprentice({ 厨艺: 99, 掌柜: 100 }, "抄本")).toMatchObject({ 厨艺: 100, 掌柜: 100 });
  });
  it("伙计 1–4 名", () => {
    expect(helpersFor(0, weak)).toBe(HELPERS_MIN);
    expect(helpersFor(999, strong)).toBe(HELPERS_MAX);
  });
});

describe("菜单只读私房谱", () => {
  it("私房菜从指纹读回技法与材料，菜谱名照认，乱名拒", () => {
    const priv = [{ name: "雪夜豆花", techniqueId: "蒸", fingerprint: "蒸|-|豆腐+鸡蛋" }];
    expect(menuDishOf("雪夜豆花", priv)).toMatchObject({ technique: "蒸", materials: ["豆腐", "鸡蛋"], private: true });
    expect(isMeatDish(menuDishOf("雪夜豆花", priv))).toBe(true);
    expect(menuDishOf("冷锅鱼")).toMatchObject({ technique: "炒", private: false });
    expect(menuDishOf("不存在的菜", priv)).toBeNull();
  });
});

describe("单店日净流水", () => {
  it("盈利日封顶 40、保底 5；同日同店同种子结果一致", () => {
    for (const site of SHOP_SITES) {
      for (let day = 1; day <= 60; day += 1) {
        const a = shopDayNet(shopOf(site.key), site, strong, day).net;
        expect(a).toBe(shopDayNet(shopOf(site.key), site, strong, day).net);
        if (a > 0) { expect(a).toBeGreaterThanOrEqual(SHOP_NET_MIN); expect(a).toBeLessThanOrEqual(SHOP_NET_MAX); }
      }
    }
    expect(shopDayNet(shopOf("jinguan"), SHOP_SITE_BY_KEY.jinguan, strong, 3).net).toBe(SHOP_NET_MAX);
  });
  it("断供：势力交恶以下当日无客流、只扣铺租", () => {
    const site = SHOP_SITE_BY_KEY.jinguan;
    const out = shopDayNet(shopOf("jinguan"), site, strong, 5, { repValue: CUTOFF_REP_BELOW - 1 });
    expect(out).toMatchObject({ net: -site.rent, customers: 0, cutoff: true });
    expect(shopDayNet(shopOf("jinguan"), site, strong, 5, { repValue: CUTOFF_REP_BELOW }).cutoff).toBe(false);
  });
  it("雪封进价上涨：同日同店净流水不高于无雪封", () => {
    const site = SHOP_SITE_BY_KEY.yuding;
    for (let day = 1; day <= 20; day += 1) {
      expect(shopDayNet(shopOf("yuding"), site, weak, day, { snow: true }).net)
        .toBeLessThanOrEqual(shopDayNet(shopOf("yuding"), site, weak, day).net);
    }
  });
});

describe("全网上限 120", () => {
  it("四店正流水合计超 120 按比例压到 ≤120，亏损不压", () => {
    const out = capNetworkDay({ a: 40, b: 40, c: 40, d: 40 });
    expect(Object.values(out).reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(NETWORK_DAILY_CAP);
    expect(capNetworkDay({ a: 40, b: 40, c: 40, d: -6 })).toEqual({ a: 40, b: 40, c: 40, d: -6 });
    const mixed = capNetworkDay({ a: 40, b: 40, c: 40, d: 39, e: -3 });
    expect(mixed.e).toBe(-3);
    expect(mixed.a + mixed.b + mixed.c + mixed.d).toBeLessThanOrEqual(NETWORK_DAILY_CAP);
  });
  it("压总额时盈利店不跌破单店保底 5 两（5+40+40+40=125）", () => {
    const out = capNetworkDay({ a: 5, b: 40, c: 40, d: 40, e: -2 });
    expect(out.a).toBe(SHOP_NET_MIN);
    expect(out.e).toBe(-2);
    for (const k of ["b", "c", "d"]) expect(out[k]).toBeGreaterThanOrEqual(SHOP_NET_MIN);
    expect(out.a + out.b + out.c + out.d).toBeLessThanOrEqual(NETWORK_DAILY_CAP);
    for (let lo = SHOP_NET_MIN; lo <= SHOP_NET_MAX; lo += 1) {
      const v = Object.values(capNetworkDay({ a: lo, b: 40, c: 40, d: 40 }));
      expect(Math.min(...v)).toBeGreaterThanOrEqual(SHOP_NET_MIN);
      expect(v.reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(NETWORK_DAILY_CAP);
    }
  });
});

describe("账房与欠租", () => {
  it("账房封顶 15 日流水、最多 600 两", () => {
    expect(tillCap()).toBeLessThanOrEqual(TILL_MAX);
    let s = shopOf("jinguan");
    for (let i = 0; i < 40; i += 1) s = applyDayToTill(s, SHOP_NET_MAX);
    expect(s.till).toBe(tillCap());
  });
  it("亏损先扣账房；扣不动记欠租，账房与欠租永不为负；连欠 3 日求援；盈利先还欠租", () => {
    let s = applyDayToTill(shopOf("jinguan", { till: 5 }), -8);
    expect(s).toMatchObject({ till: 0, arrears: 3, arrearsDays: 1, needsHelp: false });
    s = applyDayToTill(s, -8);
    s = applyDayToTill(s, -8);
    expect(s).toMatchObject({ till: 0, arrears: 19, arrearsDays: ARREARS_HELP_DAYS, needsHelp: true });
    s = applyDayToTill(s, 10);
    expect(s).toMatchObject({ till: 0, arrears: 9, arrearsDays: ARREARS_HELP_DAYS });
    s = applyDayToTill(s, 12);
    expect(s).toMatchObject({ till: 3, arrears: 0, arrearsDays: 0, needsHelp: false });
  });
});

describe("全网结算", () => {
  const net = (shops) => ({ apprentices: { m: strong }, shops });
  it("按日幂等：同一天重跑零变化", () => {
    const first = settleNetwork(net({ jinguan: shopOf("jinguan") }), 5);
    expect(first.settledDays).toBe(4);
    const again = settleNetwork(first.net, 5);
    expect(again.changed).toBe(false);
    expect(again.net).toBe(first.net);
  });
  it("逐日结算与一次补算结果一致（固定种子可复现）", () => {
    let stepwise = net({ jinguan: shopOf("jinguan"), yajiang: shopOf("yajiang"), tiandu: shopOf("tiandu"), dajianlu: shopOf("dajianlu") });
    const batch = settleNetwork(stepwise, 12).net;
    for (let d = 2; d <= 12; d += 1) stepwise = settleNetwork(stepwise, d).net;
    expect(stepwise).toEqual(batch);
  });
  it("四店每日入账合计 ≤120", () => {
    const shops = { jinguan: shopOf("jinguan"), yajiang: shopOf("yajiang"), tiandu: shopOf("tiandu"), dajianlu: shopOf("dajianlu") };
    let n = net(shops);
    for (let d = 2; d <= 20; d += 1) {
      const before = Object.values(n.shops).reduce((a, s) => a + s.till, 0);
      n = settleNetwork(n, d).net;
      const after = Object.values(n.shops).reduce((a, s) => a + s.till, 0);
      expect(after - before).toBeLessThanOrEqual(NETWORK_DAILY_CAP);
    }
  });
  it("跳日补算最多 30 日，更早的直接截断，lastSettledDay 推到昨天", () => {
    const out = settleNetwork(net({ jinguan: shopOf("jinguan") }), 500);
    expect(out.settledDays).toBe(BACKFILL_DAYS_CAP);
    expect(out.net.shops.jinguan.lastSettledDay).toBe(499);
  });
  it("开张当日不结；旧档无食业账兜底为空", () => {
    expect(settleNetwork(net({ jinguan: shopOf("jinguan", { lastSettledDay: 9 }) }), 10).changed).toBe(false);
    expect(readFoodNetwork({})).toEqual({ apprentices: {}, shops: {}, pantry: 0, lastRemitWeek: null });
    expect(readFoodNetwork({ 世界: { 食业: "坏账" } })).toEqual({ apprentices: {}, shops: {}, pantry: 0, lastRemitWeek: null });
  });
});
