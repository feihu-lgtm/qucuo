import { describe, it, expect } from "vitest";
import { clampPromise, compilePromise } from "./promiseWarrant.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { consumableOfItem } from "../../data/items/catalogOps.js";

describe("promiseWarrant 许诺券裁剪与编译（X1）", () => {
  it("口嗨超上限自动降档：村口猎户口嗨红品神兵 → 裁剪到绿品并写明事实 note", () => {
    const redCatalogName = Object.keys(CATALOG_INDEX).find((n) => CATALOG_INDEX[n].quality === "红");
    const res = clampPromise(
      {
        type: "gear",
        category: "weapon",
        name: redCatalogName || "绝世神兵",
        quality: "红",
        chosenAffix: "ignoreDefense", // 3点词条，超绿品1点预算
      },
      {
        difficulty: "normal",
        npc: { name: "村口猎户", levelCap: 1, wealth: "normal" },
        affection: 10,
        special: { 气运: 5 },
        turn: 12,
        day: 2,
        place: "鱼定村",
      },
    );

    expect(res.tier).toBe("绿");
    expect(res.item.clamped).toBe(true);
    expect(res.item.quality).toBe("绿");
    expect(res.item.pointBudget).toBe(1);
    expect(res.item.chosenAffix).toBeNull(); // 3点词条被白名单裁掉
    expect(res.note).toContain("原拟红品");
    expect(res.note).toContain("实定绿品");
    if (redCatalogName) {
      expect(res.item.downgradedForm).toBe("仿品");
      expect(res.item.name).toContain("仿品");
    }

    const compiled = compilePromise(res, { special: { 气运: 5 } });
    expect(compiled).toBeTruthy();
    expect(compiled.quality).toBe("绿");
    expect(compiled.id).toMatch(/^it_[0-9a-f]{6}$/);
    expect(compiled.equipped).toBe(false);
    expect(compiled.effect).toBeUndefined();
    expect(compiled.provenance.fromNpc).toBe("村口猎户");
  });

  it("气运≥8 抬升品阶上限，传家宝破格允许突破日常 levelCap", () => {
    const baseCtx = {
      difficulty: "high",
      npc: { name: "老孙", levelCap: 1, wealth: "normal" },
      affection: 20,
      turn: 20,
      day: 3,
      place: "鱼定村",
    };
    const normal = clampPromise({ type: "gear", category: "weapon", name: "剔骨刀", quality: "紫" }, {
      ...baseCtx,
      special: { 气运: 5 },
    });
    const lucky = clampPromise({ type: "gear", category: "weapon", name: "剔骨刀", quality: "紫" }, {
      ...baseCtx,
      special: { 气运: 9 },
    });
    const heirloom = clampPromise({ type: "gear", category: "weapon", name: "祖传剔骨刀", quality: "紫" }, {
      ...baseCtx,
      npc: { ...baseCtx.npc, heirloomOverride: true },
      special: { 气运: 5 },
    });

    expect(normal.tier).toBe("绿");
    expect(lucky.tier).toBe("蓝");
    expect(lucky.note).toContain("气运看涨");
    expect(heirloom.tier).toBe("紫");
    expect(heirloom.item.clamped).toBe(false);
  });

  it("离线兜底与确定性：空许诺不卡死、两次结果逐字节一致", () => {
    const ctx = {
      difficulty: "normal",
      npc: { name: "掌柜", levelCap: 2, wealth: "rich" },
      turn: 33,
      day: 6,
      place: "天都镇",
      warrantId: "PW_TEST_33",
    };
    const a = clampPromise(null, ctx);
    const b = clampPromise(null, ctx);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.item.offlineFallback).toBe(true);
    expect(a.note).toContain("离线兜底");

    const itemA = compilePromise(a, ctx);
    const itemB = compilePromise(b, ctx);
    expect(JSON.stringify(itemA)).toBe(JSON.stringify(itemB));
    expect(itemA.id).toMatch(/^it_[0-9a-f]{6}$/);
  });

  it("奇珍食材、成品食物、武学与银两四种报酬均可直接编译入包", () => {
    const ctx = {
      difficulty: "high",
      npc: { name: "大掌柜", levelCap: 3, wealth: "rich" },
      affection: 70,
      special: { 气运: 6, 悟性: 9 },
      turn: 40,
      day: 7,
      place: "锦官城",
    };

    const ing = compilePromise({ type: "ingredient", name: "雪莲菌", templateId: "cliff_mushroom", quality: "蓝" }, ctx);
    expect(ing.treasureId).toBe("cliff_mushroom");
    expect(ing.tags).toContain("奇珍");
    expect(ing.id).toMatch(/^it_[0-9a-f]{6}$/);

    const food = compilePromise({
      type: "food",
      name: "秘制回春酿",
      flavor: "醇香",
      quality: "蓝",
      chosenAffix: "consumable:brewAgility",
    }, ctx);
    expect(food.flavor).toBe("醇香");
    expect(consumableOfItem(food)).toBeTruthy();
    expect(food.consumable.sixDimTemp).toEqual({ 身法: 2 });

    const skill = compilePromise({ type: "skill", name: "断云掌", archetype: "硬攻", quality: "蓝" }, ctx);
    expect(skill.fixed).toBe(true); // 悟性 9 且未超档 → 独门完整招
    expect(skill.move.baseDamageMultiplier).toBeGreaterThan(1);

    const silverClamped = clampPromise({ type: "silver", silver: 9999, quality: "绿" }, {
      difficulty: "low",
      npc: { name: "小贩", levelCap: 1 },
      turn: 41,
    });
    expect(silverClamped.item.clamped).toBe(true);
    expect(silverClamped.item.silver).toBe(35); // 绿品银两封顶 35
    const silverReward = compilePromise(silverClamped);
    expect(silverReward.kind).toBe("silver");
    expect(silverReward.amount).toBe(35);
  });
});
