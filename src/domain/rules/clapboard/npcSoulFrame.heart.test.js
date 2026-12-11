// 在场活人切片里的心账：写具体内容，不再只有「恩——搭话投机」；说开了的怨不再压在心上。
import { describe, expect, it } from "vitest";
import { buildNpcSoulFrames } from "./npcSoulFrame.js";

describe("心账进提示词写具体内容", () => {
  it("恩怨写 detail；解开的怨只提一句已说开", () => {
    const varTree = { 角色: { 元朵朵: { 好感度: 46, 心账: [
      { id: "a", tag: "怨", summary: "言语冲撞", turn: 30, detail: "你说她小气，她扭头不理你", resolved: true, resolveWhy: "她知道你是玩笑" },
      { id: "b", tag: "恩", summary: "搭话投机", turn: 31, detail: "你夸她算盘打得精，她笑着分你一块糕" },
    ] } } };
    const [frame] = buildNpcSoulFrames({ visibleNpcs: [{ name: "元朵朵" }], varTree });
    expect(frame.text).toContain("恩——你夸她算盘打得精");
    expect(frame.text).toContain("误会已经说开：你说她小气");
    expect(frame.text).not.toContain("怨——你说她小气");
    expect(frame.text).not.toContain("恩——搭话投机");
  });
});
