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
    choose(rowOf("主叙事").querySelectorAll("select")[2], "k1"); // 钥匙、型号、兜底
    expect(patches.at(-1)).toEqual({ callRouting: { main: { key: "main", fallback: { key: "k1", model: "" } } } });
  });

  it("一键分派：全用主钥匙 / 出厂分派", () => {
    render();
    act(() => { [...host.querySelectorAll(".route-preset")].find((b) => b.textContent === "全用主钥匙").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(Object.values(patches.at(-1).callRouting).every((r) => r.key === "main")).toBe(true);
    act(() => { [...host.querySelectorAll(".route-preset")].find((b) => b.textContent === "出厂分派").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(patches.at(-1)).toEqual({ callRouting: {} });
  });

  it("型号直接从这把钥匙的库里挑：小钥匙检测到的、测通的都列出来，库里没有的可手填", () => {
    const withSmall = { ...cfg,
      smallChannel: { provider: "zhipu", endpoint: "", apiKey: "zp", model: "glm-4.7-flash" },
      smallChannelProbes: { zhipu: { detected: ["glm-5.3-flash", "glm-4.7-flash"], tests: { "glm-5.3-flash": { state: "ok", text: "通" } } } },
      callRouting: { duel: { key: "small" } } };
    render(withSmall);
    const model = rowOf("切磋战报").querySelectorAll("select")[1];
    const labels = [...model.options].map((o) => o.textContent);
    expect(labels[0]).toBe("沿用钥匙默认（glm-4.7-flash）");
    expect(labels).toContain("glm-5.3-flash　· 测通");
    expect(labels).toContain("glm-4-flash-250414"); // 小模型卡预制的候选也在
    expect(labels.at(-1)).toBe("手填型号…");
    choose(model, "glm-5.3-flash");
    expect(patches.at(-1)).toEqual({ callRouting: { duel: { key: "small", model: "glm-5.3-flash" } } });
    // 手填：选「手填型号…」出现输入框
    choose(model, "__custom__");
    expect(rowOf("切磋战报").querySelector(".route-model-custom")).not.toBeNull();
  });

  it("主钥匙列出检测过的库与服务商预制型号；编程套餐的预制型号也在", () => {
    render({ ...cfg, knownModels: ["pg-gemini-3.8-flash", "pg-gemini-4-argon"],
      keyring: [{ id: "k2", name: "火山", provider: "volc-coding", apiType: "openai", apiKey: "a", model: "", models: [] }],
      callRouting: { duel: { key: "k2" } } });
    const mainLabels = [...rowOf("主叙事").querySelectorAll("select")[1].options].map((o) => o.textContent);
    expect(mainLabels).toContain("pg-gemini-4-argon");
    const planLabels = [...rowOf("切磋战报").querySelectorAll("select")[1].options].map((o) => o.textContent);
    expect(planLabels).toContain("ark-code-latest");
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
