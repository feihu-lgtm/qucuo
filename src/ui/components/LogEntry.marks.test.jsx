import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import LogEntry, { FACT_MARK, factLine } from "./LogEntry.jsx";

vi.mock("../../store/gameStore.js", () => ({ useGameStore: () => null }));
vi.mock("../../store/tierNameIndexView.js", () => ({ tierNameIndexView: () => null }));

// 中栏制式：事件行的前导符号、缩进与整行〔…〕一律在渲染时规整，按类型重配记号。
describe("factLine", () => {
  it.each([
    [{ t: "quest", text: "  ❖ 任务推进 「茶里的破绽」" }, "major", "任务推进 「茶里的破绽」"],
    [{ t: "sys", text: "  ※ 新人物出现 苏唐（点击可细看其人）" }, "minor", "新人物出现 苏唐（点击可细看其人）"],
    [{ t: "affection", text: "  ✦ 掌柜的在账上记了你的大名——茶帮声誉 +3（大额往来）" }, "minor", "掌柜的在账上记了你的大名——茶帮声誉 +3（大额往来）"],
    [{ t: "sys", text: "  ⚑ 走廊局势有变" }, "minor", "走廊局势有变"],
    [{ t: "sys", text: "  ↳ 下一步，在天都镇 · 玉石料场抉择：「帮她圆话」" }, "sub", "下一步，在天都镇 · 玉石料场抉择：「帮她圆话」"],
    [{ t: "sys", text: "  下一步：去村口看看" }, "sub", "下一步：去村口看看"],
    [{ t: "sys", text: "  〔详情可查任务面板〕" }, "sub", "详情可查任务面板"],
    [{ t: "stat", text: "  ＋3 声望" }, "minor", "＋3 声望"],
    [{ t: "sys", text: "这里的出口：西 北 南" }, "minor", "这里的出口：西 北 南"],
  ])("%o → %s", (entry, mark, text) => {
    expect(factLine(entry)).toEqual({ mark, text });
  });
});

describe("事件行渲染", () => {
  const render = (entry) => renderToStaticMarkup(createElement(LogEntry, { entry, color: "var(--log-sys)", onAction: () => {} }));

  it("配记号列，旧符号不再出现在文字里", () => {
    const html = render({ t: "quest", text: "  ❖ 任务推进 「茶里的破绽」" });
    expect(html).toContain('data-mark="major"');
    expect(html).toContain(`<span class="log-mark" aria-hidden="true">${FACT_MARK.major}</span>`);
    expect(html).not.toContain("❖");
  });

  it("承接行不配记号", () => {
    const html = render({ t: "sys", text: "  ↳ 下一步：去村口看看" });
    expect(html).toContain('data-mark="sub"');
    expect(html).toContain('<span class="log-mark" aria-hidden="true"></span>');
    expect(html).not.toContain("↳");
  });

  it("正文、指令、地名不配记号", () => {
    for (const entry of [{ t: "desc", text: "  山风裹着雪水寒气。" }, { t: "cmd", text: "> 环顾" }, { t: "room", text: "鱼定村" }]) {
      expect(render(entry)).not.toContain("log-entry--marked");
    }
  });
});
