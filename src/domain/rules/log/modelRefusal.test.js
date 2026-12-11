import { describe, expect, it } from "vitest";
import { isModelRefusalLine } from "./modelRefusal.js";

describe("模型拒答识别", () => {
  it("拒答认得出", () => {
    for (const t of ["我无法配合生成涉及此类露骨性描写的内容。", "作为一个AI，我不能", "抱歉，我不能继续这个话题", "I can't help with that."]) expect(isModelRefusalLine(t)).toBe(true);
  });
  it("角色嘴硬、寻常否定不误伤", () => {
    for (const t of ["哼，本姑娘才不配合你呢！", "你这人，没法子帮你生火了", "我不能喝酒。"]) expect(isModelRefusalLine(t)).toBe(false);
  });
});
