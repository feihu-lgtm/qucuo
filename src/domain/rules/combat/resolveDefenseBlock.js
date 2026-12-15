import { v2Of, counterRatioV2, rollSoftCounter, SOFT_COUNTER_RATIO } from "./martialCombat.js";

export function resolveDefenseBlock(result, sideA, sideB, winnerIsA, {
  calcBaseDamage,
  calcDefenseValue,
  applyMarkOnHitCheck,
  attackerCrit = 0, // PR B 看破：只乘来招的出手伤害
}) {
  const winnerSide = winnerIsA ? sideA : sideB;
  const loserSide = winnerIsA ? sideB : sideA;
  const winnerMove = winnerSide.move;
  const loserMove = loserSide.move;
  const rawDmg = calcBaseDamage(loserMove, loserSide, winnerSide, attackerCrit);
  const attackerTag = winnerIsA ? "B" : "A";
  const markCrit = (dmg) => { if (attackerCrit > 0 && dmg > 0) result[`crit${attackerTag}`] = true; };
  const partialImmune = winnerMove.ignoreDefensePartialImmune ?? winnerSide.ignoreDefensePartialImmune ?? 0;
  const idRatio = Math.max(0, Math.min(1, loserMove.ignoreDefenseRatio ?? loserSide.ignoreDefenseRatio ?? 0));
  const winnerTag = winnerIsA ? "A" : "B";
  if (!loserMove.ignoreDefense && idRatio > 0) {
    const pierced = Math.round(rawDmg * idRatio);
    const immuned = partialImmune > 0 ? Math.round(pierced * partialImmune) : 0;
    const blockedPart = rawDmg - pierced;
    const reducedBlocked = Math.round(blockedPart * (loserMove.defenseDiscount ?? 0.35));
    const dmg = Math.max(1, pierced - immuned + reducedBlocked);
    // 部分破防：未穿透的余力仍走了格挡减伤，记录本手确实架住
    if (blockedPart > 0) result[`blockGuard${winnerTag}`] = true;
    if (winnerIsA) result.damageToA = dmg; else result.damageToB = dmg;
    markCrit(dmg);
    result.notes.push(`${loserMove.name}专挑劲力薄处扎，${winnerMove.name}挡住了大半，仍被透进去几分`);
    applyMarkOnHitCheck(winnerMove, winnerIsA ? "A" : "B", winnerIsA ? "B" : "A");
  } else if (loserMove.ignoreDefense) {
    const immuned = partialImmune > 0 ? Math.round(rawDmg * partialImmune) : 0;
    const dmg = Math.max(1, rawDmg - immuned);
    if (winnerIsA) result.damageToA = dmg; else result.damageToB = dmg;
    markCrit(dmg);
    result.notes.push(immuned > 0
      ? `${loserMove.name}势大力沉，${winnerMove.name}的护体之力堪堪卸去几分，未被全然击穿`
      : `${loserMove.name}势大力沉，${winnerMove.name}竟未能卸去分毫`);
    applyMarkOnHitCheck(winnerMove, winnerIsA ? "A" : "B", winnerIsA ? "B" : "A");
  } else {
    const reduced = Math.round(rawDmg * (winnerMove.baseDamageMultiplier ?? 0.6));
    const defenseValue = calcDefenseValue(winnerSide, winnerMove);
    const finalReduced = Math.max(1, reduced - defenseValue);
    // WO-23C5 Review 修：反击基数用未加成 rawDmg——旧伤弱点只放大宿敌「受」的
    // 伤害（finalReduced 走 rawDmg 正确），绝不能反过来壮它自己的反击/反弹。
    // PR B：看破只乘出手伤害，反击基数按不暴的力道重算
    const counterRaw = winnerSide?.scarKinds?.length || attackerCrit > 0
      ? calcBaseDamage(loserMove, loserSide, { ...winnerSide, scarKinds: undefined })
      : rawDmg;
    const softV2 = !!v2Of(winnerSide);
    let counterDmg = 0;
    if (winnerMove.onCounterSuccessDamageRatio) {
      // 软功·卸劲：招式自带反击比率时加软功 / 1000，不掷骰
      const ratio = softV2 ? counterRatioV2(winnerSide, winnerMove.onCounterSuccessDamageRatio) : winnerMove.onCounterSuccessDamageRatio;
      counterDmg = Math.round(counterRaw * ratio);
      result.counterTriggered = true;
      if (winnerIsA) result.counterSuccessA = true; else result.counterSuccessB = true;
    }
    // 二倍反弹（佛光普照、听桥·佛光）：架住的那截力道加倍弹回出招者。
    if (winnerMove.doubleReflectDamage) {
      counterDmg += Math.round((counterRaw - finalReduced) * 2);
      result.counterTriggered = true;
    }
    const attackerHp = loserSide.hp?.[0] ?? 1;
    const attackerShield = loserSide.shield || 0;
    const preemptiveKill = winnerMove.onCounterSuccessPreemptive && Math.max(0, counterDmg - attackerShield) >= attackerHp;
    // 软功·卸劲反手：无自带反击比率的常规架招，防方架住后未被击杀才掷；不触发抢先制敌，被闪开由 dodgeTurn 撤销
    const baseCounter = counterDmg;
    const defenderSurvives = (winnerSide.hp?.[0] ?? 1) + (winnerSide.shield || 0) - finalReduced > 0;
    if (softV2 && !winnerMove.onCounterSuccessDamageRatio && defenderSurvives && rollSoftCounter(winnerSide)) {
      const soft = Math.round(counterRaw * SOFT_COUNTER_RATIO);
      if (soft > 0) {
        counterDmg += soft;
        result[`softCounter${winnerIsA ? "A" : "B"}`] = soft;
        result.notes.push(`${winnerMove.name}顺势卸开来劲，反手还了一记`);
      }
    }
    if (baseCounter > 0) result[`blockCounter${winnerTag}`] = baseCounter;
    // 本手确实架住来招（未被完全破防/无视防御），防御招附带的施毒等才具备触发条件
    result[`blockGuard${winnerTag}`] = true;
    if (winnerIsA) {
      result.damageToB += counterDmg;
      result.damageToA = preemptiveKill ? 0 : finalReduced;
    } else {
      result.damageToA += counterDmg;
      result.damageToB = preemptiveKill ? 0 : finalReduced;
    }
    if (!preemptiveKill) markCrit(finalReduced);
    if (winnerMove.doubleReflectDamage) result.notes.push(`${winnerMove.name}二倍反弹，架住的力道尽数奉还`);
    result.notes.push(baseCounter > 0
      ? `${winnerMove.name}稳稳架住来招，反手一击${preemptiveKill ? "抢先制敌，对方再无还手" : "凌厉奉还"}`
      : `${winnerMove.name}架住来招，${loserMove.name}力道去了大半`);
    if (winnerMove.onCounterSuccessEnergyGain) {
      result[`blockEnergy${winnerTag}`] = (result[`blockEnergy${winnerTag}`] || 0) + winnerMove.onCounterSuccessEnergyGain;
      if (winnerIsA) result.energyDeltaA += winnerMove.onCounterSuccessEnergyGain;
      else result.energyDeltaB += winnerMove.onCounterSuccessEnergyGain;
    }
    applyMarkOnHitCheck(winnerMove, winnerIsA ? "A" : "B", winnerIsA ? "B" : "A");
  }
}
