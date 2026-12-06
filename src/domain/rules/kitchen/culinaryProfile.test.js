// culinaryProfile 行为回归：口味推导确定性、逐人判定、禁忌误触、旧档无字段不炸。
import { describe, expect, it } from "vitest";
import {
  deriveCulinaryProfile, deriveTaboos, dishTasteFacts, scoreDishForDiner,
  TABOO_PENALTY, FLAVOR_HIT_BONUS, TECH_HIT_BONUS,
} from "./culinaryProfile.js";

describe("deriveCulinaryProfile", () => {
  it("从 likes 文本确定性推导味型与技法偏好", () => {
    const npc = { name: "甲", likes: "喜食清淡药膳、雪山融水泡的苦荞茶；忌油腻荤腥与烈酒。" };
    const p = deriveCulinaryProfile(npc);
    expect(p.flavors).toContain("qingdan");
    expect(p.techs).toContain("炖");
    expect(p.taboos).toEqual(expect.arrayContaining(["荤腥", "酒"]));
    // 确定性：同一输入重复推导一致
    expect(deriveCulinaryProfile(npc)).toEqual(p);
  });

  it("僧人身份文本未写也兜底荤酒双忌", () => {
    const monk = { name: "僧", faction: "喇嘛庙", archetype: "monk", likes: "" };
    expect(deriveTaboos(monk)).toEqual(expect.arrayContaining(["荤腥", "酒"]));
  });

  it("俗家无提示则无忌口", () => {
    expect(deriveTaboos({ name: "俗", likes: "好酒好肉" })).toEqual([]);
  });

  it("空档案/旧档无字段不炸", () => {
    expect(deriveCulinaryProfile(null)).toMatchObject({ flavors: [], taboos: [] });
    expect(deriveCulinaryProfile({})).toMatchObject({ cravings: [] });
  });
});

describe("dishTasteFacts", () => {
  it("肉鱼材料判荤、辣材料判辣、酒醪糟判酒", () => {
    expect(dishTasteFacts({ materials: ["牦牛腱子肉", "贡措海盐"] }).meat).toBe(true);
    expect(dishTasteFacts({ materials: ["熊猫笋"] }).meat).toBe(false);
    expect(dishTasteFacts({ materials: ["二荆条辣椒"] }).spicy).toBe(true);
    expect(dishTasteFacts({ flavorId: "mala", materials: [] }).spicy).toBe(true);
    expect(dishTasteFacts({ materials: ["鱼定村醪糟"] }).alcohol).toBe(true);
    expect(dishTasteFacts({ materials: ["雪山雪莲瓣"] })).toMatchObject({ meat: false, spicy: false, alcohol: false });
  });

  it("产地前缀不误判：鱼定村野葱油/鸡枞菌是素，名录分区优先（Review 0001 锁）", () => {
    // 名录内素料带「鱼」地名/带「鸡」菌名——zone 优先不被字面误导
    expect(dishTasteFacts({ materials: ["鱼定村野葱油"] }).meat).toBe(false);
    expect(dishTasteFacts({ materials: ["鸡枞菌"] }).meat).toBe(false);
    // 真荤照判：名录内肉鱼与名录外散料（产地前缀剥离后兜底）
    expect(dishTasteFacts({ materials: ["雪山雪鸡肉"] }).meat).toBe(true);
    expect(dishTasteFacts({ materials: ["青衣江团鱼"] }).meat).toBe(true);
    expect(dishTasteFacts({ materials: ["鱼定村腊肉"] }).meat).toBe(true); // 名录外：剥前缀后「腊肉」中
  });

  it("蛋类属腥：鸡蛋/鸭蛋/皮蛋判荤，素席犯忌（Review 二轮锁）", () => {
    for (const egg of ["鸡蛋", "鸭蛋", "皮蛋"]) {
      expect(dishTasteFacts({ materials: [egg] }).meat).toBe(true);
    }
    const monk = deriveCulinaryProfile({ name: "僧", faction: "喇嘛庙" });
    expect(scoreDishForDiner({ score: 60, materials: ["鸡蛋"] }, monk).offended).toBe(true);
  });
});

describe("scoreDishForDiner 逐人判定", () => {
  const dish = { score: 60, techniqueId: "炖", flavorId: "qingdan", materials: ["熊猫笋"] };

  it("味型命中 +5、技法命中 +3", () => {
    const out = scoreDishForDiner(dish, { flavors: ["qingdan"], techs: ["炖"], taboos: [] });
    expect(out.score).toBe(60 + FLAVOR_HIT_BONUS + TECH_HIT_BONUS);
    expect(out.hits.length).toBe(2);
    expect(out.offended).toBe(false);
  });

  it("同桌不同口味：同一道菜两人判不同分", () => {
    const vegetarian = { flavors: [], techs: [], taboos: ["荤腥"] };
    const meatLover = { flavors: [], techs: [], taboos: [] };
    const meatDish = { score: 60, materials: ["牦牛腱子肉"] };
    const a = scoreDishForDiner(meatDish, vegetarian);
    const b = scoreDishForDiner(meatDish, meatLover);
    expect(a.offended).toBe(true);
    expect(a.score).toBe(60 - TABOO_PENALTY);
    expect(b.score).toBe(60);
    expect(b.offended).toBe(false);
  });

  it("素席禁荤：素材不犯忌，荤菜犯忌扣分", () => {
    const monk = deriveCulinaryProfile({ name: "僧", faction: "喇嘛庙" });
    const veg = scoreDishForDiner({ score: 55, materials: ["熊猫笋", "贡措海盐"] }, monk);
    const meat = scoreDishForDiner({ score: 55, materials: ["雪山雪鸡肉"] }, monk);
    expect(veg.offended).toBe(false);
    expect(meat.offended).toBe(true);
    expect(meat.violations.some((v) => v.includes("荤腥"))).toBe(true);
  });

  it("辣忌与酒忌分别独立判定", () => {
    const noSpicy = { flavors: [], techs: [], taboos: ["辣"] };
    const noWine = { flavors: [], techs: [], taboos: ["酒"] };
    const spicyDish = { score: 60, flavorId: "mala", materials: [] };
    const wineDish = { score: 60, materials: ["高粱酒"] };
    expect(scoreDishForDiner(spicyDish, noSpicy).offended).toBe(true);
    expect(scoreDishForDiner(spicyDish, noWine).offended).toBe(false);
    expect(scoreDishForDiner(wineDish, noWine).offended).toBe(true);
    expect(scoreDishForDiner(wineDish, noSpicy).offended).toBe(false);
  });

  it("旧档流水无口味字段只吃基础分不加扣", () => {
    const legacy = { score: 55 };
    const out = scoreDishForDiner(legacy, { flavors: ["qingdan"], techs: ["炖"], taboos: ["荤腥"] });
    expect(out.score).toBe(55);
    expect(out.hits).toEqual([]);
    expect(out.violations).toEqual([]);
  });

  it("分数不跌负", () => {
    const out = scoreDishForDiner({ score: 5, materials: ["牦牛腱子肉", "辣椒"] }, { flavors: [], techs: [], taboos: ["荤腥", "辣"] });
    expect(out.score).toBe(0);
  });
});
