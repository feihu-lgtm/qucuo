// 切磋时对手的随从下场（2v2）：对手是带随从的冒险者，随从（人/兽/机关造物/寄灵）作为第二个敌方单位
// 并肩迎战；器物类随从（星灵铃铛这类物件）不是战斗单位，不下场。
// 随从的战斗数据按主人档位折算（levelCap 降一档），由 ensureNpcCombatData 补齐招式与七维。
import { findAdventurerByName, followerKind } from "./followers.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";

export function foeFollowerUnits(foe) {
  if (!foe?.name || foe.companion) return [];
  const raw = foe.follower || findAdventurerByName(foe.name)?.follower;
  if (!raw?.name || followerKind(raw.type) === "artifact") return [];
  const unit = ensureNpcCombatData({
    id: `${foe.id || foe.name}__follower`,
    name: raw.name,
    brief: raw.desc || "",
    levelCap: Math.max(0, (foe.levelCap ?? 2) - 1),
    followerOf: foe.name,
    carry: [],
  }, { levelCap: Math.max(0, (foe.levelCap ?? 2) - 1) });
  return [unit];
}
