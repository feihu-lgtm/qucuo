// 灶上分赠门面（起灶统一 W4-1）：人在能分赠的灶前（丐帮破庙大灶）时，给右栏分赠附卡的只读数据。
// 只读不写，不在这口灶前时给 { available: false }；界面不直连 features，经这里转手。
import { stoveShareRuleOf } from "../../features/buildings/shareKitchen.js";
import { dishStoreView } from "./dishView.js";

export function shareKitchenView(state) {
  const rule = stoveShareRuleOf(state);
  if (!rule) return { available: false, faction: null, rep: 0, deed: "", dishes: [] };
  return {
    available: true,
    faction: rule.faction,
    rep: rule.rep,
    deed: rule.deed,
    dishes: dishStoreView(state).dishes.map((d) => ({ seq: d.seq, name: d.name, portions: d.portions })),
  };
}
