import { describe, expect, it } from "vitest";
import { MARKET_FAIR_CONFIG } from "./marketFair.js";
import { validateMarketFairConfig, validateGridDungeonConfig } from "./universalSchema.js";
import { DUNGEON_DISTRICTS_ALL } from "./districts.js";
import { genDungeonMap } from "../../../domain/rules/dungeon/genMap.js";
import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";
import { lookupNpcDisplayName } from "../../../domain/rules/dungeon/mapRun.js";

describe("U4 村口大集验收", () => {
  it("A1 配额：50 种子每种房型齐全、wife 5、stall 6、trap≤2、trade 2", () => {
    for (let i = 0; i < 50; i++) {
      const m = genDungeonMap(`quota-${i}`, MARKET_FAIR_CONFIG);
      const kinds = {};
      for (const r of Object.values(m.rooms)) {
        expect(r.roomKind, "房间缺 roomKind").toBeTruthy();
        kinds[r.roomKind] = (kinds[r.roomKind] || 0) + 1;
      }
      expect(kinds.wife_stall).toBe(5);
      expect(kinds.specialty_trade).toBe(6);
      expect(kinds.trap_chest).toBeLessThanOrEqual(2);
      expect(kinds.trade).toBe(2);
      expect(kinds.merchant).toBe(1);
      expect(kinds.puzzle).toBe(3);
    }
  });

  it("A2 校验：大集过专用校验；塞 nsfw 报错；三大本网格校验不受影响", () => {
    expect(validateMarketFairConfig(MARKET_FAIR_CONFIG)).toEqual([]);
    const bad = { ...MARKET_FAIR_CONFIG, eventSeeds: [...MARKET_FAIR_CONFIG.eventSeeds, { kind: "nsfw", desc: "x" }] };
    expect(validateMarketFairConfig(bad).length).toBeGreaterThan(0);
    for (const k of ["蜀王府地宫", "唐门天机阁", "伽罗香玉矿"]) {
      expect(validateGridDungeonConfig(DUNGEON_DISTRICTS_ALL[k])).toEqual([]);
    }
  });

  it("A14 wifeEncounters 每个 npcId 都能反查出显示名，且配置里不写死名字", () => {
    expect(MARKET_FAIR_CONFIG.wifeEncounters.length).toBeGreaterThanOrEqual(5);
    for (const w of MARKET_FAIR_CONFIG.wifeEncounters) {
      expect(w.npcName, `${w.npcId} 不应写死显示名`).toBeUndefined();
      expect(lookupNpcDisplayName(w.npcId), w.npcId).toBeTruthy();
    }
  });

  it("特产摊与 pearlFoods 物品全部在 CATALOG", () => {
    for (const st of MARKET_FAIR_CONFIG.specialtyStalls) {
      for (const it of st.items) expect(CATALOG_INDEX[it.name], it.name).toBeDefined();
    }
    for (const f of MARKET_FAIR_CONFIG.pearlFoods) expect(CATALOG_INDEX[f], f).toBeDefined();
  });

  it("全部地宫配置序列化后无年龄字样", async () => {
    const { DUNGEON_DISTRICTS_ALL } = await import("./districts.js");
    for (const [key, cfg] of Object.entries(DUNGEON_DISTRICTS_ALL)) {
      const text = JSON.stringify(cfg);
      expect(text.includes("成年"), `${key} 含「成年」`).toBe(false);
      expect(text.includes("年龄"), `${key} 含「年龄」`).toBe(false);
      expect(/[0-9一二三四五六七八九十]+岁/.test(text), `${key} 含岁数`).toBe(false);
    }
  });

  it("safeMode/pearlFinale/envMeter 契约字段", () => {
    expect(MARKET_FAIR_CONFIG.safeMode).toBe(true);
    expect(MARKET_FAIR_CONFIG.pearlFinale).toBe(true);
    expect(MARKET_FAIR_CONFIG.envMeter.max).toBe(5);
    expect(MARKET_FAIR_CONFIG.enemies.every((e) => e.tier === 1)).toBe(true);
  });
});

describe("U4 名册扫描唯一源一致性", () => {
  it("lookupNpcDisplayName 与 resolveNpcById 同果——大集全部 npcId 一致", async () => {
    const { lookupNpcDisplayName } = await import("../../../domain/rules/dungeon/mapRun.js");
    const { resolveNpcById } = await import("../../../domain/rules/npc/resolveNpcById.js");
    const ids = [...MARKET_FAIR_CONFIG.wifeEncounters.map((w) => w.npcId), MARKET_FAIR_CONFIG.merchant.npcId, "resident_pearl"];
    for (const id of ids) {
      expect(lookupNpcDisplayName(id), id).toBe(resolveNpcById(id)?.name || null);
    }
  });
});
