// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import CallRoutingBoard from "./CallRoutingBoard.jsx";
import { CALL_TYPES } from "../../../content/callTypes.js";
import { recordAiUsage, resetAiUsageForTest } from "../../../infra/aiUsage.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
let patches;
const render = (cfg) => act(() => root.render(createElement(CallRoutingBoard, { cfg, patch: (p) => patches.push(p) })));
const click = (el) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); });

beforeEach(() => {
  resetAiUsageForTest();
  patches = [];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("调用分派面板", () => {
  it("默认收起，只露一行摘要", () => {
    render({ model: "pg-gemini-3.8-flash", callRouting: {} });
    expect(host.querySelector(".route-board-sum").textContent).toContain(`${CALL_TYPES.length} 类`);
    expect(host.querySelector(".route-row")).toBeNull();
  });

  it("展开后每类一行；点「小」改分派；今日次数按类别显示", () => {
    act(() => { recordAiUsage({ label: "飞鸽回信", type: "letters", channel: "main" }); });
    render({ model: "pg-gemini-3.8-flash", callRouting: {} });
    click(host.querySelector(".route-board-head"));
    const rows = [...host.querySelectorAll(".route-row")];
    expect(rows).toHaveLength(CALL_TYPES.length);
    const letters = rows.find((r) => r.querySelector(".route-row-name").textContent.includes("书信"));
    expect(letters.querySelector(".route-row-count").textContent).toBe("今日 1");
    click(letters.querySelector("button[data-ch='small']"));
    expect(patches.at(-1)).toEqual({ callRouting: { letters: { channel: "small" } } });
  });

  it("展开一行可填型号；小模型没配时提示由主模型兼任", () => {
    render({ model: "pg-gemini-3.8-flash", callRouting: {} });
    click(host.querySelector(".route-board-head"));
    const duel = [...host.querySelectorAll(".route-row")].find((r) => r.textContent.includes("切磋战报"));
    click(duel.querySelector(".route-row-name"));
    expect(duel.querySelector(".route-model input").getAttribute("placeholder")).toBe("沿用 pg-gemini-3.8-flash");
    expect(duel.textContent).toContain("暂由主模型兼任");
  });
});
