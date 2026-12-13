// 物归原主：切磋时从对方身上赢来的东西又送回给他，好感按这档礼的上限记，
// 且送礼信息带上来历，说书人据此写失而复得的感激（2026-12-13 存档实证后补）。
import { describe, expect, it } from "vitest";
import { giftNpc } from "./logic.js";

const makeState = (inv) => ({
  char: { money: 0, special: {} }, companionState: {}, flags: [], inv, pot: 0, questProgress: {},
  room: { name: "鱼定村", npcs: [] }, skills: [], time: 0, varTree: { 角色: { 元朵朵: { 好感度: 20 } }, 世界: {} },
});
const gear = (from) => ({ id: `g_${from}`, name: "紫檀木齿轮", category: "misc", quality: "白", provenance: { source: "duel", from, place: "鱼定村" } });
const affAfter = (result) => result.changes.varTree({ 角色: { 元朵朵: { 好感度: 20 } }, 世界: {} }).角色.元朵朵.好感度;

describe("物归原主", () => {
  it("送还从她身上赢来的齿轮，比送别人那里赢来的同款记得更多", () => {
    const own = gear("元朵朵");
    const other = gear("大公鸡");
    const back = giftNpc(makeState([own]), { name: "元朵朵" }, own, 100);
    const plain = giftNpc(makeState([other]), { name: "元朵朵" }, other, 100);
    expect(affAfter(back)).toBeGreaterThan(affAfter(plain));
    expect(back.settleOptions.giftInfo.provenance).toMatchObject({ source: "duel", from: "元朵朵" });
  });
});
