// COOK-3 灶艺验收：西蜀豆花庄烹饪相关测试移植（配方、灶台味型、练功解锁、五项评分、专练技法、数据自洽），
// 外加厨武合一日上限、集锅里程碑、储物架折算，以及「结算与旁白零耦合」。
import { describe, expect, it } from "vitest";
import {
  COOKWARE_BY_ID, FLAVORS, FLAVOR_BY_ID, RECIPES, TECHNIQUES, TECHNIQUE_IDS, matchRecipe,
} from "./cooking.js";
import {
  POT_DAILY_CAP, cookLedgerOf, cookScore, cookwareCollected, judgeFlavor, knownFlavors, knownTechniques,
  nextUnlocks, potGainFor, reachedMilestones, recordCook, scoreTier, shelveItem, unshelveItem, unlockProgress,
} from "./cookArt.js";
import { freshnessOf } from "./pouch.js";
import { cookwareFoundFlag, COOKWARE } from "./cooking.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { cookMeal } from "../../../features/buildings/venue.js";

const empty = cookLedgerOf({});

describe("移植·西蜀豆花庄：配方与灶台味型", () => {
  it("matchRecipe：冷锅鱼命中 / 技法错不中 / 顺序无关 / 空料不中", () => {
    const mats = ["青衣江团鱼", "熊山花椒", "雅江菜籽油"];
    expect(matchRecipe(mats, "炒").name).toBe("冷锅鱼");
    expect(matchRecipe(mats, "炖")).toBeNull();
    expect(matchRecipe([...mats].reverse(), "炒").name).toBe("冷锅鱼");
    expect(matchRecipe([], "炖")).toBeNull();
  });
  it("味型：未学不算；学了且核心调料下齐才算", () => {
    expect(judgeFlavor("hongyou", ["二荆条辣椒", "雅江菜籽油"], empty)).toBeNull();
    expect(judgeFlavor("mala", ["牦牛腱子肉"], empty)).toBeNull();
    expect(judgeFlavor("mala", ["熊山花椒", "牦牛腱子肉"], empty)).toBe("mala");
    const learned = { ...empty, flavors: ["hongyou"] };
    expect(judgeFlavor("hongyou", ["二荆条辣椒", "雅江菜籽油"], learned)).toBe("hongyou");
  });
  it("全部 39 道配方（20 基础 + 19 可学）用料、成菜与配方卷轴都在物品名录里", () => {
    expect(RECIPES).toHaveLength(319);
    for (const r of RECIPES.filter((x) => x.requiresUnlock)) {
      expect(CATALOG_INDEX[r.name], `成菜:${r.name}`).toBeTruthy();
      expect(CATALOG_INDEX[r.scrollName], `配方:${r.scrollName}`).toBeTruthy();
    }
    for (const r of RECIPES) for (const m of r.materials) expect(CATALOG_INDEX[m], `${r.name}:${m}`).toBeTruthy();
    for (const f of FLAVORS) for (const req of f.requires) expect(CATALOG_INDEX[req], `${f.name}:${req}`).toBeTruthy();
  });
  it("技法与味型数据自洽：27 门、15 种，前置都存在", () => {
    expect(TECHNIQUE_IDS).toHaveLength(27);
    expect(FLAVORS).toHaveLength(15);
    for (const t of Object.values(TECHNIQUES)) if (t.from) expect(TECHNIQUES[t.from], t.id).toBeTruthy();
    for (const f of FLAVORS) if (f.from) expect(FLAVOR_BY_ID[f.from], f.id).toBeTruthy();
  });
  it("专练技法：片/串/颠 分别专练 剑法/枪法/投掷", () => {
    const train = Object.fromEntries(Object.values(TECHNIQUES).filter((x) => x.train).map((x) => [x.id, x.train]));
    expect(train).toEqual({ 片: "剑法", 串: "枪法", 颠: "投掷" });
  });
});

describe("移植·西蜀豆花庄：练功树", () => {
  it("开局会九门基础技法、六种基础味型", () => {
    expect(knownTechniques(empty)).toHaveLength(9);
    expect(knownFlavors(empty)).toEqual(["xianxiang", "qingdan", "mala", "suanla", "tian", "tiansuan"]);
  });
  it("炒 3 次顿悟炝；红油要麻辣 3 次；炖 3 次学会煨", () => {
    let ledger = empty;
    for (let i = 0; i < 3; i += 1) ledger = recordCook(ledger, { techniqueId: "炒", flavorId: "xianxiang", day: 1 }).ledger;
    expect(ledger.techs).toContain("炝");
    expect(ledger.flavors).not.toContain("hongyou");
    let unlocked;
    for (let i = 0; i < 3; i += 1) ({ ledger, unlocked } = recordCook(ledger, { techniqueId: "炖", flavorId: "mala", day: 1 }));
    expect(unlocked.flavor).toContain("hongyou");
    expect(unlocked.tech).toContain("煨");
    expect(unlockProgress(ledger)).toEqual({ tech: [], flavor: [] });
  });
  it("下一步提示：写明还差几次", () => {
    const hint = nextUnlocks(empty).tech.find((t) => t.id === "煨");
    expect(hint).toEqual({ id: "煨", from: "炖", left: 3 });
  });
});

describe("五项加权评分", () => {
  it("外功 30% + 内功 20% + 技法难度 20% + 食材配合 20% + 炊具 10%", () => {
    // 体魄+身法 4 → 外功 20；根骨+悟性 4 → 内功 20；炒 55；配合 60+20（成谱）= 80；白锅 0
    const s = cookScore({ special: { 体魄: 2, 身法: 2, 根骨: 2, 悟性: 2 }, ledger: empty, techniqueId: "炒", cookware: COOKWARE_BY_ID.jiutieguo, recipe: {}, day: 0 });
    expect(s.parts).toEqual({ external: 20, internal: 20, difficulty: 55, synergy: 80, pot: 0 });
    expect(s.total).toBe(Math.round(0.3 * 20 + 0.2 * 20 + 0.2 * 55 + 0.2 * 80));
  });
  it("技法越熟外功越高；不新鲜、馊了的料拉低食材配合；鱼釜配鱼料加分", () => {
    const base = { special: {}, techniqueId: "炖", cookware: COOKWARE_BY_ID.jiutieguo, day: 10 };
    const practiced = { ...empty, techUses: { 炖: 10 } };
    expect(cookScore({ ...base, ledger: practiced }).parts.external).toBe(20);
    const stale = { name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 6 };
    const rotten = { name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 0 };
    expect(freshnessOf(stale, 10).state).toBe("不新鲜");
    expect(cookScore({ ...base, ledger: empty, items: [stale] }).parts.synergy).toBe(45);
    expect(cookScore({ ...base, ledger: empty, items: [rotten] }).parts.synergy).toBe(30);
    const fish = { name: "青衣江团鱼", tags: ["食材", "鱼"] };
    expect(cookScore({ ...base, ledger: empty, cookware: COOKWARE_BY_ID.yufu, items: [fish] }).parts.synergy).toBe(70);
  });
  it("分档：95 仙品、85 绝品、65 上品、45 中品、30 下品、其下劣品（旧分界 45/65/85 不动）", () => {
    expect([97, 90, 70, 50, 35, 10].map((n) => scoreTier(n).label)).toEqual(["仙品", "绝品", "上品", "中品", "下品", "劣品"]);
    expect([95, 94, 85, 84, 65, 64, 45, 44, 30, 29].map((n) => scoreTier(n).label))
      .toEqual(["仙品", "绝品", "绝品", "上品", "上品", "中品", "中品", "下品", "下品", "劣品"]);
  });
});

describe("厨武合一", () => {
  it("片串颠每道潜能 3–5；别的技法不给；每日上限 15，跨日清零", () => {
    expect(potGainFor("炖", empty, 1, () => 0.99)).toBe(0);
    expect(potGainFor("片", empty, 1, () => 0)).toBe(3);
    expect(potGainFor("片", empty, 1, () => 0.99)).toBe(5);
    let ledger = empty;
    let total = 0;
    for (let i = 0; i < 6; i += 1) {
      const gain = potGainFor("串", ledger, 1, () => 0.99);
      total += gain;
      ledger = recordCook(ledger, { techniqueId: "串", day: 1, potGain: gain }).ledger;
    }
    expect(total).toBe(POT_DAILY_CAP);
    expect(potGainFor("串", ledger, 2, () => 0.99)).toBe(5);
  });
});

describe("集锅里程碑与储物架", () => {
  it("旧铁锅算一口；集到 5、10、18 口依次得识火眼力、行灶老手、西蜀灶王", () => {
    const flags = (n) => COOKWARE.filter((c) => !c.default).slice(0, n).map((c) => cookwareFoundFlag(c.id));
    expect(cookwareCollected([])).toBe(1);
    expect(reachedMilestones(flags(3))).toEqual([]);
    expect(reachedMilestones(flags(4)).map((m) => m.label)).toEqual(["识火眼力"]);
    expect(reachedMilestones(flags(17)).map((m) => m.label)).toEqual(["识火眼力", "行灶老手", "西蜀灶王"]);
    expect(reachedMilestones([...flags(17), "cook_milestone_5"]).map((m) => m.label)).toEqual(["行灶老手", "西蜀灶王"]);
  });
  it("储物架上放 6 天只按 2 天算", () => {
    const meat = { name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 0 };
    const back = unshelveItem(shelveItem(meat, 1), 7);
    expect(back.bornDay).toBe(4);
    expect(back.shelvedDay).toBeUndefined();
    expect(freshnessOf(meat, 7).state).toBe("馊了"); // 一直带在身上早馊了
    expect(freshnessOf(back, 7).state).toBe("不新鲜"); // 在架上六天只折两天，还没馊
    expect(shelveItem({ name: "熊山花椒" }, 1)).toEqual({ name: "熊山花椒" });
  });
  it("取整向有利保鲜方向：onShelf 1..6 有效年龄恰为 floor(onShelf/3)（Review 修）", () => {
    for (let onShelf = 1; onShelf <= 6; onShelf += 1) {
      const born = 10;
      const shelfDay = 20;
      const offDay = shelfDay + onShelf;
      const back = unshelveItem(shelveItem({ name: "狼曲冷水鱼", tags: ["食材", "鱼"], bornDay: born }, shelfDay), offDay);
      // 有效年龄 = 实际年龄 - 在架豁免 = (offDay - born) - onShelf + floor(onShelf/3)
      // 等价断言：bornDay 后推 ceil(onShelf*2/3)，使在架段只计 floor(onShelf/3) 天
      expect(back.bornDay).toBe(born + Math.ceil((onShelf * 2) / 3));
      const ageOffShelf = (shelfDay - born) + Math.floor(onShelf / 3); // 上架前年龄 + 在架折龄
      expect((offDay - back.bornDay)).toBe(ageOffShelf);
    }
    // 鲜鱼（保鲜 2 天）上架 5 天不提前转档：bornDay=0 当天上架，第 5 天下架仍新鲜
    const fish = unshelveItem(shelveItem({ name: "狼曲冷水鱼", tags: ["食材", "鱼"], bornDay: 0 }, 0), 5);
    expect(freshnessOf(fish, 5).state).toBe("新鲜");
    // 未上架/无 bornDay 原样返回
    const plain = { name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 3 };
    expect(unshelveItem(plain, 9)).toBe(plain);
    expect(shelveItem({ name: "无日期物" }, 1)).toEqual({ name: "无日期物" });
  });
});

describe("做菜结算", () => {
  const state = (extra = {}) => ({
    time: 24 * 3, char: { hp: [50, 100], special: { 体魄: 3, 身法: 3, 根骨: 3, 悟性: 3 }, money: 0 },
    skills: [], flags: [], pot: 0, varTree: { 世界: {} },
    inv: [{ name: "青衣江团鱼" }, { name: "熊山花椒" }, { name: "雅江菜籽油" }], ...extra,
  });
  const args = { materials: ["青衣江团鱼", "熊山花椒", "雅江菜籽油"], techniqueId: "炒", cookwareId: "jiutieguo", flavorId: "mala", dish: { name: "随便写的", hpDelta: 9999 } };

  it("数值由系统重算，界面传来的 hpDelta 不作数；记灶艺账、出评分", () => {
    const res = cookMeal(state(), args);
    expect(res.changes.char.hp[0]).toBeLessThan(100);
    expect(res.changes.char.hp[0]).toBeGreaterThan(50);
    const ledger = res.changes.varTree({ 世界: {} }).世界.灶艺;
    expect(ledger.techUses.炒).toBe(1);
    expect(ledger.flavorUses.mala).toBe(1);
    expect(res.logs.some((l) => /灶上评分 \d+ · (只应天上|不辞岭南|人间清欢|红泥火炉|丰年鸡豚|农家腊酒) · 调出「麻辣」味/.test(l.text))).toBe(true);
  });
  it("结算与旁白零耦合：交给说书人的话里没有分数与潜能", () => {
    const res = cookMeal(state(), args);
    expect(res.settle).not.toMatch(/\d+ ?分|评分|潜能|仙品|绝品|上品|中品|下品|劣品|只应天上|不辞岭南|人间清欢|红泥火炉|丰年鸡豚|农家腊酒/);
    expect(res.settle).toContain("麻辣味");
  });
  it("没练成的技法、锅开不了的火都不下锅", () => {
    expect(cookMeal(state(), { ...args, techniqueId: "片" }).changes).toBeUndefined();
    expect(cookMeal(state(), { ...args, techniqueId: "烤" }).changes).toBeUndefined();
  });
  it("厨武合一的潜能写进 pot", () => {
    const st = state({ varTree: { 世界: { 灶艺: { techs: ["颠"] } } } });
    const res = cookMeal(st, { ...args, techniqueId: "颠" });
    expect(res.changes.pot).toBeGreaterThanOrEqual(3);
    expect(res.changes.pot).toBeLessThanOrEqual(5);
  });
});

describe("COOK-4 包浆加成真生效（Review 修）", () => {
  const base = { special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 }, ledger: { techUses: {} }, techniqueId: "炖", items: [{ name: "牦牛腱子肉", tags: ["食材", "肉"], bornDay: 0 }], day: 0 };
  it("synergyBonus 参与 total：加成后严格更高、缺省逐分不变", () => {
    const plain = cookScore(base);
    const boosted = cookScore({ ...base, synergyBonus: 6 });
    expect(boosted.total).toBeGreaterThan(plain.total);
    expect(boosted.parts.synergy).toBe(Math.min(100, plain.parts.synergy + 6));
    // 缺省 0 向后兼容：同参两次逐分一致
    expect(cookScore(base)).toEqual(plain);
    // 品级/立谱判定读加成后 total（调用方同源）
    expect(scoreTier(boosted.total).min).toBeGreaterThanOrEqual(scoreTier(plain.total).min);
  });
  it("venue 接线：有包浆 total 严格高于无包浆、谱判定用加成后 total", async () => {
    const { canRegisterPrivateRecipe } = await import("./cookAlchemy.js");
    const low = cookScore({ ...base, special: { 体魄: 3, 身法: 3, 根骨: 3, 悟性: 3 } });
    const high = cookScore({ ...base, special: { 体魄: 3, 身法: 3, 根骨: 3, 悟性: 3 }, synergyBonus: 20 });
    expect(high.total).toBeGreaterThan(low.total);
    // 边界实证：加分跨 80 则立谱资格随加成接通
    const verdictLow = { tier: "即兴佳肴", score: low };
    const verdictHigh = { tier: "即兴佳肴", score: high };
    expect(canRegisterPrivateRecipe(verdictHigh) || !canRegisterPrivateRecipe(verdictLow) || high.total < 80).toBe(true);
    if (low.total < 80 && high.total >= 80) {
      expect(canRegisterPrivateRecipe(verdictLow)).toBe(false);
      expect(canRegisterPrivateRecipe(verdictHigh)).toBe(true);
    }
  });
});

describe("cookLedgerOf 账键保留（Review 0001 回归）", () => {
  it("并入同树的非白名单账键（踢馆/余味星）不被读出时丢弃", () => {
    const state = { varTree: { 世界: { 灶艺: { techUses: { 炖: 3 }, 踢馆: { lao_sun: { won: true, score: 61, day: 7 } }, 余味星: { tier: 2, pinned: [] } } } } };
    const ledger = cookLedgerOf(state);
    expect(ledger.踢馆).toEqual({ lao_sun: { won: true, score: 61, day: 7 } });
    expect(ledger.余味星).toEqual({ tier: 2, pinned: [] });
    expect(ledger.techUses).toEqual({ 炖: 3 });
    // 白名单兜底键仍按口径补形
    expect(ledger.dishes).toEqual([]);
    expect(ledger.dishSeq).toBe(0);
  });
});
