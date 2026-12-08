// MAIL-2 书信性情卡与兜底短信：口吻随营生 / 好感 / 生气，事实一字不差。
import { describe, expect, it } from "vitest";
import { penFallbackLine, penProfileOf } from "./penProfile.js";

describe("penProfile", () => {
  it("营生定识字与落款，好感与生气定情绪", () => {
    expect(penProfileOf({ occupation: "马帮伙计" }, { 好感度: 70 })).toEqual({ literacy: "粗通", paper: "粗纸", signoff: "画押", mood: "暖" });
    expect(penProfileOf({ brief: "私塾先生" }, { 好感度: 10 })).toMatchObject({ literacy: "工整", paper: "素笺", signoff: "具名", mood: "平" });
    expect(penProfileOf({}, { 生气状态: true }).mood).toBe("冷");
  });
  it("兜底短信嵌入事实原文，口吻与落款随性情卡；没有事实不写", () => {
    const fact = "三日后申时锦官城醉仙楼候你";
    expect(penFallbackLine(penProfileOf({ occupation: "挑夫" }), { summary: fact }, "老孙")).toBe(`托人写几句：${fact}——老孙（按了个手印）`);
    expect(penFallbackLine(penProfileOf({}, { 好感度: 80 }), { summary: fact }, "苏唐")).toBe(`见字如面。${fact}——苏唐亲笔`);
    expect(penFallbackLine(penProfileOf({}), {}, "苏唐")).toBe("");
  });
});
