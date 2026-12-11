// 世事盛事开张节奏回归锁（小狐狸实测：开局第二日丑时鱼定村冒出寿宴，全图同时三场）。
// 逐时辰把喜宴与变体两条规则连跑六十日，锁住：保护期不开、半夜不开、同时最多一场、当日最多一场、频率稀。
import { describe, it, expect } from "vitest";
import { weddingLifeEventRule } from "./weddingLifeEvent.js";
import { feastVariantLifeEventRule } from "./feastVariantLifeEvent.js";
import {
  FEAST_GRACE_DAYS, FEAST_OPEN_FROM_HOUR, FEAST_OPEN_TO_HOUR, isFeastOpeningHour, worldFeastKindOfDay, worldFeastSlotFree,
} from "./feastCadence.js";

const WORLD = (id, c) => id.startsWith("wedding_") || ["shou", "kaiye", "biwu"].includes(c?.cast?.kind);

function simulate(days) {
  let varTree = { 世界: {} };
  const opened = [];
  let maxRunning = 0;
  for (let hour = 1; hour < days * 24; hour++) {
    for (const rule of [weddingLifeEventRule, feastVariantLifeEventRule]) {
      const state = { time: hour, room: { name: "鱼定村" }, char: { money: 100 }, varTree, flags: [] };
      const res = rule.run(state, { firstRun: false, previousDeps: [hour - 1, "鱼定村", 1] });
      if (typeof res?.changes?.varTree !== "function") continue;
      const before = new Set(Object.keys(varTree.世界?.盛事 || {}));
      varTree = res.changes.varTree(varTree);
      for (const [id, c] of Object.entries(varTree.世界?.盛事 || {})) {
        if (!before.has(id) && WORLD(id, c)) opened.push({ id, hour, district: c.cast.district });
      }
    }
    const running = Object.entries(varTree.世界?.盛事 || {}).filter(([id, c]) => WORLD(id, c) && c.status === "running").length;
    maxRunning = Math.max(maxRunning, running);
  }
  return { opened, maxRunning };
}

describe("世事盛事开张节奏", () => {
  const { opened, maxRunning } = simulate(60);

  it("开局保护期内一场不开", () => {
    expect(opened.every((o) => Math.floor(o.hour / 24) >= FEAST_GRACE_DAYS)).toBe(true);
  });

  it("只在白天开席，半夜不摆", () => {
    for (const o of opened) {
      const h = o.hour % 24;
      expect(h >= FEAST_OPEN_FROM_HOUR && h < FEAST_OPEN_TO_HOUR).toBe(true);
    }
  });

  it("全图同时最多一场、同一日最多一场", () => {
    expect(maxRunning).toBeLessThanOrEqual(1);
    const days = opened.map((o) => Math.floor(o.hour / 24));
    expect(new Set(days).size).toBe(days.length);
  });

  it("频率稀：六十日里至多二十场，且不是全挤在同一个据点", () => {
    expect(opened.length).toBeGreaterThan(0);
    expect(opened.length).toBeLessThanOrEqual(20);
    expect(new Set(opened.map((o) => o.district)).size).toBeGreaterThan(1);
  });

  it("时辰与日签谓词", () => {
    expect(isFeastOpeningHour(24 + 2)).toBe(false); // 第二日丑正
    expect(isFeastOpeningHour(24 + 8)).toBe(true);
    for (let d = 0; d < FEAST_GRACE_DAYS; d++) expect(worldFeastKindOfDay(d)).toBeNull();
  });

  it("名额：今天开过或有一场在办就不再开", () => {
    expect(worldFeastSlotFree({ 世界: {} }, 9)).toBe(true);
    expect(worldFeastSlotFree({ 世界: { 盛事: { shou_甲_9: { status: "ended", cast: { kind: "shou", day: 9 } } } } }, 9)).toBe(false);
    expect(worldFeastSlotFree({ 世界: { 盛事: { wedding_甲_3: { status: "running", cast: { day: 3 } } } } }, 9)).toBe(false);
    // 玩家自己的拜师席不占世事名额
    expect(worldFeastSlotFree({ 世界: { 盛事: { baishi_甲_r2: { status: "running", cast: { kind: "baishi" } } } } }, 9)).toBe(true);
  });
});
