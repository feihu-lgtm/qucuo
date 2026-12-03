// 三档批语栏行为测试：合=不显示、略=七类、详=加八类；空数据不出条。
import { describe, expect, test } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AnnoteBlock, { annoteCount } from "./AnnoteBlock.jsx";

const note = {
  brief: [
    { cls: "好感", label: "张三.好感度", from: 10, to: 13, text: "好感度 10→13" },
    { cls: "数值", label: "经验", from: 5, to: 8, text: "经验 5→8" },
  ],
  detail: {
    "听意": { actions: [{ kind: "gift", target: "张三" }] },
    "定案": { causalTier: 2, facts: [{ id: "f1" }], warrantsCount: 1 },
    "授信": { tierCap: 2 },
    "体感": { hp: 80, maxHp: 100, money: 90, attire: [] },
    "活人": [{ name: "张三", favor: 13 }],
    "知晓": [{ fact: "f1", witnesses: ["李四"] }],
  },
};

describe("AnnoteBlock 三档", () => {
  test("合（off）：什么都不渲染", () => {
    expect(renderToStaticMarkup(<AnnoteBlock note={note} mode="off" />)).toBe("");
  });

  test("略：只有略批类行，详批类不出现", () => {
    const html = renderToStaticMarkup(<AnnoteBlock note={note} mode="brief" />);
    expect(html).toContain("好感");
    expect(html).toContain("10→13");
    expect(html).not.toContain("听意");
    expect(html).not.toContain("定案");
    expect(html).not.toContain("授信");
  });

  test("详：略批+听意/定案/授信/体感/活人/知晓全出", () => {
    const html = renderToStaticMarkup(<AnnoteBlock note={note} mode="detail" />);
    for (const cls of ["好感", "听意", "定案", "授信", "体感", "活人", "知晓"]) {
      expect(html).toContain(cls);
    }
    expect(html).toContain("因果档 2");
    expect(html).toContain("气血 80/100");
  });

  test("空数据路径：note 为 null 或全空时不渲染", () => {
    expect(renderToStaticMarkup(<AnnoteBlock note={null} mode="brief" />)).toBe("");
    expect(renderToStaticMarkup(<AnnoteBlock note={{ brief: [], detail: {} }} mode="detail" />)).toBe("");
  });

  test("增减着色：正增向上、负减向下", () => {
    const down = { brief: [{ cls: "数值", label: "银两", from: 100, to: 90 }], detail: {} };
    const html = renderToStaticMarkup(<AnnoteBlock note={down} mode="brief" />);
    expect(html).toContain("annote-delta--dn");
    const up = renderToStaticMarkup(<AnnoteBlock note={note} mode="brief" />);
    expect(up).toContain("annote-delta--up");
  });

  test("annoteCount 略档只数略批，详档加详批行", () => {
    expect(annoteCount(note, "brief")).toBe(2);
    expect(annoteCount(note, "detail")).toBe(2 + 6);
    expect(annoteCount(null, "brief")).toBe(0);
  });
});
