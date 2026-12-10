// 主厨面板门面（W2-1）：面板一帧的料、技法、锅、味型、判定行、识火眼力，输入框备料草稿，开火预裁。
import { describe, expect, it, vi } from "vitest";
import { cookDraftFromIntent, cookFirePlan, cookPanelModel, emptyCookDraft } from "./cookPanelView.js";

vi.mock("../../copy/loadCopy.js", async () => {
  const { readFileSync } = await import("node:fs");
  return { loadCopy: (name) => readFileSync(`src/copy/${name}`, "utf8") };
});

const DAY = 10;
const mk = (patch = {}) => ({
  time: DAY * 24 + 8, flags: [], room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", companionState: {},
  char: { hp: [50, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  inv: [{ name: "雅江嫩豆腐" }, { name: "牦牛腱子肉", bornDay: -100 }, { name: "牦牛腱子肉", bornDay: -100 }, { name: "贡措海盐" }],
  varTree: { 角色: {}, 世界: { 灶艺: {}, 驻灶: { atStove: true, district: "鱼定村", innerRoom: "老孙饭馆", venueId: "laosun" } } },
  ...patch,
});
const draft = (patch = {}) => ({ ...emptyCookDraft(), ...patch });

describe("cookPanelModel", () => {
  it("空草稿：五口料槽、等你下料、开不了火", () => {
    const m = cookPanelModel(mk(), draft());
    expect(m.slots).toEqual([null, null, null, null, null]);
    expect(m.verdict).toEqual({ kind: "empty", text: "等你下料" });
    expect(m.canFire).toBe(false);
  });
  it("材料带类别、剩余数与新鲜度；放进槽的扣掉剩余", () => {
    const m = cookPanelModel(mk(), draft({ slots: ["牦牛腱子肉", null, null, null, null] }));
    const beef = m.materials.find((x) => x.name === "牦牛腱子肉");
    expect(beef).toMatchObject({ zone: "肉", count: 2, left: 1, freshness: "已馊" });
    expect(m.materials.find((x) => x.name === "贡措海盐").freshness).toBe("不坏");
    expect(m.zones).toEqual(expect.arrayContaining(["调料", "肉", "菜"]));
  });
  it("技法列全表，未学会的不可选；默认锅开不了蒸，判定行写明", () => {
    const m = cookPanelModel(mk(), draft({ slots: ["雅江嫩豆腐", null, null, null, null], techniqueId: "蒸" }));
    expect(m.techniques.find((t) => t.id === "爆").known).toBe(false);
    expect(m.techniques.find((t) => t.id === "蒸")).toMatchObject({ known: true, usable: false });
    expect(m.verdict.kind).toBe("blocked");
    expect(m.canFire).toBe(false);
  });
  it("命中菜谱写可烹，自由组合写妙手偶得", () => {
    expect(cookPanelModel(mk(), draft({ slots: ["牦牛腱子肉", "贡措海盐", null, null, null] })).verdict.text).toBe("可烹 · 牦牛骨汤");
    expect(cookPanelModel(mk(), draft({ slots: ["雅江嫩豆腐", null, null, null, null] })).verdict.kind).toBe("free");
  });
  it("味型首项随料；核心调料没下的标缺料不可选，下了就能选", () => {
    const bare = cookPanelModel(mk(), draft({ slots: ["雅江嫩豆腐", null, null, null, null], flavorId: "xianxiang" }));
    expect(bare.flavors[0]).toMatchObject({ id: null, name: "随料", ready: true });
    expect(bare.flavors.find((f) => f.id === "xianxiang")).toMatchObject({ ready: false, missing: ["贡措海盐"] });
    expect(bare.flavorId).toBeNull();
    const salted = cookPanelModel(mk(), draft({ slots: ["雅江嫩豆腐", "贡措海盐", null, null, null], flavorId: "xianxiang" }));
    expect(salted.flavorId).toBe("xianxiang");
  });
  it("集满五口锅得识火眼力才显示预估基础分，且等于开火预裁的基础分", () => {
    const d = draft({ slots: ["雅江嫩豆腐", null, null, null, null] });
    expect(cookPanelModel(mk(), d).preview).toBeNull();
    const eye = mk({ flags: ["cook_milestone_5"] });
    expect(cookPanelModel(eye, d).preview).toBe(cookFirePlan(eye, d).base);
  });
  it("苏唐不在队时苏唐全包不出现", () => {
    expect(cookPanelModel(mk(), draft()).suTangFullService).toBe(false);
  });
});

describe("cookDraftFromIntent：输入框备料", () => {
  it("人不在灶前一律不拦", () => {
    expect(cookDraftFromIntent(mk({ varTree: { 世界: { 驻灶: { atStove: false } } } }), "炖个雅江嫩豆腐")).toBeNull();
  });
  it("食材加动词：料进槽，技法跟着换", () => {
    const hit = cookDraftFromIntent(mk(), "炒个雅江嫩豆腐");
    expect(hit.draft.slots).toEqual(["雅江嫩豆腐", null, null, null, null]);
    expect(hit.draft.techniqueId).toBe("炒");
    expect(hit.draft.intent).toBe("炒个雅江嫩豆腐");
    expect(hit.warn).toBe("");
  });
  it("菜谱名：按谱下料，缺的写进警告", () => {
    const hit = cookDraftFromIntent(mk({ inv: [{ name: "牦牛腱子肉" }] }), "来一锅牦牛骨汤");
    expect(hit.draft.slots[0]).toBe("牦牛腱子肉");
    expect(hit.warn).toContain("贡措海盐");
  });
  it("闲话不拦", () => {
    expect(cookDraftFromIntent(mk(), "老孙今天气色不错")).toBeNull();
  });
});

describe("cookFirePlan：开火预裁", () => {
  it("通过：交出 cookDish 入参、地点、基础分与菜谱名", () => {
    const p = cookFirePlan(mk(), draft({ slots: ["牦牛腱子肉", "贡措海盐", null, null, null] }));
    expect(p).toMatchObject({ ok: true, recipeName: "牦牛骨汤", place: "鱼定村|laosun", placeLabel: "鱼定村·老孙饭馆" });
    expect(p.args).toMatchObject({ materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖", district: "鱼定村", inner: "老孙饭馆", use: "store" });
    expect(p.materialsLabel).toBe("牦牛腱子肉（馊了）、贡措海盐");
    expect(p.base).toBeGreaterThan(0);
  });
  it("不通过：空锅、锅开不了火都给原因", () => {
    expect(cookFirePlan(mk(), draft()).refuse).toContain("先下料");
    expect(cookFirePlan(mk(), draft({ slots: ["雅江嫩豆腐", null, null, null, null], techniqueId: "蒸" })).refuse).toContain("蒸");
  });
});
