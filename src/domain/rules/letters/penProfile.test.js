// MAIL-2 书信性情卡与兜底短信：口吻随营生 / 好感 / 生气，事实一字不差。
import { describe, expect, it } from "vitest";
import { penStyleLine, penProfileOf } from "./penProfile.js";

describe("penProfile", () => {
  it("营生定识字与落款，好感与生气定情绪", () => {
    expect(penProfileOf({ occupation: "马帮伙计" }, { 好感度: 70 })).toEqual({ literacy: "粗通", paper: "粗纸", signoff: "画押", mood: "暖" });
    expect(penProfileOf({ brief: "私塾先生" }, { 好感度: 10 })).toMatchObject({ literacy: "工整", paper: "素笺", signoff: "具名", mood: "平" });
    expect(penProfileOf({}, { 生气状态: true }).mood).toBe("冷");
  });
  it("性情卡只作写信提示词里的书信体事实，信文由说书人现写", () => {
    expect(penStyleLine(penProfileOf({ occupation: "挑夫" }))).toBe("书信体：识字粗通，用粗纸写，末尾按手印画押，口气偏平。");
    expect(penStyleLine(penProfileOf({}, { 好感度: 80 }))).toBe("书信体：识字寻常，用信笺写，落款写亲笔，口气偏暖。");
    expect(penStyleLine(null)).toBe("");
  });
});
