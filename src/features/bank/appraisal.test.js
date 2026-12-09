// K5：当铺买绝当、鉴定未鉴定物——落账、闸与界面同一份纯函数结果。
import { describe, expect, it } from "vitest";
import { appraiseAtPawn, buyBlindBox, pawnBlindShelf, unidentifiedIn } from "./appraisal.js";
import { appraiseItem } from "../../domain/rules/economy/appraisal.js";

const st = (extra = {}) => ({ time: 240, flags: [], inv: [], char: { money: 200, special: { 气运: 7, 悟性: 6, 智谋: 6 } }, companionState: {}, ...extra });

describe("当铺鉴宝", () => {
  it("买下的盲盒进包、扣钱、从货架撤下", () => {
    const [box] = pawnBlindShelf(st(), "锦官城");
    const res = buyBlindBox(st(), box.id, { district: "锦官城" });
    expect(res.changes.char.money).toBe(200 - box.buyPrice);
    expect(unidentifiedIn(res.changes.inv)).toHaveLength(1);
    expect(pawnBlindShelf(st({ flags: res.changes.flags }), "锦官城").map((b) => b.id)).not.toContain(box.id);
    expect(buyBlindBox(st({ char: { money: 1, special: {} } }), box.id, { district: "锦官城" }).changes).toBeUndefined();
  });

  it("鉴定换成真品、扣茶水钱；结果与纯函数一致", () => {
    const [box] = pawnBlindShelf(st(), "锦官城");
    const s1 = { ...st(), ...buyBlindBox(st(), box.id, { district: "锦官城" }).changes };
    const item = unidentifiedIn(s1.inv)[0];
    const res = appraiseAtPawn(s1, item.id);
    const expected = appraiseItem(item, s1.char.special, { trueEye: false });
    expect(res.changes.inv.at(-1)).toEqual(expected.item);
    expect(res.changes.char.money).toBe(s1.char.money - 2);
    expect(res.settle).toContain(expected.item.name);
    expect(unidentifiedIn(res.changes.inv)).toHaveLength(0);
  });

  it("议价按生效智谋：装备加了智谋，盲价跟着降", () => {
    const base = pawnBlindShelf(st(), "锦官城")[0].buyPrice;
    const smart = pawnBlindShelf(st(), "锦官城", { special: { 气运: 7, 悟性: 6, 智谋: 10 } })[0].buyPrice;
    expect(smart).toBeLessThan(base);
  });
});
