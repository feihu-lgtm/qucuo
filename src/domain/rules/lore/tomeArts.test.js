// L1-b 行为级回归：绝学按资格重算（卷失招散）、抄录事实 ai:false、双栖鼎一物双通道与池扫描。
import { describe, it, expect } from "vitest";
import {
  TOME_ART_MOVES, canStudyTome, tomeArtMovesOf, tomeCookSynergyBonus, tomeMealHpMul, tomeCopyFactOf,
} from "./tomeArts.js";
import { SCROLL_IDS, SCROLL_ITEM_NAMES, transferScroll, INITIAL_HOLDERS } from "./heavenlyTome.js";

const scrollItem = (scroll) => ({ name: SCROLL_ITEM_NAMES[scroll], scrollId: scroll });
const baseState = (over = {}) => ({ inv: [], varTree: { 世界: {} }, char: { moveset: [] }, skills: [], ...over });

describe("研读资格：持卷实物或真实抄录事实两路闸门", () => {
  it("无卷无抄录→不可研读", () => {
    for (const s of SCROLL_IDS) expect(canStudyTome(baseState(), s)).toBe(false);
  });
  it("持卷实物→可研读；卷转走后且无抄录→资格消失", () => {
    const st = baseState({ inv: [scrollItem("shu")] });
    expect(canStudyTome(st, "shu")).toBe(true);
    // 卷赠与他人（账本转手）+背包实物消失
    const st2 = baseState({ inv: [] });
    expect(canStudyTome(st2, "shu")).toBe(false);
  });
  it("有抄录事实→无卷也可研读", () => {
    const st = baseState({ varTree: { 世界: { 天烹录抄录: { dian: { from: "巫婆婆", day: 3 } } } } });
    expect(canStudyTome(st, "dian")).toBe(true);
    expect(canStudyTome(st, "shu")).toBe(false);
  });
  it("非法卷名一律 false", () => {
    expect(canStudyTome(baseState({ inv: [scrollItem("shu")] }), "xyz")).toBe(false);
  });
});

describe("绝学入槽：字段全部走 resolveTurn 真实消费通道，资格失则招散", () => {
  it("三招无 learnedFromMaster/weaponKinds/critBonus/counterBurn 等空转字段", () => {
    for (const mv of Object.values(TOME_ART_MOVES)) {
      expect(mv.learnedFromMaster).toBeUndefined();
      expect(mv.weaponKinds).toBeUndefined();
      expect(mv.critBonus).toBeUndefined();
      expect(mv.counterBurn).toBeUndefined();
      expect(mv.immuneControl).toBeUndefined();
    }
  });
  it("庖丁游刃诀：ignoreDefense+forceFirst 为引擎实消费字段", () => {
    expect(TOME_ART_MOVES.shu.ignoreDefense).toBe(true);
    expect(TOME_ART_MOVES.shu.forceFirst).toBe(true);
  });
  it("百草拈花经：applyStatus 为 rollStatusApply 对象格式", () => {
    expect(TOME_ART_MOVES.dian.applyStatus).toEqual({ name: "麻穴", chance: 0.7 });
  });
  it("持卷→绝学在列；失卷无抄录→绝学散；有抄录→保留", () => {
    const held = baseState({ inv: [scrollItem("zang")] });
    expect(tomeArtMovesOf(held).map((m) => m.id)).toContain("tome_art_xueding");
    const lost = baseState();
    expect(tomeArtMovesOf(lost).map((m) => m.id)).not.toContain("tome_art_xueding");
    const copied = baseState({ varTree: { 世界: { 天烹录抄录: { zang: { from: "药堂师父", day: 1 } } } } });
    expect(tomeArtMovesOf(copied).map((m) => m.id)).toContain("tome_art_xueding");
  });
  it("derivedMovesetRule 实战：抄录事实驱动招式槽重算", async () => {
    const { derivedMovesetRule } = await import("../skills/rules.js");
    const none = derivedMovesetRule.run(baseState({ char: { moveset: [] } }));
    expect((none?.changes?.char?.moveset || []).some?.((m) => m.tomeArt)).toBeFalsy();
    const st = baseState({ char: { moveset: [] }, varTree: { 世界: { 天烹录抄录: { shu: { from: "苏酥", day: 2 } } } } });
    const r = derivedMovesetRule.run(st);
    const moveset = typeof r.changes.char === "function" ? r.changes.char(st.char).moveset : r.changes.char.moveset;
    expect(moveset.some((m) => m.id === "tome_art_paoding")).toBe(true);
  });
});

describe("研读效果：蜀卷评分加成/藏卷回血翻倍数值锁", () => {
  it("tomeCookSynergyBonus：研读蜀卷 +15，否则 0", () => {
    expect(tomeCookSynergyBonus(baseState({ inv: [scrollItem("shu")] }))).toBe(15);
    expect(tomeCookSynergyBonus(baseState())).toBe(0);
  });
  it("tomeMealHpMul：研读藏卷+炖烤焖×2，其他技法×1，无卷×1", () => {
    const st = baseState({ inv: [scrollItem("zang")] });
    for (const t of ["炖", "烤", "焖"]) expect(tomeMealHpMul(st, t)).toBe(2);
    expect(tomeMealHpMul(st, "爆")).toBe(1);
    expect(tomeMealHpMul(baseState(), "炖")).toBe(1);
  });
});

describe("抄录事实账本：ai:false 铁律", () => {
  it("fields.js 已登记 ai:false，MVU 写该路径被拒", async () => {
    const { applyMvuCommands } = await import("../prompt/mvu.js");
    const { initialVarTree } = await import("../prompt/mvu.js");
    const tree = initialVarTree();
    const { tree: after, applied } = applyMvuCommands(tree, [
      { op: "set", path: "世界.天烹录抄录.shu", value: { from: "x" } },
    ]);
    expect(applied.length).toBe(0);
    expect(after?.世界?.天烹录抄录?.shu).toBeUndefined();
  });
});

describe("双栖神兵：同名同物双通道 + 池扫描", () => {
  const NAMES = ["三星堆仿青铜鼎", "琼隆古墟金银错鼎"];
  it("名录恰此两件为 weapon 且带双栖/三锁旗，锅具谱同名同物", async () => {
    const { getContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    const { COOKWARE } = await import("../economy/cooking.js");
    expect(COOKWARE.length).toBe(18);
    for (const nm of NAMES) {
      const w = getContent("item", nm);
      expect(w?.category).toBe("weapon");
      expect(w?.dualWeapon).toBe(true);
      expect(w?.noRandomDrop).toBe(true);
      expect(w?.noShop).toBe(true);
      expect(w?.noGift).toBe(true);
      const pot = COOKWARE.find((c) => c.name === nm);
      expect(pot, nm).toBeTruthy();
      expect(pot.dualWeapon).toBe(true);
    }
  });
  it("装备通道：入包后可作 weapon 装备且 equipAtk 生效", async () => {
    const { makeItem } = await import("../economy/equipment.js");
    const { getContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    const spec = getContent("item", NAMES[0]);
    const it0 = makeItem({ name: NAMES[0], category: spec.category, quality: spec.quality, atkMul: spec.atkMul });
    expect(it0.category).toBe("weapon");
    const inv = [{ ...it0, equipped: true }];
    const { getEquipped } = await import("../economy/equipment.js");
    expect(getEquipped(inv, "weapon").length).toBe(1);
  });
  it("烹饪通道：cookMeal 按名解析为锅具谱条目", async () => {
    const { COOKWARE_BY_ID, COOKWARE } = await import("../economy/cooking.js");
    const pot = COOKWARE.find((c) => c.name === NAMES[0]);
    expect(Object.values(COOKWARE_BY_ID).some((c) => c.name === NAMES[0])).toBe(true);
    expect(pot.hpBonus || pot.qualityUp || pot.traits?.length).toBeTruthy();
  });
  it("池扫描：商店货架/战斗掉落多 seed 永不出现两鼎", async () => {
    const { QUCUO_SHOPS, rollShopStock, buildShopInventory } = await import("../../data/shops/qucuoShops.js");
    const collectNames = (v, acc) => {
      if (typeof v === "string") acc.push(v);
      else if (Array.isArray(v)) v.forEach((e) => collectNames(e, acc));
      else if (v && typeof v === "object") {
        if (typeof v.name === "string") acc.push(v.name);
        for (const val of Object.values(v)) collectNames(val, acc);
      }
    };
    let scanned = 0;
    for (const key of Object.keys(QUCUO_SHOPS)) {
      for (const day of [0, 5, 19, 37]) {
        const got = [];
        collectNames(rollShopStock(key, day), got);
        for (const nm of got) { expect(NAMES.includes(nm)).toBe(false); scanned += 1; }
      }
      const got2 = [];
      collectNames(buildShopInventory(key), got2);
      for (const nm of got2) { expect(NAMES.includes(nm)).toBe(false); scanned += 1; }
    }
    expect(scanned).toBeGreaterThan(50);
    const { rollBattleLoot } = await import("../npc/npcGeneration.js");
    const { setSeed } = await import("../../../utils/rng.js");
    for (let seed = 1; seed <= 20; seed++) {
      setSeed(seed);
      const loot = rollBattleLoot({ id: "n1", name: "过客", carriedItems: [{ name: "青稞酒" }] });
      const flat = [loot?.droppedItem, ...(loot?.guaranteedLoot || [])].filter(Boolean);
      expect(flat.some((it) => NAMES.includes(it?.name))).toBe(false);
    }
  });
  it("原获取路径仍在：归墟青铜宫/琼隆古墟地宫 guaranteedLoot 含两鼎（文本扫描不越插件边界）", async () => {
    const { readFileSync, readdirSync } = await import("fs");
    const { join } = await import("path");
    const dir = "src/plugins/dungeon/data";
    const texts = readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(dir, f), "utf8")).join("|");
    expect(texts).toContain("三星堆仿青铜鼎"); // 归墟青铜宫副本 guaranteedLoot 原有路径
    // 琼隆古墟金银错鼎全仓尚无获取路径（设计稿为琼隆古墟掘藏）——如实记缺，留 L1-c/d 补落地，不造
    expect(texts.includes("琼隆古墟金银错鼎")).toBe(false);
  });
});

describe("venue 实战接线：藏卷炖菜回血翻倍真生效（Review 回归）", () => {
  it("cookMeal 炖：研读藏卷 hpDelta 翻倍，无卷不变", async () => {
    const { cookMeal } = await import("../../../features/buildings/venue.js");
    const mk = (over = {}) => ({
      inv: [], skills: [], flags: [], day: 2, time: { totalHours: 48 },
      char: { money: 100, moveset: [], special: { 体魄: 5 }, hp: [50, 100] },
      varTree: { 世界: {} }, ...over,
    });
    const args = { dish: { name: null }, materials: ["牦牛腱子肉"], techniqueId: "炖", cookwareId: "jiutieguo", buildingName: "灶房" };
    const plain = cookMeal(mk(), args);
    const plainDelta = plain.changes?.char?.hp ? plain.changes.char.hp[0] - 50 : 0;
    const studied = mk({ inv: [{ name: "《天烹录·藏卷》", scrollId: "zang" }] });
    const r = cookMeal(studied, args);
    const studiedDelta = r.changes?.char?.hp ? r.changes.char.hp[0] - 50 : 0;
    expect(plainDelta).toBeGreaterThan(0);
    expect(studiedDelta).toBeGreaterThan(plainDelta); // 翻倍后严格更高
    expect(studiedDelta).toBe(Math.min(50, plainDelta * 2)); // 不超上限
    // 非锁元技法不翻倍
    const stir = cookMeal(studied, { ...args, techniqueId: "爆", materials: ["牦牛腱子肉"] });
    const stirPlain = cookMeal(mk(), { ...args, techniqueId: "爆", materials: ["牦牛腱子肉"] });
    if (stir.changes?.char?.hp && stirPlain.changes?.char?.hp) {
      expect(stir.changes.char.hp[0]).toBe(stirPlain.changes.char.hp[0]);
    }
  });
});
