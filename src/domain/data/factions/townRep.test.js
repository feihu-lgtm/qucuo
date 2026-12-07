// 审计补链：城镇声望——没有坐地势力的城镇（天都镇）也有名声账，并回到店铺价格系数
import { describe, expect, it } from "vitest";
import { applyTownRep, isTownNode, townRepOf } from "./factionWeb.js";
import { factionShopCoef } from "../../rules/economy/factionRep.js";

describe("城镇声望", () => {
  it("只认真实据点且不是势力节点的", () => {
    expect(isTownNode("天都镇")).toBe(true);
    expect(isTownNode("锦官城")).toBe(false);
    expect(isTownNode("丹霞城")).toBe(false); // 有坐地势力萨迦世家
    expect(isTownNode("不存在的城")).toBe(false);
  });

  it("单次限幅 ±10、上下限 ±100；非城镇不落账", () => {
    let tree = {};
    tree = applyTownRep(tree, "天都镇", 30).varTree;
    expect(townRepOf(tree, "天都镇")).toBe(10);
    expect(applyTownRep(tree, "锦官城", 5).applied).toBe(0);
  });

  it("天都镇的店铺价格系数跟着城镇声望走", () => {
    const base = factionShopCoef({}, "天都镇");
    let tree = {};
    for (let i = 0; i < 8; i += 1) tree = applyTownRep(tree, "天都镇", 10).varTree;
    expect(factionShopCoef(tree, "天都镇")).toBeLessThan(base);
  });

});
