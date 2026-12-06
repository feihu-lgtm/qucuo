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

// 群战同伙下场（3+ 敌）：对手是带团伙的暗流恶徒时，同伙作为额外敌方单位并肩迎战。
// 同伙在罪行事件生成时已嵌入 foe.crimeGang 持久化（真实在册的事件单位），这里只读不生成；
// 战斗数据按 ensureNpcCombatData 确定性补齐，与过路恶徒「开打时按常规补齐」同一口径。
export function foeCrimeGangUnits(foe) {
  if (!foe?.name || foe.companion || !Array.isArray(foe.crimeGang)) return [];
  return foe.crimeGang
    .filter((u) => u?.name)
    .map((u) => ensureNpcCombatData({ ...u, carry: Array.isArray(u.carry) ? u.carry : [] }, { levelCap: u.levelCap ?? 2 }));
}
