// B06：在场人物性别块——有 gender 的在场者逐个注入，说书人据此类代词（I11）
import { describe, it, expect } from "vitest";
import { buildNpcContext } from "./roundNotes.js";

const base = (npcs) => ({
  convo: [], preset: {}, room: { name: "集市", npcs, items: [] },
  visibleNpcs: npcs, cmd: "你好", isTalk: true,
  questProgress: {}, varTree: {}, time: 100, companionState: {}, nsfwOn: false,
});

describe("在场人物性别块（B06/I11）", () => {
  it("有 gender 的在场者逐个列入，无 gender 者不占行", () => {
    const su = { id: "a1", name: "素商", gender: "女", carriedItems: [] };
    const zhang = { id: "a2", name: "张商人", carriedItems: [] };
    const out = buildNpcContext(base([su, zhang]));
    expect(out.npcLoreBlockWithQuest).toContain("【在场人物性别】");
    expect(out.npcLoreBlockWithQuest).toContain("素商：女");
    expect(out.npcLoreBlockWithQuest).not.toContain("张商人：");
  });
  it("全无人带 gender 时整块不挂；移动轮灭灯", () => {
    const out = buildNpcContext(base([{ id: "x", name: "张商人", carriedItems: [] }]));
    expect(out.npcLoreBlockWithQuest).not.toContain("在场人物性别");
    const moving = buildNpcContext({ ...base([{ id: "a1", name: "素商", gender: "女", carriedItems: [] }]), isTalk: false, lockedDestName: "雅江" });
    expect(moving.npcLoreBlockWithQuest).not.toContain("在场人物性别");
  });
});
