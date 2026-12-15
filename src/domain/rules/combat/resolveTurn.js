// 切磋战斗 · 回合结算引擎
// 输入双方这回合选的招式（及跨回合状态），输出结构化结果：谁生效、扣多少血/能量、
// 施加什么状态、给对方留下什么后续影响。全本地数值计算，AI 不参与判定，只把算好的
// 结果包装成文字。
//
// 【本轮大改】统一战力（baseAtk 由外功算、见 npcGeneration.atkFromWaigong）+ 复活
// 一批此前"声明了但没结算分支"的死 flag（forceFirst/ignoreDefense/onCounterFail 等）+
// 新增读牌/耗气/蓄势等跨回合特效。跨回合信息通过 side 上的 lastCounterSuccess/
// pendingAtkBonus/costPenalty 传入，结果里通过 counterSuccess*/pendingAtkBonusTo*/
// costPenaltyTo*/freezeEnergyTo*/defenseBroken* 传出，由 DuelScreen 存进下一回合。

import { random } from "../../../utils/rng.js";
import { MOVE_TYPE, resolveMatchupRule } from "./moveTypes.js";
import { resolveDefenseBlock } from "./resolveDefenseBlock.js";
import { applyDodgeResult, rollDodge } from "./dodgeTurn.js";
import { rollStatusApply } from "./resolveStatus.js";
import { applyStatus, tickStatusEffects } from "./statusEffects.js";
import { defFromNeigong } from "../npc/npcGeneration.js";
import { moveScarKindHit, SCAR_VULN_MULTIPLIER } from "../nemesis/nemesisScarVuln.js";
import { firstStrikeBonus, defenseCoefBonus, manualDamageCoef } from "./martialDims.js";
import { v2Of, strengthTier, speedOfV2, atkOfV2, defenseValueV2, rollCrit, forceCritMultiplier } from "./martialCombat.js";

const BASE_ATK = 20; // baseAtk 缺省兜底（正常玩家/NPC 都会带上按外功算好的 baseAtk）

// 防御力 = (基础防御力+装备防御力) × 防御系数(招式) × 根骨系数，只在防御类招式
// 判定生效那一回合才结算（不是被动全程生效——护甲穿着不代表白天黑夜都在减伤，
// 是"这一回合选择了防御"才用上）。防御系数直接从招式自带的 baseDamageMultiplier
// 换算——那个字段原本是"折扣后还剩多少伤害"（0.05~0.6，越小防得越好），这里用
// (1-baseDamageMultiplier) 反过来当"防御力发挥比例"（招式折扣越狠，说明这招本身
// 越擅长防御，装备/内功的防御力这次也发挥得越充分），不新增字段、不改动
// moveArchetypes.js 已经调好的招式强度曲线。
function calcDefenseValue(defenderSide, defenseMove) {
  // 十七功单位（PR B）：内功定基础防御、护体读根骨档位、硬功与功法防御乘在外层
  if (v2Of(defenderSide)) return defenseValueV2(defenderSide, defenseMove, defFromNeigong);
  const armorDef = defenderSide?.equipDef ?? 0;
  const baseDef = defFromNeigong(defenderSide?.neigong ?? 0);
  const genGuCoef = 0.8 + (defenderSide?.special?.根骨 ?? 5) * 0.04; // 0.8~1.2，同力量系数同款写法
  const defenseEffectRatio = 1 - (defenseMove?.baseDamageMultiplier ?? 0.6);
  // MARTIAL-1 接缝：硬功加成防御系数（无 martialDims 时恰为 ×1，行为不变）
  const hardCoef = 1 + defenseCoefBonus(defenderSide);
  return Math.round((baseDef + armorDef) * defenseEffectRatio * genGuCoef * hardCoef);
}

// 计算一次技能命中的基础伤害。
// 伤害 = (基础攻击力 + 装备攻击力) × 招式倍率 × 力量系数(体魄)
// 【本轮修正双重计算】外功已经通过 baseAtk（atkFromWaigong）体现、内功已经通过
// 气血上限（hpFromNeigong）体现，所以这里不再乘 waigong/neigong 系数——否则外功
// 内功各顶两遍，伤害爆炸、一击秒杀。现在分工干净：外功=攻击段位(baseAtk)、
// 内功=生存段位(气血)、体魄=同档内的力量微调、武学=招式倍率、装备=额外攻击。
// critMul（PR B 看破）：只有出手伤害传入；反击基数、二倍反弹、印记引爆一律不乘
function calcBaseDamage(move, attacker, defender, critMul = 0) {
  const special = attacker?.special;
  const v2 = !!v2Of(attacker);
  // 十七功单位：力道读硬功档位，基础攻击按出招熟练度 P 取外功梯子
  const strengthCoef = v2 ? 0.8 + strengthTier(attacker) * 0.04 : 0.8 + (special?.体魄 ?? 5) * 0.04; // 0.8~1.2
  const atk = (v2 ? atkOfV2(attacker, move) : (attacker?.baseAtk ?? BASE_ATK)) + (attacker?.equipAtk ?? 0);

  let multiplier = move.baseDamageMultiplier ?? 1;

  // ── 博弈层（总纲第十二章）──
  if (move.selfSacrifice) {
    multiplier = move.selfSacrifice.damageMultiplier ?? multiplier;
  } else if (move.allInDamage) {
    const spentEnergy = attacker?.energy?.[0] ?? 0;
    multiplier = Math.max(0.5, spentEnergy / 2);
  } else if (move.lowHpBonus) {
    const hpRatio = (attacker?.hp?.[0] ?? 1) / Math.max(1, attacker?.hp?.[1] ?? 1);
    const lostRatioInTenths = Math.floor((1 - hpRatio) * 10);
    multiplier += move.lowHpBonus * lostRatioInTenths;
  }

  // ── 读牌型加成（C类）──
  if (move.highHpBonus) {
    const hpRatio = (attacker?.hp?.[0] ?? 1) / Math.max(1, attacker?.hp?.[1] ?? 1);
    if (hpRatio >= 0.8) multiplier += move.highHpBonus; // 满血/高血才加
  }
  if (move.selfDebuffBonus) {
    const hasDebuff = attacker?.statusSlots?.control || attacker?.statusSlots?.drain;
    if (hasDebuff) multiplier += move.selfDebuffBonus; // 自己带减益反而更狠
  }
  if (move.afterCounterBonus && attacker?.lastCounterSuccess) {
    multiplier += move.afterCounterBonus; // 上回合应对成功，乘胜追击
  }
  if (move.afterStatusBonus && attacker?.lastStatusApplied) {
    multiplier += move.afterStatusBonus; // 上回合成功施加状态/印记，趁对方气机紊乱补一记重手
  }
  if (attacker?.pendingAtkBonus) {
    multiplier += attacker.pendingAtkBonus; // 上回合蓄势兑现
  }
  // lowEnemyEnergyBonus 是"乘算"（趁对方能量枯竭下重手），放最后
  if (move.lowEnemyEnergyBonus) {
    const { threshold = 2, multiplier: m = 2 } = move.lowEnemyEnergyBonus;
    if ((defender?.energy?.[0] ?? 99) <= threshold) multiplier *= m;
  }

  // ── 神兵特效（乘算，放在最末）──
  // forceCrit（虎啸）：必定暴击，按 multiplier 倍率放大
  if (move.forceCrit && !v2) { // 十七功单位的必暴并进看破倍率，不叠乘
    multiplier *= forceCritMultiplier(move.forceCrit);
  }
  // justiceStrike（地藏）：对方带"不义"标记（终局对抗土司府势力）时伤害翻倍
  if (move.justiceStrike && defender?.factionUnjust) {
    multiplier *= 2;
  }

  // ── 宿敌旧伤弱点（WO-23C5，乘算最末）──
  // defender.scarKinds 由装配层注入（谱只读）：招式属性命中同类旧伤 ×1.1，
  // 多疤不叠、不同类无效果、不可辨认招式零效果。
  if (moveScarKindHit(move, defender?.scarKinds)) {
    multiplier *= SCAR_VULN_MULTIPLIER;
  }

  if (critMul > 0) multiplier *= critMul;
  return Math.round(atk * multiplier * strengthCoef * manualDamageCoef(attacker, defender, random, v2)); // COOK-12 功法伤害/破防/暴击（十七功单位暴击改在回合开始掷）
}

// 同类型对撞比"身法"（速度）；forceFirst 无视身法强行先手
function decideFirst(sideA, sideB) {
  if (sideA.move.forceFirst && !sideB.move.forceFirst) return "A";
  if (sideB.move.forceFirst && !sideA.move.forceFirst) return "B";
  // MARTIAL-1 接缝：轻功加成等效身法（无 martialDims 时 bonus 恰为 0，行为逐字不变）
  const speed = (side) => (v2Of(side) ? speedOfV2(side) : (side.special?.身法 ?? 5) + firstStrikeBonus(side));
  const sa = speed(sideA);
  const sb = speed(sideB);
  if (sa === sb) return random() < 0.5 ? "A" : "B";
  return sa > sb ? "A" : "B";
}

// 通用状态施加：兼容对象写法与字符串 + statusChance；confuseChance 视为施加"气乱"。
export function resolveTurn(sideA, sideB) {
  const result = {
    matchup: null, speedWinner: null, counterStatus: null,
    interruptedA: false, interruptedB: false,
    cancelledA: false, cancelledB: false,
    reflectedA: false, reflectedB: false,
    moveNameA: sideA.move?.name || "未明招式", moveNameB: sideB.move?.name || "未明招式",
    moveTypeA: sideA.move?.type || "状态", moveTypeB: sideB.move?.type || "状态",
    damageToA: 0, damageToB: 0, dodgeSuccessA: false, dodgeSuccessB: false,
    energyDeltaA: 0, energyDeltaB: 0,
    statusAppliedToA: null, statusAppliedToB: null,
    counterTriggered: false,
    // 博弈层
    selfHpCostA: 0, selfHpCostB: 0,
    moveGrowthA: null, moveGrowthB: null,
    // 本轮新增的跨回合传出字段
    counterSuccessA: false, counterSuccessB: false,        // 本回合谁应对成功（供下回合 afterCounterBonus）
    pendingAtkBonusToA: 0, pendingAtkBonusToB: 0,          // 蓄势：给下回合的威力加成
    costPenaltyToA: null, costPenaltyToB: null,            // 封穴：抬高对方后续耗气 {value,turns}
    freezeEnergyToA: false, freezeEnergyToB: false,        // 冻结对方下回合回气
    defenseBrokenA: false, defenseBrokenB: false,          // 防御被状态克穿，下回合防御失效
    moveCostReductionA: null, moveCostReductionB: null,    // permanentCostReductionOnUse
    consumedPendingA: false, consumedPendingB: false,      // 本回合是否消耗了蓄势加成
    // ── 第二/三批新增 ──
    statusSuccessA: false, statusSuccessB: false,          // 我方本回合是否成功给对方施加状态/印记（供下回合 afterStatusBonus）
    markAppliedToA: null, markAppliedToB: null,            // 本回合给对方叠的印记 {name, stacks, max}
    markDetonatedOnA: 0, markDetonatedOnB: 0,              // 本回合引爆了对方多少层印记（>0 时 DuelScreen 负责清空对方 mark 槽）
    dispelSelfA: false, dispelSelfB: false,                // 本回合我方是否驱散了自身控制/掉血状态
    dispelMarksA: false, dispelMarksB: false,              // 本回合我方是否连印记一并清掉（dispelAll 类药物）
    hpRestoreA: 0, hpRestoreB: 0,                           // 疗伤：本回合各自回复的气血量（由 DuelScreen 落到 hp 上，不超上限）
    notes: [],
  };

  // PR B 眼功·看破：回合开始每个出攻招的十七功单位至多掷一次（裸单位不掷，随机序列不变）
  const crit = { A: rollCrit(sideA), B: rollCrit(sideB) };
  const markCrit = (tag) => { if (crit[tag] > 0 && result[`damageTo${tag === "A" ? "B" : "A"}`] > 0) result[`crit${tag}`] = true; };
  const markSources = { move: {}, contact: {} };
  // 叠印记：把 move.applyMark 记成"给对方叠印"，并标记我方施加成功（触发下回合 afterStatusBonus）。
  // 支持 move.applyMarkChance（0~1）：装备特效叠上来的印记多带概率，掷骰命中才叠；
  // 招式自带的 applyMark 通常无 chance 字段（默认必叠，保持既有招式行为不变）。
  const markApply = (move, targetTag, winnerTag) => {
    if (!move.applyMark) return;
    const chance = move.applyMarkChance ?? 1;
    if (random() >= chance) return;
    const { name = "内伤", stacks = 1, max = 5 } = move.applyMark;
    result[`markAppliedTo${targetTag}`] = markSources.move[targetTag] = { name, stacks, max };
    result[`statusSuccess${winnerTag}`] = true;
  };
  // 引爆印记：读被引爆方当前印记层数，按 baseAtk×perStackRatio×层数 追加伤害，并标记清空。
  // 菩萨低眉「止水」叠出的「沉疴」：带「破」字的攻招命中亦可引爆（不顺带引爆其他印记）。
  // 引爆量单独算出（不落账），先手致死判定也要把它算进去（Devin Review：只看基础伤害会漏判，让对方还手）
  const detonationOf = (move, loserSide, attacker) => {
    const mk = loserSide.statusSlots?.mark;
    const stacks = mk?.stacks ?? 0;
    if (stacks <= 0) return null;
    const isBreakChenKe = !move.detonateMark
      && move.type === MOVE_TYPE.ATTACK
      && mk?.name === "沉疴"
      && String(move.name || "").includes("破");
    if (!move.detonateMark && !isBreakChenKe) return null;
    const perStack = move.detonateMark?.perStackRatio ?? 0.4;
    const baseAtk = v2Of(attacker) ? atkOfV2(attacker, move) : (attacker?.baseAtk ?? BASE_ATK);
    const atk = baseAtk + (attacker?.equipAtk ?? 0);
    return { amount: Math.round(atk * perStack * stacks), stacks, mk };
  };
  const detonate = (move, loserSide, dmgTargetTag, attacker) => {
    const det = detonationOf(move, loserSide, attacker);
    if (!det) return;
    const { stacks, mk } = det;
    result[`damageTo${dmgTargetTag}`] += det.amount;
    result[`markDetonatedOn${dmgTargetTag}`] = stacks;
    result.notes.push(`${move.name}震爆对方体内积压的${stacks}道${mk.name}，暗伤迸发`);
  };
  // 挨打反叠印（applyMarkOnHit，如欢喜法衣）：防御方的护甲带此特效时，攻击方一旦
  // 命中防御方，反被叠一道内伤印——"打这袍子的人自己沾暗伤"。defMove 是防御方的招
  // （已被 mergeMoveWithEquip 叠上护甲特效），attackerTag 是攻击方的标签。
  const applyMarkOnHitCheck = (defMove, defTag, attackerTag) => {
    if (!defMove.applyMarkOnHit) return;
    const chance = defMove.applyMarkChance ?? 1;
    if (random() >= chance) return;
    const mk = defMove.applyMark || { name: "内伤", stacks: 1, max: 5 };
    result[`markAppliedTo${attackerTag}`] = markSources.contact[attackerTag] = { name: mk.name ?? "内伤", stacks: mk.stacks ?? 1, max: mk.max ?? 5 };
    result.notes.push(`触及那身诡异衣料，一缕暗劲反噬，攻方隐隐添了内伤`);
  };

  const resolveAttackWin = (winnerIsA, { controlCounter = false } = {}) => {
    const winnerSide = winnerIsA ? sideA : sideB;
    const loserSide = winnerIsA ? sideB : sideA;
    const winnerMove = winnerSide.move;
    const loserMove = loserSide.move;
    const winnerTag = winnerIsA ? "A" : "B";
    const loserTag = winnerIsA ? "B" : "A";
    let damage = calcBaseDamage(winnerMove, winnerSide, loserSide, crit[winnerTag]);
    if (winnerMove.doubleVsStatus) {
      damage *= 2;
      result.notes.push(`${winnerMove.name}克中对方状态招式，威力倍增`);
    }
    result[`damageTo${loserTag}`] = damage;
    markCrit(winnerTag);
    if (loserMove.type === MOVE_TYPE.STATUS) {
      // 温和修正（斗蛐蛐实测高端局 3 回合终结：攻击克状态威力倍增+出手即打断，
      // 恰恰所有专属大招都是状态招，AI 学着不敢用）——成名绝学有其底蕴：
      // signature 状态招有 40% 概率心法不乱、硬吃伤害照常见效（伤害不免，只免打断）。
      if (loserMove.signature && !winnerMove.nullifyStatusOnHit && random() < 0.4) {
        result.notes.push(`${loserMove.name}虽被正面抢攻，心法凝定未曾散乱`);
        // 心法不散即招式见效：状态照施加、印记照叠、自益照发——否则"抵抗"只是
        // 空耗气力白挨打，专属大招依旧永无出场（Review finding 实证）。
        const st = rollStatusApply(loserMove, loserSide, winnerSide);
        if (st) { result[`statusAppliedTo${winnerTag}`] = st; result[`statusSuccess${loserTag}`] = true; }
        markApply(loserMove, winnerTag, loserTag);
        applySelfStatusMoveEffects(loserSide, loserTag, result);
      } else {
        result[`interrupted${loserTag}`] = true;
      }
    }
    if (controlCounter) {
      result.notes.push(`${loserMove.name}抢先运转不及，被${winnerMove.name}正面打断`);
    } else if (winnerMove.nullifyStatusOnHit) {
      result.notes.push(`${loserMove.name}尚未运转便被${winnerMove.name}生生打散，全无效果`);
    } else {
      result.notes.push(`${loserMove.name}尚未运转完全，便被${winnerMove.name}正面打断`);
    }
    applySelfStatusMoveEffects(winnerSide, winnerTag, result);
    markApply(winnerMove, loserTag, winnerTag);
    detonate(winnerMove, loserSide, loserTag, winnerSide);
  };

  const resolveStatusWin = (winnerIsA, counterKind = null) => {
    const winnerSide = winnerIsA ? sideA : sideB;
    const loserSide = winnerIsA ? sideB : sideA;
    const winnerMove = winnerSide.move;
    const loserMove = loserSide.move;
    const winnerTag = winnerIsA ? "A" : "B";
    const loserTag = winnerIsA ? "B" : "A";
    if (counterKind === "reflect") {
      result.notes.push(`${winnerMove.name}护体反劲截住${loserMove.name}，攻势被反弹`);
      result[`cancelled${loserTag}`] = true;
      result[`reflected${loserTag}`] = true;
    } else if (counterKind === "control") {
      result.notes.push(`${winnerMove.name}抢先点中${loserMove.name}，攻势被截断`);
      result[`cancelled${loserTag}`] = true;
    } else {
      result.notes.push(`${loserMove.name}只顾防住正面，却漏了${winnerMove.name}这一手`);
    }
    if (winnerMove.energyDiffDamage) {
      const damage = Math.abs((sideA.energy?.[0] ?? 0) - (sideB.energy?.[0] ?? 0)) * 3;
      result[`damageTo${loserTag}`] += damage;
    }
    if (winnerMove.doubleReflectDamage) {
      // WO-23C5 Review 修：反弹基数同样剥掉旧伤加成——只放大其受创，不壮其反弹
      const reflectSide = winnerSide?.scarKinds?.length ? { ...winnerSide, scarKinds: undefined } : winnerSide;
      const wouldBlock = calcBaseDamage(loserMove, loserSide, reflectSide);
      result[`damageTo${loserTag}`] += Math.round(wouldBlock * 2);
      result.notes.push(`${winnerMove.name}二倍反弹，力道尽数奉还`);
    }
    const status = rollStatusApply(winnerMove, winnerSide, loserSide);
    if (status) { result[`statusAppliedTo${loserTag}`] = status; result[`statusSuccess${winnerTag}`] = true; }
    markApply(winnerMove, loserTag, winnerTag);
    if (winnerMove.freezeEnergyRecovery) {
      result[`freezeEnergyTo${loserTag}`] = true;
      result.notes.push(`${loserMove.name === loserSide.move.name ? "对方" : ""}回气被封，下回合无法调息`);
    }
    if (winnerMove.enemyCostPenalty) {
      result[`costPenaltyTo${loserTag}`] = { ...winnerMove.enemyCostPenalty };
      result.notes.push(`${winnerMove.name}扰乱对方气机，其后数招出手愈发滞涩`);
    }
    applySelfStatusMoveEffects(winnerSide, winnerTag, result);
    if (loserMove.onCounterFailEnergyPenalty) {
      result[`energyDelta${loserTag}`] -= loserMove.onCounterFailEnergyPenalty;
      result.notes.push(`${loserMove.name}这一守赌错了方向，真气虚耗`);
    }
    if (loserMove.onCounterFailDefenseNullified) {
      result[`defenseBroken${loserTag}`] = true;
      result.notes.push("守势被看穿，门户大开，下回合再难守住");
    }
  };

  // 蓄势加成用掉就要清（标记给 DuelScreen 清除）
  if (sideA.pendingAtkBonus) result.consumedPendingA = true;
  if (sideB.pendingAtkBonus) result.consumedPendingB = true;

  const preDodge = {}; // 已在攻招硬碰里先掷过的闪避结果，收尾复用不重掷
  const rule = resolveMatchupRule(sideA.move, sideB.move);
  result.matchup = rule.winner;
  const handlers = {
    "collide-speed": () => {
      const winner = decideFirst(sideA, sideB);
      result.speedWinner = winner;
      const dmgA = calcBaseDamage(sideA.move, sideA, sideB, crit.A);
      const dmgB = calcBaseDamage(sideB.move, sideB, sideA, crit.B);
      // 先手致死判定与最终结算同一口径（Devin Review）：先掷后手一方的闪避（结果留给收尾复用），
      // 闪开了就不算致死；后手一方本招自带的回血（如装备回血）照样到账，也要算进去。
      const slowTag = winner === "A" ? "B" : "A";
      const slowSide = winner === "A" ? sideB : sideA;
      const fastSide = winner === "A" ? sideA : sideB;
      preDodge[slowTag] = rollDodge(slowSide, fastSide);
      const slowHeal = slowSide.move.hpRestore ? Math.round((slowSide.hp?.[1] ?? 100) * slowSide.move.hpRestore) : 0;
      const first = {
        dmg: (winner === "A" ? dmgA : dmgB) + (detonationOf(fastSide.move, slowSide, fastSide)?.amount || 0),
        targetHp: (slowSide.hp?.[0] ?? 1) + slowHeal,
        shield: slowSide.shield || 0,
      };
      const firstKills = !preDodge[slowTag] && Math.max(0, first.dmg - first.shield) >= first.targetHp;
      result.damageToB = dmgA;
      result.damageToA = dmgB;
      if (firstKills) { // 被先手击倒的一方招式取消：显式标 moveCancelledA/B 给战报（零伤害本身不等于取消）
        if (winner === "A") { result.damageToA = 0; result.moveCancelledB = true; result.notes.push(`${sideA.move.name}抢在身前一击制敌，对方再无还手之力`); }
        else { result.damageToB = 0; result.moveCancelledA = true; result.notes.push(`${sideB.move.name}抢先得手，你的攻势尚未递出便已落败`); }
      } else {
        result.notes.push(`同为攻招硬碰硬，${winner === "A" ? "你" : "对方"}快了半分`);
      }
      markCrit("A"); markCrit("B");
      if (!result.moveCancelledA) { markApply(sideA.move, "B", "A"); detonate(sideA.move, sideB, "B", sideA); } // 被先手击倒取消的一方：印记与引爆一并不施
      if (!result.moveCancelledB) { markApply(sideB.move, "A", "B"); detonate(sideB.move, sideA, "A", sideB); }
    },
    standoff: () => {
      result.speedWinner = decideFirst(sideA, sideB);
      result.notes.push("双方皆采守势，僵持不下，未有实质交锋");
    },
    each: () => {
      if (sideA.move.type === MOVE_TYPE.STATUS && sideB.move.type === MOVE_TYPE.STATUS) {
        result.speedWinner = decideFirst(sideA, sideB);
        const sa = rollStatusApply(sideA.move, sideA, sideB); if (sa) { result.statusAppliedToB = sa; result.statusSuccessA = true; }
        const sb = rollStatusApply(sideB.move, sideB, sideA); if (sb) { result.statusAppliedToA = sb; result.statusSuccessB = true; }
        markApply(sideA.move, "B", "A");
        markApply(sideB.move, "A", "B");
        for (const [wMove, lTag] of [[sideA.move, "B"], [sideB.move, "A"]]) {
          if (wMove.freezeEnergyRecovery) result[`freezeEnergyTo${lTag}`] = true;
          if (wMove.enemyCostPenalty) result[`costPenaltyTo${lTag}`] = { ...wMove.enemyCostPenalty };
        }
        applySelfStatusMoveEffects(sideA, "A", result);
        applySelfStatusMoveEffects(sideB, "B", result);
        result.notes.push("双方各自运使身法，暗中角力");
      } else {
        resolveStatusWin(rule.winner === "A");
      }
    },
    interrupt: () => resolveAttackWin(rule.winner === "A"),
    counterStatus: () => {
      const statusTag = sideA.move.type === MOVE_TYPE.STATUS ? "A" : "B";
      const attackTag = statusTag === "A" ? "B" : "A";
      const statusWins = rule.counterKind === "reflect"
        ? true
        : decideFirst(sideA, sideB) === statusTag;
      if (rule.counterKind === "control") result.speedWinner = statusWins ? statusTag : attackTag;
      result.matchup = statusWins ? statusTag : attackTag;
      if (statusWins) {
        result.counterStatus = rule.counterKind;
        resolveStatusWin(statusTag === "A", rule.counterKind);
      } else resolveAttackWin(attackTag === "A", { controlCounter: true });
    },
    block: () => {
      resolveDefenseBlock(result, sideA, sideB, rule.winner === "A", {
        calcBaseDamage,
        calcDefenseValue,
        applyMarkOnHitCheck,
        attackerCrit: crit[rule.winner === "A" ? "B" : "A"],
      });
    },
  };
  handlers[rule.resolve]();

  // 招式是否真正生效：被正面打断、被抢先点穴截断、或在攻招对撞中被先手击倒，
  // 这一手的回血、自解、蓄势一律不生效；药物（fromItem）除外。回气另作防耗气锁死的保底。
  const moveActive = (tag) => {
    const move = tag === "A" ? sideA.move : sideB.move;
    return !!move.fromItem || (!result[`interrupted${tag}`] && !result[`cancelled${tag}`] && !result[`moveCancelled${tag}`]);
  };

  // 能量结算：双方按自己招式扣能量（叠加封穴带来的临时耗气惩罚），回气招回能量
  const costA = (sideA.move.energyCost ?? 0) + (sideA.costPenalty ?? 0);
  const costB = (sideB.move.energyCost ?? 0) + (sideB.costPenalty ?? 0);
  result.energyDeltaA -= costA;
  result.energyDeltaB -= costB;
  // 回气不随打断作废：它是防「耗气锁死」的保底阀门（被压到零气的单位仍可靠回气位续上下一招），
  // 只扣本手耗气；其余收益（回血/自解/蓄势）才要求招式真正生效。
  if (sideA.move.energyRestore) result.energyDeltaA += sideA.move.energyRestore;
  if (sideB.move.energyRestore) result.energyDeltaB += sideB.move.energyRestore;

  // 疗伤只在招式实际生效时结算；被攻击打断或被抢先点穴截断时不回血。
  // 实际加血由 DuelScreen 夹到上限。
  if (sideA.move.hpRestore && moveActive("A")) {
    result.hpRestoreA = Math.round((sideA.hp?.[1] ?? 100) * sideA.move.hpRestore);
    result.notes.push(`${sideA.move.name}运转真气自疗，气血回复`);
  }
  if (sideB.move.hpRestore && moveActive("B")) {
    result.hpRestoreB = Math.round((sideB.hp?.[1] ?? 100) * sideB.move.hpRestore);
    result.notes.push(`${sideB.move.name}运转真气自疗，气血回复`);
  }

  // 运功自解 / 服解毒药：同疗伤，药物必定生效，招式被打断或截断则不解。
  for (const tag of ["A", "B"]) {
    const side = tag === "A" ? sideA : sideB;
    if (side.move.dispelSelf && moveActive(tag)) {
      result[`dispelSelf${tag}`] = true;
      if (side.move.dispelMarks) result[`dispelMarks${tag}`] = true;
    }
  }

  // 蓄势：把 nextAttackBonus 记成"给下回合的威力加成"（真正生效，不再只是文字）
  if (sideA.move.nextAttackBonus && moveActive("A")) { result.pendingAtkBonusToA = sideA.move.nextAttackBonus; result.notes.push("蓄势已成，下一击威力大涨"); }
  if (sideB.move.nextAttackBonus && moveActive("B")) { result.pendingAtkBonusToB = sideB.move.nextAttackBonus; }

  // 博弈层：燃血 / 孤注 / 永久成长 / 永久降耗
  if (sideA.move.selfSacrifice) { result.selfHpCostA = Math.round((sideA.hp?.[1] ?? 100) * sideA.move.selfSacrifice.hpCost); result.notes.push(`${sideA.move.name}燃烧自身气血催动`); }
  if (sideB.move.selfSacrifice) { result.selfHpCostB = Math.round((sideB.hp?.[1] ?? 100) * sideB.move.selfSacrifice.hpCost); }
  if (sideA.move.allInDamage) result.energyDeltaA = -(sideA.energy?.[0] ?? 0);
  if (sideB.move.allInDamage) result.energyDeltaB = -(sideB.energy?.[0] ?? 0);
  if (sideA.move.permanentGrowthOnUse) result.moveGrowthA = { moveId: sideA.move.id, delta: sideA.move.permanentGrowthOnUse };
  if (sideB.move.permanentGrowthOnUse) result.moveGrowthB = { moveId: sideB.move.id, delta: sideB.move.permanentGrowthOnUse };
  if (sideA.move.permanentCostReductionOnUse) result.moveCostReductionA = { moveId: sideA.move.id, delta: sideA.move.permanentCostReductionOnUse };
  if (sideB.move.permanentCostReductionOnUse) result.moveCostReductionB = { moveId: sideB.move.id, delta: sideB.move.permanentCostReductionOnUse };

  // 防御招附带的施毒等附加状态：须实际架住来招，在闪身结算前先掷出作待命中效果
  // （让仅受附毒威胁的十七功攻方也有一次闪身机会；此前防御槽的 applyStatus 从未掷过，
  // 类型占优也不等于真的架住）。闪身结算后再确认双方均未闪开才提交。
  const guardStatusMoves = [];
  for (const [tag, side, otherTag, other] of [["A", sideA, "B", sideB], ["B", sideB, "A", sideA]]) {
    if (side.move.type !== MOVE_TYPE.DEFENSE || !side.move.applyStatus) continue;
    if (!result[`blockGuard${tag}`] || !moveActive(tag)) continue;
    const st = rollStatusApply(side.move, side, other);
    if (st) { result[`statusAppliedTo${otherTag}`] = st; result[`statusSuccess${tag}`] = true; }
    guardStatusMoves.push([tag, otherTag]);
  }
  // 先判防方是否闪开来招：防方闪开后其附毒作废，不应再作为攻方闪身的来袭依据。
  const dodgeOrder = guardStatusMoves.length && guardStatusMoves[0][0] === "B"
    ? [["B", sideB, "A", sideA], ["A", sideA, "B", sideB]]
    : [["A", sideA, "B", sideB], ["B", sideB, "A", sideA]];
  for (const [tag, side, otherTag, other] of dodgeOrder) {
    applyDodgeResult(result, side, tag, other, otherTag, markSources, preDodge[tag]);
    for (const [guardTag, otherTag2] of guardStatusMoves) {
      if (guardTag === tag && result[`dodgeSuccess${tag}`]) {
        result[`statusAppliedTo${otherTag2}`] = null;
        result[`statusSuccess${tag}`] = false;
      }
    }
  }
  for (const [tag, otherTag] of guardStatusMoves) {
    if (result[`dodgeSuccess${tag}`] || result[`dodgeSuccess${otherTag}`]) {
      result[`statusAppliedTo${otherTag}`] = null;
      result[`statusSuccess${tag}`] = false;
    }
  }
  if (sideA.move.type === MOVE_TYPE.ATTACK && sideA.move.applyStatus && result.damageToB > 0) {
    const st = rollStatusApply(sideA.move, sideA, sideB);
    if (st) { result.statusAppliedToB = st; result.statusSuccessA = true; }
  }
  if (sideB.move.type === MOVE_TYPE.ATTACK && sideB.move.applyStatus && result.damageToA > 0) {
    const st = rollStatusApply(sideB.move, sideB, sideA);
    if (st) { result.statusAppliedToA = st; result.statusSuccessB = true; }
  }

  // ── 宿敌旧伤命中反馈（WO-23C5）：deterministic 短语，不编事实──
  if (result.damageToB > 0 && moveScarKindHit(sideA.move, sideB?.scarKinds)) {
    result.notes.push(`${sideA.move?.name || "这一击"}正中旧伤`);
  }
  if (result.damageToA > 0 && moveScarKindHit(sideB.move, sideA?.scarKinds)) {
    result.notes.push(`${sideB.move?.name || "这一击"}正中旧伤`);
  }

  return result;
}

// 状态招"施加在自己身上"的附带效果（蓄势 nextAttackBonus 已在主流程处理；这里预留
// 给未来的自益类，比如自回血/自增益。目前用于状态类互撞时也能触发施毒等施加判定已在
// 主流程 rollStatusApply 覆盖，此函数保持轻量、可扩展）。
function applySelfStatusMoveEffects(side, tag, result) {
  // 预留扩展位：当前主流程已覆盖 nextAttackBonus / applyStatus / confuse。
  // 保留此函数是为了让"状态招同时给自己上增益"这类未来需求有统一入口。
}

export function applyEndOfTurnStatus(sideA, sideB) {
  const tickA = tickStatusEffects(sideA.statusSlots, sideA.hp[1]);
  const tickB = tickStatusEffects(sideB.statusSlots, sideB.hp[1]);
  return {
    statusSlotsA: tickA.slots, statusSlotsB: tickB.slots, statusDamageA: tickA.damage, statusDamageB: tickB.damage,
    hpAfterA: Math.max(0, sideA.hp[0] - tickA.damage), hpAfterB: Math.max(0, sideB.hp[0] - tickB.damage), logA: tickA.log, logB: tickB.log,
  };
}
