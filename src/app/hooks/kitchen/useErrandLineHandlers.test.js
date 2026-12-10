// @vitest-environment jsdom
// 起灶统一 W3-3（QZ-7.3）请厨差事线处理器与 ErrandTab 备餐交付流专项测试。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getResidentNpcByName } from "../../../domain/data/npc/residentNpcs.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { errandView } from "../../../store/kitchenAffairsView.js";
import { ErrandTab } from "../../../ui/screens/kitchenAffairs/ErrandTab.jsx";
import {
  errandReportResult,
  errandServeResult,
  errandTakeResult,
  useErrandLineHandlers,
} from "./useErrandLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const DAY = 14;
const WEEK = Math.floor(DAY / 7);
const tusiId = `tusi_w${WEEK}`;

const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) {
    next[k] = typeof v === "function" ? v(state[k]) : v;
  }
  return next;
};

const mkState = (over = {}) => ({
  time: DAY * 24 + 10,
  room: { name: "鱼定土司", npcs: [getResidentNpcByName("桑杰朵杰")] },
  innerRoomName: null,
  flags: [],
  questProgress: {},
  companionState: {},
  char: { name: "主角", money: 100 },
  inv: [{ name: "青稞酒" }],
  varTree: {
    角色: {},
    世界: {
      势力声誉: {},
      驻灶: {
        atStove: true,
        service: "closed",
        dishStore: [
          { seq: 1, name: "手抓羊肉", materials: ["鱼定村野葱"], techniqueId: "烤", base: 86, portions: 1 },
          { seq: 2, name: "松茸汤", materials: ["鱼定村野葱"], techniqueId: "炖", base: 84, portions: 1 },
          { seq: 3, name: "青稞酥饼", materials: ["鱼定村野葱"], techniqueId: "烤", base: 82, portions: 1 },
        ],
      },
    },
  },
  ...over,
});

describe("useErrandLineHandlers 纯结果构造器", () => {
  it("接单 → 统一菜库上菜交付 → 复命领赏全链路闭环", () => {
    const s0 = mkState();
    const takeOut = errandTakeResult(s0, tusiId);
    expect(takeOut.logs[0].text).toContain("桑杰朵杰");
    const s1 = apply(s0, takeOut);

    // 校验拦截：未选酒时由 validateServeSelection 拒绝零状态
    const badServe = errandServeResult(s1, [{ seq: 1 }, { seq: 2 }, { seq: 3 }]);
    expect(badServe.changes).toEqual({});
    expect(badServe.logs[0].t).toBe("err");

    // 正常三菜一酒交差
    const serveOut = errandServeResult(s1, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }, { seq: 3 }]);
    const s2 = apply(s1, serveOut);
    expect(readStove(s2.varTree).dishStore).toEqual([]);
    expect(s2.inv).toEqual([]);
    expect(s2.varTree.世界.请厨差事.active.delivered.fromDishStore).toBe(true);

    // 复命结算银两与势力声誉
    const reportOut = errandReportResult(s2);
    const s3 = apply(s2, reportOut);
    expect(s3.char.money).toBeGreaterThan(100);
    expect(s3.varTree.世界.势力声誉.鱼定土司府).toBeGreaterThan(0);
    expect(s3.varTree.世界.请厨差事.active).toBeNull();
    expect(reportOut.logs[0].text).toMatch(/请厨复命/);
  });
});

describe("useKitchenLineHandlers 合并注册（请厨差事线）", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("将 useErrandLineHandlers 合并入厨房总装且不重名", () => {
    let own = null;
    let merged = null;
    function Probe() {
      own = useErrandLineHandlers();
      merged = useKitchenLineHandlers({ handleKitchenEnter: vi.fn(), handleKitchenServe: vi.fn() });
      return null;
    }
    act(() => root.render(React.createElement(Probe)));
    expect(Object.keys(own).sort()).toEqual([
      "handleErrandDelegateDeliver",
      "handleErrandReport",
      "handleErrandServe",
      "handleErrandTake",
    ]);
    expect(typeof merged.handleErrandServe).toBe("function");
    expect(typeof merged.handleErrandTake).toBe("function");
    expect(typeof merged.handleErrandReport).toBe("function");
    expect(typeof merged.handleServeDishes).toBe("function");
  });
});

describe("ErrandTab 统一菜库备餐选菜与文案呈现", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

  it("菜库有菜时展示东家点菜文案与选菜交差区，选满三菜一酒点击端菜交差调用 onErrandServe", () => {
    const s0 = mkState();
    const s1 = apply(s0, errandTakeResult(s0, tusiId));
    const view = errandView(s1);
    const onErrandServe = vi.fn(() => ({ logs: [{ t: "sys", text: "  请厨上席：已呈三菜。" }] }));

    act(() => root.render(React.createElement(ErrandTab, { view, onFood: vi.fn(), onErrandServe })));

    expect(host.textContent).toContain("桑杰朵杰");
    expect(host.textContent).toContain("菜库拣菜");
    expect(btn("端菜交差").disabled).toBe(true);

    click(btn("手抓羊肉"));
    click(btn("松茸汤"));
    click(btn("青稞酥饼"));

    const select = host.querySelector('select[aria-label="差事配酒"]');
    expect(select).toBeTruthy();
    act(() => {
      select.value = "青稞酒";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(btn("端菜交差").disabled).toBe(false);
    click(btn("端菜交差"));
    expect(onErrandServe).toHaveBeenCalledWith([
      { seq: 1, wine: "青稞酒" },
      { seq: 2 },
      { seq: 3 },
    ]);
    expect(host.textContent).toContain("请厨上席：已呈三菜。");
  });

  it("已上席待复命时展示交菜总结与东家赏罚预估文案", () => {
    const s0 = mkState();
    const s1 = apply(s0, errandTakeResult(s0, tusiId));
    const s2 = apply(s1, errandServeResult(s1, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }, { seq: 3 }]));
    const view = errandView(s2);

    act(() => root.render(React.createElement(ErrandTab, { view, onFood: vi.fn(), onErrandServe: vi.fn() })));

    expect(host.textContent).toContain("已上席");
    expect(host.textContent).toContain("酬银");
    expect(btn("回去复命").disabled).toBe(false);
  });
});
