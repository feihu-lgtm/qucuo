// 数据层的势力铺名单必须与 FACTION_SHOPS 一致：民间委托靠它避开「今天摆、明天不摆」的势力铺（Devin Review #989）。
import { describe, expect, it } from "vitest";
import { FACTION_SHOP_KEYS } from "../../domain/data/shops/factionShopKeys.js";
import { isFactionShop } from "./factionShop.js";
import { QUCUO_SHOPS } from "../../domain/data/shops/shopCatalog.js";

describe("势力铺名单对账", () => {
  it("名单里的每一家都是势力铺，铺子总表里的势力铺也都在名单里", () => {
    for (const key of FACTION_SHOP_KEYS) expect(isFactionShop(key), key).toBe(true);
    const all = Object.keys(QUCUO_SHOPS).filter(isFactionShop);
    expect(all.filter((k) => !FACTION_SHOP_KEYS.includes(k))).toEqual([]);
  });
});
