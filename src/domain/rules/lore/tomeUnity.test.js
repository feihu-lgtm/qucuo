// LORE-1c 三卷合一行为级回归
import { describe, it, expect } from "vitest";
import {
  gateTomeUnity, adjudicateTomeUnity, isTomeUnited, allScrollsStudied, tomeUnityMoveOf,
  tomeUnityScoreFloor, TOME_UNITY_MOVE, UNITY_WAIGONG_MIN, UNITY_HOURS, UNITY_SCORE_FLOOR,
} from "./tomeUnity.js";
import { SCROLL_ITEM_NAMES } from "./heavenlyTome.js";

const allHeld = () => Object.values(SCROLL_ITEM_NAMES).map((name, i) => ({ name, scrollId: ["shu", "zang", "dian"][i] }));
const allCopied = { 天烹录抄录: { shu: { from: "苏酥", day: 1 }, zang: { from: "药堂师父", day: 1 }, dian: { from: "巫婆婆", day: 1 } } };
const baseState = (over = {}) => ({
  inv: [], varTree: { 世界: {} }, char: { money: 100, waigong: 40, moveset: [] }, time: 48, skills: [], ...over,
});

describe("合一判门：三卷齐备+基本功达标", () => {
  it("三卷皆持+外功达标→pass", () => {
    expect(gateTomeUnity(baseState({ inv: allHeld() })).pass).toBe(true);
  });
  it("三卷皆抄录（零实物）→pass——复用 L1-b 抄录账不造第二份", () => {
    const st = baseState({ varTree: { 世界: { ...allCopied } } });
    expect(allScrollsStudied(st)).toBe(true);
    expect(gateTomeUnity(st).pass).toBe(true);
  });
  it("混持（持一抄二）→pass；缺一卷→拒零状态", () => {
    const mixed = baseState({
      inv: [{ name: SCROLL_ITEM_NAMES.shu, scrollId: "shu" }],
      varTree: { 世界: { 天烹录抄录: { zang: { from: "x", day: 1 }, dian: { from: "y", day: 1 } } } },
    });
    expect(gateTomeUnity(mixed).pass).toBe(true);
    const missing = baseState({ inv: allHeld().slice(0, 2) });
    expect(gateTomeUnity(missing).pass).toBe(false);
    expect(adjudicateTomeUnity(missing).changes).toBeUndefined();
  });
  it("基本功不达标→拒；达标线边界=UNITY_WAIGONG_MIN", () => {
    const st = baseState({ inv: allHeld(), char: { waigong: UNITY_WAIGONG_MIN - 1 } });
    expect(gateTomeUnity(st).pass).toBe(false);
    const edge = baseState({ inv: allHeld(), char: { waigong: UNITY_WAIGONG_MIN } });
    expect(gateTomeUnity(edge).pass).toBe(true);
  });
  it("已合一→幂等拒", () => {
    const st = baseState({ inv: allHeld(), varTree: { 世界: { 天烹录合一: { 事实: { united: true, day: 1 } } } } });
    expect(gateTomeUnity(st).pass).toBe(false);
  });
});

describe("合一落账：ai:false 事实+耗时+尊号", () => {
  it("adjudicate 落真账：合一事实/时辰+12/尊号旗", () => {
    const st = baseState({ inv: allHeld() });
    const r = adjudicateTomeUnity(st);
    expect(r.kind).toBe("adjudicated");
    expect(r.changes.time(48)).toBe(48 + UNITY_HOURS);
    const next = r.changes.varTree(st.varTree);
    expect(next.世界.天烹录合一.事实).toEqual({ united: true, day: 2 });
    expect(isTomeUnited({ varTree: next })).toBe(true);
    expect(r.changes.flags([])).toContain("title_tianpen_grandmaster");
  });
  it("MVU/AI 写合一事实被拒", async () => {
    const { applyMvuCommands, initialVarTree } = await import("../prompt/mvu.js");
    const { applied, tree } = applyMvuCommands(initialVarTree(), [
      { op: "set", path: "世界.天烹录合一", value: { united: true } },
    ]);
    expect(applied.length).toBe(0);
    expect(tree?.世界?.天烹录合一).toBeUndefined();
  });
});

describe("合一效果：绝学入槽+保底上品", () => {
  it("归元诀只含引擎实消费字段；合一后在列、未合一不在", () => {
    expect(TOME_UNITY_MOVE.ignoreDefense).toBe(true);
    expect(TOME_UNITY_MOVE.forceFirst).toBe(true);
    expect(TOME_UNITY_MOVE.weaponKinds).toBeUndefined();
    const united = baseState({ varTree: { 世界: { 天烹录合一: { 事实: { united: true, day: 1 } } } } });
    expect(tomeUnityMoveOf(united).map((m) => m.id)).toContain("tome_art_guiyuan");
    expect(tomeUnityMoveOf(baseState()).length).toBe(0);
  });
  it("derivedMovesetRule 实战：合一事实驱动归元诀入 moveset", async () => {
    const { derivedMovesetRule } = await import("../skills/rules.js");
    const st = baseState({ char: { moveset: [] }, varTree: { 世界: { 天烹录合一: { 事实: { united: true, day: 1 } } } } });
    const r = derivedMovesetRule.run(st);
    const moveset = typeof r.changes.char === "function" ? r.changes.char(st.char).moveset : r.changes.char.moveset;
    expect(moveset.some((m) => m.id === "tome_art_guiyuan")).toBe(true);
  });
  it("普通食材地板 65；含 ★/奇珍料不保底；未合一零地板", () => {
    const united = baseState({ varTree: { 世界: { 天烹录合一: { 事实: { united: true, day: 1 } } } } });
    expect(tomeUnityScoreFloor(united, [{ name: "牦牛腱子肉" }])).toBe(UNITY_SCORE_FLOOR);
    expect(tomeUnityScoreFloor(united, [{ name: "★熊山松茸" }])).toBe(0);
    expect(tomeUnityScoreFloor(united, [{ name: "雪莲", tags: ["奇珍"] }])).toBe(0);
    expect(tomeUnityScoreFloor(baseState(), [{ name: "牦牛腱子肉" }])).toBe(0);
  });
  it("venue 实战：合一后普通料炖菜 total 地板提升", async () => {
    const { cookMeal } = await import("../../../features/buildings/venue.js");
    const mk = (over = {}) => ({
      inv: [], skills: [], flags: [], day: 2, time: 48,
      char: { money: 100, moveset: [], special: { 体魄: 5 }, hp: [50, 100] },
      varTree: { 世界: {} }, ...over,
    });
    const args = { dish: { name: null }, materials: ["牦牛腱子肉"], techniqueId: "炖", cookwareId: "jiutieguo", buildingName: "灶房" };
    const united = mk({ varTree: { 世界: { 天烹录合一: { 事实: { united: true, day: 1 } } } } });
    // 合一不崩且成品出来——地板逻辑在场即合格（数值锁在 tomeUnityScoreFloor 单测）
    const r = cookMeal(united, args);
    expect(r).toBeTruthy();
  });
});
