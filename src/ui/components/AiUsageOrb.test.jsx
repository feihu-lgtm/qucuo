// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import AiUsageOrb, { formatTokens } from "./AiUsageOrb.jsx";
import { beginAiUsage, recordAiUsage, resetAiUsageForTest } from "../../infra/aiUsage.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  resetAiUsageForTest();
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

  it("点开看分项与每次调用的 token、耗时、后台标记", () => {
    act(() => {
      recordAiUsage({ label: "主叙事", channel: "main", usage: { prompt_tokens: 13330, completion_tokens: 573 }, ms: 6900 });
      recordAiUsage({ label: "地图预跑", channel: "small", background: true, usage: { prompt_tokens: 703, completion_tokens: 475 }, ms: 6882 });
    });
    act(() => { orb().dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 })); });
    const panel = host.querySelector(".ai-orb-panel");
    expect(panel).not.toBeNull();
    expect(panel.querySelector(".ai-orb-stat[data-tone='main'] .ai-orb-stat-value").textContent).toBe("1");
    expect(panel.querySelector(".ai-orb-stat[data-tone='bg'] .ai-orb-stat-value").textContent).toBe("1");
    const rows = [...panel.querySelectorAll(".ai-orb-row")].map((r) => r.textContent);
    expect(rows[0]).toContain("地图预跑");
    expect(rows[0]).toContain("后台");
    expect(rows[0]).toContain("703→475");
    expect(rows[1]).toContain("13k→573");
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(host.querySelector(".ai-orb-panel")).toBeNull();
  });

  it("token 数字简写", () => {
    expect(formatTokens(0)).toBe("0");
    expect(formatTokens(950)).toBe("950");
    expect(formatTokens(1250)).toBe("1.3k");
    expect(formatTokens(726519)).toBe("727k");
    expect(formatTokens(12500000)).toBe("13M");
  });
});
