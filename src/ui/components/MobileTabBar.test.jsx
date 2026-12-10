import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MobileTabBar from "./MobileTabBar.jsx";
import { THEME_VARS } from "../../utils/theme.js";

describe("mobile column tabs", () => {
  it("labels both face controllers with one-based indices and accessible names", () => {
    const html = renderToStaticMarkup(createElement(MobileTabBar, {
      theme: THEME_VARS, column: "right", onSelect: () => {},
      leftFaces: { index: 1, count: 2, face: { name: "周遭" } },
      rightFaces: { index: 2, count: 5, face: { name: "行囊" } },
    }));
    expect(html).toContain("左 2/2");
    expect(html).toContain('aria-label="右 3/5 · 行囊"');
    expect(html).toContain('aria-label="中 · 叙事"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain("height:44px");
    expect(html).toContain("min-width:44px");
  });

  it("没切到的那一栏有新动静时，按钮右上角一粒朱砂、读屏多一句；切到该栏就不打点", () => {
    const render = (column) => renderToStaticMarkup(createElement(MobileTabBar, {
      theme: THEME_VARS, column, onSelect: () => {}, leftFaces: null,
      rightFaces: { index: 1, count: 6, face: { name: "任务" } }, fresh: { right: true },
    }));
    const away = render("center");
    expect(away).toContain('aria-label="右 2/6 · 任务，有新动静"');
    expect(away.match(/mobile-tab-dot/g)).toHaveLength(1);
    expect(render("right")).not.toContain("mobile-tab-dot");
  });
});
