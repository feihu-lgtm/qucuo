// 战斗内道具栏（消耗品系统第1步）的纯函数：可用丹药清单、服药构造的临时疗伤招。
// COOK-5 起 A 档判定与清单正本移到 domain/rules/combat/battleItems.js（团战共用），
// 这里再导出保持既有调用方逐字节不变；consumablePseudoMove 是单挑专属构造，留本地。
import { MOVE_TYPE } from "../../../domain/rules/combat/moveTypes.js";

export { isBattleUsableConsumable, listBattleItems } from "../../../domain/rules/combat/battleItems.js";

// 把一件消耗品的即时效果构造成临时"疗伤型"状态招，交给 handleSelectMove 走正常回合结算。
export function consumablePseudoMove(invItem) {
  const c = invItem.consumable || {};
  const pseudoMove = {
    id: `__consume_${invItem.name}`,
    name: `服「${invItem.name}」`,
    type: MOVE_TYPE.STATUS, fromItem: true,
    energyCost: 0,
    baseDamageMultiplier: 0,
  };
  if (c.hpRestore) pseudoMove.hpRestore = c.hpRestore;
  if (c.energyRestore) pseudoMove.energyRestore = c.energyRestore;
  // 解异常：药品用 dispel:true 或 dispelAll:true 标记，统一走招式的 dispelSelf 通道，
  // 清掉自身控制/掉血类状态。
  if (c.dispel || c.dispelAll) pseudoMove.dispelSelf = true;
  // dispelAll 是全解：连印记一起清掉。
  if (c.dispelAll) pseudoMove.dispelMarks = true;
  // 假死保命：不是即时数值，标一个开关，结算里 _armRebirth 备好本场续命一次。
  const armRebirth = !!c.rebirthOnce;
  return { pseudoMove, armRebirth };
}
