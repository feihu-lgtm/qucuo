import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(join(DIR, "CenterPanel.jsx"), "utf-8");
const FEED_SRC = readFileSync(join(DIR, "center/NarrativeLogFeed.jsx"), "utf-8");
const MOBILE_CSS = readFileSync(join(DIR, "../mobile.css"), "utf-8");

describe("建筑面板必须独占整条主叙事栏（地宫共屏除外）", () => {
  it("叙事正文区带着「建筑展开时让位」的显示条件；地宫与主聊天框共屏不让位", () => {
    expect(SRC, "CenterPanel 未计算建筑展开让位条件")
      .toMatch(/hideNarrative\s*=\s*Boolean\(\(activeBuilding \|\| tradingShop\) && !buildingPanelMinimized && !dungeonCohab\)/);
    expect(SRC, "地宫共屏判定缺失").toMatch(/dungeonCohab = activeBuilding\?\.type === BUILDING_TYPE\.DUNGEON && !tradingShop/);
    // 正文与卷宗两种视图都要给建筑面板让位：hidden 条件里都必须带 hideNarrative。
    expect(SRC, "NarrativeLogFeed 未接上 hideNarrative").toMatch(/<NarrativeLogFeed[\s\S]{0,80}hidden=\{hideNarrative \|\| centerView === "journal" \|\| centerView === "letters" \|\| centerView === "memory" \|\| centerView === "digao"\}/);
    expect(SRC, "DigaoView 未接上 hideNarrative").toMatch(/<DigaoView hidden=\{hideNarrative \|\| centerView !== "digao"\}/);
    expect(SRC, "JuanzongView 未接上 hideNarrative").toMatch(/<JuanzongView hidden=\{hideNarrative \|\| centerView !== "journal"\}/);
    const line = FEED_SRC.split("\n").find(l => l.includes('padding: "20px 32px"') && l.includes('lineHeight: "var(--lh-narrative)"'));
    expect(line, "没找到叙事正文区容器，指纹可能变了，请同步这条守卫").toBeTruthy();
    expect(line, "叙事区没有让位条件——它会和建筑面板平分高度，建筑面板又只剩一半")
      .toMatch(/display:\s*hidden\s*\?\s*"none"/);
  });

  it("建筑功能区容器仍是 flex:1 + 自滚（让位之后它才拿得满）；地宫共屏改按内容高度", () => {
    const classIndex = SRC.indexOf('className={`mobile-building-root');
    const rootIndex = SRC.lastIndexOf("<div", classIndex);
    const rootElement = SRC.slice(rootIndex, SRC.indexOf("{/* 最小化入口", rootIndex));
    expect(rootElement, "没找到建筑功能区容器").toContain('flex: dungeonCohab ? "0 0 auto" : 1');
    expect(rootElement).toContain('height: dungeonCohab ? "auto" : "100%"');
    expect(rootElement).toContain('data-cohab={dungeonCohab ? "dungeon" : undefined}');
    expect(rootElement).toContain("minHeight: 0");
    expect(rootElement).toContain('overflowY: "auto"');
  });

  it("建筑功能区容器按建筑实例 identity 复用", () => {
    const classIndex = SRC.indexOf('className={`mobile-building-root');
    const rootIndex = SRC.lastIndexOf("<div", classIndex);
    const rootElement = SRC.slice(rootIndex, SRC.indexOf("{/* 最小化入口", rootIndex));
    expect(rootElement).toContain("key={getBuildingInstanceKey(activeBuilding, tradingShop)}");
  });

  it("最小化仍然可用——不然让位之后就没法看叙事了", () => {
    expect(SRC).toContain("setBuildingPanelMinimized(true)");
    expect(SRC).toContain("setBuildingPanelMinimized(false)");
  });

  it("最小化时隐藏建筑容器但不卸载其内部状态", () => {
    const classIndex = SRC.indexOf('className={`mobile-building-root');
    const rootIndex = SRC.lastIndexOf("<div", classIndex);
    expect(rootIndex, "没找到建筑功能区容器").toBeGreaterThan(-1);
    const conditionStart = SRC.lastIndexOf("{(activeBuilding || tradingShop)", rootIndex);
    const rootElement = SRC.slice(rootIndex, SRC.indexOf("{/* 最小化入口", rootIndex));
    expect(SRC.slice(conditionStart, rootIndex)).not.toContain("!buildingPanelMinimized");
    expect(rootElement).toContain('buildingPanelMinimized ? "none" : undefined');
    expect(rootElement).toContain('buildingPanelMinimized ? "hidden" : undefined');
    expect(rootElement).toContain('pointerEvents: buildingPanelMinimized ? "none" : undefined');
    expect(MOBILE_CSS).toContain(".mobile-building-root.mobile-building-hidden");
    expect(MOBILE_CSS).toContain("display: none !important");
    expect(MOBILE_CSS).toContain("visibility: hidden !important");
    expect(MOBILE_CSS).toContain("pointer-events: none !important");
  });
});

describe("地宫共屏在手机端不全屏覆盖（PR #925 Review）", () => {
  const COHAB_CSS = readFileSync(join(DIR, "../../plugins/dungeon/ui/screens/dungeonCohab.css"), "utf-8");
  it("mobile.css 的全屏 fixed 规则排除 data-cohab=dungeon，地宫留在中栏 flex 流里", () => {
    expect(MOBILE_CSS).toMatch(/\.mobile-building-root:where\(:not\(\[data-cohab="dungeon"\]\)\) \{\s*position: fixed !important;/);
    expect(MOBILE_CSS).not.toMatch(/\n\s*\.mobile-building-root \{\s*position: fixed/);
  });
  it("窄屏下共屏头卡有高度上限，下方让给正文流与输入栏", () => {
    expect(COHAB_CSS).toMatch(/@media \(max-width: 767px\) \{[\s\S]*\.mobile-building-root\[data-cohab="dungeon"\] \{ max-height: 60%; \}/);
  });
});

// 同时挂 mobile-building-root 与 mobile-building-minimized-root（最小化赌石台）：最小化规则须照旧胜出（PR #925 Review）。
// jsdom 不跑 @media，这里按 CSS 选择器优先级 + 源码先后判定层叠结果。
function specificity(selector) {
  const s = selector.replace(/:where\([^)]*(?:\([^)]*\))?[^)]*\)/g, ""); // :where() 不计优先级
  const ids = (s.match(/#[\w-]+/g) || []).length;
  const cls = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+(?:\([^)]*\))?/g) || []).length;
  const types = (s.replace(/\.[\w-]+|\[[^\]]+\]|:[\w-]+(?:\([^)]*\))?|#[\w-]+/g, " ").match(/[a-z][\w-]*/gi) || []).length;
  return ids * 10000 + cls * 100 + types;
}
describe("最小化赌石台在手机端不被地宫排除规则压住", () => {
  const rootSel = '.mobile-building-root:where(:not([data-cohab="dungeon"]))';
  const minSel = ".mobile-building-minimized-root";
  it("排除规则不加优先级（与旧 .mobile-building-root 同为一类），且最小化规则写在其后", () => {
    expect(specificity(rootSel)).toBe(specificity(".mobile-building-root"));
    expect(specificity(minSel)).toBeGreaterThanOrEqual(specificity(rootSel));
    expect(specificity('.mobile-building-root:not([data-cohab="dungeon"])')).toBeGreaterThan(specificity(minSel)); // 旧写法确会压住
    const rootAt = MOBILE_CSS.indexOf(`${rootSel} {`);
    const minAt = MOBILE_CSS.indexOf(`${minSel} {`);
    expect(rootAt).toBeGreaterThan(-1);
    expect(minAt).toBeGreaterThan(rootAt);
  });
  it("最小化规则把全屏遮罩收成零尺寸透明、不挡点击", () => {
    const block = MOBILE_CSS.slice(MOBILE_CSS.indexOf(`${minSel} {`), MOBILE_CSS.indexOf("}", MOBILE_CSS.indexOf(`${minSel} {`)));
    for (const decl of ["position: absolute !important", "width: 0 !important", "height: 0 !important", "background: transparent !important", "pointer-events: none !important"]) {
      expect(block).toContain(decl);
    }
  });
});
