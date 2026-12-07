// 战报排版：查招式账默认展开不缩放；战报回填段不按对白挂同伴头像
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import LogEntry from "./LogEntry.jsx";

const render = (entry, props = {}) => renderToStaticMarkup(createElement(LogEntry, { entry, color: "var(--text)", onAction: () => {}, ...props }));
const para = "苏唐娇叱一声「看刀」，竹刀斜斜削向恶丐的手腕，恶丐吃痛缩手。\n\n苏唐又抢上一步，刀背拍在他膝弯，喝道「还敢撒野」，他踉跄跪倒。";

describe("查招式账默认展开", () => {
  it("收折的数字账行渲染为默认打开的 details", () => {
    const html = render({ t: "sys", text: "  第1回合 苏唐以「斜削」攻向恶丐，恶丐受创12点（余40/52）。", folded: true });
    expect(html).toMatch(/<details[^>]*class="[^"]*log-ledger-fold[^"]*"[^>]*open/);
    expect(html).toContain("查招式账");
  });
  it("样式不缩放字号、不降透明度", () => {
    const css = readFileSync("src/ui/panels/panels.css", "utf8");
    const rule = css.match(/\.log-ledger-fold\s*\{([^}]*)\}/)[1];
    expect(rule).not.toMatch(/font-size|opacity/);
  });
});

describe("战报段不误挂对白头像", () => {
  it("duel- 回填的战报描写即使段首是同伴名，也不切成对白头像框", () => {
    const html = render({ t: "desc", text: para, fillProse: true, fillKey: "duel-1700000000000-abcde" }, { knownSpeakers: ["苏唐"] });
    expect(html).not.toContain("log-dlg-group");
    expect(html).not.toContain("log-dlg-speaker");
    expect(html).toContain("竹刀斜斜削向恶丐");
  });
  it("普通叙事里真有人说话时照旧挂头像（不误伤对白排版）", () => {
    const html = render({ t: "desc", text: "苏唐：「师兄，这碗你先尝。」" }, { knownSpeakers: ["苏唐"] });
    const fill = render({ t: "desc", text: "苏唐：「师兄，这碗你先尝。」", fillProse: true, fillKey: "look-1" }, { knownSpeakers: ["苏唐"] });
    expect(html === fill).toBe(true); // 非战报回填键的段落走原逻辑
  });
});
