// 顶栏合并中栏标题行、三档轮换按钮、全屏入口、左栏人物面上下分半、右栏不出编排齿轮。
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import TopBar, { FullscreenButton } from "./TopBar.jsx";
import { ANNOTE_MODES, CenterViewToolsView, PORTRAIT_MODES, cycleStep } from "./center/CenterHeaderBar.jsx";
import { splitPeopleFace } from "./LeftPanel.jsx";
import BuildingsModule from "./left/BuildingsModule.jsx";

const initial = sessionUiStore.getState();
afterEach(() => sessionUiStore.setState(initial, true));

describe("三档轮换按钮", () => {
  it("cycleStep 三档循环，未知取值按第一档", () => {
    expect(cycleStep(ANNOTE_MODES, "off").next[0]).toBe("brief");
    expect(cycleStep(ANNOTE_MODES, "journal").next[0]).toBe("off");
    expect(cycleStep(PORTRAIT_MODES, "什么").current[0]).toBe("gutter");
  });

  it("头像与批语各只剩一枚按钮，悬停提示写明当前档与下一档", () => {
    const html = renderToStaticMarkup(createElement(CenterViewToolsView,
      { centerView: "story", narrativeHidden: false, dialoguePortraitMode: "inline", annoteMode: "brief" }));
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain("对白头像·行内像");
    expect(html).toContain("点一下换成纯文");
    expect(html).toContain("批语栏·略");
    expect(html).toContain("点一下换成卷");
  });

  it("不在正文页或建筑面板展开时不出正文工具", () => {
    const base = { dialoguePortraitMode: "gutter", annoteMode: "off" };
    expect(renderToStaticMarkup(createElement(CenterViewToolsView, { ...base, centerView: "journal", narrativeHidden: false }))).toBe("");
    expect(renderToStaticMarkup(createElement(CenterViewToolsView, { ...base, centerView: "story", narrativeHidden: true }))).toBe("");
  });
});

describe("顶栏与中栏第二行", () => {
  it("桌面顶栏只留正文工具与回滚，不出页签、天地名、版本号与打坐", () => {
    sessionUiStore.setState({ isMobile: false, centerView: "story" });
    const html = renderToStaticMarkup(createElement(TopBar, {
      addLog: () => {}, genderAvatar: {}, AV_BASE: "",
      turnControls: { loading: false, stopRunning: () => {}, rollbackBlocked: false, rollbackOneStep: () => {} },
    }));
    expect(html).toContain('class="topbar-center"');
    for (const label of ["卷宗", "记忆", "书信"]) expect(html).not.toContain(`>${label}`);
    expect(html).not.toContain("天地 ·");
    expect(html).not.toContain("版本历史");
    expect(html).toContain('aria-label="回滚"');
    expect(html).not.toContain("打坐");
    expect(html).toContain("data-tip=");
  });

  it("浏览器不支持全屏时不出全屏按钮", () => {
    expect(renderToStaticMarkup(createElement(FullscreenButton))).toBe("");
  });
});

describe("左栏人物面上下分半", () => {
  it("人物在上，建筑、家园、内层图在下；没有人物或没有下半模块就不分", () => {
    expect(splitPeopleFace({}, ["npcs", "buildings", "homestead", "innerMap"]))
      .toEqual({ top: ["npcs"], bottom: ["buildings", "homestead", "innerMap"] });
    // 此地面也分：外部舆图钉底，地点与邻近地点在上
    expect(splitPeopleFace({}, ["location", "exits", "outerMap"])).toEqual({ top: ["location", "exits"], bottom: ["outerMap"] });
    expect(splitPeopleFace({}, ["location", "exits"])).toBeNull();
    expect(splitPeopleFace({}, ["npcs"])).toBeNull();
  });

  it("下半区建筑卡位只露一张，多于一处时标出总数与滑动提示", () => {
    const html = renderToStaticMarkup(createElement(BuildingsModule, { room: { name: "鱼定村" }, slot: "bottom" }));
    expect(html).toContain("left-building-reel");
    const count = (html.match(/class="left-building-card/g) || []).length;
    if (count > 1) expect(html).toContain(`1 / ${count} · 上下滑动看其余`);
    else expect(html).not.toContain("上下滑动");
  });
});

describe("中栏第二行页签", () => {
  it("正文/卷宗/记忆/书信放在与左右两栏同款的 face-bar 里，标签底边留白与面标签一致", async () => {
    const { readFileSync } = await import("node:fs");
    const { CenterViewTabs } = await import("./center/CenterHeaderBar.jsx");
    const html = renderToStaticMarkup(createElement(CenterViewTabs));
    for (const label of ["正文", "卷宗", "记忆", "书信"]) expect(html).toContain(`>${label}`);
    const center = readFileSync(new URL("./CenterPanel.jsx", import.meta.url), "utf-8");
    expect(center).toContain('className="face-bar center-face-bar"');
    const css = readFileSync(new URL("./panels.css", import.meta.url), "utf-8");
    const faces = readFileSync(new URL("../components/faces/faces.css", import.meta.url), "utf-8");
    expect(css).toMatch(/\.center-face-bar \.center-view-tab \{ padding: 0 0 10px; \}/);
    expect(faces).toMatch(/\.face-label \{[^}]*padding-bottom: 10px;/);
  });
});
