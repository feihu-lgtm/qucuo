import { describe, expect, it } from "vitest";
import { atCmdLine, atTargetOf } from "./atCmdLine.js";

describe("atCmdLine：主屏命令行写明 @对象", () => {
  it("没有对象照旧显示原话", () => {
    expect(atCmdLine("打坐运功", "")).toBe("> 打坐运功");
  });
  it("整句对白写成「我 @谁 说：……」", () => {
    expect(atCmdLine("怎么啦 有什么事", "元朵朵")).toBe("> 我 @元朵朵 说：怎么啦 有什么事");
  });
  it("冲着人做事写成「我 @谁：……」", () => {
    expect(atCmdLine("拔刀砍他一刀", "元朵朵")).toBe("> 我 @元朵朵：拔刀砍他一刀");
  });
  it("speech 显式给定时以它为准", () => {
    expect(atCmdLine("拔刀砍他一刀", "苏唐", { speech: true })).toBe("> 我 @苏唐 说：拔刀砍他一刀");
    expect(atCmdLine("你好", "苏唐", { speech: false })).toBe("> 我 @苏唐：你好");
  });
  it("对象只认胶囊，正文一字不动（不解析正文里手打的 @）", () => {
    expect(atCmdLine("你在吗？", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：你在吗？");
    expect(atCmdLine("@苏唐 你好", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：@苏唐 你好");
  });
});

describe("atTargetOf：本回合的 @对象", () => {
  it("显式 @胶囊优先", () => {
    expect(atTargetOf({ targetHint: "苏唐", talkTarget: "元朵朵", isTalk: true })).toBe("苏唐");
  });
  it("没有胶囊时只有搭话回合认常驻搭话对象", () => {
    expect(atTargetOf({ talkTarget: "元朵朵", isTalk: true })).toBe("元朵朵");
    expect(atTargetOf({ talkTarget: "元朵朵", isTalk: false })).toBe("");
  });
});
