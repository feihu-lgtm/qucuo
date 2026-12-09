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

describe("元朵朵看上了（稿 2.4）", () => {
  const covetState = (extra = {}) => ({ ...st(), varTree: { 角色: { 元朵朵: { 好感度: 70 } }, 世界: { 朵朵心动: { itemId: "x_ok", itemName: "青玉镯", quality: "紫", price: 90 } } }, inv: [{ id: "x_ok", name: "青玉镯" }], companionState: {}, ...extra });

  it("只在真眼在队、蓝品以上、带她心头好标签、没锁定时才可能看上；同一件东西结果恒定", async () => {
    const { duoduoCovets } = await import("../../domain/rules/economy/appraisal.js");
    const item = (i, tags = ["文化孤品"], extra = {}) => ({ id: `unid_c_${i}`, appraisalSpec: { storyTags: tags, ...extra } });
    expect(duoduoCovets(item(1), 5, { trueEye: false })).toBe(false);
    expect(duoduoCovets(item(1), 1, { trueEye: true })).toBe(false);
    expect(duoduoCovets(item(1, []), 5, { trueEye: true })).toBe(false);
    expect(duoduoCovets(item(1, ["文化孤品"], { lockedByPlayer: true }), 5, { trueEye: true })).toBe(false);
    let hit = 0;
    for (let i = 0; i < 400; i++) {
      const v = duoduoCovets(item(i), 5, { trueEye: true });
      expect(duoduoCovets(item(i), 5, { trueEye: true })).toBe(v);
      if (v) hit++;
    }
    expect(hit / 400).toBeGreaterThan(0.3);
    expect(hit / 400).toBeLessThan(0.6);
  });

  it("笑着让给她：东西进私藏、铁伯付银票、好感 +8；护住不给：东西留下、好感 -1", async () => {
    const { giveToDuoduo, keepFromDuoduo } = await import("./appraisal.js");
    const g = giveToDuoduo(covetState());
    expect(g.changes.inv).toEqual([]);
    expect(g.changes.char.money).toBe(290);
    expect(g.changes.varTree.世界.朵朵私藏).toEqual(["青玉镯"]);
    expect(g.changes.varTree.世界.朵朵心动).toBeNull();
    expect(g.changes.varTree.角色.元朵朵.好感度).toBe(78);
    const k = keepFromDuoduo(covetState());
    expect(k.changes.inv).toBeUndefined();
    expect(k.changes.varTree.世界.朵朵心动).toBeNull();
    expect(k.changes.varTree.角色.元朵朵.好感度).toBe(69);
  });
});

describe("银根紧缩", () => {
  it("局势倍率进盲价：priceMul 1.1 时比 1 贵", () => {
    const a = pawnBlindShelf(st(), "锦官城", { priceMul: 1 })[0].buyPrice;
    const b = pawnBlindShelf(st(), "锦官城", { priceMul: 1.1 })[0].buyPrice;
    expect(b).toBeGreaterThan(a);
  });
});

describe("朵朵真话短评", () => {
  it("没有真眼时不给写法提示", () => {
    const [box] = pawnBlindShelf(st(), "锦官城");
    const s1 = { ...st(), ...buyBlindBox(st(), box.id, { district: "锦官城" }).changes };
    const res = appraiseAtPawn(s1, unidentifiedIn(s1.inv)[0].id);
    expect(res.settleOptions).toBeUndefined();
  });
});

