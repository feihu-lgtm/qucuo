// @vitest-environment jsdom
// 切片 4·江湖一生总账面板：四页签、人情账朱红回落与备礼回调、模拟按钮只改面板预演态。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JIANGHU_LIFE_TABS, JianghuLifeBody, JianghuLifeTabBar } from "./JianghuLifeLayout.jsx";
import { selectJianghuLife } from "../../../store/jianghuLifeView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下切断规则层的长链（文案文件按 node 路径读取）：声誉与好感档名用最小替身，口径与规则层一致。
vi.mock("../../../domain/rules/economy/factionRep.js", () => ({
  factionRepOf: (varTree, name) => varTree?.世界?.势力声誉?.[name] ?? 0,
  factionRepLabel: (v) => (v >= 15 ? "友善" : v <= -20 ? "交恶" : "平常"),
}));
vi.mock("../../../domain/rules/prompt/mvu.js", () => ({
  npcAffectionLabel: (v) => (v == null ? "未知" : v >= 70 ? "亲近" : "信任"),
}));

const STATE = {
  time: 24 * 60,
  char: { name: "陈飞狐", martialDims: { version: 2, dims: { 内功: 68, 眼功: 74, 耳功: 52, 硬功: 64, 软功: 71, 轻功: 66 }, arts: { 剑法: 74 }, carry: {} } },
  varTree: {
    角色: { 鱼定村老孙: { 好感度: 76 } },
    世界: {
      人生: { 名号: { 侠名: 340, 厨名: 280, 商名: 195 }, 营生: { stage: "掌勺" } },
      灶艺: { checks: { 眼力: { successes: 3 } } },
      人情: [{ from: "鱼定村老孙", to: "玩家", kind: "guard", weight: 3, day: 12, reason: "帮你挡下赖壳宝且赠十年卤汁", settled: false }],
      天烹录: { zang: { holderKind: "player", holderId: "player" } },
    },
  },
};

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function Harness({ onRepay }) {
  const [tab, setTab] = React.useState("martial");
  const view = selectJianghuLife(STATE);
  return <><JianghuLifeTabBar tab={tab} onTab={setTab} /><JianghuLifeBody view={view} tab={tab} onRepay={onRepay} /></>;
}
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const byText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));

describe("江湖一生总账面板", () => {
  it("四个页签逐个切换，各页关键栏目都在", () => {
    act(() => root.render(<Harness />));
    expect(JIANGHU_LIFE_TABS.map((t) => t.label)).toEqual(["武学与厨艺大一统", "名号、营生与熟能生巧", "人情账", "《三江天烹录》与势力网"]);
    expect(host.textContent).toContain("六维基本功");
    expect(host.textContent).toContain("剑法 74 → 无影片鱼化境");
    expect(host.textContent).toContain("玄铁斩骨重刀");
    click(byText(".jl-tab", "名号"));
    expect(host.querySelector('.jl-tab[aria-selected="true"]').textContent).toBe("名号、营生与熟能生巧");
    expect(host.textContent).toContain("一方名手");
    expect(host.textContent).toContain("鱼定村老孙饭馆");
    click(byText(".jl-tab", "人情账"));
    expect(host.textContent).toContain("[我欠别人 · 只收不还警告] 鱼定村老孙（好感 76）");
    expect(host.textContent).toContain("好感每日 -3 回落中");
    click(byText(".jl-tab", "天烹录"));
    expect(host.textContent).toContain("你（已怀璧——怀璧截杀会找上门）");
    expect(host.querySelectorAll(".jl-mx i")).toHaveLength(23 * 12);
  });

  it("备礼登门把那条人情交给回调（由外层打开人物关系页送礼），面板本身不写账", () => {
    const onRepay = vi.fn();
    act(() => root.render(<Harness onRepay={onRepay} />));
    click(byText(".jl-tab", "人情账"));
    click(byText(".jl-alarm .jl-btn", "备礼登门还人情"));
    expect(onRepay).toHaveBeenCalledWith(expect.objectContaining({ counterpart: "鱼定村老孙", warn: true }));
    expect(STATE.varTree.世界.人情[0].settled).toBe(false);
    click(byText(".jl-op", "别人欠我"));
    expect(host.textContent).toContain("此栏无账");
  });

  it("熟能生巧模拟 +1：眼力 3→4 次挂成就；涟漪模拟断三路、唐门上浮；都只是预演", () => {
    act(() => root.render(<Harness />));
    click(byText(".jl-tab", "名号"));
    const row = () => [...host.querySelectorAll(".jl-tbl tr")].find((tr) => tr.textContent.startsWith("眼力"));
    expect(row().textContent).toContain("差 1 次");
    click(row().querySelector(".jl-link"));
    expect(row().textContent).toContain("已达标 · 检定 +50");
    expect(STATE.varTree.世界.灶艺.checks.眼力.successes).toBe(3);
    click(byText(".jl-tab", "天烹录"));
    click(byText(".jl-btn", "端掉黑指姆地下物流线"));
    expect(host.querySelectorAll('.jl-chain span[data-cut="true"]')).toHaveLength(3);
    expect(byText(".jl-ripple .jl-row", "唐门").textContent).toContain("+12");
    expect(byText(".jl-ripple .jl-row", "疯背篼").textContent).toContain("作乱率 ×1 → ×0.5");
    click(byText(".jl-link", "模拟集齐三卷"));
    expect(host.textContent).toContain("天烹宗师");
  });
});

describe("江湖一生总账样式红线", () => {
  const files = ["JianghuLifeScreen.jsx", "JianghuLifeLayout.jsx", "JianghuLifeTabs.jsx", "jianghuLife.css"].map((f) => readFileSync(`src/ui/screens/jianghuLife/${f}`, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
