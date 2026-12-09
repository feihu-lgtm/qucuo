// BATTLE-3 第二期 破境：心火五盏点满，出招前点一下即入相，持续到终局，一场只破一次（不占回合）；
// 当回合第一招化为惊鸿一式。两路相：金刚怒目（阳·刚，对标 Mega X）与菩萨低眉（阴·柔，对标 Mega Y）。
// 纯函数，单挑与后续双打共用；数值全在 battleTune.js。
import { BATTLE_TUNE as T } from "./battleTune.js";
import { MOVE_TYPE } from "./moveTypes.js";

export const FORMS = Object.freeze({
  怒目: { id: "怒目", name: "金刚怒目", prefix: "怒", gain: "外功加三成；入相时起护体罡气，挡下气血上限两成的伤害", loss: "守招减伤少一成五" },
  低眉: { id: "低眉", name: "菩萨低眉", prefix: "静", gain: "真气上限加三、每回合多回一点；立止水三回合，对方每回合末积一层沉疴", loss: "外功少一成" },
});

const HARD_ARTS = new Set(["拳法", "腿法", "刀法", "斧法", "棍法", "枪法"]);

// 能入哪几路：主修（十二路外功最高的一路）定刚柔，硬功见长归刚、内功见长归柔；内外功都过六十两路皆可
export function eligibleForms(char = {}) {
  const arts = char?.martialDims?.arts || {};
  const dims = char?.martialDims?.dims || {};
  const top = Object.entries(arts).sort((a, b) => b[1] - a[1])[0];
  const waigong = Number(char.waigong) || 0;
  const neigong = Number(char.neigong) || 0;
  if (waigong >= 60 && neigong >= 60) return ["怒目", "低眉"];
  if (top && top[1] > 0) return [HARD_ARTS.has(top[0]) ? "怒目" : "低眉"];
  if ((Number(dims.硬功) || 0) > (Number(dims.内功) || 0) + 10) return ["怒目"];
  return [waigong >= neigong ? "怒目" : "低眉"];
}

// 一回合结算后心火涨多少
export function heartFireGain({ hpBefore, hpAfter, hpMax, myMoveType, counterSuccess = false, statusSuccess = false, dealtDamage = 0 } = {}) {
  let g = 0;
  const lost = Math.max(0, (Number(hpBefore) || 0) - (Number(hpAfter) || 0));
  if (hpMax > 0) g += Math.floor((lost / hpMax) * 100) * T.heartFirePerHpPct;
  if (counterSuccess && myMoveType === MOVE_TYPE.DEFENSE) g += T.heartFireBlock;
  if (statusSuccess && myMoveType === MOVE_TYPE.STATUS) g += T.heartFireInterrupt;
  if (dealtDamage > 0) g += T.heartFireHit;
  return g;
}

export const addHeartFire = (cur, gain) => Math.max(0, Math.min(T.heartFireMax, (Number(cur) || 0) + (Number(gain) || 0)));
export const heartFireFull = (v) => (Number(v) || 0) >= T.heartFireMax;
export const startingHeartFire = (npc) => (npc?.lethal || npc?.nemesis || npc?.isNemesis ? T.heartFireDuelStart : 0);

// 入相后这一方的攻击倍率与真气上限
export function formStats(form) {
  if (form === "怒目") return { atkMul: T.nuMuAtkMul, energyCap: 10 };
  if (form === "低眉") return { atkMul: T.diMeiAtkMul, energyCap: T.diMeiEnergyCap };
  return { atkMul: 1, energyCap: 10 };
}

// 入相即得：怒目起护体罡气；低眉立止水
export function enterForm(form, { hpMax } = {}) {
  return {
    form,
    shield: form === "怒目" ? Math.round((Number(hpMax) || 0) * T.nuMuShieldRatio) : 0,
    stillWater: form === "低眉" ? T.stillWaterTurns : 0,
  };
}

// 招式冠相字
export function formMove(move, form) {
  if (!form || !move || move.fromItem) return move;
  const prefix = FORMS[form]?.prefix;
  return prefix && !String(move.name || "").startsWith(prefix) ? { ...move, name: `${prefix}·${move.name}` } : move;
}

// 惊鸿一式：破境当回合第一招
export function jingHong(move) {
  if (!move || move.fromItem) return move;
  const origCost = Number(move.energyCost) || 0;
  const energyCost = origCost <= 0 ? 0 : Math.max(1, origCost - T.jingHongEnergyCut);
  const out = { ...move, name: `惊鸿·${move.name}`, jingHong: true, energyCost };
  if (move.type === MOVE_TYPE.ATTACK) out.baseDamageMultiplier = Math.max(Number(move.baseDamageMultiplier) || 1, T.jingHongMinMul) * T.jingHongMul;
  return out;
}

// 受击后：护体罡气先吃伤害；怒目在守招回合多吃一成五
export function absorbDamage(damage, { form, shield = 0, myMoveType } = {}) {
  let d = Math.max(0, Number(damage) || 0);
  if (form === "怒目" && myMoveType === MOVE_TYPE.DEFENSE) d = Math.round(d * T.nuMuDefensePenalty);
  const used = Math.min(shield, d);
  return { damage: d - used, shield: shield - used, absorbed: used };
}

// 对手什么时候破境：心火满、气血过半掉下；上一回合先示兆，这一回合才破
export function npcBreakStep({ heartFire, hpRatio, omen = false, used = false } = {}) {
  if (used || !heartFireFull(heartFire) || hpRatio >= T.npcBreakHpLine) return "none";
  return omen ? "break" : "omen";
}
export const npcForm = (npc = {}) => ((Number(npc.waigong) || 0) >= (Number(npc.neigong) || 0) ? "怒目" : "低眉");
