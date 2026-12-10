// 起灶统一 W2-1（QZ-2.3 + QZ-2.4）开火纯规则：输入框备料意图、⟦菜名⟧/⟦苏唐批⟧ 标记、份数散列、事实行；
// 以及菜库「同名菜叠份数」。
import { describe, expect, it } from "vitest";
import {
  COOK_INTENT_VERBS, cleanDishName, cookArtsUsed, cookDoneLine, cookPortionsOf, cookPracticeLine,
  extractCookMarks, parseCookIntent,
} from "./cookFire.js";
import { addToDishStore } from "./cookDish.js";
import { DISH_STORE_CAP, normalizeDishEntry } from "./qizaoLedger.js";

const recipes = [{ name: "牦牛骨汤", technique: "炖", materials: ["牦牛腱子肉", "贡措海盐"] }, { name: "骨汤", technique: "炖", materials: ["x"] }];
const materials = ["雅江嫩豆腐", "豆腐", "大葱", "贡措海盐"];
const techniques = ["炖", "炒", "凉拌"];

describe("parseCookIntent：输入框备料", () => {
  it("提到菜谱名直接按菜谱备料，长名优先", () => {
    expect(parseCookIntent("给我来碗牦牛骨汤", { recipes, materials, techniques }))
      .toEqual({ recipeName: "牦牛骨汤", techniqueId: "炖", materials: ["牦牛腱子肉", "贡措海盐"] });
  });
  it("食材名加做菜动词才算，长名占位不重复拆出短名", () => {
    expect(parseCookIntent("炒个雅江嫩豆腐配大葱", { recipes, materials, techniques }))
      .toEqual({ recipeName: null, techniqueId: "炒", materials: ["雅江嫩豆腐", "大葱"] });
  });
  it("动词表与设计稿一致", () => {
    expect(COOK_INTENT_VERBS).toEqual(["做", "炒", "炖", "烤", "蒸", "腌", "来一", "整一"]);
  });
  it("只有食材没有动词、只有动词没有食材、空串和长段都不拦", () => {
    expect(parseCookIntent("大葱多少钱一斤", { recipes, materials, techniques })).toBeNull();
    expect(parseCookIntent("我想做点什么", { recipes, materials, techniques })).toBeNull();
    expect(parseCookIntent("   ", { recipes, materials, techniques })).toBeNull();
    expect(parseCookIntent(`做大葱${"啊".repeat(90)}`, { recipes, materials, techniques })).toBeNull();
  });
});

describe("extractCookMarks：说书人交回的标记", () => {
  it("取出菜名与苏唐批，正文剥净", () => {
    const out = extractCookMarks("豆腐落锅，汤色转白。\n⟦菜名:白玉翻浪⟧\n⟦苏唐批⟧火候还嫩了半分。⟦/苏唐批⟧");
    expect(out).toEqual({ dishName: "白玉翻浪", suTangNote: "火候还嫩了半分。", prose: "豆腐落锅，汤色转白。" });
  });
  it("全角冒号、单行苏唐批、引号书名号都认", () => {
    const out = extractCookMarks("香。⟦菜名：「葱香豆腐」⟧⟦苏唐批：还行⟧");
    expect(out.dishName).toBe("葱香豆腐");
    expect(out.suTangNote).toBe("还行");
    expect(out.prose).toBe("香。");
  });
  it("菜名过长或过短作废；未闭合的半截标记不上屏；空输入不炸", () => {
    expect(extractCookMarks("好。⟦菜名:汤⟧").dishName).toBeNull();
    expect(extractCookMarks("好。⟦菜名:一二三四五六七八九十十一十二⟧").dishName).toBeNull();
    expect(extractCookMarks("好。⟦菜名:半截").prose).toBe("好。");
    expect(extractCookMarks(undefined)).toEqual({ dishName: null, suTangNote: null, prose: "" });
    expect(cleanDishName(" 《麻辣·鱼》 ")).toBe("麻辣·鱼");
  });
});

describe("份数与事实行", () => {
  it("份数只有 1 或 2，同一输入恒定，随菜名/时辰/地点变化", () => {
    const seen = new Set();
    for (let i = 0; i < 40; i += 1) {
      const p = cookPortionsOf({ place: "鱼定村|laosun", time: 100 + i, name: "炖豆腐" });
      expect([1, 2]).toContain(p);
      expect(cookPortionsOf({ place: "鱼定村|laosun", time: 100 + i, name: "炖豆腐" })).toBe(p);
      seen.add(p);
    }
    expect(seen.size).toBe(2);
  });
  it("练功行写手艺、配合、基础分；纯火候活记内功", () => {
    expect(cookArtsUsed("炖")).toEqual(["内功"]);
    expect(cookPracticeLine({ techniqueId: "炖", synergy: 71.6, base: 64 })).toBe("  这一锅用到内功（厨中十一艺），食材配合 72，基础分 64。");
    expect(cookPracticeLine({ techniqueId: "片", synergy: 60, base: 50 })).toContain("剑法");
  });
  it("出锅行区分新入库与叠份", () => {
    expect(cookDoneLine({ name: "炖豆腐", portions: 2 })).toBe("  炖豆腐出锅，入菜库 2 份。");
    expect(cookDoneLine({ name: "炖豆腐", portions: 1, stacked: true })).toBe("  炖豆腐出锅，菜库里同名的又添 1 份。");
  });
});

describe("菜库同名菜叠份数", () => {
  const dish = (seq, name, extra = {}) => normalizeDishEntry({ seq, name, materials: ["料"], techniqueId: "炖", ...extra });
  it("同名同做菜人原位叠份，不占新位、不挤别的菜，基础分取高", () => {
    const full = Array.from({ length: DISH_STORE_CAP }, (_, i) => dish(i + 1, `菜${i + 1}`, { base: 50 }));
    const res = addToDishStore(full, dish(99, "菜3", { portions: 2, base: 70 }));
    expect(res.stacked).toBe(true);
    expect(res.evicted).toEqual([]);
    expect(res.store.length).toBe(DISH_STORE_CAP);
    expect(res.store[2]).toMatchObject({ seq: 3, name: "菜3", portions: 3, base: 70 });
  });
  it("苏唐做的同名菜另算一样", () => {
    const res = addToDishStore([dish(1, "回锅肉")], dish(2, "回锅肉", { by: "苏唐" }));
    expect(res.stacked).toBe(false);
    expect(res.store.map((d) => d.by)).toEqual(["玩家", "苏唐"]);
  });
});

describe("仙品流光标记（档位改名 · 第六档流光）", () => {
  it("extractCookMarks 交出合规的流光四个数并从正文剥掉，格式不对不带 glow 键", async () => {
    const { extractCookMarks } = await import("./cookFire.js");
    const out = extractCookMarks("汤色如金。\n⟦菜名：雪鸡金汤⟧\n⟦流光：20,30,放射,4⟧");
    expect(out.glow).toEqual({ h: 20, o: 30, d: "r", t: 4 });
    expect(out.prose).toBe("汤色如金。");
    expect(extractCookMarks("汤色如金。⟦流光：99,30,放射,4⟧").glow ?? null).toBeNull();
  });
  it("菜库条目保留 glow 键，没有就不带", async () => {
    const { normalizeDishEntry } = await import("./qizaoLedger.js");
    expect(normalizeDishEntry({ seq: 1, name: "x", glow: { h: 1, o: 2, d: "h", t: 3 } }).glow).toEqual({ h: 1, o: 2, d: "h", t: 3 });
    expect("glow" in normalizeDishEntry({ seq: 1, name: "x" })).toBe(false);
  });
});
