import { describe, expect, it } from "vitest";
import { validateMarketFairConfig } from "./universalSchema.js";

// 最小合规大集配置：只填校验看得见的字段，内容细则归 U5。
const validConfig = () => ({
  id: "cunkou_daji",
  kind: "marketFair",
  displayName: "村口大集",
  outerDistrict: "鱼定村",
  anchor: "大集锚点",
  bossRoom: "戏台",
  clearFlag: "dungeon_daji_clear",
  envTag: "marketBuzz",
  envMeter: { tagKey: "buzz", field: "level", max: 5, label: "集市热闹度" },
  gridSize: 13,
  baseTier: 1,
  safeMode: true,
  prefixPool: ["热闹", "叫卖", "飘香", "扎堆", "喧腾", "花棚"],
  suffixPool: ["小吃摊", "金蛋坪", "套圈场", "茶水棚", "万事屋", "糖画巷"],
  descPool: ["a", "b", "c"],
  exitsPool: [1, 2, 3, 4, 5, 6].map((i) => ({ label: `x${i}` })),
  puzzles: [{}, {}, {}],
  enemies: Array.from({ length: 8 }, (_, i) => ({ name: `敌${i}`, tier: 1 })),
  boss: { name: "铁臂王三", desc: "x" },
  merchant: { npcName: "元朵朵", goods: [{}, {}, {}, {}, {}, {}] },
  trades: [{}, {}, {}],
  trapChests: [{}, {}],
  cards: [{}, {}, {}],
  chestPools: {
    wood: { moneyRange: [1, 2], expRange: [1, 2], potRange: [1, 2], items: [{}] },
    iron: { moneyRange: [1, 2], expRange: [1, 2], potRange: [1, 2], items: [{}] },
    stone: { moneyRange: [1, 2], expRange: [1, 2], potRange: [1, 2], items: [{}] },
    boss: { moneyRange: [1, 2], expRange: [1, 2], potRange: [1, 2], items: [{}] },
  },
  eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"].map((kind) => ({ kind })),
  wifeEncounters: [{}, {}, {}, {}, {}],
  specialtyStalls: [{}, {}, {}, {}, {}, {}],
  pearlFoods: ["卓玛的狼骨糖", "青稞饼", "酥油茶", "冷锅鱼"],
});

describe("validateMarketFairConfig（村口大集专用校验）", () => {
  it("合规配置返回空数组", () => {
    expect(validateMarketFairConfig(validConfig())).toEqual([]);
  });

  it("B-2：eventSeeds 带 nsfw 必报错", () => {
    const cfg = validConfig();
    cfg.eventSeeds = [...cfg.eventSeeds, { kind: "nsfw" }];
    const errs = validateMarketFairConfig(cfg);
    expect(errs.some((e) => e.includes("nsfw"))).toBe(true);
  });

  it("豁免招募与名器：无 recruitToken/targetAdventurers/divineArm 不报错", () => {
    const errs = validateMarketFairConfig(validConfig());
    expect(errs.some((e) => /recruitToken|targetAdventurers|divineArm/.test(e))).toBe(false);
  });

  it("enemies 不足 8 或含非 tier 1 报错", () => {
    const few = validConfig();
    few.enemies = few.enemies.slice(0, 7);
    expect(validateMarketFairConfig(few).some((e) => e.includes("enemies"))).toBe(true);
    const high = validConfig();
    high.enemies[0] = { name: "硬手", tier: 2 };
    expect(validateMarketFairConfig(high).some((e) => e.includes("tier 1"))).toBe(true);
  });

  it("safeMode/envMeter.max/wifeEncounters/specialtyStalls/pearlFoods 缺一即报", () => {
    const no = (mutate, needle) => {
      const cfg = validConfig();
      mutate(cfg);
      expect(validateMarketFairConfig(cfg).some((e) => e.includes(needle)), needle).toBe(true);
    };
    no((c) => { c.safeMode = false; }, "safeMode");
    no((c) => { delete c.envMeter.max; }, "envMeter 缺 max");
    no((c) => { c.wifeEncounters = [{}]; }, "wifeEncounters");
    no((c) => { c.specialtyStalls = [{}]; }, "specialtyStalls");
    no((c) => { c.pearlFoods = ["不存在的吃食xyz"]; }, "不在 CATALOG");
  });
});
