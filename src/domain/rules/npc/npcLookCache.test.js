import { describe, expect, it } from "vitest";
import { npcLookSignature, readNpcLook, writeNpcLook } from "./npcLookCache.js";

const npc = { name: "才旦", brief: "村长之女", carriedItems: [{ name: "鱼定猎刀", category: "weapon" }] };
const withFav = (n) => ({ varTree: { 角色: { 才旦: { 好感度: n } } } });

describe("npcLookSignature", () => {
  it("好感同档不变、跨档才变", () => {
    expect(npcLookSignature(npc, { state: withFav(41) })).toBe(npcLookSignature(npc, { state: withFav(55) }));
    expect(npcLookSignature(npc, { state: withFav(55) })).not.toBe(npcLookSignature(npc, { state: withFav(61) }));
  });
  it("初见变相识、受伤都换签名", () => {
    expect(npcLookSignature(npc)).not.toBe(npcLookSignature(npc, { familiar: true }));
    const hurt = { ...npc, combatStats: { hp: [30, 100] } };
    expect(npcLookSignature(npc)).not.toBe(npcLookSignature(hurt));
  });
});

describe("readNpcLook / writeNpcLook", () => {
  it("签名对得上才读得出，每人只留一条", () => {
    let tree = writeNpcLook({ 世界: { 威望: 3 } }, "才旦", "a", "旧描写");
    tree = writeNpcLook(tree, "才旦", "b", "新描写");
    expect(tree.世界.威望).toBe(3);
    expect(readNpcLook(tree, "才旦", "a")).toBeNull();
    expect(readNpcLook(tree, "才旦", "b")).toBe("新描写");
    expect(writeNpcLook(tree, "才旦", "c", "  ")).toBe(tree);
  });
});
