// COOK-12 厨艺功法视图（UI 只经此读，不直连 domain/rules）：功法全表带「已学」标记、六类统计、修正汇总，
// 以及战斗界面挂到玩家角色上的功法战斗修正。账本单一：varTree.世界.灶艺.manuals。
import { CULINARY_MANUAL_GROUPS } from "../content/teachableSkill/culinaryArts.js";
import { ALL_CULINARY_MANUALS as CULINARY_MANUALS, aggregateCulinaryArtCombatMods, culinaryManualSummary, readManuals } from "../domain/rules/kitchen/culinaryManuals.js";

export { CULINARY_MANUAL_GROUPS };

export function culinaryManualView(state) {
  const learned = new Set(readManuals(state?.varTree));
  return {
    ...culinaryManualSummary(state?.varTree),
    groups: CULINARY_MANUAL_GROUPS,
    manuals: CULINARY_MANUALS.map((m) => ({ id: m.id, name: m.name, quality: m.quality, group: m.group, links: m.links, source: m.source, desc: m.desc, learned: learned.has(m.id) })),
  };
}

// 战斗装配：已学功法的战斗修正（没学过返回 null，战斗结算逐字不变）
export function manualCombatModsOf(varTree) {
  const mods = aggregateCulinaryArtCombatMods(varTree);
  return Object.keys(mods).length ? mods : null;
}
