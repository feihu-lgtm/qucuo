// 做菜线门面（起灶统一·契约）：菜库里做好的菜和份数。只读，空档给默认值。
import { readStove, DISH_STORE_CAP } from "../../domain/rules/kitchen/qizaoLedger.js";

export function dishStoreView(state) {
  const dishes = readStove(state?.varTree).dishStore;
  return {
    dishes,
    capacity: DISH_STORE_CAP,
    full: dishes.length >= DISH_STORE_CAP,
    portions: dishes.reduce((n, d) => n + d.portions, 0),
  };
}
