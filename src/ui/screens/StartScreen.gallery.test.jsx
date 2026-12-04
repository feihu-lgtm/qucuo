// 开局菜单「图鉴」入口：排在「加载」之后、「设置」之前，中英双语。
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import StartScreen from "./StartScreen.jsx";
import { ENTRY_COPY } from "../i18n/entryCopy.js";

function render(lang) {
  vi.stubGlobal("window", { localStorage: { getItem: () => lang, setItem: () => {} } });
  return renderToStaticMarkup(createElement(StartScreen, {}));
}
afterEach(() => vi.unstubAllGlobals());

describe("开局菜单·图鉴", () => {
  it.each(["zh", "en"])("%s：图鉴在设置之前", (lang) => {
    const t = ENTRY_COPY[lang];
    const html = render(lang);
    expect(html).toContain(t.gallery);
    expect(html.indexOf(`>${t.gallery}<`)).toBeGreaterThan(-1);
    expect(html.indexOf(`>${t.gallery}<`)).toBeLessThan(html.indexOf(`>${t.settings}<`));
  });
});
