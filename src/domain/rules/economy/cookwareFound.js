// COOK-1 锅具谱「全图只掉一次」：锅一进背包（买、捡、地宫、定制、相赠都算）就立永久旗
// cookware_found_<id>。地上物、地宫、路遇这类掉落见旗不再出；买卖不受此限。
import { COOKWARE, cookwareFoundFlag } from "./cooking.js";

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
    return { changes: { flags: [...(state.flags || []), ...add] } };
  },
};
