import { describe, expect, it } from "vitest";

import { signCopyrightFromFact } from "./recipeCopyright.js";
import { parseRewardCode } from "../livingWorld/roadEvents.js";
import {
  COPYRIGHT_CONTRACT_CAP, ROYALTY_GRACE_DAYS, LICENSABLE_VENUES,
  readCopyrightLedger, canSignContract, signContract, settleCopyrightDaily,
  royaltyOf, hashSeed, copyrightRoyaltyRule,
} from "./recipeCopyright.js";

const cookLedger = {
  privateRecipes: [
    { name: "雾散见山", score: 86, fingerprint: "a" },
    { name: "雪落无声", score: 92, fingerprint: "b" },
    { name: "灶王爷翻锅", score: 81, fingerprint: "c" },
    { name: "回锅不见肉", score: 95, fingerprint: "d" },
  ],
};

describe("recipeCopyright 版权契约", () => {
  it("立约成功：谱中菜+真实酒楼，分红档随谱分", () => {
    const r = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 10 });
    expect(r.signed).toBe(true);
    expect(r.entry.royalty).toBe(royaltyOf(86));
    expect(r.entry.defaulted).toBe(false);
    expect(r.ledger.contracts).toHaveLength(1);
  });

  it("立约门槛：谱中无此菜/楼不可约/同菜重复约/同楼重复约", () => {
    expect(canSignContract(cookLedger, null, { recipe: "不存在的菜", venueKey: "锦官城·醉仙楼" }).ok).toBe(false);
    expect(canSignContract(cookLedger, null, { recipe: "雾散见山", venueKey: "月球·广寒宫" }).ok).toBe(false);
    const one = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 1 }).ledger;
    expect(canSignContract(cookLedger, one, { recipe: "雾散见山", venueKey: "雅江·青衣楼" }).reason).toBe("此菜已有约在身");
    expect(canSignContract(cookLedger, one, { recipe: "雪落无声", venueKey: "锦官城·醉仙楼" }).reason).toBe("此楼已有约");
  });

  it("上限 3 份：第四份立约被拒", () => {
    let ledger = null;
    const venues = Object.keys(LICENSABLE_VENUES);
    const recipes = ["雾散见山", "雪落无声", "灶王爷翻锅"];
    recipes.forEach((recipe, i) => {
      ledger = signContract(cookLedger, ledger, { recipe, venueKey: venues[i], day: 1 }).ledger;
    });
    expect(ledger.contracts).toHaveLength(COPYRIGHT_CONTRACT_CAP);
    expect(canSignContract(cookLedger, ledger, { recipe: "回锅不见肉", venueKey: venues[3] }).reason).toBe("契约已满三份");
  });

  it("日结分红确定性：同种子同日同结果，银两恒正", () => {
    const ledger = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 1 }).ledger;
    const a = settleCopyrightDaily(ledger, 5);
    const b = settleCopyrightDaily(ledger, 5);
    expect(a.silver).toBe(b.silver);
    expect(a.silver).toBe(royaltyOf(86));
    expect(a.silver).toBeGreaterThanOrEqual(0);
    expect(a.payments).toHaveLength(1);
  });

  it("日结幂等：当日结过再结返 null", () => {
    const ledger = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 1 }).ledger;
    const once = settleCopyrightDaily(ledger, 5);
    expect(settleCopyrightDaily(once.ledger, 5)).toBeNull();
  });

  it("立约当日不分红，次日才起息", () => {
    const ledger = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 3 }).ledger;
    const sameDay = settleCopyrightDaily(ledger, 3);
    expect(sameDay.silver).toBe(0);
  });

  it("倒闭赖账：磨合期内永不倒，扫 200 个种子日必出倒闭且倒闭后分文无有", () => {
    const ledger = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 1 }).ledger;
    // 磨合期内逐日扫描：无一倒闭
    for (let d = 2; d <= 1 + ROYALTY_GRACE_DAYS; d++) {
      const s = settleCopyrightDaily({ ...ledger, lastSettleDay: null }, d);
      expect(s.defaults).toHaveLength(0);
    }
    // 过磨合期后扫 200 日：至少一日倒闭（2%/日，200 日不出概率 ~1.8%，种子序列确定性钉死）
    let defaulted = null;
    for (let d = 2 + ROYALTY_GRACE_DAYS; d < 202 + ROYALTY_GRACE_DAYS && !defaulted; d++) {
      const s = settleCopyrightDaily({ ...ledger, lastSettleDay: null }, d);
      if (s.defaults.length) defaulted = s;
    }
    expect(defaulted, "200 日内必检出倒闭日（确定性种子序列）").toBeTruthy();
    const deadLedger = defaulted.ledger;
    expect(deadLedger.contracts[0].defaulted).toBe(true);
    // 倒闭后再结：无分红无支付，银两为零不为负
    const after = settleCopyrightDaily({ ...deadLedger, lastSettleDay: null }, 300 + ROYALTY_GRACE_DAYS);
    expect(after.silver).toBe(0);
    expect(after.payments).toHaveLength(0);
  });

  it("旧档无版权键不炸（零迁移）", () => {
    expect(readCopyrightLedger(undefined)).toEqual({ contracts: [], lastSettleDay: null });
    expect(readCopyrightLedger({ 世界: { 灶艺: { 版权: "脏数据" } } }).contracts).toEqual([]);
  });

  it("规则包装：deps 函数形状、幂等零写入、银两入账 Math.max(0) 不为负", () => {
    expect(typeof copyrightRoyaltyRule.deps).toBe("function");
    const ledger = signContract(cookLedger, null, { recipe: "雾散见山", venueKey: "锦官城·醉仙楼", day: 1 }).ledger;
    const state = { time: 5 * 24, varTree: { 世界: { 灶艺: { 版权: ledger } } }, char: { money: 10 } };
    const out = copyrightRoyaltyRule.run(state);
    expect(out).toBeTruthy();
    expect(out.logs[0].t).toBe("sys");
    const nextChar = out.changes.char(state.char);
    expect(nextChar.money).toBe(10 + royaltyOf(86));
    expect(nextChar.money).toBeGreaterThanOrEqual(0);
    // 结过之后同日复跑返 null（幂等）
    const settledState = { ...state, varTree: out.changes.varTree(state.varTree) };
    expect(copyrightRoyaltyRule.run(settledState)).toBeNull();
  });

  it("signCopyrightFromFact：打假胜诉自动立契确定性，无酒楼/约满零写入", () => {
    const varTree = { 世界: { 灶艺: { privateRecipes: cookLedger.privateRecipes } } };
    const a = signCopyrightFromFact(varTree, "锦官城", 10);
    expect(a.世界.灶艺.版权.contracts).toHaveLength(1);
    expect(a.世界.灶艺.版权.contracts[0].recipe).toBe("雾散见山");
    expect(a.世界.灶艺.版权.contracts[0].venueKey).toBe("锦官城·醉仙楼");
    // 同入再判同出（确定性）
    expect(signCopyrightFromFact(varTree, "锦官城", 10)).toEqual(a);
    // 无牌照酒楼的据点零写入
    expect(signCopyrightFromFact(varTree, "顶峰", 10)).toBe(varTree);
    // 约满三份零写入
    let full = varTree;
    for (const [i, recipe] of ["雾散见山", "雪落无声", "灶王爷翻锅"].entries()) {
      full = signCopyrightFromFact(full, ["锦官城", "天都镇", "雅江"][i], 10);
    }
    expect(signCopyrightFromFact(full, "鱼定村", 11).世界.灶艺.版权.contracts).toHaveLength(3);
  });

  it("奖励码 copyright 解析为 SIGN_COPYRIGHT 事实（带事发据点）", () => {
    const fact = parseRewardCode("copyright", { destNode: "锦官城" });
    expect(fact).toEqual({ op: "SIGN_COPYRIGHT", district: "锦官城" });
  });

  it("分红档边界：80/84→1、85/89→2、90/94→3、95/100→4（顶档可达，评分封顶 100）", () => {
    expect(royaltyOf(80)).toBe(1);
    expect(royaltyOf(84)).toBe(1);
    expect(royaltyOf(85)).toBe(2);
    expect(royaltyOf(89)).toBe(2);
    expect(royaltyOf(90)).toBe(3);
    expect(royaltyOf(94)).toBe(3);
    expect(royaltyOf(95)).toBe(4);
    expect(royaltyOf(100)).toBe(4);
  });

  it("同镇第二家酒楼兜底：醉仙楼有约时打假立约落锦官大车店", () => {
    let varTree = { 世界: { 灶艺: { privateRecipes: cookLedger.privateRecipes } } };
    // 先占醉仙楼
    varTree = signCopyrightFromFact(varTree, "锦官城", 10);
    expect(varTree.世界.灶艺.版权.contracts[0].venueKey).toBe("锦官城·醉仙楼");
    // 再次打假胜诉：应落同镇第二家而非卡死
    const again = signCopyrightFromFact(varTree, "锦官城", 11);
    expect(again.世界.灶艺.版权.contracts).toHaveLength(2);
    expect(again.世界.灶艺.版权.contracts[1].venueKey).toBe("锦官城·锦官大车店");
    expect(again.世界.灶艺.版权.contracts[1].recipe).toBe("雪落无声");
  });

  it("hashSeed 确定性且互异", () => {
    expect(hashSeed("a")).toBe(hashSeed("a"));
    expect(hashSeed("a")).not.toBe(hashSeed("b"));
  });
});

describe("复刻高分不抬版权日薪档（#920 Review）", () => {
  it("84 分登记的私房菜复刻打出 90 分：图鉴最好一回 90，签约仍按登记分 84 定档", async () => {
    const { signContract, signCopyrightFromFact, royaltyOf } = await import("./recipeCopyright.js");
    const { flavorCompendium } = await import("../../../store/culinaryCompendiumView.js");
    const recipe = { name: "雪夜一刀", techniqueId: "烤", flavorId: null, fingerprint: "烤|-|牦牛腱子肉", score: 84, bestScore: 90 };
    expect(royaltyOf(84)).toBeLessThan(royaltyOf(90));
    const signed = signContract({ privateRecipes: [recipe] }, null, { recipe: "雪夜一刀", venueKey: "锦官城·醉仙楼", day: 5 });
    expect(signed.entry.royalty).toBe(royaltyOf(84));
    const tree = signCopyrightFromFact({ 世界: { 灶艺: { privateRecipes: [recipe] } } }, "锦官城", 5);
    const contract = Object.values(tree.世界.灶艺).find((v) => v?.contracts)?.contracts[0];
    expect(contract.royalty).toBe(royaltyOf(84));
    const shown = flavorCompendium({ varTree: { 世界: { 灶艺: { privateRecipes: [recipe] } } } }).privateRecipes[0];
    expect(shown).toMatchObject({ score: 90, registeredScore: 84 });
  });
});
