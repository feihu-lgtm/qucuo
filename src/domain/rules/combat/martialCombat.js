// 六维十一路大一统 PR B（设计稿第二章）：战斗读十七功的统一口径。
// 只有带 v2 十七功（side.martialDims.version === 2）的单位走这里；裸单位（老单测、开关关闭时的一切单位）
// 一律走 resolveTurn 现行公式，且不消耗任何新随机数。开关关闭时装配层不挂十七功，行为逐字不变。
// NPC 的十七功在战斗装配时临时派生（npcCombatDims，不落库），tierOverride 保住体魄/根骨/身法三项与现行逐字一致。
import { random } from "../../../utils/rng.js";
import { MOVE_TYPE } from "./moveTypes.js";
import { isV2Dims, dimToTier, postnatalScore, clamp10, clamp100, SCORE_THRESHOLDS, MARTIAL_VERSION, martialV2On, derivePostnatalSpecial } from "./martialScale.js";
import { ART_KEYS } from "./martialDims.js";
import { proficiencyOfMove } from "../../data/kungfu/martialMapping.js";
import { atkFromWaigong } from "../npc/npcStats.js";

export const CRIT_CAP = 0.40;
export const DODGE_CAP = 0.60;
export const SOFT_COUNTER_CAP = 0.14;
export const SOFT_COUNTER_RATIO = 0.20;

export const v2Of = (side) => (isV2Dims(side?.martialDims) ? side.martialDims : null);
const dim = (md, k) => Number(md?.dims?.[k]) || 0;
const art = (md, k) => Number(md?.arts?.[k]) || 0;
const manual = (side, k) => Number(side?.manualMods?.[k]) || 0;
const override = (md, k) => {
  const v = md?.tierOverride?.[k];
  return Number.isFinite(Number(v)) && v !== null ? Number(v) : null;
};

// NPC 战斗十七功：内功取品阶内功、十一路取品阶外功、硬功/轻功/眼耳软取七维对应门槛
export function npcCombatDims(npc) {
  const sp = npc?.special || {};
  const T = (k) => SCORE_THRESHOLDS[clamp10(sp[k] ?? 5)];
  const wu = T("悟性");
  const dims = { 内功: Math.round(clamp100(npc?.neigong)), 眼功: wu, 耳功: wu, 硬功: T("体魄"), 软功: wu, 轻功: T("身法") };
  const wg = Math.round(clamp100(npc?.waigong));
  const arts = Object.fromEntries(ART_KEYS.map((k) => [k, wg]));
  return {
    version: MARTIAL_VERSION, dims, arts, carry: {},
    tierOverride: { 体魄: sp.体魄 ?? 5, 根骨: sp.根骨 ?? 5, 身法: sp.身法 ?? 5 },
  };
}
// 装配层用：开关开且玩家已有 v2 十七功才挂；NPC/伙伴开关开时临时派生
export const playerCombatDims = (char) => (martialV2On() && isV2Dims(char?.martialDims) ? char.martialDims : undefined);
export const npcCombatDimsIfOn = (npc) => (martialV2On() ? npcCombatDims(npc) : undefined);

// 临时药力与装备加成叠在 effectiveSpecial 上（设计稿 1：绝不反向写回十七功）：单位的 special 比十七功派生值
// 多出（或少掉）的整档，原样加在十七功档位上；NPC 的 tierOverride 本就读原七维，不另加。
function buffDelta(side, key) {
  const md = v2Of(side);
  if (!md || md.tierOverride) return 0;
  const eff = Number(side?.special?.[key]);
  if (!Number.isFinite(eff)) return 0;
  return eff - derivePostnatalSpecial(md)[key];
}
// 力道档位（硬功）、护体档位（根骨合成分；NPC 读 special.根骨）、先手（轻功档位 + 功法先手 / 4）
export const strengthTier = (side) => override(v2Of(side), "体魄") ?? dimToTier(dim(v2Of(side), "硬功")) + buffDelta(side, "体魄");
export const genGuTier = (side) => override(v2Of(side), "根骨") ?? dimToTier(postnatalScore(v2Of(side), "根骨")) + buffDelta(side, "根骨");
export const speedOfV2 = (side) => (override(v2Of(side), "身法") ?? dimToTier(dim(v2Of(side), "轻功")) + buffDelta(side, "身法")) + manual(side, "firstStrike") / 4;

// 基础攻击：atkFromWaigong(P + 战前餐外功) 相对兼容外功的比值去缩放装配好的 baseAtk，
// 破境形态倍率等装配期乘数原样保留；NPC 的出招熟练度就是品阶外功，攻击原样不动。
export function atkOfV2(side, move) {
  const md = v2Of(side);
  const base = side?.baseAtk ?? 20;
  if (!md || md.tierOverride) return base;
  const buff = Number(side?.waigongBuff) || 0;
  const p = proficiencyOfMove(md, move);
  const w = Number(side?.waigong) || 0;
  return Math.round(base * atkFromWaigong(p + buff) / Math.max(1, atkFromWaigong(w + buff)));
}

// 防御：(基础防御 + 护甲) × 招式防御比 × 护体 × (1 + 硬功 / 500 + 功法防御)
export function defenseValueV2(side, defenseMove, defFromNeigong) {
  const md = v2Of(side);
  const armorDef = side?.equipDef ?? 0;
  const ratio = 1 - (defenseMove?.baseDamageMultiplier ?? 0.6);
  const genGu = 0.8 + 0.04 * genGuTier(side);
  const hard = 1 + dim(md, "硬功") / 500 + manual(side, "defense");
  return Math.round((defFromNeigong(dim(md, "内功")) + armorDef) * ratio * genGu * hard);
}

// 眼功·看破：回合开始每个出攻招的 v2 单位至多掷一次；forceCrit 必暴不掷骰，倍率取大不叠乘。返回暴击倍率，0 为不暴
export function forceCritMultiplier(fc) {
  if (typeof fc === "number" && Number.isFinite(fc)) return fc;
  if (fc && typeof fc === "object" && Number.isFinite(Number(fc.multiplier))) return Number(fc.multiplier);
  return 1.8;
}
export function rollCrit(side) {
  const md = v2Of(side);
  if (!md || side?.move?.type !== MOVE_TYPE.ATTACK) return 0;
  const critDamage = manual(side, "critDamage");
  const fc = side.move.forceCrit;
  if (fc) return Math.max(forceCritMultiplier(fc), 1.5 + critDamage);
  const chance = Math.min(CRIT_CAP, dim(md, "眼功") / 1000 + manual(side, "crit"));
  return chance > 0 && random() < chance ? 1.5 + critDamage : 0;
}

// 耳功·闪身概率：钳 [0, 0.60]
export function dodgeChanceV2(defender, accuracy) {
  const md = v2Of(defender);
  const raw = (defender?.move?.dodgeChance ?? 0) + dim(md, "耳功") / 1000 + manual(defender, "dodge") - accuracy;
  return Math.max(0, Math.min(DODGE_CAP, raw));
}

// 软功·卸劲反手：招式自带反击比率时加软功 / 1000 不掷骰；否则按 min(0.14, 软功 × 0.0014) 掷一次
export const counterRatioV2 = (side, ratio) => ratio + dim(v2Of(side), "软功") / 1000;
export function rollSoftCounter(side) {
  const p = Math.min(SOFT_COUNTER_CAP, dim(v2Of(side), "软功") * 0.0014);
  return p > 0 && random() < p;
}

// 状态：淬毒施加 + 毒术 / 1000；全异常抗性 + 内功 / 1000
export function statusAdjV2(attacker, defender, status) {
  const a = v2Of(attacker);
  const d = v2Of(defender);
  return (a && status === "淬毒" ? art(a, "毒术") / 1000 : 0) - (d ? dim(d, "内功") / 1000 : 0);
}
