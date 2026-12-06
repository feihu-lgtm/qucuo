// COOK-1 锅具谱「全图只掉一次」：锅一进背包（买、捡、地宫、定制、相赠都算）就立永久旗
// cookware_found_<id>。地上物、地宫、路遇这类掉落见旗不再出；买卖不受此限。
import { COOKWARE, cookwareFoundFlag } from "./cooking.js";
import { reachedMilestones } from "./cookArt.js";

export function cookwareFoundFlags(inv, flags = []) {
  const have = new Set(flags || []);
  const names = new Set((inv || []).map((it) => (typeof it === "object" ? it?.name : it)).filter(Boolean));
  return COOKWARE.filter((c) => !c.default && names.has(c.name) && !have.has(cookwareFoundFlag(c.id)))
    .map((c) => cookwareFoundFlag(c.id));
}

export const cookwareFoundRule = {
  id: "cooking.cookware-found",
  deps: (state) => [state.inv],
  run(state) {
    const add = cookwareFoundFlags(state.inv, state.flags);
    if (!add.length) return null;
    // COOK-3 集锅里程碑：5 口识火眼力、10 口行灶老手、18 口西蜀灶王
    const milestones = reachedMilestones([...(state.flags || []), ...add]);
    return {
      changes: { flags: [...(state.flags || []), ...add, ...milestones.map((m) => m.flag)] },
      ...(milestones.length ? { logs: milestones.map((m) => ({ t: "sys", text: `  ✦ 锅具谱集到 ${m.count} 口，得「${m.label}」：${m.desc}。` })) } : {}),
    };
  },
};
