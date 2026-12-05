import { describe, expect, it } from "vitest";
import { DUNGEON_DISTRICTS_ALL } from "./districts.js";
import { validateGridDungeonConfig } from "./universalSchema.js";
import { DUNGEON_ID_TO_DISTRICT, normalizeDungeonStore } from "../../../domain/rules/dungeon/mapRun.js";
import { adjustEnvMeter } from "../../../domain/rules/dungeon/actionRouter.js";
import { ENV_TAG_HANDLERS } from "../../../domain/rules/dungeon/envTags.js";
import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";

const KEYS = ["蜀王府地宫", "唐门天机阁", "伽罗香玉矿"];
const IDS = { 蜀王府地宫: "jingguan_shuwang_crypt", 唐门天机阁: "tangmen_tianji_pavilion", 伽罗香玉矿: "tiandu_jialuo_jade_mine" };

describe("U3 三座大本验收", () => {
  it("A-1 名册 key 集合与 DUNGEON_ID_TO_DISTRICT 互解", () => {
    for (const k of KEYS) {
      const cfg = DUNGEON_DISTRICTS_ALL[k];
      expect(cfg, k).toBeDefined();
      expect(DUNGEON_ID_TO_DISTRICT[cfg.id]).toBe(k);
    }
    const values = new Set(Object.values(DUNGEON_ID_TO_DISTRICT));
    for (const k of Object.keys(DUNGEON_DISTRICTS_ALL)) expect(values.has(k), `名册 ${k} 缺 id 映射`).toBe(true);
  });

  it("A-2 旧存档 normalizeDungeonStore 不丢新 key 进度", () => {
    const store = { worlds: { 蜀王府地宫: { districtKey: "蜀王府地宫", status: "exploring", log: [] } } };
    const out = normalizeDungeonStore(store);
    expect(out.worlds["蜀王府地宫"]).toBeDefined();
  });

  it("A-3 三宫校验为空且 envMeter 上限 4/5/5、envTag 有 handler", () => {
    const maxes = { 蜀王府地宫: 4, 唐门天机阁: 5, 伽罗香玉矿: 5 };
    for (const k of KEYS) {
      const cfg = DUNGEON_DISTRICTS_ALL[k];
      expect(validateGridDungeonConfig(cfg), k).toEqual([]);
      expect(cfg.envMeter.max, k).toBe(maxes[k]);
      expect(ENV_TAG_HANDLERS[cfg.envTag], `${k} envTag handler`).toBeDefined();
    }
  });

  it("A-4 环境槽显式增减与清零语义", () => {
    const cfg = DUNGEON_DISTRICTS_ALL["蜀王府地宫"];
    const field = cfg.envMeter.field, tagKey = cfg.envMeter.tagKey;
    let rs = { envTags: {}, envState: {} };
    rs = adjustEnvMeter(rs, cfg, 2);
    expect(rs.envTags[tagKey][field]).toBe(2);
    rs = adjustEnvMeter(rs, cfg, 99);
    expect(rs.envTags[tagKey][field]).toBe(4);
    rs = adjustEnvMeter(rs, cfg, 0);
    expect(rs.envTags[tagKey][field]).toBe(0);
  });

  it("A-5 三把神兵与三件线索物全部入册且为红/蓝品质", () => {
    for (const k of KEYS) {
      const arm = DUNGEON_DISTRICTS_ALL[k].divineArm;
      expect(CATALOG_INDEX[arm.itemName]?.quality, arm.itemName).toBe("红");
      expect(CATALOG_INDEX[arm.clueItem]?.quality, arm.clueItem).toBe("蓝");
      expect(arm.flag).toBeTruthy();
    }
  });

  it("A-6 三宫全部具名携带/奖池物品存在于 CATALOG_INDEX", () => {
    const missing = [];
    const scan = (obj, path) => {
      if (!obj || typeof obj !== "object") return;
      if (obj.name && obj.category && typeof obj.name === "string") {
        const cat = CATALOG_INDEX[obj.name];
        if (!cat) missing.push(`${path}:${obj.name}`);
        else if (cat.quality !== obj.quality) missing.push(`${path}:${obj.name} 品质 ${obj.quality}≠${cat.quality}`);
      }
      for (const v of Object.values(obj)) {
        if (Array.isArray(v)) v.forEach((x) => scan(x, path));
        else if (v && typeof v === "object") scan(v, path);
      }
    };
    for (const k of KEYS) scan(DUNGEON_DISTRICTS_ALL[k], k);
    expect(missing).toEqual([]);
  });

  it("A-6b 信物入册", () => {
    for (const k of KEYS) {
      const token = DUNGEON_DISTRICTS_ALL[k].recruitToken;
      expect(CATALOG_INDEX[token], `${k} 信物 ${token}`).toBeDefined();
    }
  });
});

describe("U3 追加守卫", () => {
  it("新三宫配置序列化后不含「成年」「年龄」「岁」字样", () => {
    for (const k of KEYS) {
      const text = JSON.stringify(DUNGEON_DISTRICTS_ALL[k]);
      expect(text.includes("成年"), `${k} 含成年`).toBe(false);
      expect(text.includes("年龄"), `${k} 含年龄`).toBe(false);
      expect(/[0-9一二三四五六七八九十]+岁/.test(text), `${k} 含岁数`).toBe(false);
    }
  });
});
