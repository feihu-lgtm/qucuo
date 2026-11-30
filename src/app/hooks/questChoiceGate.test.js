// 分支路复命闸行为级测试（审查实证：分支按钮无闸点一下就过/❢ 路闸不过也写推进日志）。
import { describe, expect, it } from "vitest";
import { questAdvanceBlocker } from "../../domain/rules/quests/legworkGate.js";

const stage = {
  id: "s5", description: "d",
  collect: { item: "冒名者的拜帖", at: "锦官城·锦官赌坊" },
  completionFlag: ["quest_s5_expose", "quest_s5_report"],
  choices: [
    { flag: "quest_s5_expose", label: "揭穿冒名者", resolve: "none" },
    { flag: "quest_s5_report", label: "告知发布人", resolve: "none" },
  ],
};
const quest = { id: "q", title: "凤隐于青", giver: "柳青鸢", stages: [stage] };

const stateWith = (inv, npcs = []) => ({
  inv, room: { name: "锦官城", npcs }, innerRoomName: null,
});

describe("questAdvanceBlocker 共用闸", () => {
  it("collect 物没到手——拦截并提示去取（分支按钮同闸）", () => {
    const b = questAdvanceBlocker(stateWith([]), quest, stage, "quest_s5_expose");
    expect(b?.text).toContain("冒名者的拜帖");
    expect(b?.text).toContain("锦官城·锦官赌坊");
  });

  it("物到手——两个分支都放行（不吞二选一）", () => {
    const st = stateWith([{ name: "冒名者的拜帖" }]);
    expect(questAdvanceBlocker(st, quest, stage, "quest_s5_expose")).toBeNull();
    expect(questAdvanceBlocker(st, quest, stage, "quest_s5_report")).toBeNull();
  });

  it("flag 不属于本阶段——拦截", () => {
    const st = stateWith([{ name: "冒名者的拜帖" }]);
    expect(questAdvanceBlocker(st, quest, stage, "flag_not_mine")?.text).toBeTruthy();
  });

  it("deliver 段：收件人不在场拦截，在场放行", () => {
    const dStage = {
      id: "s1", description: "d", completionFlag: "f1",
      collect: { item: "镖箱密信", at: "锦官城·锦官镖局" },
      deliver: { item: "镖箱密信", to: "柳青鸢" },
    };
    const dq = { id: "q", title: "凤隐于青", stages: [dStage] };
    const noItem = questAdvanceBlocker(stateWith([]), dq, dStage, "f1");
    expect(noItem?.text).toContain("没到手");
    const noRecipient = questAdvanceBlocker(stateWith([{ name: "镖箱密信" }], [{ name: "旁人" }]), dq, dStage, "f1");
    expect(noRecipient?.text).toContain("到"); // 到跟前再送
    const ok = questAdvanceBlocker(stateWith([{ name: "镖箱密信" }], [{ name: "柳青鸢" }]), dq, dStage, "f1");
    expect(ok).toBeNull();
  });
});
