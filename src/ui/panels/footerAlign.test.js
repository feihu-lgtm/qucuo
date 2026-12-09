// 底部一栏对齐：抉择条、提示条、等待条、地上物件条与输入栏共用 --footer-col 版心；动效在减弱动态偏好下全部关闭。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/ui/panels/panels.css", "utf8");
const tokens = readFileSync("src/ui/tokens.css", "utf8");
const block = css.slice(css.indexOf("底部一栏对齐（FOOTER-ALIGN）"));

describe("底部一栏对齐", () => {
  it("输入栏版心取 --footer-col，且比原先 44em 更宽", () => {
    expect(css).toMatch(/\.footer-input-inner\s*\{\s*max-width:\s*var\(--footer-col\)/);
    const col = Number(tokens.match(/--footer-col:\s*([\d.]+)em/)[1]);
    expect(col).toBeGreaterThan(44);
  });
  it("各条内容左右边缘按同一版心计算", () => {
    for (const sel of [".footer-action-bar", ".footer-hint-bar", ".footer-wait-bar", ".ground-strip"]) {
      expect(block).toContain(sel);
    }
    expect(block).toMatch(/padding-left:\s*max\(var\(--footer-gutter\),\s*calc\(\(100% - var\(--footer-col\)\) \/ 2\)\)/);
    expect(block).toMatch(/padding-right:\s*max\(var\(--footer-gutter\),\s*calc\(\(100% - var\(--footer-col\)\) \/ 2\)\)/);
  });
  it("标签占固定列，按钮从同一条竖线起排", () => {
    expect(block).toMatch(/\.footer-action-bar > \.footer-choice-tag,[\s\S]*?min-width:\s*var\(--footer-tag-col\)/);
  });
  it("减弱动态偏好下关掉入场动画与过渡", () => {
    const reduced = block.slice(block.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/animation:\s*none/);
    expect(reduced).toMatch(/transition:\s*none/);
  });
});
