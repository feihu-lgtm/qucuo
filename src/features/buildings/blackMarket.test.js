// WO-27E 黑市机制行为测试（设计稿 §6.2-6.5 验收）
import { describe, it, expect } from "vitest";
import {
  quoteBlackMarketPrice, isNightContrabandOpen, blackMarketLens,
  dailyBundles, bundleOpenedIndexes, openMysteryBundle,
  washableFactions, bribeWashFactionRep, disguiseResetPursuit, BRIBE_PRICE, DISGUISE_PRICE,
} from "./blackMarket.js";

const base = (over = {}) => ({
  char: { money: 500, ...(over.char || {}) },
  inv: [], flags: [], time: 100, dao: { karma: 0 },
  varTree: { 世界: { 势力声誉: {} } },
  questProgress: {},
  ...over,
});

describe("议价互斥优先级（验收1）", () => {
  it("持信物且 karma>=50 命中 -15%（不冲突 +20%）", () => {
    const st = base({ inv: [{ name: "渡鸦黑羽" }], dao: { karma: 60 } });
    const q = quoteBlackMarketPrice(st, "渡鸦暗市", 100);
    expect(q.mul).toBe(0.85);
    expect(q.price).toBe(85);
    expect(q.badge).toContain("信物引荐");
  });
  it("无信物且 karma>=50 命中 +20%", () => {
    const q = quoteBlackMarketPrice(base({ dao: { karma: 50 } }), "渡鸦暗市", 100);
    expect(q.mul).toBe(1.20);
    expect(q.price).toBe(120);
  });
  it("灰道恶名 karma<=-10 无信物也 -15%", () => {
    expect(quoteBlackMarketPrice(base({ dao: { karma: -10 } }), "九袋鬼墟", 100).mul).toBe(0.85);
  });
  it("中立散客基准价", () => {
    expect(quoteBlackMarketPrice(base(), "九袋鬼墟", 100).mul).toBe(1.0);
  });
  it("贵宾旗（任务完成）享 -15%", () => {
    const st = base({ dao: { karma: 80 }, flags: ["blackmarket_1_powancangjin"] });
    expect(quoteBlackMarketPrice(st, "九袋鬼墟", 100).mul).toBe(0.85);
  });
});

describe("子夜孤品开关（验收2）", () => {
  it("白昼不开放、入夜开放", () => {
    expect(isNightContrabandOpen(24 * 4 + 12)).toBe(false); // 正午
    expect(isNightContrabandOpen(24 * 4 + 18)).toBe(true);  // 酉时
    expect(isNightContrabandOpen(24 * 4 + 3)).toBe(true);   // 寅初
    expect(isNightContrabandOpen(24 * 4 + 6)).toBe(false);
  });
  it("透镜白昼置 notForSale+鬼灯未燃，入夜可买", () => {
    const day = blackMarketLens(base({ time: 24 * 4 + 12 }), "渡鸦暗市");
    const nightItem = day.items.find((i) => i.name === "孔雀胆封喉吹箭");
    expect(nightItem.notForSale).toBe(true);
    expect(nightItem.nightHint).toBe("鬼灯未燃");
    const night = blackMarketLens(base({ time: 24 * 4 + 20 }), "渡鸦暗市");
    expect(night.items.find((i) => i.name === "孔雀胆封喉吹箭").notForSale).toBe(false);
  });
  it("销赃系数三市阶梯 1.5/1.6/1.8", () => {
    expect(blackMarketLens(base(), "渡鸦暗市").sellCoef).toBe(1.5);
    expect(blackMarketLens(base(), "桥洞鬼灯市").sellCoef).toBe(1.6);
    expect(blackMarketLens(base(), "九袋鬼墟").sellCoef).toBe(1.8);
  });
});

describe("盲包（验收3 前半）", () => {
  it("每日三只、当日已拆拒再拆、换日清零", () => {
    const st = base({ time: 24 * 5 + 10 });
    expect(dailyBundles(st, "渡鸦暗市")).toHaveLength(3);
    const res = openMysteryBundle(st, "渡鸦暗市", 0);
    expect(res.ok).toBe(true);
    expect(res.changes.char.money).toBe(500 - 38);
    const opened = bundleOpenedIndexes({ ...st, varTree: res.changes.varTree }, "渡鸦暗市");
    expect(opened).toEqual([0]);
    // 再拆同索引拒
    const st2 = { ...st, varTree: res.changes.varTree };
    expect(openMysteryBundle(st2, "渡鸦暗市", 0).reason).toBe("already_opened");
    // 换日清零
    expect(bundleOpenedIndexes({ ...st2, time: 24 * 6 + 1 }, "渡鸦暗市")).toEqual([]);
  });
  it("银两不足拒决零落账", () => {
    const res = openMysteryBundle(base({ char: { money: 10 }, time: 24 * 5 }), "渡鸦暗市", 0);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("money_short");
  });
  it("压胜铜筹半价且必出紫橙、消耗一筹", () => {
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }] });
    const res = openMysteryBundle(st, "桥洞鬼灯市", 1, { useToken: true });
    expect(res.ok).toBe(true);
    expect(res.price).toBe(Math.floor(55 / 2));
    expect(["紫", "橙"]).toContain(res.tier);
    expect(res.changes.inv.some((i) => i.name === "黑市压胜铜筹")).toBe(false);
  });
  it("无铜筹勾选拒决", () => {
    expect(openMysteryBundle(base({ time: 24 * 5 }), "渡鸦暗市", 0, { useToken: true }).reason).toBe("no_token");
  });
});

describe("破碗消灾（验收3 后半）", () => {
  it("-59<=rep<=-10 势力拉回 -5、ripple 外张力降 15、银两照扣", () => {
    const st = base({
      varTree: { 世界: { 势力声誉: { 血刀部: -30 }, tension: { "血刀部 雪山派": 40 } } },
    });
    expect(washableFactions(st)).toEqual(["血刀部"]);
    const res = bribeWashFactionRep(st, "血刀部");
    expect(res.ok).toBe(true);
    expect(res.changes.varTree.世界.势力声誉.血刀部).toBe(-5);
    expect(res.changes.varTree.世界.tension["血刀部 雪山派"]).toBe(25);
    expect(res.changes.char.money).toBe(500 - BRIBE_PRICE);
  });
  it("rep 不在区间/银两不足拒决零落账", () => {
    const st = base({ varTree: { 世界: { 势力声誉: { 血刀部: -5 } } }, char: { money: 10 } });
    expect(bribeWashFactionRep(st, "血刀部").ok).toBe(false);
    const st2 = base({ varTree: { 世界: { 势力声誉: { 血刀部: -60 } } } });
    expect(bribeWashFactionRep(st2, "血刀部").reason).toBe("not_hostile");
  });
});

describe("百衲换皮", () => {
  it("清追踪锁+挂双 buff+time+2+扣 60", () => {
    const st = base({ char: { money: 100, pursuitInnerRoom: "土地庙正殿·聚义堂" }, time: 50 });
    const res = disguiseResetPursuit(st);
    expect(res.ok).toBe(true);
    expect(res.changes.char.pursuitInnerRoom).toBeNull();
    expect(res.changes.char.money).toBe(100 - DISGUISE_PRICE);
    expect(res.changes.time).toBe(52);
    expect(res.changes.flags.some((f) => f.startsWith("buff_智谋+2"))).toBe(true);
    expect(res.changes.flags.some((f) => f.startsWith("buff_身法+1"))).toBe(true);
  });
  it("银两不足拒决", () => {
    expect(disguiseResetPursuit(base({ char: { money: 5 } })).reason).toBe("money_short");
  });
});
