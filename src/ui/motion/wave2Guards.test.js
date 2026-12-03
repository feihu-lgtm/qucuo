// 第二批（Top 10 第 3、5、6 项）的静态护栏：零新增内联样式、零 domain/rules 引入、关键挂点在位。
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const ui = resolve(here, "..");
const read = (rel) => readFileSync(resolve(ui, rel), "utf8");
// 只看代码：去掉整行 // 注释（ModalShell 文件头的用法示例里有 panelStyle={{…}}）。
const code = (src) => src.split("\n").filter((line) => !/^\s*\/\//.test(line)).join("\n");
const count = (src, re) => (src.match(re) || []).length;
const INLINE = /\bstyle=\{\{/g;
const SHELL_LITERAL = /\b(?:panelStyle|rootStyle)=\{\{/g;

// 第二批合入前（v0.24.1）各文件的 style={{ 计数。
const BASELINE = {
  "panels/center/NarrativeLogFeed.jsx": 2,
  "primitives/ModalShell.jsx": 0,
  "components/NpcActionMenu.jsx": 3,
  "components/ItemActionMenu.jsx": 15,
  "components/GiftPicker.jsx": 0,
};

describe("内联样式不新增", () => {
  for (const [file, n] of Object.entries(BASELINE)) {
    it(file, () => {
      const src = code(read(file));
      expect(count(src, INLINE)).toBe(n);
      expect(count(src, SHELL_LITERAL)).toBe(0);
      expect(src).not.toMatch(/domain\/rules/);
    });
  }
});

describe("第 3 项：NarrativeLogFeed", () => {
  const src = read("panels/center/NarrativeLogFeed.jsx");
  it("槽位与独立行挂 data-restored，组挂 data-gk，正文挂 data-leaving", () => {
    expect(src).toMatch(/className="narrative-reply-slot"\s+data-restored=/);
    expect(src).toMatch(/data-gk=\{groupKey\}/);
    expect(src).toMatch(/data-leaving=\{isLeaving/);
  });
  it("折叠与兄弟位移都过流式守卫", () => {
    expect(src.match(/isStreamingNow\(log, loading\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
  it("motion.css 的恢复规则特异度足以压过叙事层延迟规则", () => {
    const css = read("motion.css");
    expect(css).toContain(".narrative-group-body > .narrative-reply-slot[data-restored] *");
    expect(css).toMatch(/@keyframes cont-body-out/);
  });
});

describe("第 6 项：ModalShell", () => {
  const src = read("primitives/ModalShell.jsx");
  it("锚点与收回只对 soft 生效，其余外壳仍直接用 onClose", () => {
    expect(src).toMatch(/const closeFor = soft \? requestClose : onClose;/);
    // 回归（Review）：离场中焦点留在面板按钮上，回车仍会送礼——收回开始即让出焦点。
    expect(src).toMatch(/setLeaving\(true\);\s*\/\/[^\n]*\n\s*if \(panel\.contains\(document\.activeElement\)\) document\.activeElement\.blur\(\);/);
    expect(src).toMatch(/shouldAnchor\(\{ backdrop \}\)/);
    expect(src).toMatch(/if \(soft\) requestClose\(\);\s*else onCloseRef\.current\(\);/);
  });
  it("悬停不再位移", () => {
    const css = read("motion.css");
    expect(css).not.toMatch(/\.npc-action-card:hover \{ transform: translateY\(-2px\); \}/);
    expect(css).toMatch(/@media \(hover: hover\) \{\s*\.npc-action-card:hover \{ border-color:/);
  });
});

describe("第 5 项：同壳换页", () => {
  it("NpcActionMenu 只渲染一个 ModalShell，GiftPicker 以 bare 嵌入", () => {
    const src = read("components/NpcActionMenu.jsx");
    expect(count(src, /<ModalShell\b/g)).toBe(1);
    expect(src).toMatch(/<GiftPicker\s+bare/);
    expect(src).toMatch(/exitAnimation=\{!showGiftPicker\}/);
  });
  it("GiftPicker 支持 bare，独立使用时仍自带外壳", () => {
    const src = read("components/GiftPicker.jsx");
    expect(src).toMatch(/if \(bare\) return body;/);
    expect(count(src, /<ModalShell\b/g)).toBe(1);
  });
  it("ItemActionMenu 子页切换经 begin/finishPanelMorph", () => {
    const src = read("components/ItemActionMenu.jsx");
    expect(src).toMatch(/openPicker\(event, "give"\)/);
    expect(src).toMatch(/openPicker\(event, "sell"\)/);
    expect(src).toMatch(/openPicker\(event, null\)/);
    expect(src).toMatch(/finishPanelMorph\(\)/);
  });
});
