// K7：典藏剧本解析与播放顺序——分支按抢婚方式只播一段，选项只播选中的那一段，最后汇到同一个结尾。
import { describe, expect, it } from "vitest";
import { cgFrames, parseCgScript } from "./parseCgScript.js";
import { loadCgCopy } from "../../../copy/cg/loadCgCopy.js";

const script = parseCgScript(loadCgCopy("duoduo_yaochi.txt"));
const ids = (frames) => frames.map((f) => (f.type === "choice" ? "?" : f.id));

describe("瑶池典藏剧本", () => {
  it("解析出全部段落与一个两选项的选择点；说话人、特效、分支都认得", () => {
    expect(script.beatIds).toEqual(["opening", "recall_force", "recall_persuade", "recall_stealth", "confession_ask", "answer_all", "answer_soul", "finale"]);
    const force = script.items.find((x) => x.id === "recall_force");
    expect(force).toMatchObject({ speaker: "元朵朵", fx: "blush", branch: { key: "heistMethod", value: "force" } });
    expect(force.text).toContain("铁伯");
    const choice = script.items.find((x) => x.type === "choice");
    expect(choice.opts.map((o) => o.next)).toEqual(["answer_all", "answer_soul"]);
  });

  it("抢婚方式决定回忆段；没选之前停在选择点", () => {
    expect(ids(cgFrames(script, { heistMethod: "stealth" }))).toEqual(["opening", "recall_stealth", "confession_ask", "?"]);
    expect(ids(cgFrames(script, {}))).toEqual(["opening", "confession_ask", "?"]);
  });

  it("两个选项各走各的回应，最后汇到同一个结尾", () => {
    expect(ids(cgFrames(script, { heistMethod: "force" }, ["answer_all"]))).toEqual(["opening", "recall_force", "confession_ask", "?", "answer_all", "finale"]);
    expect(ids(cgFrames(script, { heistMethod: "persuade" }, ["answer_soul"]))).toEqual(["opening", "recall_persuade", "confession_ask", "?", "answer_soul", "finale"]);
  });

  it("没有这个 cgId 的剧本时读出来是 null", () => {
    expect(loadCgCopy("没有这段.txt")).toBeNull();
  });
});
