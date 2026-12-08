import { describe, expect, it } from "vitest";
import { detectDialogueSpeaker, extractSpeakerQuote } from "./dialogueSpeaker.js";

describe("说话人判定·Devin Review 第三轮", () => {
  it("他人扶住记账对象后以代词开口：不记到记账对象名下", () => {
    expect(extractSpeakerQuote(["苏唐扶住元朵朵。她低声道「小心脚下。」"], "元朵朵")).toBe(null);
  });
  it("「对方」不沿用前句主语", () => {
    expect(detectDialogueSpeaker("元朵朵把茶盏递给苏唐。对方低声道「多谢。」", ["元朵朵", "苏唐"])).toBe(null);
    expect(extractSpeakerQuote(["元朵朵把茶盏递给苏唐。对方低声道「多谢。」"], "元朵朵")).toBe(null);
  });
  it("内心独白里的叹号问号不算断句", () => {
    expect(extractSpeakerQuote(["元朵朵想着*来得倒快！*，顺手把门推开，扬声问道「找我何事？」"], "元朵朵")).toBe("找我何事？");
  });
  it("代词领起、前句主语就是本人时照常沿用", () => {
    expect(extractSpeakerQuote(["元朵朵把茶盏搁在案上。她低声道「好啊。」"], "元朵朵")).toBe("好啊。");
  });
  it("宾语位置的名字不当主语（严格模式）", () => {
    expect(extractSpeakerQuote(["苏唐扶住元朵朵道「慢些。」"], "元朵朵")).toBe(null);
  });
});

describe("独白里的人名不当说话人", () => {
  it("独白在前、你开口：不归给独白里的人", () => {
    expect(detectDialogueSpeaker("*苏唐怎么还没来？*你低声道：「再等等。」", ["苏唐"])).toBe(null);
  });
});
