import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ITEM_FORMS } from "../../src/domain/data/items/itemForms.js";
import PENDING from "./itemArtPending.json" with { type: "json" };
import { FORM_EN, buildItemArtSheets, layoutVersionOf } from "./itemArtWorkOrders.mjs";

describe("物品图工单", () => {
  const sheets = buildItemArtSheets();

  it("每个要出图的形制都有英文主体描述", () => {
    const missing = ITEM_FORMS.filter((f) => f.cat !== "recipe" && !FORM_EN[f.id]).map((f) => f.id);
    expect(missing).toEqual([]);
  });

  it("待出专图清单里的每件物品恰好排进一格，4×6 宫格每张记录 cols=6, rows=4 且不超过 24 格", () => {
    const named = sheets.filter((s) => s.layer === "L0").flatMap((s) => s.cells.map((c) => c.key));
    expect(named.sort()).toEqual(Object.keys(PENDING).sort());
    for (const s of sheets) {
      expect(s.cols, s.id).toBe(6);
      expect(s.rows, s.id).toBe(4);
      expect(s.cells.length, s.id).toBeGreaterThan(0);
      expect(s.cells.length, s.id).toBeLessThanOrEqual(24);
    }
  });

  it("提示词强化严格哑光与 4×6 等分无边框要求，且每格一行共 24 格", () => {
    for (const s of sheets) {
      expect(s.prompt).toContain("strictly matte finish, dry matte mineral pigment, zero gloss, zero wet shine, zero specular highlights");
      expect(s.prompt).toContain("4x6 grid");
      expect(s.prompt).toContain("[AVOID] no hands or people, no text");
      expect(s.prompt.match(/^Cell \d+/gm)).toHaveLength(24);
    }
  });

  it("工单 JSON 与当前数据一致（登记一批图后要重跑 buildItemArtWorkOrders.mjs）", () => {
    const json = JSON.parse(readFileSync("scripts/art/itemArtWorkOrders.json", "utf8"));
    expect(json.map((s) => [s.id, s.layoutVersion, s.cols, s.rows, s.cells.map((c) => c.key)])).toEqual(
      sheets.map((s) => [s.id, s.layoutVersion, s.cols, s.rows, s.cells.map((c) => c.key)]),
    );
  });

  it("版式校验码随有序格位映射变化，登记后重编号不会复用旧版式", () => {
    for (const s of sheets) expect(s.layoutVersion, s.id).toMatch(/^[0-9a-f]{10}$/);
    const base = { id: "IF-T01", cols: 6, rows: 4, cells: [{ key: "a", register: "FORM_ART", form: "x", band: "凡" }, { key: "b", register: "FORM_ART", form: "y", band: "凡" }] };
    const first = { ...base, layoutVersion: layoutVersionOf(base) };
    const shifted = { ...first, cells: first.cells.slice(1) };
    expect(layoutVersionOf(shifted)).not.toBe(first.layoutVersion);
    const same = { ...first, cells: first.cells.map((c) => ({ ...c })) };
    expect(layoutVersionOf(same)).toBe(first.layoutVersion);
    const renamed = { ...first, id: "IF-W99" };
    expect(layoutVersionOf(renamed)).toBe(first.layoutVersion);
  });
});
