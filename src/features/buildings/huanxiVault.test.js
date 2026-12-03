import { describe, expect, it } from "vitest";
import { factionShopOffer, factionShopOutlet, isFactionShop } from "./factionShop.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";

// P2-8 欢喜堂库房（购买制照青城）：声誉门槛+银两；交恶只摆绿品，死敌拒售。
const rep = (n) => ({ 世界: { 势力声誉: { 欢喜教: n } } });

describe("P2-8 欢喜库房（势力商店）", () => {
  it("登记为势力商店且出口挂在欢喜堂库房建筑上", () => {
    expect(isFactionShop("欢喜库房")).toBe(true);
    expect(factionShopOutlet("欢喜库房", "chest_xianghangkufang")).toBe("vault");
    expect(factionShopOutlet("欢喜库房", "wrong_building")).toBe(null);
  });

  it("中立声誉摆货且全部命中 CATALOG_INDEX，minRep 生效", () => {
    const offer = factionShopOffer("欢喜库房", rep(0), "vault", []);
    expect(offer.closed).toBeUndefined();
    expect(offer.items.length).toBeGreaterThan(0);
    expect(offer.items.every((it) => CATALOG_INDEX[it.name])).toBe(true);
    // 高门槛货（百花净毒露 minRep 60）不在摊
    expect(offer.items.some((it) => it.name === "百花净毒露")).toBe(false);
    expect(offer.items.some((it) => it.name === "安神檀香")).toBe(true);
  });

  it("高声誉摆满含紫品，member 货只对弟子开放", () => {
    const outsider = factionShopOffer("欢喜库房", rep(80), "vault", []);
    const disciple = factionShopOffer("欢喜库房", rep(80), "vault", ["欢喜教弟子"]);
    expect(outsider.items.some((it) => it.name === "百花净毒露")).toBe(false);
    expect(disciple.items.some((it) => it.name === "百花净毒露")).toBe(true);
    expect(disciple.items.some((it) => it.name === "蜀宫秘戏古卷")).toBe(true);
    // 二选一秘货 limitOnce 组带走
    const scroll = disciple.items.find((it) => it.name === "蜀宫秘戏古卷");
    expect(scroll.limitOnce).toBe("huanxi_vault_scroll");
  });

  it("交恶只摆绿品加价、死敌闭门拒售", () => {
    const hostile = factionShopOffer("欢喜库房", rep(-30), "vault", []);
    expect(hostile.closed).toBeUndefined();
    expect(hostile.items.every((it) => it.quality === "绿")).toBe(true);
    const banned = factionShopOffer("欢喜库房", rep(-60), "vault", []);
    expect(banned.closed).toBeTruthy();
    expect(banned.items).toEqual([]);
  });

  it("无出口（不在库房）报 nowhere", () => {
    const offer = factionShopOffer("欢喜库房", rep(50), null, []);
    expect(offer.closed).toBeTruthy();
  });
});
