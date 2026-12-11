// COOK-8B 四页签数据层回归锁：计数口径、曾得不降、旧档空档不崩、分母锁定、预览=实结一致。
import { describe, expect, it } from "vitest";
import {
  cookwareCompendium, flavorCompendium, ingredientCatalog, ingredientCompendium, networkCompendium, resonanceCompendium,
} from "./culinaryCompendiumView.js";
import { COOKWARE, FLAVORS, TECHNIQUE_IDS } from "../domain/rules/economy/cooking.js";

const mk = (patch = {}) => ({ time: 24 * 5, inv: [], flags: [], varTree: { 世界: { 灶艺: {} } }, ...patch });

describe("分母锁定（以名录实有为准，与设计稿数字核对）", () => {
  it("锅具 19（设计稿 18 + 灶前学艺的苏家老铜锅）/ 技法 27 / 味型 15", () => {
    expect(COOKWARE.length).toBe(19);
    expect(TECHNIQUE_IDS.length).toBe(27);
    expect(FLAVORS.length).toBe(15);
  });
  it("风物录分母=名录食材袋可装条目实有数（既有 70 + COOK-10 八域 100 + COOK-14 中原 50 = 220）", () => {
    expect(ingredientCatalog().length).toBe(220);
  });
});

describe("锅具谱", () => {
  it("灶房自带旧铁锅恒 owned，其余按持有/已见/锅旗", () => {
    const v = cookwareCompendium(mk());
    expect(v.total).toBe(19);
    expect(v.owned).toBe(1);
    expect(v.entries.find((e) => e.name === "溪边旧铁锅").owned).toBe(true);
    const v2 = cookwareCompendium(mk({ inv: [{ name: "孟记熟铁炒锅" }] }));
    expect(v2.owned).toBe(2);
    const v3 = cookwareCompendium(mk({ flags: ["cookware_found_taoguan"] })); // 锅旗按 COOKWARE id 落（cookwareFound 通道真实口径）
    expect(v3.entries.find((e) => e.name === "熊山陶炖罐").owned).toBe(true);
  });
  it("曾得口径：已见账有、背包空也算 owned", () => {
    const v = cookwareCompendium(mk({ varTree: { 世界: { 灶艺: { 风物录已见: ["贡措海鱼釜"] } } } }));
    expect(v.entries.find((e) => e.name === "贡措海鱼釜").owned).toBe(true);
  });
});

describe("风物录", () => {
  it("持有/已见计入 seen，吃掉卖掉后计数不降", () => {
    const before = ingredientCompendium(mk({ inv: [{ name: "雅江嫩豆腐" }] }));
    expect(before.seen).toBe(1);
    // 吃掉后：已见账留存
    const after = ingredientCompendium(mk({ inv: [], varTree: { 世界: { 灶艺: { 风物录已见: ["雅江嫩豆腐", "牛奶"] } } } }));
    expect(after.seen).toBe(2);
    expect(after.entries.find((e) => e.name === "雅江嫩豆腐").seen).toBe(true);
  });
  it("奇珍纪念册：名字/来历/哪天得的，按日排序", () => {
    const v = ingredientCompendium(mk({
      varTree: { 世界: { 灶艺: { 风物奇珍: { "狼王心★3": { day: 12, origin: "熊山口手刃独眼狼王", treasureId: "wolf", stars: 3 } } } } },
    }));
    expect(v.treasures.length).toBe(1);
    expect(v.treasures[0]).toMatchObject({ name: "狼王心★3", origin: "熊山口手刃独眼狼王", day: 12, stars: 3 });
  });
  it("产地标注入条目（有据才注）", () => {
    const v = ingredientCompendium(mk());
    expect(v.entries.find((e) => e.name === "雅江嫩豆腐")?.origin).toBe("雅江");
    expect(v.entries.every((e) => e.origin === null || typeof e.origin === "string")).toBe(true);
  });
});

describe("百味谱", () => {
  it("空账全未解锁、计数 0/27 0/15 0", () => {
    const v = flavorCompendium(mk());
    expect(v.techniques.length).toBe(27);
    expect(v.flavors.length).toBe(15);
    expect(v.counts).toMatchObject({ techniqueTotal: 27, flavorTotal: 15, privateRecipes: 0 });
  });
  it("灶艺账有技法/味型/私房菜逐条列出", () => {
    const v = flavorCompendium(mk({
      varTree: { 世界: { 灶艺: { techs: ["炖", "炒"], techUses: { 炖: 3 }, flavors: ["xianxiang"], flavorUses: { xianxiang: 2 }, privateRecipes: [{ name: "试炼菜", techniqueId: "炖", flavorId: null, score: 88 }] } } },
    }));
    expect(v.techniques.find((t) => t.id === "炖")).toMatchObject({ unlocked: true, uses: 3 });
    expect(v.counts.techniques).toBeGreaterThanOrEqual(9);
    expect(v.techniques.find((t) => t.id === "炒").unlocked).toBe(true);
    expect(v.flavors.find((f) => f.id === "xianxiang")).toMatchObject({ unlocked: true, uses: 2 });
    expect(v.privateRecipes).toEqual([{ name: "试炼菜", techniqueId: "炖", flavorId: null, score: 88, registeredScore: 88 }]); // score 为「最好一回」（bestScore 回落登记分），registeredScore 为登记分
    expect(v.counts.techniques).toBe(9); // 九门基础技法开局即会，加练成计入
  });
});

describe("食客与分号志 + 共鸣页", () => {
  it("旧档空账零炸：全空数组", () => {
    const v = networkCompendium(mk({ varTree: {} }));
    expect(v.regulars).toEqual([]);
    expect(v.shops).toEqual([]);
    expect(v.apprentices).toEqual([]);
    expect(v.pantry).toBe(0);
  });
  it("踢馆常客与分号逐条列出", () => {
    const v = networkCompendium(mk({
      varTree: { 世界: {
        灶艺: { 踢馆: { chef_a: { won: true, score: 71, day: 9 } } },
        食业: { shops: { jinguan: { managerId: "npc_x", dishes: ["红烧肉"], till: 33 } }, apprentices: { npc_y: { 厨艺: 61, 掌柜: 55, 胆气: 20 } }, pantry: 40 },
      } },
    }));
    expect(v.regulars).toEqual([{ key: "chef_a", name: "chef_a", score: 71, day: 9 }]);
    expect(v.shops[0]).toMatchObject({ key: "jinguan", district: "锦官城", room: "醉仙楼", managerId: "npc_x", till: 33 });
    expect(v.apprentices[0]).toMatchObject({ npcId: "npc_y", graduated: true });
  });
  it("共鸣页：逐地 complete/resonant/missing 结构", () => {
    const v = resonanceCompendium(mk({ inv: [{ name: "竹编蒸笼（三层）" }, { name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }] }));
    const yj = v.find((r) => r.district === "雅江");
    expect(yj.complete).toBe(true);
    expect(yj.resonant).toBe(false); // 未落旗前 complete 但非 resonant
    const all = resonanceCompendium(mk());
    expect(all.every((r) => !r.complete && !r.resonant && r.missing.length > 0)).toBe(true);
  });
});

describe("旧档空档不崩", () => {
  it("varTree 全空/缺灶艺：四页签全兜底", () => {
    const empty = mk({ varTree: undefined });
    expect(() => cookwareCompendium(empty)).not.toThrow();
    expect(() => ingredientCompendium(empty)).not.toThrow();
    expect(() => flavorCompendium(empty)).not.toThrow();
    expect(() => networkCompendium(empty)).not.toThrow();
    expect(ingredientCompendium(empty).seen).toBe(0);
  });
});
