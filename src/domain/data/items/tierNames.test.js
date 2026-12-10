// 六档品阶四字显示名与流光四个数：名字齐全且四字、归类正确、菜品六档分界、流光校验与散列兜底。
import { describe, expect, it } from "vitest";
import {
  DISH_TIERS, TIER_NAMES, dishTierName, dishTierOf, dishTierOfScore, itemTier, itemTierKind, tierNameOf, tierOfLevel, tierOfQuality,
} from "./tierNames.js";
import { GLOW_RANGE, glowFromSeed, glowOf, normalizeGlow, parseGlowMark } from "./tierGlow.js";

describe("档位名", () => {
  it("八套都是六档、每档四字、套内不重名", () => {
    for (const [kind, list] of Object.entries(TIER_NAMES)) {
      expect(list, kind).toHaveLength(6);
      for (const name of list) expect([...name], `${kind}:${name}`).toHaveLength(4);
      expect(new Set(list).size, kind).toBe(6);
    }
    expect(tierNameOf("person", 5)).toBe("九天鹏举");
    expect(tierNameOf("weapon", 0)).toBe("铅刀一割");
    expect(tierNameOf("不存在", 9)).toBe("锡尔介圭"); // 认不出的门类按杂物、越界按第六档
  });
  it("品阶字、人物等级换档位", () => {
    expect(["白", "绿", "蓝", "紫", "橙", "红", "", null].map(tierOfQuality)).toEqual([0, 1, 2, 3, 4, 5, 0, 0]);
    expect([0, 3, 5, 9, -1, undefined].map(tierOfLevel)).toEqual([0, 3, 5, 5, 0, 0]);
  });
  it("物品归类：兵器、甲衣饰物、丹药、食材、武学、杂物", () => {
    expect(itemTierKind({ category: "weapon" })).toBe("weapon");
    expect(itemTierKind({ category: "accessory" })).toBe("armor");
    expect(itemTierKind({ category: "consumable" })).toBe("medicine");
    expect(itemTierKind({ category: "misc", tags: ["丹药"] })).toBe("medicine");
    expect(itemTierKind({ category: "misc", tags: ["食材"] })).toBe("ingredient");
    expect(itemTierKind({ category: "book" })).toBe("martial");
    expect(itemTierKind({ category: "misc", tags: ["炊具"] })).toBe("misc");
    expect(["medicine", "food", "drink", "martial", "cookware", "sundry"].map((category) => itemTierKind({ category })))
      .toEqual(["medicine", "ingredient", "ingredient", "martial", "misc", "misc"]);
    expect(itemTier({ category: "weapon", quality: "红" })).toEqual({ tier: 5, kind: "weapon", name: "龙渊泰阿" });
  });
  it("菜品六档：旧分界 45/65/85 不动，两头各拆一档", () => {
    expect(DISH_TIERS.map((t) => [t.id, t.min])).toEqual([["仙品", 95], ["绝品", 85], ["上品", 65], ["中品", 45], ["下品", 30], ["劣品", 0]]);
    expect([97, 90, 70, 50, 35, 10].map((n) => dishTierOfScore(n).name))
      .toEqual(["只应天上", "不辞岭南", "人间清欢", "红泥火炉", "丰年鸡豚", "农家腊酒"]);
    expect(dishTierOf("上品")).toEqual({ tier: 3, id: "上品", name: "人间清欢" });
    expect(dishTierName("不认得")).toBe("不认得");
  });
});

describe("第六档流光的四个数", () => {
  it("校验：全在范围内才收，任一项越界或缺项作废", () => {
    expect(normalizeGlow({ h: 12, o: 30, d: "纵落", t: 4.25 })).toEqual({ h: 12, o: 30, d: "v", t: 4.3 });
    expect(normalizeGlow({ h: 60, o: 0, d: "h", t: 3 })).toBeNull();
    expect(normalizeGlow({ h: 10, o: 0, d: "斜", t: 3 })).toBeNull();
    expect(normalizeGlow({ h: 10, o: 0, d: "h" })).toBeNull();
    expect(normalizeGlow(null)).toBeNull();
  });
  it("散列兜底：同名恒同、落在范围内；身上有合规的数就用身上的", () => {
    const a = glowFromSeed("霜刃");
    expect(glowFromSeed("霜刃")).toEqual(a);
    for (const name of ["霜刃", "元朵朵", "松茸炖雪鸡", "只应天上", "x"]) {
      const g = glowFromSeed(name);
      expect(g.h).toBeGreaterThanOrEqual(GLOW_RANGE.h[0]); expect(g.h).toBeLessThanOrEqual(GLOW_RANGE.h[1]);
      expect(g.o).toBeGreaterThanOrEqual(GLOW_RANGE.o[0]); expect(g.o).toBeLessThanOrEqual(GLOW_RANGE.o[1]);
      expect(g.t).toBeGreaterThanOrEqual(GLOW_RANGE.t[0]); expect(g.t).toBeLessThanOrEqual(GLOW_RANGE.t[1]);
      expect(["h", "v", "r"]).toContain(g.d);
    }
    expect(glowOf({ name: "霜刃", glow: { h: 5, o: -10, d: "放射", t: 2.5 } })).toEqual({ h: 5, o: -10, d: "r", t: 2.5 });
    expect(glowOf({ name: "霜刃", glow: { h: 99 } })).toEqual(a);
  });
  it("说书人交回的 ⟦流光⟧ 标记可解析，格式不对作废", () => {
    expect(parseGlowMark("正文……\n⟦流光：18,25,横扫,3.6⟧")).toEqual({ h: 18, o: 25, d: "h", t: 3.6 });
    expect(parseGlowMark("⟦流光:40，-5，放射，5⟧")).toEqual({ h: 40, o: -5, d: "r", t: 5 });
    expect(parseGlowMark("⟦流光：18,25,横扫⟧")).toBeNull();
    expect(parseGlowMark("没有标记")).toBeNull();
  });
});
