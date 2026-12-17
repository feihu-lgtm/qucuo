// #735 审查挑出的四个问题，各钉一条，防回退。
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { radioKeyTarget } from "./CharacterCreate.jsx";

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, ...parts), "utf-8");
const START = read("StartScreen.jsx");
const CREATE = read("CharacterCreate.jsx");
const BODY_STEP = read("PortraitBodyStep.jsx");
const MOBILE_CSS = read("..", "mobile.css");
const MAIN = read("..", "..", "main.jsx");

describe("首页与创角：入口回归", () => {
  it("性别单选组：方向键循环换选项，Home/End 跳首尾，其余键不接管", () => {
    expect(radioKeyTarget("ArrowRight", 0, 3)).toBe(1);
    expect(radioKeyTarget("ArrowDown", 2, 3)).toBe(0);
    expect(radioKeyTarget("ArrowLeft", 0, 3)).toBe(2);
    expect(radioKeyTarget("ArrowUp", 1, 3)).toBe(0);
    expect(radioKeyTarget("Home", 2, 3)).toBe(0);
    expect(radioKeyTarget("End", 0, 3)).toBe(2);
    expect(radioKeyTarget("Tab", 0, 3)).toBeNull();
    expect(radioKeyTarget("Enter", 0, 3)).toBeNull();
    // Tab 只停在选中项上，方向键才在组内走。
    expect(CREATE).toMatch(/tabIndex=\{gender === g\.value \? 0 : -1\}/);
  });

  it("「连带私密层」开关归创角父组件保管，形貌步卸载重挂不重置", () => {
    expect(BODY_STEP).not.toContain("[includeIntimate, setIncludeIntimate]");
    expect(CREATE).toMatch(/\[includeIntimate, setIncludeIntimate\] = useState\(true\)/);
    expect(CREATE).toMatch(/includeIntimate=\{includeIntimate\}/);
    expect(CREATE).toMatch(/onIncludeIntimateChange=\{setIncludeIntimate\}/);
  });

  it("首页与创角根节点固定暗夜，白天模式下白字卷题不落在米色板上", () => {
    expect(START).toMatch(/className="start-screen-root" data-theme="night"/);
    expect(CREATE).toMatch(/className="character-create-root" data-theme="night"/);
  });

  it("iOS 横屏七维不排四列——每行放不下图标、名目和两枚加减钮", () => {
    const ios = MOBILE_CSS.indexOf("@supports (-webkit-touch-callout: none) {");
    const block = MOBILE_CSS.slice(ios);
    const rule = block.slice(block.indexOf(".character-create-stat-grid {"));
    expect(rule.slice(0, rule.indexOf("}"))).toMatch(/repeat\(2, minmax\(0, 1fr\)\)/);
    expect(MOBILE_CSS).not.toMatch(/character-create-stat-grid \{\s*grid-template-columns: repeat\(4/);
  });

  it("斗蛐蛐暂时下线：首页菜单项标 hidden 不渲染，代码与接线保留", () => {
    // 菜单模型在开局目录（ui/entry/startMenu.js），首页只把动作接上
    const item = read("..", "entry", "startMenu.js").split("\n").find((line) => line.includes('key: "quickbattle"'));
    expect(item).toMatch(/hidden: true/);
    expect(START).toMatch(/menuItems\.filter\(\(item\) => !item\.hidden\)/);
    expect(MAIN).toMatch(/import\("\.\/ui\/screens\/quickBattle\/QuickBattleScreen\.jsx"\)/);
  });
});
