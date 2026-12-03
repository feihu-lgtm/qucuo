import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import VersionHistoryPanel from "./VersionHistoryPanel.jsx";
import BugReportModal from "./BugReportModal.jsx";

function renderWithStoredLang(lang) {
  vi.stubGlobal("window", { localStorage: { getItem: () => lang, setItem: () => {} } });
  return renderToStaticMarkup(createElement(StartScreen, {}));
}

afterEach(() => vi.unstubAllGlobals());

describe("start screen 中 / EN switch", () => {
  it("renders Chinese copy and no scope note in zh mode", () => {
    const html = renderWithStoredLang("zh");
    expect(html).toContain("开始游戏");
    expect(html).toContain("—— 三条河流中的江湖 ——");
    expect(html).toContain('aria-pressed="true" data-active="" lang="zh-CN"');
    expect(html).not.toContain("entry-lang-scope");
  });

  it("renders English shell copy plus an explicit coverage note in en mode", () => {
    const html = renderWithStoredLang("en");
    expect(html).toContain("Begin");
    expect(html).toContain("A Jianghu Among Three Rivers");
    expect(html).toContain("Feedback &amp; bug reports");
    expect(html).toContain('data-testid="entry-lang-scope"');
    expect(html).toContain("inside the game are in Chinese");
    expect(html).not.toContain("开始游戏");
  });

  it("keeps in-game callers Chinese when no lang is passed", () => {
    const vh = renderToStaticMarkup(createElement(VersionHistoryPanel, { onClose: () => {} }));
    expect(vh).toContain("版本历史");
    const br = renderToStaticMarkup(createElement(BugReportModal, { onClose: () => {} }));
    expect(br).toContain("上报 Bug");
    const brEn = renderToStaticMarkup(createElement(BugReportModal, { onClose: () => {}, lang: "en" }));
    expect(brEn).toContain("Report a Bug");
    expect(brEn).toContain("Feedback in English is welcome.");
  });

  it("英文版本历史弹窗的可视关闭文案是英文，不再出现「× 关闭」", () => {
    const vhEn = renderToStaticMarkup(createElement(VersionHistoryPanel, { onClose: () => {}, lang: "en" }));
    expect(vhEn).toContain("× Close");
    expect(vhEn).not.toContain("× 关闭");
    const vhZh = renderToStaticMarkup(createElement(VersionHistoryPanel, { onClose: () => {} }));
    expect(vhZh).toContain("× 关闭");
  });
});
