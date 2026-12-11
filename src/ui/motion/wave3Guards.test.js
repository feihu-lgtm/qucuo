// 第三批（Top 10 第 7–10 项）的静态护栏：零新增内联样式、零 domain/rules 新引入、关键挂点在位。
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const ui = resolve(here, "..");
const read = (rel) => readFileSync(resolve(ui, rel), "utf8");
const code = (src) => src.split("\n").filter((line) => !/^\s*\/\//.test(line)).join("\n");
const count = (src, re) => (src.match(re) || []).length;
const INLINE = /\bstyle=\{\{/g;
const SHELL_LITERAL = /\b(?:panelStyle|rootStyle)=\{\{/g;

// 第三批合入前（v0.24.16）各文件的 style={{ 计数与是否已引入 domain/rules。
const BASELINE = {
  "../plugins/dungeon/ui/components/DungeonMapPanel.jsx": [3, false],
  "components/MobileTabBar.jsx": [2, false],
  "../plugins/dungeon/ui/screens/DungeonScreen.jsx": [0, false],
  "components/ItemActionMenu.jsx": [15, false],
  "components/NpcActionMenu.jsx": [3, false],
};

describe("内联样式不新增、rules 引入不新增", () => {
  for (const [file, [n, rules]] of Object.entries(BASELINE)) {
    it(file, () => {
      const src = code(read(file));
      expect(count(src, INLINE)).toBe(n);
      expect(count(src, SHELL_LITERAL)).toBe(0);
      expect(/domain\/rules\//.test(src)).toBe(rules);
    });
  }
});

describe("第 7 项：迷雾格游标", () => {
  const src = read("../plugins/dungeon/ui/components/DungeonMapPanel.jsx");
  it("唯一游标、当前格标记与过渡类名在位", () => {
    expect(count(src, /className="dungeon-map-fog-cursor"/g)).toBe(1);
    expect(src).toMatch(/data-cur=\{isCur \? "true" : undefined\}/);
    expect(src).toMatch(/className="dungeon-map-fog-cell"/);
    expect(src).toMatch(/shouldSlideCursor\(lastPlaceRef\.current, next\)/);
  });
  it("游标只用 transform 过渡", () => {
    const css = read("screens/screens.css");
    expect(css).toMatch(/\.dungeon-map-fog-cursor \{[\s\S]*?transition: transform var\(--cont-move\) var\(--ease-inplace\);/);
    expect(css).toMatch(/\.dungeon-map-fog-cursor\[data-static\] \{ transition: none; \}/);
  });
});

describe("第 8 项：栏目选定胶囊", () => {
  const src = read("components/MobileTabBar.jsx");
  it("唯一胶囊，复用 slideMarker 的自定义变量名", () => {
    expect(count(src, /className="mobile-tab-pill"/g)).toBe(1);
    expect(src).toMatch(/xVar: "--pill-x", sVar: "--pill-s"/);
  });
  it("只在 data-pill=on 时隐去被选按钮自带外观", () => {
    const css = read("mobile.css");
    expect(css).toMatch(/\.mobile-tab-bar\[data-pill="on"\] > \.ui-btn\[data-variant="chrome"\]\[aria-pressed="true"\]/);
    expect(css).toMatch(/\.mobile-tab-bar:not\(\[data-pill="on"\]\) > \.mobile-tab-pill \{ visibility: hidden; \}/);
  });
});

describe("第 9 项：日志尾窗（地宫共屏后由主聊天框承接）", () => {
  const src = read("../plugins/dungeon/ui/screens/DungeonScreen.jsx");
  it("地宫屏不再挂五行尾窗；正文统一落主聊天框，头卡有状态条，说书人落笔提示落主栏底部", () => {
    expect(src).not.toMatch(/<DungeonLogTail/);
    expect(src).toMatch(/className="dungeon-screen-statbar dungeon-cohab-stat"/);
    expect(src).toMatch(/江湖说书人落笔中…/);
    expect(src).toMatch(/mainBusyLabel: PEN_LABEL/);
    expect(src).toMatch(/narrateDungeonScene\(/);
  });
  it("钩子只在子组件里（DungeonScreen 直调测试不受影响）", () => {
    const main = src.slice(src.indexOf("export default function DungeonScreen"));
    expect(main).not.toMatch(/useLayoutEffect\(/);
  });
});

describe("第 10 项：图放大", () => {
  it("物品图：等比 FLIP + 兄弟让位 + 外框揭示", () => {
    const src = read("components/ItemActionMenu.jsx");
    expect(src).toMatch(/onClick=\{toggleZoom\}/);
    expect(src).toMatch(/uniform: true/);
    expect(src).toMatch(/playList\("item-zoom-follow"/);
    expect(src).toMatch(/revealFrom\(panel, consumeCapture\("item-zoom-panel"\)\)/);
  });
  it("立绘：头像与立绘双向接力", () => {
    const src = read("components/NpcActionMenu.jsx");
    expect(src).toMatch(/toggleZoom\(event, true\)/);
    expect(src).toMatch(/toggleZoom\(event, false\)/);
    expect(src).toMatch(/\.npc-menu-portrait img/);
  });
});
