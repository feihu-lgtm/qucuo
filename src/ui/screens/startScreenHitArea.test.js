// 回归（Devin Review）：首页页脚 / 状态行的触屏热区互不重叠——844×390 英文下点 Source code 底部曾误开版本历史。
// 修法：不再用向外伸的透明伪元素扩热区，链接自身带内边距成为实心盒子，排版保证盒子互不重叠、彼此留空隙。
// jsdom 不排版，这里核对 screens.css 决定热区几何的规则；真实命中由无头 Chromium 的 elementFromPoint 实测（见 PR）。
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "screens.css"), "utf-8");
const TOUCH = "@media (pointer: coarse), (max-width: 767px), (orientation: landscape) and (max-height: 520px) {";
const block = (head) => { const at = CSS.indexOf(head); expect(at, head).toBeGreaterThan(-1); return CSS.slice(at, CSS.indexOf("\n}\n", at)); };
const num = (src, re) => { const m = src.match(re); expect(m, String(re)).toBeTruthy(); return Number(m[1]); };

describe("首页触屏热区", () => {
  it("页脚链接不靠伪元素外扩热区（任何地方都不给 .start-screen-link 加 ::after）", () => {
    expect(CSS).not.toMatch(/\.start-screen-link::(?:after|before)/);
  });

  it("链接是带内边距的实心盒子，整块不折行；行列之间留出空隙", () => {
    const b = block(TOUCH);
    expect(b).toMatch(/\.start-screen-link \{[^}]*display:\s*inline-block/);
    expect(b).toMatch(/\.start-screen-link \{[^}]*white-space:\s*nowrap/);
    expect(num(b, /\.start-screen-link \{[^}]*padding:\s*(\d+)px/)).toBeGreaterThanOrEqual(6);
    expect(num(b, /\.start-screen-corner-status \{ gap:\s*(\d+)px !important/)).toBeGreaterThan(0);
    expect(num(b, /\.start-screen-corner-status \{ padding-top:\s*(\d+)px !important/)).toBeGreaterThan(0);
    expect(b).toMatch(/\.start-screen-footer,\s*\n\s*\.start-screen-corner-status \{ gap:/);
    expect(b).toMatch(/\.start-bg-toggle \{[^}]*min-height:\s*44px/);
    expect(CSS).not.toMatch(/\.start-bg-toggle-btn/); // 旧双段子按钮样式已清理
  });

  it("矮横屏菜单行压缩到 44px 起，极矮横屏收起副题，一屏放下", () => {
    const land = block("@media (orientation: landscape) and (max-height: 520px) {\n  .start-screen-content {\n    display: grid;");
    expect(land).toMatch(/\.start-screen-menu-item \{[^}]*min-height:\s*44px/);
    expect(block("@media (orientation: landscape) and (max-height: 400px) {")).toMatch(/\.start-screen-menu-sub \{ display: none; \}/);
  });
});
