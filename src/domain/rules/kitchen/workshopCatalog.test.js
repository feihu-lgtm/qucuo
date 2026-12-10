// 起灶统一 W1-G：五大工坊 × 50 工艺大类核心数据回归锁
import { describe, expect, it } from "vitest";
import { POUCH_ZONES } from "../economy/pouch.js";
import {
  CRAFT_BY_ID, CRAFTS_BY_WORKSHOP, WORKSHOP_BY_ID, WORKSHOP_CRAFTS,
  WORKSHOP_IDS, WORKSHOP_OUTPUT_KINDS, WORKSHOPS,
  craftOf, craftsOfWorkshop, workshopOf,
} from "./workshopCatalog.js";

const AGE_WORDING_RE = /\d+\s*岁|十几岁|二十岁|年方|芳龄|豆蔻|弱冠|而立/;

describe("五大工坊 × 50 工艺大类核心数据锁", () => {
  it("恰好 5 大工坊（酒窖/菜畦/檐下晾腊/灶角老卤/冷窖乳酪甜品），每坊 10 工艺共 50 工艺", () => {
    expect(WORKSHOPS).toHaveLength(5);
    expect(WORKSHOP_IDS).toEqual(["cellar", "garden", "eaves", "braise", "coldcellar"]);
    expect(WORKSHOPS.map((w) => w.name)).toEqual(["酒窖", "菜畦", "檐下晾腊", "灶角老卤", "冷窖乳酪甜品"]);
    expect(WORKSHOP_CRAFTS).toHaveLength(50);
    for (const wid of WORKSHOP_IDS) {
      expect(CRAFTS_BY_WORKSHOP[wid]).toHaveLength(10);
      expect(craftsOfWorkshop(wid)).toHaveLength(10);
      expect(workshopOf(wid)).toBe(WORKSHOP_BY_ID[wid]);
    }
    expect(workshopOf("unknown")).toBeNull();
    expect(craftsOfWorkshop("unknown")).toEqual([]);
  });

  it("50 工艺 ID 与名称全唯一，基础拍子、下料范围、偏好分区、成品类型均合法", () => {
    const ids = new Set(WORKSHOP_CRAFTS.map((c) => c.id));
    const names = new Set(WORKSHOP_CRAFTS.map((c) => c.name));
    expect(ids.size).toBe(50);
    expect(names.size).toBe(50);

    for (const c of WORKSHOP_CRAFTS) {
      expect(CRAFT_BY_ID[c.id]).toBe(c);
      expect(craftOf(c.id)).toBe(c);
      expect(WORKSHOP_IDS).toContain(c.workshopId);
      expect(c.baseBeats).toBeGreaterThanOrEqual(2);
      expect(c.baseBeats).toBeLessThanOrEqual(8);
      expect(c.minMaterials).toBeGreaterThanOrEqual(1);
      expect(c.maxMaterials).toBeGreaterThanOrEqual(c.minMaterials);
      expect(c.maxMaterials).toBeLessThanOrEqual(5);
      expect(WORKSHOP_OUTPUT_KINDS).toContain(c.outputKind);
      expect(c.outputTags.length).toBeGreaterThan(0);
      for (const z of c.preferredZones) {
        expect(POUCH_ZONES, `${c.id} zone ${z}`).toContain(z);
      }
    }
    expect(craftOf("nonexistent")).toBeNull();
  });

  it("蒸馏闸仅挂酒窖蒸馏烈酒，且全部文案零年龄措辞", () => {
    const distCrafts = WORKSHOP_CRAFTS.filter((c) => c.requiresDistiller);
    expect(distCrafts.map((c) => c.id)).toEqual(["cellar_distilled_baijiu"]);

    for (const w of WORKSHOPS) {
      expect(w.phases).toHaveLength(4);
      expect(w.slotCap).toBeGreaterThanOrEqual(2);
      expect(AGE_WORDING_RE.test(`${w.name}${w.desc}${w.tendVerb}`)).toBe(false);
    }
    for (const c of WORKSHOP_CRAFTS) {
      expect(AGE_WORDING_RE.test(c.name)).toBe(false);
    }
  });
});
