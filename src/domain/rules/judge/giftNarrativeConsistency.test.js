// 送礼戏账穿帮修验收：判官签发 TRANSFER_ITEM 后，叙事切片（judgeRuleBlock）
// 必须含与定案一致的收讫指令——严禁写拒收/退回/推辞。
import { describe, it, expect } from "vitest";
import { judgeTurn } from "./judgeTurn.js";
import { buildJudgeRuleBlock } from "./judgeRuleBlock.js";

const baseEnv = {
  time: 100,
  inv: [{ id: "w1", name: "点钢乌木镇边矛", category: "weapon", quality: "蓝" }],
  npcs: [{ name: "东方未明", brief: "观中长老" }],
  varTree: { 角色: {} },
  questProgress: {},
  flags: [],
  char: { name: "陈兄" },
  room: { name: "正殿", npcs: [{ name: "东方未明" }] },
  money: 0,
};

function giftVerdict() {
  return judgeTurn(baseEnv, {
    read: "", refIds: [],
    actions: [{ kind: "give", target: "东方未明", itemId: "w1", direction: "none", stance: "sincere", text: "送礼" }],
    proposals: [],
  }, { rng: () => 0.5 });
}

describe("送礼戏账一致", () => {
  it("判官签发 TRANSFER 后定案单含收讫大白话指令", () => {
    const v = giftVerdict();
    expect(v.facts.some((f) => f.op === "TRANSFER_ITEM")).toBe(true);
    const block = buildJudgeRuleBlock({ judgeVerdict: v, playerName: "陈兄" });
    // 叙事切片必须与判官定案同向：写明已收下+严禁拒收退回推辞
    expect(block).toContain("已经收下了「点钢乌木镇边矛」");
    expect(block).toContain("严禁写拒收、退回、推辞");
    expect(block).toContain("收讫是系统定案");
  });

  it("气头拒收裁决下零 TRANSFER——定案单不得出现收讫指令（方向不错乱）", () => {
    const angryEnv = { ...baseEnv, varTree: { 角色: { 东方未明: { 生气状态: { active: true } } } } };
    const v = judgeTurn(angryEnv, {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "东方未明", itemId: "w1", direction: "none", stance: "sincere", text: "送礼" }],
      proposals: [],
    }, { rng: () => 0.5 });
    expect(v.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
    const block = buildJudgeRuleBlock({ judgeVerdict: v, playerName: "陈兄" });
    expect(block).not.toContain("收讫是系统定案");
  });
});
