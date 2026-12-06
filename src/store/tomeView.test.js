// LORE-1b 借阅抄录入口：只对账上实名持卷的 NPC 给出抄录要约（卷名、润笔、时辰）。
import { describe, expect, it } from "vitest";
import { tomeCopyOffer } from "./tomeView.js";

describe("tomeCopyOffer", () => {
  it("按初始归属：苏酥持蜀卷可借抄；路人没有", () => {
    expect(tomeCopyOffer({ varTree: {} }, { id: "resident_su_su", name: "苏酥" })).toEqual({ scrollId: "shu", title: "《三江天烹录·蜀卷》", cost: 30, hours: 6 });
    expect(tomeCopyOffer({ varTree: {} }, { name: "路人甲" })).toBeNull();
    expect(tomeCopyOffer({ varTree: {} }, null)).toBeNull();
  });
  it("卷已易手到玩家，原持卷人不再给抄录", () => {
    const varTree = { 世界: { 天烹录: { shu: { holderKind: "player", holderId: "player" } } } };
    expect(tomeCopyOffer({ varTree }, { id: "resident_su_su", name: "苏酥" })).toBeNull();
  });
});
