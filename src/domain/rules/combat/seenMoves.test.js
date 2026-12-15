import { describe, expect, it } from "vitest";
import { mergeSeenMoves, seenMoveNamesOf, seenMovesFromLog } from "./seenMoves.js";

// 截图实录：同一个陈狐飞，上一场用过「醉无极·借风」，下一场开场仍是「？未知」。
describe("识招账", () => {
  it("单挑记对手的招，团战只记敌方出手者，落空不算", () => {
    const solo = seenMovesFromLog([{ round: 1, npcMove: { name: "醉无极·借风" } }, { round: 2, npcMove: { name: "回气" } }], "陈狐飞");
    expect([...solo.get("陈狐飞")]).toEqual(["醉无极·借风", "回气"]);
    const team = seenMovesFromLog([
      { round: 1, actor: { side: "enemy", name: "阿虎", move: { name: "连环腿" } } },
      { round: 1, actor: { side: "ally", name: "珍珠", move: { name: "飞蹄踏阵" } } },
      { round: 2, skipped: true, actor: { side: "enemy", name: "阿虎", move: { name: "听风势" } } },
    ], "陈狐飞");
    expect([...team.get("阿虎")]).toEqual(["连环腿"]);
    expect(team.has("珍珠")).toBe(false);
  });

  it("并入只增不减、不重复，下次开场按名读回", () => {
    let vt = { 角色: { 陈狐飞: { 好感度: 3 } } };
    vt = mergeSeenMoves(vt, new Map([["陈狐飞", new Set(["回气"])]]));
    vt = mergeSeenMoves(vt, new Map([["陈狐飞", new Set(["回气", "醉无极·借风"])]]));
    expect(vt.角色.陈狐飞.好感度).toBe(3);
    expect([...seenMoveNamesOf(vt, "陈狐飞")]).toEqual(["回气", "醉无极·借风"]);
    expect(seenMoveNamesOf(vt, "生人").size).toBe(0);
  });
});
