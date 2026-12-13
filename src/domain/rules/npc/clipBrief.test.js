import { describe, expect, it } from "vitest";
import { clipBrief } from "./clipBrief.js";

describe("clipBrief", () => {
  it("按句读取整段，不从词中间截断", () => {
    expect(clipBrief("一名性格爽朗的年轻游侠，机缘巧合学了几手掌法")).toBe("一名性格爽朗的年轻游侠");
  });
  it("短的原样返回，去掉尾逗号", () => {
    expect(clipBrief("桥头守卫，")).toBe("桥头守卫");
    expect(clipBrief("老猎户")).toBe("老猎户");
  });
  it("几个短句能放下就一起放", () => {
    expect(clipBrief("土司府差役，横行乡里，欺软怕硬，人人侧目")).toBe("土司府差役，横行乡里，欺软怕硬");
  });
  it("首句过长时退回硬上限", () => {
    expect(clipBrief("一".repeat(40)).length).toBe(24);
  });
});
