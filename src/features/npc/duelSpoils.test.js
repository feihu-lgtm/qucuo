// B16 友好切磋不夺物：战利品门槛 duelSpoilsAllowed + settleNpcDuel 的三闸行为。
import { describe, it, expect } from "vitest";
import { duelSpoilsAllowed } from "../../domain/rules/combat/duelSpoils.js";
import { settleNpcDuel } from "./settleDuel.js";

const baseState = () => ({
  char: { name: "陈虎方", hp: [100, 100], money: 200, special: { 气运: 5 } },
  room: { name: "打箭炉", npcs: [{ name: "素商" }] },
  inv: [], skills: [], flags: [], questProgress: {}, varTree: {}, pot: 0, time: 100,
});

const LOOT = {
  droppedItem: { id: "it_x1", name: "神鸟金纹剑", quality: "橙", category: "weapon" },
  droppedMoney: 143,
  guaranteedLoot: [{ id: "it_g1", name: "虎胆", quality: "绿", category: "misc" }],
};

const carrier = {
  name: "素商", id: "npc_sushang", levelCap: 4,
  carriedItems: [{ id: "c1", name: "镶金匕首", quality: "红", category: "weapon" }],
};

const settlePart = (result, part) => result.logs.filter((l) => l.settlePart === part);
const applied = (result, key, prev) => (result.changes?.[key] ? result.changes[key](prev) : prev);

describe("duelSpoilsAllowed 判据", () => {
  it("普通切磋对象一律 false", () => {
    expect(duelSpoilsAllowed(baseState(), carrier)).toBe(false);
  });
  it("生死战 / 敌对 / 悬赏 tag / 强制开战戳各自 true", () => {
    expect(duelSpoilsAllowed(baseState(), carrier, { lethal: true })).toBe(true);
    expect(duelSpoilsAllowed(baseState(), { ...carrier, lethal: true })).toBe(true);
    expect(duelSpoilsAllowed(baseState(), { ...carrier, hostile: true })).toBe(true);
    expect(duelSpoilsAllowed(baseState(), { ...carrier, tag: "黑风寨山贼" })).toBe(true);
    expect(duelSpoilsAllowed(baseState(), { ...carrier, forcedHostile: true })).toBe(true);
  });

  it("积怒 escalated 残留不污染复战——戳只盖在当次决斗实例上", () => {
    const afterForcedDuel = { ...baseState(), varTree: { 角色: { 素商: { 生气状态: { active: false, escalated: true, resolvedBy: "combat" } } } } };
    expect(duelSpoilsAllowed(afterForcedDuel, carrier)).toBe(false);
    expect(duelSpoilsAllowed(afterForcedDuel, { ...carrier, forcedHostile: true })).toBe(true);
  });

  it("地宫遭遇 npc 标 hostile 走敌对局；spar:true 友好局不盖戳", async () => {
    const { buildCombatNpc } = await import("../../domain/rules/dungeon/internal.js");
    const foe = buildCombatNpc({ id: "x1", name: "守门武僧", levelCap: 3 }, "exit_佛堂");
    expect(foe.hostile).toBe(true);
    expect(duelSpoilsAllowed(baseState(), foe)).toBe(true);
    const buddy = buildCombatNpc({ id: "daji_tiebo", name: "铁伯（切磋）", spar: true, levelCap: 1 }, "evt");
    expect(buddy.hostile).toBe(false);
    expect(duelSpoilsAllowed(baseState(), buddy)).toBe(false);
  });
});

describe("普通切磋不掉落", () => {
  it("赢局+传入 loot 也不入账：背包/银两原样，无 loot/money 账行", () => {
    const result = settleNpcDuel(baseState(), carrier, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(result, "loot")).toHaveLength(0);
    expect(settlePart(result, "money")).toHaveLength(0);
    expect(applied(result, "inv", [])).toHaveLength(0);
    expect(applied(result, "char", baseState().char).money).toBe(200);
  });

  it("随身物随机掉落闸也关上：rng 必中也不掉", () => {
    const result = settleNpcDuel(baseState(), carrier, { outcome: "win", battleLog: [], rng: () => 0 });
    expect(result.logs.some((l) => (l.text || "").includes("镶金匕首"))).toBe(false);
    expect(result.grantedLoot).toEqual([]);
  });
});

describe("生死战/敌对战斗照旧掉落", () => {
  it("敌对 npc：loot 三条通道全入账", () => {
    const foe = { ...carrier, hostile: true };
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", loot: LOOT, battleLog: [] });
    const inv = applied(result, "inv", []);
    expect(inv.map((i) => i.name)).toEqual(expect.arrayContaining(["神鸟金纹剑", "虎胆"]));
    expect(applied(result, "char", baseState().char).money).toBe(343);
    expect(settlePart(result, "loot").length).toBeGreaterThan(0);
    expect(settlePart(result, "money")).toHaveLength(1);
  });

  it("生死战 lethal：无 hostile 也照掉", () => {
    const result = settleNpcDuel(baseState(), carrier, { outcome: "win", loot: LOOT, battleLog: [], lethal: true });
    expect(applied(result, "inv", []).map((i) => i.name)).toContain("神鸟金纹剑");
  });

  it("敌对局随身物随机掉落仍在（rng 必中）", () => {
    const foe = { ...carrier, hostile: true };
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", battleLog: [], rng: () => 0 });
    expect(result.logs.some((l) => (l.text || "").includes("镶金匕首"))).toBe(true);
  });
});

// 「交手，点到为止」型剧情战（Review 必改 3）：数据侧 spar:true 显式声明
// 高于一切敌对标——疤脸汉子 hostile+tag 俱全，但这局性质是比试，不夺物。
describe("点到为止的剧情战（spar 标记）", () => {
  it("heifengzhai-1「交手，点到为止」：敌对数据但赢局不夺物夺银", async () => {
    const { buildQuestFoe } = await import("../quest/combatChoice.js");
    const { default: quest } = await import("../../content/quest/heifengzhai-1.js");
    const choice = quest.quest["heifengzhai_1_wolu_yufei"].stages[0].choices
      .find((c) => c.flag === "quest_heifengzhai1_b");
    const foe = buildQuestFoe(choice, 1);
    expect(foe.hostile).toBe(true);
    expect(foe.spar).toBe(true);
    expect(duelSpoilsAllowed(baseState(), foe)).toBe(false);
    const result = settleNpcDuel(baseState(), foe, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(result, "loot")).toHaveLength(0);
    expect(settlePart(result, "money")).toHaveLength(0);
    expect(applied(result, "char", baseState().char).money).toBe(200);
  });

  it("spar 显式声明压过 lethal 选项——点到为止不可翻脸夺物", () => {
    expect(duelSpoilsAllowed(baseState(), { ...carrier, spar: true }, { lethal: true })).toBe(false);
  });
});

// 强制开战 vs 事后复战（Review 必补测试）：戳只活在当次决斗实例上。
describe("强制开战与事后切磋", () => {
  it("强制开战赢了照掉落；事后同一人普通切磋不掉落", () => {
    const forced = { ...carrier, forcedHostile: true };
    const win = settleNpcDuel(baseState(), forced, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(win, "loot").length).toBeGreaterThan(0);
    expect(applied(win, "char", baseState().char).money).toBe(343);
    const again = settleNpcDuel(baseState(), carrier, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(again, "loot")).toHaveLength(0);
    expect(applied(again, "char", baseState().char).money).toBe(200);
  });
});

// 2v2 与地宫（Review 必补测试）：友好局不掉、敌对局照掉——两条路径同走
// settleNpcDuel，闸只看 npc 标记不看 1v1/2v2 来源。
describe("2v2 友好局与地宫 boss", () => {
  it("2v2 友好局赢了不掉落", () => {
    const result = settleNpcDuel(baseState(), carrier, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(result, "loot")).toHaveLength(0);
    expect(applied(result, "char", baseState().char).money).toBe(200);
  });

  it("地宫 boss（buildCombatNpc 产物标 hostile）赢了照常进收获", async () => {
    const { buildCombatNpc } = await import("../../domain/rules/dungeon/internal.js");
    const boss = buildCombatNpc({ id: "boss1", name: "地宫护法", levelCap: 4 }, "exit_佛堂");
    const result = settleNpcDuel(baseState(), boss, { outcome: "win", loot: LOOT, battleLog: [] });
    expect(settlePart(result, "loot").length).toBeGreaterThan(0);
    expect(applied(result, "inv", []).map((i) => i.name)).toEqual(
      expect.arrayContaining(["神鸟金纹剑", "虎胆"]));
    expect(applied(result, "char", baseState().char).money).toBe(343);
  });
});
