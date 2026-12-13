import { describe, expect, it } from "vitest";
import { duelLootProvenance, giftFactsNote, goldenEggProvenance, isReturnToOwner } from "./itemProvenance.js";

describe("物件来历与【礼物底细】", () => {
  const eggDesc = "大公鸡下的蛋，通体金黄——不是金子，是蛋壳真就这个色";

  it("切磋赢来的件记下从谁身上、在哪赢来", () => {
    expect(duelLootProvenance({ name: "大公鸡" }, { room: { name: "鱼定村" }, innerRoomName: "村口" }))
      .toEqual({ source: "duel", from: "大公鸡", place: "鱼定村·村口" });
  });

  it("大公鸡的金蛋送元朵朵：给描述与来历，并禁止认成她自己给过的东西", () => {
    const note = giftFactsNote({ itemName: "金蛋", desc: eggDesc, provenance: duelLootProvenance({ name: "大公鸡" }, { room: { name: "鱼定村" } }) }, "元朵朵");
    expect(note).toContain("不是金子");
    expect(note).toContain("与大公鸡切磋");
    expect(note).toContain("不得把它认成对方自己给过玩家的东西");
    expect(note).not.toContain("物归原主");
  });

  it("切磋从元朵朵身上赢来的东西还给她 → 物归原主", () => {
    const prov = duelLootProvenance({ name: "元朵朵" }, { room: { name: "鱼定村" } });
    expect(isReturnToOwner(prov, "元朵朵")).toBe(true);
    expect(isReturnToOwner(prov, "苏唐")).toBe(false);
    expect(giftFactsNote({ itemName: "紫檀木齿轮", provenance: prov }, "元朵朵")).toContain("物归原主");
  });

  it("开她金蛋所得送回给她：她认得来路，但不算物归原主", () => {
    const note = giftFactsNote({ itemName: "豆种玉平安扣", provenance: goldenEggProvenance("元朵朵") }, "元朵朵");
    expect(note).toContain("认得出它的来路");
    expect(note).not.toContain("物归原主");
    expect(isReturnToOwner(goldenEggProvenance("元朵朵"), "元朵朵")).toBe(false);
  });

  it("没有描述也没有来历时不出块", () => {
    expect(giftFactsNote({ itemName: "核桃糕" }, "元朵朵")).toBe("");
  });
});
