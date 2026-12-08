// COOK-12 厨艺功法全集：50 门数据完整性、manuals 账本读写与旧档兼容、cookMod/combatMod 的实际效果、
// 零非法状态字段、上限钳制，以及厨武潜能日上限 15 与分号日上限 120 不被突破
import { describe, expect, it, vi } from "vitest";
import { CULINARY_MANUALS, CULINARY_MANUAL_BY_ID, CULINARY_MANUAL_GROUPS } from "../content/teachableSkill/culinaryArts.js";
import {
  COMBAT_MOD_KEYS, COOK_MOD_KEYS, LEGAL_MANUAL_STATUSES, MOD_CAPS,
  aggregateCulinaryArtCombatMods, aggregateCulinaryArtCookMods, charWithManualCombat, getLearnedCulinaryArts,
  learnCulinaryArt, readManuals,
} from "../domain/rules/kitchen/culinaryManuals.js";
import { DIM_KEYS, ART_KEYS } from "../domain/rules/combat/martialDims.js";
import { STATUS_EFFECTS } from "../domain/rules/combat/statusEffects.js";
import { cookLedgerOf, cookScore, potGainFor, POT_DAILY_CAP } from "../domain/rules/economy/cookArt.js";
import { recordPatinaCook, poisonControlOf } from "../domain/rules/economy/cookAlchemy.js";
import { freshnessOf } from "../domain/rules/economy/pouch.js";
import { dueDayOf } from "../domain/rules/kitchen/cellarBrewing.js";
import { NETWORK_DAILY_CAP } from "../domain/rules/kitchen/foodNetwork.js";
import { rollStatusApply } from "../domain/rules/combat/resolveStatus.js";
import { applyDodgeResult } from "../domain/rules/combat/dodgeTurn.js";
import { buildPlayerUnit } from "../domain/rules/combat/teamUnits.js";
import { manualDamageCoef, firstStrikeBonus } from "../domain/rules/combat/martialDims.js";
import { loadDefaultContent } from "../domain/rules/content/loadDefaultContent.js";
import { getContent } from "../domain/rules/content/registry.js";
import { culinaryManualView, manualCombatModsOf } from "../store/culinaryManualView.js";

const all = CULINARY_MANUALS.map((m) => m.id);
const tree = (manuals) => ({ 世界: { 灶艺: { manuals } } });
const ledgerWith = (manuals) => cookLedgerOf({ varTree: tree(manuals) });

describe("数据完整性", () => {
  it("50 门、编号 ART-01..ART-50 连续、编号与名称零重复", () => {
    expect(CULINARY_MANUALS).toHaveLength(50);
    expect(all).toEqual(Array.from({ length: 50 }, (_, i) => `ART-${String(i + 1).padStart(2, "0")}`));
    expect(new Set(CULINARY_MANUALS.map((m) => m.name)).size).toBe(50);
  });

  it("六大类分布 10/10/8/8/8/6，品阶只用白绿蓝紫红", () => {
    const count = Object.fromEntries(CULINARY_MANUAL_GROUPS.map((g) => [g, CULINARY_MANUALS.filter((m) => m.group === g).length]));
    expect(count).toEqual({ 刀剑片斩: 10, 火候内功心法: 10, 颠勺步法轻功: 8, 五味辨鲜眼耳: 8, 酿造药膳毒鲜: 8, 宗师绝学与天烹合卷: 6 });
    for (const m of CULINARY_MANUALS) expect(["白", "绿", "蓝", "紫", "红"]).toContain(m.quality);
    expect(CULINARY_MANUALS.filter((m) => m.quality === "红").map((m) => m.id)).toEqual(["ART-47", "ART-48", "ART-49", "ART-50"]);
  });

  it("挂钩路数只用六维基本功与十二路外功的真实键；来源与描述非空", () => {
    for (const m of CULINARY_MANUALS) {
      for (const k of m.links.basic) expect(DIM_KEYS, m.id).toContain(k);
      for (const k of m.links.ext) expect(ART_KEYS, m.id).toContain(k);
      expect(m.links.basic.length + m.links.ext.length, m.id).toBeGreaterThan(0);
      expect(m.source.trim(), m.id).not.toBe("");
      expect(m.desc, m.id).toMatch(/^灶台：.+战斗与江湖：/);
    }
    expect(CULINARY_MANUAL_BY_ID["ART-50"].links.ext).toEqual(ART_KEYS);
  });

  it("修正字段只用已接线的白名单键；状态只认既有合法槽（零新增非法战斗状态）", () => {
    for (const m of CULINARY_MANUALS) {
      for (const k of Object.keys(m.cookMod)) expect(COOK_MOD_KEYS, `${m.id}.cookMod.${k}`).toContain(k);
      for (const k of Object.keys(m.combatMod)) expect(COMBAT_MOD_KEYS, `${m.id}.combatMod.${k}`).toContain(k);
      for (const field of ["statusChance", "statusResist"]) {
        for (const status of Object.keys(m.combatMod[field] || {})) {
          expect(LEGAL_MANUAL_STATUSES, `${m.id}.${field}.${status}`).toContain(status);
          expect(Object.keys(STATUS_EFFECTS)).toContain(status);
        }
      }
    }
  });

  it("注册进内容表（kind = culinaryManual），不混进 teachableSkill", () => {
    loadDefaultContent();
    expect(getContent("culinaryManual", "ART-12").name).toBe("十年老汤温养诀");
    expect(getContent("teachableSkill", "ART-12")).toBeUndefined();
  });
});

describe("manuals 账本", () => {
  it("旧档缺 manuals、写坏成非数组都当空；去重并滤掉不认识的编号", () => {
    expect(readManuals({})).toEqual([]);
    expect(readManuals({ 世界: { 灶艺: {} } })).toEqual([]);
    expect(readManuals(tree("坏数据"))).toEqual([]);
    expect(readManuals(tree(["ART-01", "ART-01", "ART-99", 7]))).toEqual(["ART-01"]);
    expect(cookLedgerOf({ varTree: {} }).manuals).toEqual([]);
  });

  it("学习写进 世界.灶艺.manuals，不动同树其他账；已学与不认识的编号不改账", () => {
    const base = { 世界: { 灶艺: { techs: ["片"], patina: { 锅: { level: 1 } } }, 别的: 1 } };
    const r = learnCulinaryArt(base, "ART-02");
    expect(r.learned).toBe(true);
    expect(r.varTree.世界.灶艺).toMatchObject({ techs: ["片"], patina: { 锅: { level: 1 } }, manuals: ["ART-02"] });
    expect(r.varTree.世界.别的).toBe(1);
    expect(learnCulinaryArt(r.varTree, "ART-02")).toMatchObject({ learned: false });
    expect(learnCulinaryArt(r.varTree, "ART-77")).toMatchObject({ learned: false });
    expect(learnCulinaryArt(r.varTree, "十年老汤温养诀").varTree.世界.灶艺.manuals).toEqual(["ART-02", "ART-12"]); // 按名字也能学
    expect(getLearnedCulinaryArts(r.varTree).map((m) => m.name)).toEqual(["溪边薄片功"]);
  });
});

describe("cookMod 实际效果", () => {
  const base = { special: { 根骨: 5, 悟性: 5, 体魄: 5, 身法: 5 }, cookware: { quality: "白" }, items: [], day: 0 };

  it("技法加点：溪边薄片功让「片」总分 +4，别的技法不变", () => {
    const plain = cookScore({ ...base, ledger: ledgerWith([]), techniqueId: "片" }).total;
    expect(cookScore({ ...base, ledger: ledgerWith(["ART-02"]), techniqueId: "片" }).total).toBe(plain + 4);
    expect(cookScore({ ...base, ledger: ledgerWith(["ART-02"]), techniqueId: "炖" }).total).toBe(cookScore({ ...base, ledger: ledgerWith([]), techniqueId: "炖" }).total);
  });

  it("内功项加点与配合度加点落进五项拆分", () => {
    const a = cookScore({ ...base, ledger: ledgerWith([]), techniqueId: "炖" });
    const b = cookScore({ ...base, ledger: ledgerWith(["ART-11", "ART-45"]), techniqueId: "炖" });
    expect(b.parts.internal).toBe(a.parts.internal + 4);
    expect(b.parts.synergy).toBe(Math.min(100, a.parts.synergy + 10));
  });

  it("天烹归元诀：普通食材下锅保底 80", () => {
    expect(cookScore({ ...base, ledger: ledgerWith(["ART-50"]), techniqueId: "炖" }).total).toBeGreaterThanOrEqual(80);
  });

  it("寒掌锁鲜心经：随身保鲜延长 1 天（新鲜度与评分同口径）", () => {
    const item = { name: "狼曲冷水鱼", tags: ["食材", "鱼"], bornDay: 0, freshnessDays: 2 };
    expect(freshnessOf(item, 2).state).not.toBe("新鲜");
    expect(freshnessOf(item, 2, aggregateCulinaryArtCookMods(tree(["ART-14"])).freshDays).state).toBe("新鲜");
  });

  it("十年老汤温养诀：包浆所需连胜从 5 道降到 3 道", () => {
    const cook = (ledger) => recordPatinaCook(ledger, { cookwareName: "孟记熟铁炒锅", techniqueId: "炒", score: 85 });
    let plain = ledgerWith([]); let learned = ledgerWith(["ART-12"]);
    for (let i = 0; i < 3; i += 1) { plain = cook(plain); learned = cook(learned); }
    expect(plain.patina["孟记熟铁炒锅"].level).toBe(0);
    expect(learned.patina["孟记熟铁炒锅"].level).toBe(1);
  });

  it("冰火同炉镇心诀：邪道/毒料压制值 +20", () => {
    const args = { special: { 根骨: 5, 悟性: 5 }, techniqueId: "炖" };
    expect(poisonControlOf({ ...args, ledger: ledgerWith(["ART-20"]) }) - poisonControlOf({ ...args, ledger: ledgerWith([]) })).toBe(20);
  });

  it("灶头小曲快酿法：出酒天数 -1（下限 1 日）", () => {
    const recipe = { ageDays: 3, family: "黄酒" };
    expect(dueDayOf(recipe, 0, 10, aggregateCulinaryArtCookMods(tree(["ART-37"])).brewDaysCut)).toBe(12);
    expect(dueDayOf({ ageDays: 1, family: "黄酒" }, 0, 10, 3)).toBe(11);
  });
});

describe("combatMod 实际效果", () => {
  it("伤害倍率、破防（仅对手起守势时）与暴击：没学功法系数恒为 1 且不掷骰", () => {
    const roll = vi.fn(() => 0);
    expect(manualDamageCoef({}, {}, roll)).toBe(1);
    expect(roll).not.toHaveBeenCalled();
    const atk = { manualMods: { damage: 0.1, pierce: 0.2, crit: 0.1, critDamage: 0.1 } };
    expect(manualDamageCoef(atk, { move: { type: "攻击" } }, () => 0.99)).toBeCloseTo(1.1);
    expect(manualDamageCoef(atk, { move: { type: "防御" } }, () => 0.99)).toBeCloseTo(1.1 * 1.2);
    expect(manualDamageCoef(atk, { move: { type: "攻击" } }, () => 0)).toBeCloseTo(1.1 * 1.6);
  });

  it("状态触发率加成与抗性只作用于招式本就带的状态", () => {
    const move = { confuseChance: 0.5 };
    const sure = { manualMods: { statusChance: { 气乱: 0.5 } } };
    const immune = { manualMods: { statusResist: { 气乱: 0.5 } } };
    const rng = vi.spyOn(Math, "random");
    expect(rollStatusApply(move, sure, null)).toBe("气乱");
    expect(rollStatusApply(move, null, immune)).toBeNull();
    expect(rollStatusApply({ name: "无状态招" }, sure, null)).toBeNull(); // 不凭空新增状态
    rng.mockRestore();
  });

  it("命中压低对手闪避；先手值折算等效身法", () => {
    const result = {};
    applyDodgeResult(result, { move: { dodgeChance: 0.05 } }, "B", { manualMods: { accuracy: 0.1 } }, "A");
    expect(result.dodgeSuccessB).toBeUndefined();
    expect(firstStrikeBonus({ manualMods: { firstStrike: 8 } })).toBe(2);
  });

  it("团战玩家单位从账本挂上功法修正，气血上限按 hpMax 抬高", () => {
    const char = { name: "你", hp: [100, 100], special: {}, waigong: 0, neigong: 0 };
    const plain = buildPlayerUnit({ playerChar: char, varTree: tree([]) });
    const learned = buildPlayerUnit({ playerChar: char, varTree: tree(["ART-17", "ART-50"]) });
    expect(plain.manualMods).toBeNull();
    expect(learned.manualMods).toMatchObject({ hpMax: 0.05, damage: 0.1 });
    expect(learned.hp[1]).toBeGreaterThan(plain.hp[1]);
    expect(charWithManualCombat(char, tree([]))).toBe(char);
  });
});

describe("上限与护栏", () => {
  it("学满 50 门：每项汇总都不超过上限", () => {
    const check = (mods) => {
      for (const [k, v] of Object.entries(mods)) {
        if (typeof v === "object") for (const x of Object.values(v)) expect(x, k).toBeLessThanOrEqual(MOD_CAPS[k]);
        else expect(v, k).toBeLessThanOrEqual(MOD_CAPS[k]);
      }
    };
    check(aggregateCulinaryArtCookMods(tree(all)));
    check(aggregateCulinaryArtCombatMods(tree(all)));
  });

  it("厨武潜能日上限 15 不被功法突破；分号日上限仍是 120", () => {
    expect(POT_DAILY_CAP).toBe(15);
    expect(NETWORK_DAILY_CAP).toBe(120);
    let ledger = { ...ledgerWith(all), potDay: 3, potToday: 0 };
    let total = 0;
    for (let i = 0; i < 10; i += 1) {
      const g = potGainFor("片", ledger, 3, () => 0.99);
      total += g;
      ledger = { ...ledger, potToday: ledger.potToday + g };
    }
    expect(total).toBe(15);
  });

  it("视图：全表带已学标记与六类统计；没学功法时战斗修正为 null", () => {
    const v = culinaryManualView({ varTree: tree(["ART-01", "ART-45"]) });
    expect(v).toMatchObject({ total: 50, learned: 2 });
    expect(v.byGroup.刀剑片斩).toEqual({ total: 10, learned: 1 });
    expect(v.manuals.filter((m) => m.learned).map((m) => m.id)).toEqual(["ART-01", "ART-45"]);
    expect(manualCombatModsOf({})).toBeNull();
    expect(manualCombatModsOf(tree(["ART-21"]))).toEqual({ dodge: 0.03 });
  });
});
