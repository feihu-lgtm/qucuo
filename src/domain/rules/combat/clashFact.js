// BATTLE-2 交叉动作矩阵：单挑与团战通用的一次交锋事实。
// 每次交锋同时产出两份：placeholder 带精确点数与余血，落日志给玩家看账；
// promptFact 只给打击力度与剩余体态档位，喂说书人，不含任何气血数字。
// 四条语法红线：每个动作分句都带显式主语；玩家恒称「你」；倒下紧跟致命一击；转火交锋前置说明。
import { MOVE_TYPE } from "./moveTypes.js";
import { isQuietMove } from "./moveVerb.js";
import { fallenTag, healTier, normalizeFightKind, severityTier, vitalityTier } from "./vitalityScale.js";

export const CLASH = Object.freeze({ ATK: "ATK", DEF: "DEF", STA: "STA", HEAL: "HEAL", IDLE: "IDLE" });

export function clashKindOf(move) {
  if (!move || !move.name || move.name === "无暇他顾") return CLASH.IDLE;
  if (move.type === MOVE_TYPE.DEFENSE) return CLASH.DEF;
  if (isQuietMove(move)) return CLASH.HEAL;
  if (move.type === MOVE_TYPE.STATUS) return CLASH.STA;
  return CLASH.ATK;
}

const hpPair = (hp, fallbackMax) => {
  if (Array.isArray(hp)) return [Math.max(0, Number(hp[0]) || 0), Number(hp[1]) || fallbackMax || 0];
  if (hp == null) return [null, fallbackMax || 0];
  return [Math.max(0, Number(hp) || 0), fallbackMax || 0];
};
const statusNameOf = (s) => (typeof s === "string" ? s : s?.name || "");

// side: { name, move, hp: [cur,max]|cur, maxHp?, isPlayer }
// 伤害与状态以「A 对 B」「B 对 A」两个方向给出。
export function formatClashFact({
  a, b, dmgToA = 0, dmgToB = 0, healA = 0, healB = 0, statusToA = null, statusToB = null,
  redirected = false, fightKind = "spar", cancelledA = false, cancelledB = false, deadNames = null,
  critA = false, critB = false, softA = false, softB = false, // PR B：看破、卸劲反手标签（缺省时句子逐字不变）
} = {}) {
  // cancelledA/B：该方招式被先手击倒取消（resolveTurn 显式透传 moveCancelledA/B），不写它出过手；
  // deadNames：生死相搏里按结算实际死亡名单写死亡，名单外倒下的敌方按敌对口径写重伤倒地（null 表示按性质统一写）
  const kind = normalizeFightKind(fightKind);
  const nameOf = (s) => (s?.isPlayer ? "你" : s?.name || "对手");
  const A = nameOf(a);
  const B = nameOf(b);
  const [hpA, maxA] = hpPair(a?.hp, a?.maxHp);
  const [hpB, maxB] = hpPair(b?.hp, b?.maxHp);
  const kA = clashKindOf(a?.move);
  const kB = clashKindOf(b?.move);
  const mA = a?.move?.name || "";
  const mB = b?.move?.name || "";
  const dA = Math.max(0, Number(dmgToA) || 0);
  const dB = Math.max(0, Number(dmgToB) || 0);
  const stA = statusNameOf(statusToA);
  const stB = statusNameOf(statusToB);

  // 一方受创的说法：数字版与档位版
  const hurt = (who, dmg, hp, max, isPlayer) => {
    const sev = severityTier(dmg, max, { hpAfter: hp });
    const fallen = hp === 0;
    const vit = hp == null ? null : vitalityTier(hp, max, { isPlayer, fightKind: kind });
    const numTail = hp == null ? "" : fallen ? "" : `（${who}余${hp}/${max}）`;
    const tierTail = vit && !fallen ? `，${who}此刻${vit.tag}` : "";
    const fallKind = kind === "lethal" && Array.isArray(deadNames) && !isPlayer && !deadNames.includes(who) ? "hostile" : kind;
    const fall = fallen ? `，${who}${fallenTag({ isPlayer, fightKind: fallKind })}` : "";
    return {
      num: `造成${dmg}点${numTail}${fall}`,
      tier: `造成${sev?.tag || "轻创"}${tierTail}${fall}`,
    };
  };
  const hurtB = dB > 0 ? hurt(B, dB, hpB, maxB, !!b?.isPlayer) : null;
  const hurtA = dA > 0 ? hurt(A, dA, hpA, maxA, !!a?.isPlayer) : null;
  const healText = (heal, max) => {
    const t = healTier(heal, max);
    return { num: heal > 0 ? `回了${heal}点气血` : "", tier: t ? t.tag : "" };
  };
  const hA = healText(Number(healA) || 0, maxA);
  const hB = healText(Number(healB) || 0, maxB);

  const build = (mode) => {
    const pick = (x) => (x ? x[mode] : "");
    const parts = [];
    const lead = redirected ? `原定目标已倒，${A}顺势转攻${B}：` : "";
    // 先手击倒：A 的招式被取消，只写 B 抢先得手（不写 A 出过手）
    if (cancelledA) {
      parts.push(`${B}以「${mB || "一击"}」抢先出手攻向${A}，${A}的「${mA || "招式"}」尚未递出`);
      if (hurtA) parts.push(`${B}得手，${pick(hurtA)}`);
      if (stA) parts.push(`${B}以「${mB}」令${A}中了「${stA}」`);
      return lead + parts.join("。") + "。";
    }
    if (kA === CLASH.HEAL || kA === CLASH.DEF) {
      const verb = kA === CLASH.HEAL ? `${A}正运起「${mA}」调息` : `${A}运起「${mA}」摆出守势`;
      const healed = pick(hA);
      parts.push(`${verb}${healed ? `，${healed}` : ""}`);
      if (hurtA) parts.push(`${B}趁隙以「${mB || "一击"}」突袭${A}${critB ? "，看破了破绽" : ""}，${pick(hurtA)}`);
      else if (kB === CLASH.ATK && mB) parts.push(`${B}以「${mB}」攻来，被${A}化解`);
      if (stA) parts.push(`${B}以「${mB}」令${A}中了「${stA}」`);
      // 守方先手分支也写反击与状态（Review：防守反震伤到攻方时不得漏写）
      if (hurtB) parts.push(`${A}${softA ? "卸劲反手" : kA === CLASH.DEF ? "借势反震" : "顺手还击"}${B}，${pick(hurtB)}`);
      if (stB) parts.push(`${A}以「${mA}」令${B}中了「${stB}」`);
      return lead + parts.join("。") + "。";
    }
    if (kA === CLASH.IDLE) {
      parts.push(`${A}无暇出手`);
      if (hurtA) parts.push(`${B}以「${mB || "一击"}」攻向${A}，${pick(hurtA)}`);
      return lead + parts.join("。") + "。";
    }
    // A 出手：攻或施状态
    const open = kA === CLASH.STA ? `${A}以「${mA}」施向${B}` : `${A}以「${mA}」攻向${B}`;
    const reply = {
      [CLASH.ATK]: `，${B}以「${mB}」迎击`,
      [CLASH.DEF]: `，${B}运起「${mB}」护身招架`,
      [CLASH.STA]: `，${B}趁势使出「${mB}」反制`,
      [CLASH.HEAL]: `，${B}正运起「${mB}」调息`,
      [CLASH.IDLE]: `，${B}无暇招架`,
    }[kB];
    const replyText = cancelledB ? `，${B}的「${mB || "招式"}」尚未递出` : reply;
    parts.push(`${open}${replyText}`);
    if (stB) parts.push(`${A}令${B}中了「${stB}」`);
    if (hurtB) parts.push(`${A}${critA ? "看破破绽，" : ""}${kB === CLASH.DEF ? "破防" : ""}${kB === CLASH.HEAL ? "趁隙" : ""}得手，${pick(hurtB)}`);
    if (hurtA && !cancelledB) parts.push(`${B}也${softB ? "卸劲反手" : kB === CLASH.DEF ? "借势反震" : critB ? "看破破绽反击" : "反击"}${A}，${pick(hurtA)}`);
    if (stA) parts.push(`${B}以「${mB}」令${A}中了「${stA}」`);
    const healedB = pick(hB);
    if (healedB) parts.push(`${B}${healedB}`);
    if (!hurtA && !hurtB && !stA && !stB) {
      if (kB === CLASH.ATK) parts.push("双方劲力相抵，皆未伤及对方");
      else if (kB === CLASH.DEF) parts.push(`${B}稳稳架住，化解了${A}这一击`);
      else parts.push(`${A}这一击落了空`);
    }
    return lead + parts.join("。") + "。";
  };
  return { placeholder: build("num"), promptFact: build("tier") };
}
