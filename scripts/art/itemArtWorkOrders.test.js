import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ITEM_FORMS } from "../../src/domain/data/items/itemForms.js";
import PENDING from "./itemArtPending.json" with { type: "json" };
import { FORM_EN, buildItemArtSheets } from "./itemArtWorkOrders.mjs";

describe("物品图工单", () => {
  const sheets = buildItemArtSheets();

  it("每个要出图的形制都有英文主体描述", () => {
    const missing = ITEM_FORMS.filter((f) => f.cat !== "recipe" && !FORM_EN[f.id]).map((f) => f.id);
    expect(missing).toEqual([]);
  });

  it("待出专图清单里的每件物品恰好排进一格，九宫格不超过九格", () => {
    const named = sheets.filter((s) => s.layer === "L0").flatMap((s) => s.cells.map((c) => c.key));
    expect(named.sort()).toEqual(Object.keys(PENDING).sort());
    for (const s of sheets) expect(s.cells.length, s.id).toBeLessThanOrEqual(9);
  });

  it("提示词不出现会被画成字的要求，每格一行", () => {
    for (const s of sheets) {
      expect(s.prompt).toContain("[AVOID] no hands or people, no text");
      expect(s.prompt.match(/^Cell \d+/gm)).toHaveLength(9);
    }
  });

  it("工单 JSON 与当前数据一致（登记一批图后要重跑 buildItemArtWorkOrders.mjs）", () => {
    const json = JSON.parse(readFileSync("scripts/art/itemArtWorkOrders.json", "utf8"));
    expect(json.map((s) => [s.id, s.cells.map((c) => c.key)])).toEqual(sheets.map((s) => [s.id, s.cells.map((c) => c.key)]));
  });
});
