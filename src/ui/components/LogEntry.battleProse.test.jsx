// 战报排版：招式账不做可收起的折叠（配对的由主栏合成正文 ⇄ 招式账变换单元）；战报回填段不按对白挂同伴头像
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import LogEntry from "./LogEntry.jsx";

const render = (entry, props = {}) => renderToStaticMarkup(createElement(LogEntry, { entry, color: "var(--text)", onAction: () => {}, ...props }));
const para = "苏唐娇叱一声「看刀」，竹刀斜斜削向恶丐的手腕，恶丐吃痛缩手。\n\n苏唐又抢上一步，刀背拍在他膝弯，喝道「还敢撒野」，他踉跄跪倒。";

describe("落单的招式账行不缩放", () => {
  it("渲染为带「招式账」标签的一行，不是可收起的 details", () => {
    const html = render({ t: "sys", text: "  第1回合 苏唐以「斜削」攻向恶丐，恶丐受创12点（余40/52）。", folded: true });
    expect(html).not.toContain("<details");
    expect(html).toContain("招式账");
    expect(html).toContain("受创12点");
  });
  it("带 reveal 的低语行渲染为点按变换，先显示占位、标明可换成原话", () => {
    const html = render({ t: "sys", text: "  苏唐与元朵朵凑在一旁，低声说了几句话。", reveal: "苏唐凑到元朵朵耳边，压低声音说起一件事。" });
    expect(html).toContain("swap-text");
    expect(html).toContain("低声说了几句话");
    expect(html).toContain("低语 ⇄ 原话");
    expect(html).not.toContain("压低声音说起一件事");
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
