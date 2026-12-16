// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import AiUsageOrb, { formatTokens, prettyModel } from "./AiUsageOrb.jsx";
import { beginAiUsage, recordAiUsage, resetAiUsageForTest } from "../../infra/aiUsage.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  resetAiUsageForTest();
  localStorage.removeItem("qucuo_pg_tier");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(createElement(AiUsageOrb)));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  resetAiUsageForTest();
});

const orb = () => host.querySelector(".ai-orb");

describe("调用球", () => {
  it("球心显示今天的调用次数，随新调用实时更新", () => {
    expect(orb().querySelector(".ai-orb-count").textContent).toBe("0");
    act(() => {
      recordAiUsage({ label: "主叙事", channel: "main", usage: { prompt_tokens: 13000, completion_tokens: 600 } });
      recordAiUsage({ label: "回合记账", channel: "small", background: true });
    });
    expect(orb().querySelector(".ai-orb-count").textContent).toBe("2");
    expect(orb().getAttribute("aria-label")).toContain("2 次");
  });

  it("有调用在等回复时外圈转动；上一次失败时亮红点", () => {
    let end;
    act(() => { end = beginAiUsage(); });
    expect(orb().hasAttribute("data-busy")).toBe(true);
    act(() => { end(); recordAiUsage({ label: "端详预跑", channel: "main", ok: false, error: "HTTP 429" }); });
    expect(orb().hasAttribute("data-busy")).toBe(false);
    expect(orb().hasAttribute("data-fail")).toBe(true);
  });

  it("点开看分项、每个型号今天与近 7 日的次数，选了 PG 档位画额度条", () => {
    act(() => {
      recordAiUsage({ label: "主叙事", channel: "main", model: "pg-gemini-3.8-flash", usage: { prompt_tokens: 13330, completion_tokens: 573 }, ms: 6900 });
      recordAiUsage({ label: "主叙事", channel: "main", model: "假流式-pg-gemini-3.8-flash", usage: { prompt_tokens: 14000, completion_tokens: 600 } });
      recordAiUsage({ label: "地图预跑", channel: "small", background: true, model: "glm-4-flash", usage: { prompt_tokens: 703, completion_tokens: 475 }, ms: 6882 });
    });
    act(() => { orb().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })); });
    const panel = host.querySelector(".ai-orb-panel");
    expect(panel.querySelector(".ai-orb-hero-num b").textContent).toBe("3");
    expect(panel.querySelector(".ai-orb-chip[data-tone='bg'] b").textContent).toBe("1");
    const models = [...panel.querySelectorAll(".ai-orb-model")];
    expect(models[0].querySelector(".ai-orb-model-name").textContent).toBe("Gemini 3.8 Flash");
    expect(models[0].querySelector(".ai-orb-model-count").textContent).toBe("2 次");
    expect(models[1].querySelector(".ai-orb-model-name").textContent).toBe("glm-4-flash");
    const free = [...panel.querySelectorAll(".ai-orb-tier")].find((b) => b.textContent === "免费");
    act(() => { free.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const first = host.querySelector(".ai-orb-model");
    expect(first.querySelector(".ai-orb-model-count").textContent).toBe("2 / 50");
    expect(first.getAttribute("data-level")).toBe("ok");
    expect(host.querySelector(".ai-orb-recent summary").textContent).toContain("本次打开以来 3 次");
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(host.querySelector(".ai-orb-panel")).toBeNull();
  });

  it("型号名美化", () => {
    expect(prettyModel("gemini-3.5-flash-lite")).toBe("Gemini 3.5 Flash Lite");
    expect(prettyModel("glm-4-flash")).toBe("glm-4-flash");
  });

  it("token 数字简写", () => {
    expect(formatTokens(0)).toBe("0");
    expect(formatTokens(950)).toBe("950");
    expect(formatTokens(1250)).toBe("1.3k");
    expect(formatTokens(726519)).toBe("727k");
    expect(formatTokens(12500000)).toBe("13M");
  });
});
