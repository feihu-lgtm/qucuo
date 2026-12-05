// BATTLE-2 气血占比换算（占位留数，回填去数）：系统把伤害、剩余气血、回气量按占比换成档位词，
// 喂给说书人写画面；正文里不出现任何点数。纯函数，边界含下界（5% 落「轻创」）。

const ratio = (value, max) => (Number(max) > 0 ? Math.max(0, Number(value) || 0) / Number(max) : 0);

// ① 打击力度（dmg / 目标气血上限）
export function damageSeverity(dmg, maxHp, { killed = false } = {}) {
  const r = ratio(dmg, maxHp);
  if (killed || r >= 0.8) return "致命绝杀";
  if (r >= 0.5) return "骇人重创";
  if (r >= 0.3) return "沉重一击";
  if (r >= 0.15) return "实打实受创";
  if (r >= 0.05) return "轻创";
  return "擦皮轻伤";
}

// 倒下的说法：玩家恒写「重伤倒地」；生死战敌方「气绝身亡」；切磋「力竭认输」；敌对局「倒地不起」。
export function fallenWord({ isPlayer = false, fightKind = "spar" } = {}) {
  if (isPlayer) return "重伤倒地";
  return fightKind === "lethal" ? "气绝身亡" : fightKind === "hostile" ? "倒地不起" : "力竭认输";
}

// ② 剩余气血体态（hpAfter / 气血上限）
export function vitalityState(hpAfter, maxHp, opts = {}) {
  if ((Number(hpAfter) || 0) <= 0) return fallenWord(opts);
  const r = ratio(hpAfter, maxHp);
  if (r >= 0.85) return "游刃有余";
  if (r >= 0.6) return "气血微乱";
  if (r >= 0.35) return "伤势渐显";
  if (r >= 0.15) return "摇摇欲坠";
  return "强弩之末";
}

// ③ 回气 / 疗伤（heal / 自身气血上限）
export function healMagnitude(heal, maxHp) {
  const r = ratio(heal, maxHp);
  if (r >= 0.25) return "精气复振";
  if (r >= 0.1) return "气血回转";
  return "略微顺气";
}
