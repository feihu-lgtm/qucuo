// 宿敌行刺候选（叶模块，lore/dungeon 共用，防 core→plugin 越界）：
// 宿敌谱 status==="active" 且 grudge≥1——真结过仇的才借场合行刺/截杀。
export function nemesisAssassins(varTree) {
  const out = [];
  for (const group of Object.values(varTree?.世界?.宿敌谱 || {})) {
    for (const e of Object.values(group?.entries || {})) {
      if (e && e.name && e.status === "active" && (e.grudge || 0) >= 1) {
        out.push({ type: "assassin", npc: e.name, faction: e.faction, tier: e.tier || 1, grudge: e.grudge });
      }
    }
  }
  return out;
}
