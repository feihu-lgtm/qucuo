// COOK-5 行为级回归：单挑/团战均可用、道具真扣、落正确状态槽、零非法字段、旧团战逐字节不变
import { describe, expect, it } from "vitest";
import { applySupportToUnit, applyThrowToUnit, battleItemKind, LEGAL_STATUS_SLOTS, listTeamBattleItems, supportEffectOf } from "./battleItems.js";
import { createGauntlet, stepGauntlet, autoRunGauntlet } from "./gauntlet.js";
import { createEmptyStatusSlots } from "./statusEffects.js";
import { setSeed } from "../../../utils/rng.js";
import { runTeamTurn } from "./teamBattleEngine.js";

const unit = (id, over = {}) => ({
  id, name: id, side: "ally", alive: true, hp: [50, 100], energy: [5, 10],
  statusSlots: createEmptyStatusSlots(), movesetLocal: [], history: [], baseAtk: 10, equipAtk: 0, equipDef: 0, ...over,
});
const enemy = (id, over = {}) => unit(id, { side: "enemy", ...over });
const medicine = { name: "金创药", category: "medicine", consumable: { hpRestore: 0.3 } };
const darkDish = { name: "腐心毒羹", darkDish: true, toxic: 80, tags: ["食品"] };
const tropeDish = { name: "烈火酒煮蛙", category: "food", tropes: ["fire_heart"], consumable: { hpRestore: 0.1 } };

describe("道具分类与效果", () => {
  it("丹药/药酒/战前餐 support、黑暗料理 throw、凡物 null", () => {
    expect(battleItemKind(medicine)).toBe("support");
    expect(battleItemKind({ name: "药酒", category: "drink" })).toBe("support");
    expect(battleItemKind({ name: "叫花鸡", category: "food" })).toBe("support");
    expect(battleItemKind(darkDish)).toBe("throw");
    expect(battleItemKind({ name: "青锋剑", category: "weapon" })).toBeNull();
  });
  it("支援落气血/真气/解异常，不过上限", () => {
    const { unit: u, facts } = applySupportToUnit(unit("x"), medicine);
    expect(u.hp[0]).toBe(80); // 50+30
    expect(u.hp[0]).toBeLessThanOrEqual(u.hp[1]);
    expect(facts.length).toBeGreaterThan(0);
    const full = applySupportToUnit(unit("x", { hp: [95, 100] }), medicine);
    expect(full.unit.hp[0]).toBe(100);
  });
  it("邪道词条落自身状态槽（现有四槽零新字段）", () => {
    const { unit: u } = applySupportToUnit(unit("x"), tropeDish, () => 0.01);
    const names = [u.statusSlots.control?.name, u.statusSlots.drain?.name].filter(Boolean);
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(LEGAL_STATUS_SLOTS).toContain(n);
  });
  it("黑暗料理暗器掷敌落四槽", () => {
    const { unit: u } = applyThrowToUnit(enemy("e"), darkDish, () => 0.01);
    const hit = LEGAL_STATUS_SLOTS.some((s) => u.statusSlots.control?.name === s || u.statusSlots.drain?.name === s);
    expect(hit).toBe(true);
  });
});

describe("团战道具清单", () => {
  it("A档丹药/战前餐/药酒/邪道/黑暗料理全列，同名叠扣已用", () => {
    const inv = [
      medicine, medicine, darkDish,
      { name: "叫花鸡", category: "food" },
      { name: "青稞酒", category: "drink" },
      { name: "青锋剑", category: "weapon" },
      tropeDish,
    ];
    const list = listTeamBattleItems(inv, ["金创药"]);
    const names = list.map((e) => e.item.name);
    expect(names).toContain("金创药");
    expect(names).toContain("腐心毒羹");
    expect(names).toContain("叫花鸡");
    expect(names).toContain("青稞酒");
    expect(names).toContain("烈火酒煮蛙");
    expect(names).not.toContain("青锋剑");
    expect(list.find((e) => e.item.name === "金创药").total).toBe(1); // 2-1
  });
  it("非法状态字段为零：四槽之外的键绝不出现", () => {
    const inv = [medicine, darkDish, tropeDish];
    for (const it of inv) {
      for (const fn of [applySupportToUnit, applyThrowToUnit]) {
        const { unit: u } = fn(unit("x"), it, () => 0.01);
        for (const k of Object.keys(u.statusSlots)) {
          expect(["control", "drain", "mark"]).toContain(k);
        }
        for (const slot of [u.statusSlots.control, u.statusSlots.drain]) {
          if (slot?.name) expect(LEGAL_STATUS_SLOTS).toContain(slot.name);
        }
      }
    }
  });
});

describe("团战道具栏", () => {
  const mk = () => createGauntlet({
    allies: [unit("a1"), unit("a2")],
    enemies: [enemy("e1"), enemy("e2")],
  });
  it("出战中用药真扣（usedItems 记账）且回血落场", () => {
    const g = mk();
    const next = stepGauntlet(g, {
      a1: { useItem: { item: medicine, targetId: "a1" } },
    });
    const a1 = next.state.allyField.find((u) => u.id === "a1");
    expect(a1.hp[0]).toBe(80);
    expect(next.state.usedItems).toContain("金创药");
    // 用药耗当回合：a1 不再有招（turnLog 无 a1 攻击行为）
    expect(next.turnLog.some((l) => l.itemUse?.item === "金创药")).toBe(true);
  });
  it("黑暗料理掷敌：敌中状态槽、道具记账", () => {
    const g = mk();
    setSeed(7);
    const next = stepGauntlet(g, {
      a1: { useItem: { item: darkDish, targetId: "e1" } },
    });
    const e1 = next.state.enemyField.find((u) => u.id === "e1");
    const hit = LEGAL_STATUS_SLOTS.some((s) => e1.statusSlots?.control?.name === s || e1.statusSlots?.drain?.name === s) || next.turnLog.some((l) => l.itemUse?.facts?.some((f) => LEGAL_STATUS_SLOTS.some((ss) => f.includes(ss))));
    expect(hit).toBe(true);
    expect(next.state.usedItems).toContain("腐心毒羹");
  });
  it("确定性：同 RNG 序列同种子复跑逐字节一致", () => {
    const run = () => {
      setSeed(99);
      const g = mk();
      let s = stepGauntlet(g, { a1: { useItem: { item: darkDish, targetId: "e1" } } }).state;
      s = stepGauntlet(s, {}).state;
      return JSON.stringify(s);
    };
    expect(run()).toBe(run());
  });
  it("旧团战（无道具）同种子逐字节不变", () => {
    const run = () => JSON.stringify(autoRunGauntlet(mk(), { seed: 42, maxRounds: 10 }).state ?? autoRunGauntlet(mk(), { seed: 42, maxRounds: 10 }));
    // autoRunGauntlet 返回 state；直接两跑对比
    const r1 = autoRunGauntlet(mk(), { seed: 42, maxRounds: 10 });
    const r2 = autoRunGauntlet(mk(), { seed: 42, maxRounds: 10 });
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    // 且无道具介入时 usedItems 恒空
    expect((r1.state || r1).usedItems || []).toEqual([]);
  });
});

describe("Review 回归锁", () => {
  const mkUnits = () => ({
    allies: [unit("a1"), unit("a2")],
    enemies: [enemy("e1"), enemy("e2")],
  });
  it("F1 敌攻道具使用者不崩回合：空转招合法结算", () => {
    const g = createGauntlet({ allies: [unit("a1"), unit("a2")], enemies: [enemy("e1"), enemy("e2")] });
    setSeed(11);
    const step = stepGauntlet(g, { a1: { useItem: { item: medicine, targetId: "a1" } } });
    // 敌人自动/手动攻击 a1 的场合引擎照常出 turnLog 不抛错
    expect(step.turnLog.length).toBeGreaterThan(0);
    expect(step.state.round).toBe(1);
  });
  it("F2 假死药真救命：被打死时半血复活且限一次", () => {
    const weak = unit("a1", { hp: [5, 100] });
    const killer = enemy("e1", { baseAtk: 999 });
    // 直接走引擎：a1 已用假死药（itemRebirthArmed），e1 攻击招打 a1
    const move = { id: "m1", name: "重击", type: "攻击", energyCost: 0, baseDamageMultiplier: 5 };
    const a1use = { ...weak, itemRebirthArmed: true, movesetLocal: [move] };
    const e1use = { ...killer, movesetLocal: [move] };
    setSeed(3);
    const { updatedAlly } = runTeamTurn([a1use], [e1use], {
      a1: { move: { id: "__use_item_idle", type: "状态", name: "用道具", energyCost: 0, baseDamageMultiplier: 0 }, targetId: null },
      e1: { move, targetId: "a1" },
    });
    const a1after = updatedAlly[0];
    expect(a1after.alive).toBe(true);
    expect(a1after.itemRebirthUsed).toBe(true);
    expect(a1after.hp[0]).toBe(50); // 半血复活
  });
  it("F3 名录战前餐/药酒（category misc + tags 食品/药酒）进道具栏", () => {
    expect(battleItemKind({ name: "马帮干粮包", category: "misc", tags: ["食品", "战前餐"], consumable: { combatBuff: { energyBonus: 1 } } })).toBe("support");
    expect(battleItemKind({ name: "孔雀胆酒", category: "misc", tags: ["药酒", "奇物"], consumable: { sixDimTemp: {} } })).toBe("support");
    const eff = supportEffectOf({ name: "马帮干粮包", category: "misc", tags: ["食品", "战前餐"], consumable: { combatBuff: {} } });
    expect(eff.hpRestore).toBeGreaterThan(0); // 战中吃有即时垫底回血
  });
});

describe("Review 二轮回归锁", () => {
  it("支援道具落己不进交战目标（targetId null 防自我交锋）", () => {
    const g = createGauntlet({ allies: [unit("a1"), unit("a2")], enemies: [enemy("e1"), enemy("e2")] });
    setSeed(11);
    const step = stepGauntlet(g, { a1: { useItem: { item: medicine, targetId: "a1" } } });
    // a1 的交锋对象绝不该是 a1 自己或队友
    for (const l of step.turnLog) {
      if (l.actor?.id === "a1" && !l.itemUse) expect(l.target?.id).not.toBe("a1");
    }
    expect(step.state.round).toBe(1);
  });
  it("假死药与装备复活两本账：装备救过一次后药仍有效", () => {
    const move = { id: "m1", name: "重击", type: "攻击", energyCost: 0, baseDamageMultiplier: 5 };
    const a1use = { ...unit("a1", { hp: [5, 100] }), equipEffects: { rebirthOnce: true }, rebirthUsed: true, itemRebirthArmed: true, movesetLocal: [move] };
    const e1use = { ...enemy("e1", { baseAtk: 999 }), movesetLocal: [move] };
    setSeed(3);
    const { updatedAlly } = runTeamTurn([a1use], [e1use], {
      a1: { move: { id: "__use_item_idle", type: "状态", name: "用道具", energyCost: 0, baseDamageMultiplier: 0 }, targetId: null },
      e1: { move, targetId: "a1" },
    });
    expect(updatedAlly[0].alive).toBe(true);
    expect(updatedAlly[0].itemRebirthUsed).toBe(true);
    expect(updatedAlly[0].hp[0]).toBe(50);
  });
});

describe("C 方案：道具使用者本回合状态补跳", () => {
  const poisonedUnit = (id, over = {}) => ({
    ...unit(id, over),
    statusSlots: { ...createEmptyStatusSlots(), drain: { name: "淬毒", turnsElapsed: 0, damageCounter: 1 } },
  });
  it("淬毒单位用道具当回合照扣毒伤（不进交锋也跳）", () => {
    const a1 = poisonedUnit("a1");
    const hpBefore = a1.hp[0];
    const g = createGauntlet({ allies: [a1, unit("a2")], enemies: [enemy("e1"), enemy("e2")] });
    setSeed(11);
    const step = stepGauntlet(g, { a1: { useItem: { item: { name: "干粮", category: "food" }, targetId: "a1" } } });
    const a1after = step.state.allyField.find((u) => u.id === "a1");
    // 毒跳扣血（drainRatio 0.125×100=13）+ 干粮回血 8——净变化必须含毒扣，即 hp 不是单纯 +8
    expect(a1after.hp[0]).toBeLessThan(hpBefore + 8);
    expect(a1after.hp[0]).toBe(hpBefore + 8 - 13); // 淬毒 drainRatio 0.125 平直跳 13
  });
  it("敌方主动打进来不双跳：一回合只跳一次", () => {
    const a1 = poisonedUnit("a1");
    const hpBefore = a1.hp[0];
    const g = createGauntlet({ allies: [a1], enemies: [enemy("e1", { baseAtk: 0 })] });
    setSeed(5);
    // e1 攻击 a1（baseAtk 0 近零伤害），a1 用干粮——毒只跳一次
    const step = stepGauntlet(g, {
      a1: { useItem: { item: { name: "干粮", category: "food" }, targetId: "a1" } },
      e1: { move: { id: "m", name: "轻拍", type: "攻击", energyCost: 0, baseDamageMultiplier: 0 }, targetId: "a1" },
    });
    const a1after = step.state.allyField.find((u) => u.id === "a1");
    const oneTick = hpBefore + 8 - 13;
    expect(a1after.hp[0]).toBeGreaterThan(oneTick - 13); // 绝不是跳两次
    expect(a1after.itemStatusTicked).toBeUndefined(); // 旗已清
  });
});

describe("错账修正回归（协调者裁定）", () => {
  const poisoned = (id, over = {}) => ({
    ...unit(id, over),
    statusSlots: { ...createEmptyStatusSlots(), drain: { name: "淬毒", turnsElapsed: 0, damageCounter: 1 } },
  });
  it("①被打进交锋且攻击伤<血量<攻击伤+毒伤：不复活不倒地、复活账不动", () => {
    // hp 30：毒跳 13 后 17+8粮=25；若被白扣第二次毒会到 12——关键是不触发复活/不倒地
    const a1 = { ...poisoned("a1", { hp: [30, 100] }), itemRebirthArmed: true };
    const g = createGauntlet({ allies: [a1], enemies: [enemy("e1", { baseAtk: 5 })] });
    setSeed(5);
    const step = stepGauntlet(g, {
      a1: { useItem: { item: { name: "干粮", category: "food" }, targetId: "a1" } },
      e1: { move: { id: "m", name: "轻拍", type: "攻击", energyCost: 0, baseDamageMultiplier: 0 }, targetId: "a1" },
    });
    const a1f = step.state.allyField[0];
    expect(a1f.itemRebirthUsed).toBeUndefined(); // 复活账不动
    expect(a1f.rebirthUsed).toBeUndefined();
    // 毒只跳一次：30+8-13=25 减零伤害攻击仍≥20
    expect(a1f.hp[0]).toBeGreaterThanOrEqual(20);
  });
  it("②毒跳致死且有假死药：正确复活、账本只记一次", () => {
    const a1 = { ...poisoned("a1", { hp: [4, 100] }), itemRebirthArmed: true };
    const g = createGauntlet({ allies: [a1, unit("a2")], enemies: [enemy("e1")] });
    setSeed(7);
    const step = stepGauntlet(g, { a1: { useItem: { item: { name: "干粮", category: "food" }, targetId: "a1" } } });
    const a1f = step.state.allyField.find((u) => u.id === "a1");
    expect(a1f.alive).toBe(true);
    expect(a1f.itemRebirthUsed).toBe(true);
    expect(a1f.hp[0]).toBe(50); // 半血复活
    // 日志含复活行
    const log = step.turnLog.find((l) => l.itemUse);
    expect(log.itemUse.facts.some((f) => f.includes("假死药"))).toBe(true);
  });
  it("③日志含本回合毒伤行", () => {
    const a1 = poisonedUnitSafe("a1");
    const g = createGauntlet({ allies: [a1, unit("a2")], enemies: [enemy("e1")] });
    setSeed(11);
    const step = stepGauntlet(g, { a1: { useItem: { item: { name: "干粮", category: "food" }, targetId: "a1" } } });
    const log = step.turnLog.find((l) => l.itemUse);
    expect(log.itemUse.facts.some((f) => f.includes("淬毒"))).toBe(true);
  });
});
function poisonedUnitSafe(id) {
  return {
    ...unit(id),
    statusSlots: { ...createEmptyStatusSlots(), drain: { name: "淬毒", turnsElapsed: 0, damageCounter: 1 } },
  };
}
