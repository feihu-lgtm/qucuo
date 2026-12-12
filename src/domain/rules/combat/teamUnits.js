// 2v2 团战的"单位对象"装配层
// ============================================================================
// teamBattleEngine.js 只认统一格式的战斗单位对象（见该文件头注释），而游戏里的
// 原始数据有三种形状：玩家（char+背包+战前餐）、雪豹（companion.js 固化的 data）、
// 敌方NPC（room.npcs 里的具名角色）。这里把三种来源各自翻译成引擎要的单位格式，
// 全部纯函数、不碰 React——单位装配的数值正确性可以直接用 Node 脚本验证。
//
// 单位公共字段（引擎读写 + 本层附加）：
//   引擎读写：id, name, side("ally"|"enemy"), alive, special, waigong, neigong,
//     baseAtk, equipAtk, equipDef, equipEffects, hp, energy, statusSlots, movesetLocal,
//     lastCounterSuccess, pendingAtkBonus, costPenalty, frozen, defenseBroken,
//     lastStatusApplied, counterStacks, rebirthUsed
//   本层附加（引擎 {...unit} 展开时会原样保留）：profile(AI性格), history(已用招式类型)
// ============================================================================

import { computeEquippedStats, effectiveSpecial, mergeItemEffects } from "../economy/equipment.js";
import { atkFromWaigong } from "../npc/npcGeneration.js";
import { effectiveMaxHp } from "../../data/kungfu/qucuoKungfu.js";
import { createEmptyStatusSlots } from "./statusEffects.js";
import { getDefaultProfile } from "./personalityProfile.js";
import { SNOW_LEOPARD_PROFILE } from "../companion/companion.js";
import { companionEquippedItems } from "../companion/companionEquip.js";
import { charWithManualCombat } from "../kitchen/culinaryManuals.js";
import { playerCombatDims, npcCombatDimsIfOn } from "./martialCombat.js";

// 跨回合战斗状态的统一初始值（每个单位进场时都是一张白纸）
function freshCombatMemory() {
  return {
    lastCounterSuccess: false, pendingAtkBonus: 0, costPenalty: null,
    frozen: false, defenseBroken: false, lastStatusApplied: false,
    counterStacks: 0, rebirthUsed: false,
    history: [],
  };
}

// 玩家单位：跟 DuelScreen.jsx 的进场装配逐字段对齐——外功梯子 baseAtk、
// 装备聚合攻防/特效、有效七维（基础+装备sixDim）、战前餐气血上限整体抬高。
// combatBuff 是 resolveCombatBuff(pendingCombatBuff) 的产物（由调用方备好）。
// varTree 可选：自动战斗（盛事车轮战、子夜之变、任务野战）没走界面装配时，从账本读已学厨艺功法的战斗修正
export function buildPlayerUnit({ playerChar: rawChar, playerInv = [], playerMoveset = [], combatBuff = {}, playerSkills = [], varTree = null }) {
  const playerChar = rawChar?.manualMods || !varTree ? rawChar : charWithManualCombat(rawChar, varTree);
  const { totalAtk, totalDef, equipEffects } = computeEquippedStats(playerInv);
  const buffedWaigong = (playerChar.waigong ?? 0) + (combatBuff.waigong || 0);
  // 内功被动（紫阳神功/青城玄门气/雪山养气诀…）叠进入场血量上限。
  const baseMax = effectiveMaxHp(playerChar.hp[1], playerSkills);
  const boostedMax = Math.round(baseMax * (1 + (combatBuff.hpBonusRatio || 0) + (playerChar.manualMods?.hpMax || 0))); // COOK-12 功法气血上限
  return {
    id: "player", name: playerChar.name || "你", side: "ally", alive: true,
    special: effectiveSpecial(playerChar.special, playerInv, playerSkills),
    waigong: playerChar.waigong ?? 0, neigong: playerChar.neigong ?? 0,
    baseAtk: atkFromWaigong(buffedWaigong),
    equipAtk: totalAtk, equipDef: totalDef, equipEffects,
    // COOK-12 功法抬气血上限时当前血同比抬高：满血进场仍是满血，车轮战按 hp/maxHp 折回时不会凭空扣血
    hp: [Math.min(Math.round(playerChar.hp[0] * (1 + (playerChar.manualMods?.hpMax || 0))), boostedMax), boostedMax],
    energy: [10, 10],
    statusSlots: createEmptyStatusSlots(),
    movesetLocal: (playerMoveset || []).map(m => ({ ...m })),
    profile: null, // 玩家由人操作，不需要AI性格
    manualMods: playerChar.manualMods || null, // COOK-12 厨艺功法战斗修正（各结算接缝读它）
    // PR B 十八功：开关开时挂玩家 v2 十八功与战前餐外功（atkOfV2 按出招熟练度缩放 baseAtk）
    martialDims: playerCombatDims(playerChar), waigongBuff: combatBuff.waigong || 0,
    ...freshCombatMemory(),
  };
}

// 伙伴队友单位（函数名沿用"雪豹"，实际所有出战伙伴共用）：companionState.<槽>.data → 引擎格式。
// 雪豹/珍珠已化形为人形成年女子，名字取数据里的 name（雪豹/珍珠），仍保留兽形出身的招式风味；
// 铁伯这类随从伙伴（机关人偶）同走这条装配。
// 注意 moveset → movesetLocal 的重命名、补 id/side/alive/statusSlots 等运行时字段，
// 托管性格档案挂在 unit.profile 上供 decideUnitMove 读取（缺省兜底雪豹的猛兽本能档）。
export function buildLeopardUnit(leopardData) {
  const maxHp = leopardData.combatStats?.hp?.[1] ?? 100;
  // 队友装备三槽（companionEquip.js）：与玩家同一套聚合——兵器加攻、护甲加防、特效取强、六维叠加；
  // 装上神兵战力真涨，拆掉真降。空槽即 0（旧档不穿装备时与原先完全一致）。
  const gear = companionEquippedItems(leopardData);
  const { totalAtk, totalDef, equipEffects } = computeEquippedStats(gear);
  return {
    id: leopardData.id || "companion_snow_leopard", name: leopardData.name || "雪豹",
    side: "ally", alive: true,
    special: gear.length ? effectiveSpecial(leopardData.special, gear) : leopardData.special,
    waigong: leopardData.waigong ?? 0, neigong: leopardData.neigong ?? 0,
    baseAtk: leopardData.baseAtk ?? 20,
    equipAtk: totalAtk, equipDef: totalDef, equipEffects,
    hp: [maxHp, maxHp], // 每场战斗独立结算，不带伤跨场（companion.js 注释同款简化）
    energy: [10, 10],
    statusSlots: createEmptyStatusSlots(),
    movesetLocal: (leopardData.moveset || []).map(m => ({ ...m })),
    profile: leopardData.profile || SNOW_LEOPARD_PROFILE, // 性格随伙伴数据走（雪豹猛兽本能/珍珠坐骑护主），缺省兜底雪豹
    martialDims: npcCombatDimsIfOn(leopardData), // PR B：伙伴与 NPC 同公式，战斗装配时临时派生
    ...(leopardData.tempAlly ? { tempAlly: true } : {}), // 借刀请来的临时随从：只按自己的路数出手，不听调遣
    ...freshCombatMemory(),
  };
}

// 敌方NPC单位：room.npcs 里的具名角色 → 引擎格式。跟 DuelScreen.jsx 的 NPC 侧
// 装配对齐：具名carriedItems里已装备且带effect的，聚合叠进它的招式（mergeItemEffects）。
export function buildEnemyUnit(npc, index = 0) {
  const npcCombat = npc.combatStats || { hp: [100, 100], energy: [10, 10] };
  return {
    id: npc.id || npc.name || `enemy_${index}`, name: npc.name || "对手", side: "enemy", alive: true,
    special: npc.special, waigong: npc.waigong ?? 0, neigong: npc.neigong ?? 0,
    baseAtk: npc.baseAtk ?? 20,
    equipAtk: npc.equipAtk ?? 0, equipDef: npc.equipDef ?? 0,
    equipEffects: mergeItemEffects((npc.carriedItems || []).filter(i => i.equipped && i.effect)),
    hp: [...npcCombat.hp],
    energy: [...(npcCombat.energy || [10, 10])],
    statusSlots: createEmptyStatusSlots(), // 状态槽战斗内独立，不吃场外残留
    movesetLocal: (npc.moveset || []).map(m => ({ ...m })),
    profile: npc.personalityProfile || getDefaultProfile(),
    martialDims: npcCombatDimsIfOn(npc), // PR B：NPC 十八功战斗装配时临时派生，不落库
    ...freshCombatMemory(),
  };
}
