// 武学十七功与战斗数值平衡回归：公式缺陷（打断仍生效/闪身仍反打/forceCrit 数值失效/
// 防御招特效不触发/引爆不跟熟练度/施毒不记成功）与全阶数值曲线模拟。
import { describe, expect, it } from "vitest";
import { setSeed } from "../../../utils/rng.js";
import { resolveTurn } from "./resolveTurn.js";
import { MOVE_TYPE } from "./moveTypes.js";
import { forceCritMultiplier, rollCrit, atkOfV2, npcCombatDims } from "./martialCombat.js";
import { SKILL_CATALOG, makeSkillEntry } from "../../data/kungfu/qucuoKungfu.js";
import { STARTER_SKILLS } from "../../data/kungfu/starterKungfu.js";
import { CLASSIC_STARTER_SKILLS } from "../../data/kungfu/classicKungfu.js";
import { deriveMoveFromSkill } from "../npc/npcSkillMoves.js";
import { npcCombatDimsIfOn } from "./martialCombat.js";
import { hpFromNeigong, atkFromWaigong } from "../npc/npcStats.js";
import { runTeamTurn } from "./teamBattleEngine.js";

const side = (move, extra = {}) => ({
  move,
  hp: [500, 500],
  energy: [10, 10],
  special: { 身法: 5 },
  baseAtk: 20,
  equipAtk: 0,
  equipDef: 0,
  statusSlots: { control: null, drain: null, mark: null },
  ...extra,
});
const allCatalog = Object.values(SKILL_CATALOG).flat();
const findCatalog = (id) => allCatalog.find((s) => s.id === id);

describe("武学目录数值口径", () => {
  it("forceCrit 一律是攻击招上的对象倍率，且倍率在 1.0–2.5 之间", () => {
    const bad = [];
    for (const s of [...allCatalog, ...STARTER_SKILLS, ...CLASSIC_STARTER_SKILLS]) {
      if (s.forceCrit === undefined) continue;
      const ok = s.moveType === MOVE_TYPE.ATTACK
        && typeof s.forceCrit === "object" && s.forceCrit !== null
        && Number.isFinite(Number(s.forceCrit.multiplier))
        && Number(s.forceCrit.multiplier) >= 1 && Number(s.forceCrit.multiplier) <= 2.5;
      if (!ok) bad.push(`${s.name}(${s.moveType}) ${JSON.stringify(s.forceCrit)}`);
    }
    expect(bad, `forceCrit 写法/槽位不合法：${bad.join("、")}`).toEqual([]);
  });

  it("武馆目录的 moveType 全是三个上阵槽之一（含内功/轻功条目）", () => {
    const slots = new Set(Object.values(MOVE_TYPE));
    const bad = allCatalog.filter((s) => !slots.has(s.moveType)).map((s) => `${s.name}(${s.moveType})`);
    expect(bad, `不在攻击/防御/状态三槽的条目：${bad.join("、")}`).toEqual([]);
  });

  it("防御武学入门不再是负收益：基础减伤不劣于白色保底硬架 0.6", () => {
    const guards = allCatalog.filter((s) => s.type === "招式" && s.moveType === "防御");
    expect(guards.length).toBeGreaterThan(10);
    for (const s of guards) {
      const mv = deriveMoveFromSkill({ ...makeSkillEntry(s), stage: "入门" });
      expect(mv.baseDamageMultiplier, s.name).toBeLessThanOrEqual(0.6);
    }
    const top = deriveMoveFromSkill({ ...makeSkillEntry(guards[0]), stage: "登峰造极" });
    expect(top.baseDamageMultiplier).toBeLessThan(0.3);
  });

  it("刀锈入喉的爆发落到下一击，搏狼鞭法的必重击倍率是 1.55", () => {
    const daoxiu = deriveMoveFromSkill({ ...makeSkillEntry(findCatalog("kf_rec_daoxiu")), stage: "入门" });
    expect(daoxiu.forceCrit).toBeUndefined();
    expect(daoxiu.nextAttackBonus).toBeCloseTo(0.35, 5);
    const bolang = findCatalog("kf_yuquan_bolang");
    expect(bolang.forceCrit).toEqual({ multiplier: 1.55 });
    expect(forceCritMultiplier(bolang.forceCrit)).toBeCloseTo(1.55, 5);
  });
});

describe("招式被打断/截断时不再白拿收益", () => {
  const strike = { name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 };

  it("状态招被攻击克中：回血、自解、蓄势失效；耗气照付、回气仍作防锁死保底", () => {
    setSeed(1);
    const r = resolveTurn(
      side(strike),
      side({ name: "校场歇鼓", type: MOVE_TYPE.STATUS, energyCost: 2, energyRestore: 7, hpRestore: 0.1, nextAttackBonus: 0.3, dispelSelf: true }),
    );
    expect(r.interruptedB).toBe(true);
    expect(r.energyDeltaB).toBe(5);
    expect(r.hpRestoreB).toBe(0);
    expect(r.pendingAtkBonusToB).toBe(0);
    expect(r.dispelSelfB).toBe(false);
  });

  it("状态招未被攻击打断时回气、回血、蓄势、自解正常生效", () => {
    setSeed(1);
    const r = resolveTurn(
      side({ name: "调息甲", type: MOVE_TYPE.STATUS, energyCost: 2, energyRestore: 7, hpRestore: 0.1, nextAttackBonus: 0.3, dispelSelf: true }),
      side({ name: "调息乙", type: MOVE_TYPE.STATUS, energyCost: 2, energyRestore: 4 }),
    );
    expect(r.interruptedA).toBe(false);
    expect(r.energyDeltaA).toBe(5);
    expect(r.hpRestoreA).toBe(50);
    expect(r.pendingAtkBonusToA).toBeCloseTo(0.3, 5);
    expect(r.dispelSelfA).toBe(true);
  });

  it("药物 fromItem 照旧在挨打时生效", () => {
    setSeed(1);
    const r = resolveTurn(side(strike), side({ name: "金创药", type: MOVE_TYPE.STATUS, fromItem: true, energyCost: 0, hpRestore: 0.2, energyRestore: 3 }));
    expect(r.interruptedB).toBe(true);
    expect(r.hpRestoreB).toBe(100);
    expect(r.energyDeltaB).toBe(3);
  });
});

describe("闪身撤销架招反打与应对回气", () => {
  it("闪开时招式自带反击比率与应对回气一并撤销，攻方不受反伤", () => {
    setSeed(1);
    const r = resolveTurn(
      side({ name: "试招", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 }),
      side({ name: "听桥", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, dodgeChance: 1, onCounterSuccessDamageRatio: 1, onCounterSuccessEnergyGain: 4 }),
    );
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.damageToA).toBe(0);
    expect(r.damageToB).toBe(0);
    expect(r.counterSuccessB).toBe(false);
    expect(r.energyDeltaB).toBe(-2);
    expect(r.blockCounterB || 0).toBe(0);
  });

  it("没有闪开时反击与回气照常结算", () => {
    setSeed(1);
    const r = resolveTurn(
      side({ name: "试招", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 }),
      side({ name: "听桥", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, onCounterSuccessDamageRatio: 1, onCounterSuccessEnergyGain: 4 }),
    );
    expect(r.counterSuccessB).toBe(true);
    expect(r.damageToA).toBeGreaterThan(0);
    expect(r.energyDeltaB).toBe(2);
  });
});

describe("闪身撤销全部架招回气（含仅回气/反弹加回气/反击加回气）", () => {
  const strike = { name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 };

  it("听桥·佛光闪身：反弹与应对回气 6 点一并撤销", () => {
    setSeed(1);
    const r = resolveTurn(
      side(strike),
      side({ name: "听桥·佛光", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, dodgeChance: 1, doubleReflectDamage: true, onCounterSuccessEnergyGain: 6 }),
    );
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.energyDeltaB).toBe(-2);
    expect(r.damageToA).toBe(0);
  });

  it("磐石桩闪身：无反击比率也撤销格挡回气", () => {
    setSeed(1);
    const r = resolveTurn(
      side(strike),
      side({ name: "磐石桩", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.4, energyCost: 2, dodgeChance: 1, onCounterSuccessEnergyGain: 2 }),
    );
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.energyDeltaB).toBe(-2);
  });

  it("反击加回气闪身：回气撤销且反击落空", () => {
    setSeed(1);
    const r = resolveTurn(
      side(strike),
      side({ name: "截手九式", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, dodgeChance: 1, onCounterSuccessDamageRatio: 0.35, onCounterSuccessEnergyGain: 4 }),
    );
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.energyDeltaB).toBe(-2);
    expect(r.damageToA).toBe(0);
  });

  it("未闪开正常架住：回气照常到账", () => {
    setSeed(1);
    const r = resolveTurn(
      side(strike),
      side({ name: "听桥·佛光", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, doubleReflectDamage: true, onCounterSuccessEnergyGain: 6 }),
    );
    expect(r.dodgeSuccessB || false).toBe(false);
    expect(r.energyDeltaB).toBe(4);
  });
});

describe("防御招附毒须实际架住且未被闪开", () => {
  const guard = { name: "听香避瘴势", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, onCounterSuccessDamageRatio: 0.35, applyStatus: "淬毒", statusChance: 1 };

  it("完全无视防御的来招破防后不触发施毒", () => {
    setSeed(1);
    const r = resolveTurn(side(guard), side({ name: "纵目剑法", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, ignoreDefense: true }));
    expect(r.dodgeSuccessB || false).toBe(false);
    expect(r.damageToA).toBeGreaterThan(0);
    expect(r.statusAppliedToB ?? null).toBeNull();
    expect(r.statusSuccessA || false).toBe(false);
  });

  it("部分破防时剩余伤害仍被格挡，照常判定施毒", () => {
    setSeed(1);
    const r = resolveTurn(side(guard), side({ name: "大雪金刚掌", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, ignoreDefenseRatio: 0.2 }));
    expect(r.dodgeSuccessB || false).toBe(false);
    expect(r.statusAppliedToB).toBe("淬毒");
    expect(r.statusSuccessA).toBe(true);
  });

  it("部分破防仅受附毒威胁的十七功攻方也能掷一次闪身并避开淬毒", () => {
    setSeed(7);
    const v2 = { version: 2, dims: { 内功: 50, 硬功: 50, 耳功: 90 }, arts: {}, carry: {} };
    const attacker = side(
      { name: "大雪金刚掌", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, ignoreDefenseRatio: 0.2 },
      { martialDims: v2 },
    );
    const r = resolveTurn(side(guard), attacker);
    expect(r.damageToB).toBe(0);
    expect(r.counterSuccessA || false).toBe(false);
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.statusAppliedToB ?? null).toBeNull();
    expect(r.statusSuccessA || false).toBe(false);
  });

  it("防方闪开使附毒作废后，攻方不因已作废的附毒记闪身（A/B 互换）", () => {
    const v2 = { version: 2, dims: { 内功: 50, 硬功: 50, 耳功: 90 }, arts: {}, carry: {} };
    const atkMove = { name: "大雪金刚掌", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, ignoreDefenseRatio: 0.2 };
    const dodgingGuard = { ...guard, dodgeChance: 1 };

    setSeed(7);
    const r1 = resolveTurn(side(dodgingGuard), side(atkMove, { martialDims: v2 }));
    expect(r1.dodgeSuccessA).toBe(true);
    expect(r1.dodgeSuccessB || false).toBe(false);
    expect(r1.statusAppliedToB ?? null).toBeNull();

    setSeed(7);
    const r2 = resolveTurn(side(atkMove, { martialDims: v2 }), side(dodgingGuard));
    expect(r2.dodgeSuccessB).toBe(true);
    expect(r2.dodgeSuccessA || false).toBe(false);
    expect(r2.statusAppliedToA ?? null).toBeNull();
  });

  it("攻方闪开架招反击时不触发施毒", () => {
    setSeed(1);
    const r = resolveTurn(
      side(guard),
      side({ name: "闪避直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, dodgeChance: 1 }),
    );
    expect(r.dodgeSuccessB).toBe(true);
    expect(r.statusAppliedToB ?? null).toBeNull();
    expect(r.statusSuccessA || false).toBe(false);
  });

  it("正常架住时触发施毒并记账", () => {
    setSeed(1);
    const r = resolveTurn(side(guard), side({ name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 }));
    expect(r.statusAppliedToB).toBe("淬毒");
    expect(r.statusSuccessA).toBe(true);
  });
});

describe("组队战空转招不继承装备特效", () => {
  const statusMove = (id, name) => ({ id, name, type: MOVE_TYPE.STATUS, energyCost: 0, energyRestore: 5 });

  it("未互相选中的状态招交锋不从占位方发出封气与耗气惩罚", () => {
    setSeed(1);
    const ally = {
      id: "p", name: "玩家", side: "ally", alive: true,
      hp: [500, 500], energy: [10, 10], statusSlots: { control: null, drain: null, mark: null },
      special: { 身法: 1 }, baseAtk: 20, equipAtk: 0, equipDef: 0,
      equipEffects: { freezeEnergyRecovery: true, enemyCostPenalty: { value: 2, turns: 2 } },
    };
    const enemy = (id, speed) => ({
      id, name: id, side: "enemy", alive: true,
      hp: [500, 500], energy: [5, 10], statusSlots: { control: null, drain: null, mark: null },
      special: { 身法: speed }, baseAtk: 20, equipAtk: 0, equipDef: 0,
    });
    const e1 = enemy("e1", 5);
    const e2 = enemy("e2", 9);
    const intents = {
      p: { move: statusMove("p_rec", "调息"), targetId: "e1" },
      e1: { move: statusMove("e1_rec", "调息"), targetId: "p" },
      e2: { move: statusMove("e2_rec", "调息"), targetId: "p" },
    };
    const { updatedEnemy, turnLog } = runTeamTurn([ally], [e1, e2], intents);
    const e2After = updatedEnemy.find((u) => u.id === "e2");
    expect(e2After.frozen).toBe(false);
    expect(e2After.costPenalty).toBeNull();
    const e2Clash = turnLog.find((l) => l.actor.id === "e2");
    expect(e2Clash.target.move).toBeNull();
    expect(e2Clash.result.freezeEnergyToA || false).toBe(false);
    expect(e2Clash.result.costPenaltyToA || null).toBeNull();
  });
});

describe("被压死的特效重新接线", () => {
  it("防御招附带的施毒在架住时生效，被闪开时不生效", () => {
    setSeed(1);
    const guard = { name: "听香避瘴势", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5, energyCost: 2, applyStatus: "淬毒", statusChance: 1 };
    const hit = resolveTurn(side(guard), side({ name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1 }));
    expect(hit.statusAppliedToB).toBe("淬毒");
    expect(hit.statusSuccessA).toBe(true);
    const dodged = resolveTurn(side({ ...guard, dodgeChance: 1 }), side({ name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1 }));
    expect(dodged.dodgeSuccessA).toBe(true);
    expect(dodged.statusAppliedToB).toBeNull();
  });

  it("普通状态/攻击施毒成功也会记 statusSuccess，下一击趁中招追击生效", () => {
    setSeed(1);
    const applied = resolveTurn(
      side({ name: "麻穴指", type: MOVE_TYPE.STATUS, energyCost: 2, applyStatus: { name: "麻穴", chance: 1 } }),
      side({ name: "守势", type: MOVE_TYPE.DEFENSE, baseDamageMultiplier: 0.5 }),
    );
    expect(applied.statusAppliedToB).toBe("麻穴");
    expect(applied.statusSuccessA).toBe(true);
    const atk = { name: "追打", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, afterStatusBonus: 0.5 };
    const plain = resolveTurn(side(atk), side({ name: "调息", type: MOVE_TYPE.STATUS }));
    const chase = resolveTurn(side(atk, { lastStatusApplied: true }), side({ name: "调息", type: MOVE_TYPE.STATUS }));
    expect(plain.damageToB).toBeGreaterThan(0);
    expect(chase.damageToB).toBeGreaterThan(plain.damageToB);
  });

  it("带 nullifyStatusOnHit 的攻招克制控制类专属状态招：必抢在身前、心法不散也无效", () => {
    const atk = { name: "峨眉剑法", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, nullifyStatusOnHit: true };
    const sig = { name: "魇梦深渊", type: MOVE_TYPE.STATUS, signature: true, energyCost: 5, applyStatus: { name: "麻穴" } };
    for (let seed = 1; seed <= 60; seed += 1) {
      setSeed(seed);
      const r = resolveTurn(side(atk, { special: { 身法: 10 } }), side(sig, { special: { 身法: 1 } }));
      expect(r.damageToB, `seed ${seed}`).toBeGreaterThan(0);
      expect(r.interruptedB, `seed ${seed}`).toBe(true);
      expect(r.statusAppliedToA, `seed ${seed}`).toBeNull();
    }
  });

  it("力竭/状态招对撞时封冻回气与耗气惩罚同样生效", () => {
    const freeze = { name: "都江古堰势", type: MOVE_TYPE.STATUS, energyCost: 2, enemyCostPenalty: { value: 2, turns: 2 }, freezeEnergyRecovery: true };
    const r = resolveTurn(side(freeze), side({ name: "调息", type: MOVE_TYPE.STATUS, energyCost: 2, energyRestore: 4 }));
    expect(r.freezeEnergyToB).toBe(true);
    expect(r.costPenaltyToB).toEqual({ value: 2, turns: 2 });
  });
});

describe("十七功数值公式与曲线", () => {
  it("forceCrit 数字倍率在裸单位与十七功口径都被识别", () => {
    expect(forceCritMultiplier(1.55)).toBe(1.55);
    expect(forceCritMultiplier({ multiplier: 1.4 })).toBe(1.4);
    expect(forceCritMultiplier(true)).toBe(1.8);
    const md = { version: 2, dims: { 眼功: 0 }, arts: {} };
    expect(rollCrit({ move: { type: MOVE_TYPE.ATTACK, forceCrit: 1.55 }, martialDims: md })).toBe(1.55);
    expect(rollCrit({ move: { type: MOVE_TYPE.ATTACK, forceCrit: { multiplier: 1.4 } }, martialDims: md })).toBe(1.5);
    const a = { name: "搏狼", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, forceFirst: true, forceCrit: 1.55 };
    const b = { name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 };
    setSeed(1);
    const numeric = resolveTurn(side(a), side(b));
    setSeed(1);
    const object = resolveTurn(side({ ...a, forceCrit: { multiplier: 1.55 } }), side(b));
    expect(numeric.damageToB).toBe(object.damageToB);
  });

  it("印记引爆按十七功出招熟练度缩放，不落回兼容外功 baseAtk", () => {
    const md = { version: 2, dims: { 内功: 30, 眼功: 0, 耳功: 0, 硬功: 30, 软功: 0, 轻功: 10 }, arts: { 剑法: 80 }, carry: {} };
    const move = { name: "两仪剑法", id: "kf_classic_liangyi", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2, sourceSkill: "两仪剑法", detonateMark: { perStackRatio: 0.5 } };
    const attacker = side(move, { martialDims: md, waigong: 20, baseAtk: atkFromWaigong(20), equipAtk: 0 });
    expect(atkOfV2(attacker, move)).toBeGreaterThan(attacker.baseAtk * 2);
    const dummy = side({ name: "调息", type: MOVE_TYPE.STATUS });
    const clean = resolveTurn(attacker, dummy);
    const marked = { ...dummy, statusSlots: { control: null, drain: null, mark: { name: "内伤", stacks: 2 } } };
    const boom = resolveTurn(attacker, marked);
    const extra = boom.damageToB - clean.damageToB;
    expect(boom.markDetonatedOnB).toBe(2);
    expect(extra).toBe(Math.round((atkOfV2(attacker, move) + attacker.equipAtk) * 0.5 * 2));
    expect(extra).toBeGreaterThan(Math.round((attacker.baseAtk + attacker.equipAtk) * 0.5 * 2));
  });

  it("六阶同阶模拟：普攻命中不为零、不秒杀，伤害占比落在 10%–30% 区间", () => {
    for (const cap of [0, 1, 2, 3, 4, 5]) {
      const ng = Math.min(100, Math.round(5 + cap * 18));
      const special = { 体魄: 3 + cap, 根骨: 3 + cap, 身法: 3 + cap, 悟性: 3 + cap };
      const npc = { special, neigong: ng, waigong: ng, baseAtk: atkFromWaigong(ng) };
      const md = npcCombatDims(npc);
      const hp = hpFromNeigong(ng, special.体魄);
      const mk = (move) => side(move, { special, neigong: ng, waigong: ng, baseAtk: atkFromWaigong(ng), hp: [hp, hp], martialDims: md });
      const strike = { name: "直拳", type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1, energyCost: 2 };
      const dummy = { name: "调息", type: MOVE_TYPE.STATUS, energyCost: 0 };
      let total = 0, hits = 0;
      for (let seed = 1; seed <= 60; seed += 1) {
        setSeed(seed);
        const r = resolveTurn(mk(strike), mk(dummy));
        if (r.dodgeSuccessB) continue;
        expect(r.damageToB, `cap ${cap} seed ${seed}`).toBeGreaterThan(0);
        expect(r.damageToB, `cap ${cap} seed ${seed}`).toBeLessThan(hp);
        total += r.damageToB; hits += 1;
      }
      expect(hits).toBeGreaterThan(40);
      const ratio = total / hits / hp;
      expect(ratio, `cap ${cap}`).toBeGreaterThan(0.1);
      expect(ratio, `cap ${cap}`).toBeLessThan(0.3);
    }
  });

  it("全目录攻招在十七功同阶下都能打出正伤害（无零伤害死招）", () => {
    const cap = 3;
    const ng = Math.min(100, Math.round(5 + cap * 18));
    const special = { 体魄: 3 + cap, 根骨: 3 + cap, 身法: 3 + cap, 悟性: 3 + cap };
    const npc = { special, neigong: ng, waigong: ng, baseAtk: atkFromWaigong(ng) };
    const md = npcCombatDimsIfOn(npc) || npcCombatDims(npc);
    const hp = hpFromNeigong(ng, special.体魄);
    const mk = (move) => side(move, { special, neigong: ng, waigong: ng, baseAtk: atkFromWaigong(ng), hp: [hp, hp], martialDims: md });
    const attacks = allCatalog.filter((s) => s.moveType === "攻击");
    for (const def of attacks) {
      const mv = deriveMoveFromSkill({ ...makeSkillEntry(def), stage: "入门" });
      setSeed(7);
      const r = resolveTurn(mk(mv), mk({ name: "调息", type: MOVE_TYPE.STATUS, energyCost: 0 }));
      if (r.dodgeSuccessB) continue; // 闪身是合法零伤，不是死招
      expect(r.damageToB, def.name).toBeGreaterThan(0);
    }
  });
});
