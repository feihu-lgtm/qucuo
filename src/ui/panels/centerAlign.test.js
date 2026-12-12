// 中栏对齐：页签、正文、事件行、任务提示、底栏各条与输入栏共用一条文字边界（--center-text-col），
// 用 px 推算不随字号变；输入框、发送、打坐同高 44px。实测见 PR 描述（1180/1440/1920 宽，含实体滚动条）。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tokens = readFileSync("src/ui/tokens.css", "utf8");
const panels = readFileSync("src/ui/panels/panels.css", "utf8");

describe("中栏文字边界", () => {
  it("底栏版心取中栏文字边界，不再用随字号变的 em", () => {
    expect(tokens).toMatch(/--center-text-col: calc\(var\(--center-measure\) - 28px\);/);
    expect(tokens).toMatch(/--footer-col: var\(--center-text-col\);/);
    expect(tokens).not.toMatch(/--footer-col: 60em/);
  });

  it("页签与独立事件行对到同一边界", () => {
    expect(panels).toMatch(/\.face-bar\.center-face-bar \{\s*padding-left: max\(var\(--footer-gutter\), calc\(\(100% - var\(--center-text-col\)\) \/ 2\)\);/);
    expect(panels).toMatch(/\.narrative-standalone:not\(\.narrative-standalone--room\) \{[^}]*max-width: var\(--center-text-col\);[^}]*padding: 2px 15px;/);
  });

  it("叙事流右内边距扣掉实体滚动条宽，正文不被推偏", () => {
    expect(panels).toMatch(/\.narrative-log-feed \{ padding-right: max\(0px, calc\(32px - var\(--feed-sb, 0px\)\)\) !important; \}/);
    expect(readFileSync("src/ui/panels/center/NarrativeLogFeed.jsx", "utf8")).toContain('setProperty("--feed-sb"');
  });

  it("输入框、发送、打坐同高", () => {
    expect(panels).toMatch(/\.footer-input-box \{[^}]*box-sizing: border-box;[^}]*height: 44px;/);
    expect(panels).toMatch(/\.game-send-button \{[^}]*height: 44px;/);
    expect(panels).toMatch(/\.game-meditate-button \{[^}]*height: 44px;/);
  });
});
