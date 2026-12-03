// 第一批（工单 A/B/C）的静态护栏：零内联样式、零 domain/rules 引入、减少动态效果的关键选择器在位。
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const ui = resolve(here, "..");
const read = (rel) => readFileSync(resolve(ui, rel), "utf8");
const INLINE = /\bstyle=\{\{/g;
const INLINE_ANY = /\b(?:style|panelStyle|rootStyle)=\{\{/g;

describe("工单 B：NoticeToast", () => {
  const src = read("components/NoticeToast.jsx");
  it("不含任何内联样式对象与内联 <style>", () => {
    expect(src.match(INLINE_ANY) || []).toHaveLength(0);
    expect(src).not.toMatch(/<style>/);
  });
  it("以 notice.id 为 key，并有离场态", () => {
    expect(src).toMatch(/key=\{notice\.id\}/);
    expect(src).toMatch(/data-leaving=/);
  });
  it("tokens.css 承接全部外观并写离场规则", () => {
    const tokens = read("tokens.css");
    expect(tokens).toMatch(/top: var\(--toast-top, 0px\)/);
    expect(tokens).toMatch(/\.blocked-direction-toast\[data-leaving\]/);
    expect(read("motion.css")).toMatch(/@keyframes blocked-notice-out/);
  });
});

describe("工单 C：FacePanel", () => {
  const src = read("components/FacePanel.jsx");
  it("内联样式保持 3 处，不新增", () => {
    expect(src.match(INLINE) || []).toHaveLength(3);
    expect((src.match(INLINE_ANY) || []).length).toBe(3);
  });
  it("墨线隐去原下划线只在 data-ink=on 时生效", () => {
    const css = read("components/faces/faces.css");
    expect(css).toMatch(/\.face-labels\[data-ink="on"\] \.face-label-current \{ border-bottom-color: transparent; \}/);
    expect(css).not.toMatch(/\.face-content \{ animation: none; \}/);
  });
});

describe("工单 A：减少动态效果三层", () => {
  const tokens = read("tokens.css");
  const block = tokens.slice(tokens.indexOf("@media (prefers-reduced-motion: reduce)"));
  it("光标显式停止，不依赖安全网", () => {
    expect(block).toMatch(/\.log-stream-caret,[\s\S]*?animation: none !important;/);
  });
  it("叙事层选择器与 motion.css 原文一致", () => {
    const motion = read("motion.css");
    for (const sel of [
      ".log-entry--prose:not(.log-streaming):not(.log-entry-streamed)",
      ".log-entry:not(.log-streaming):not(.log-entry-streamed)",
      ".topbar-status-pill.is-active .topbar-status-dot",
      ".ngm[data-from] .ngm-cell",
    ]) {
      expect(block).toContain(sel);
      expect(motion).toContain(sel);
    }
  });
});

describe("motion/*.js 不引入 domain、store 或 React", () => {
  for (const file of readdirSync(here).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"))) {
    it(file, () => {
      const src = readFileSync(resolve(here, file), "utf8");
      expect(src).not.toMatch(/domain\/rules|\/store\/|from "react"/);
    });
  }
});
