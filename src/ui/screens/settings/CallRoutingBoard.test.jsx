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
const cfg = { provider: "custom", apiType: "openai", apiKey: "gg", model: "pg-gemini-3.8-flash", perTurnOnly: false, callRouting: {},
  keyring: [{ id: "k1", name: "智谱", provider: "zhipu", apiType: "openai", apiKey: "z", model: "glm-4.7-flash", models: ["glm-4.7-flash"] }] };
const render = (c = cfg) => act(() => root.render(createElement(CallRoutingBoard, { cfg: c, patch: (p) => patches.push(p) })));
const rowOf = (name) => [...host.querySelectorAll(".route-row")].find((r) => r.querySelector(".route-row-title").textContent === name);
function choose(select, value) {
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(select, value);
  act(() => { select.dispatchEvent(new Event("change", { bubbles: true })); });
}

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

describe("调用分派（第三步）", () => {
  it("每类一行：钥匙、型号、兜底、今日次数", () => {
    act(() => { recordAiUsage({ label: "飞鸽回信", type: "letters", channel: "main" }); });
    render();
    expect(host.querySelectorAll(".route-row")).toHaveLength(CALL_TYPES.length);
    const letters = rowOf("书信");
    expect(letters.querySelector(".route-cell-count").textContent).toBe("1");
    expect([...letters.querySelectorAll("select")[0].options].map((o) => o.textContent)).toEqual(["主钥匙", "小钥匙（未配好）", "智谱"]);
  });

  it("改钥匙、设兜底都写进分派", () => {
    render();
    const duel = rowOf("切磋战报");
    choose(duel.querySelectorAll("select")[0], "k1");
    expect(patches.at(-1)).toEqual({ callRouting: { duel: { key: "k1" } } });
    choose(rowOf("主叙事").querySelectorAll("select")[1], "k1");
    expect(patches.at(-1)).toEqual({ callRouting: { main: { key: "main", fallback: { key: "k1", model: "" } } } });
  });

  it("一键分派：全用主钥匙 / 出厂分派", () => {
    render();
    act(() => { [...host.querySelectorAll(".route-preset")].find((b) => b.textContent === "全用主钥匙").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(Object.values(patches.at(-1).callRouting).every((r) => r.key === "main")).toBe(true);
    act(() => { [...host.querySelectorAll(".route-preset")].find((b) => b.textContent === "出厂分派").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(patches.at(-1)).toEqual({ callRouting: {} });
  });

  it("小钥匙没配时提示由主钥匙兼任", () => {
    render();
    expect(rowOf("端详").textContent).toContain("暂由主钥匙兼任");
  });

  it("一回车一次下，后台类别标停用", () => {
    render({ ...cfg, perTurnOnly: true });
    expect(rowOf("地图预跑").textContent).toContain("一回车一次下停用");
    expect(rowOf("主叙事").textContent).not.toContain("停用");
  });
});
