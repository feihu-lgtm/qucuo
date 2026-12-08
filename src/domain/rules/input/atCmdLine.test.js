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
  it("@名字 后没有分隔符时是更长的称呼，原样保留", () => {
    expect(atCmdLine("@元朵朵的师父，你好", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：@元朵朵的师父，你好");
  });
  it("@名字 后紧跟叹号问号等标点也算分隔", () => {
    expect(atCmdLine("@元朵朵！你在吗？", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：你在吗？");
    expect(atCmdLine("@元朵朵?在吗", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：在吗");
  });
  it("原话自带 @名字 时不重复", () => {
    expect(atCmdLine("@元朵朵 你好呀", "元朵朵", { speech: true })).toBe("> 我 @元朵朵 说：你好呀");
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
