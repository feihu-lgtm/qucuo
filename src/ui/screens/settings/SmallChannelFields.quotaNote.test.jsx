// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import SmallChannelFields from "./SmallChannelFields.jsx";
import { defaultConfig } from "../../../infra/apiConfig.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const render = (cfg) => act(() => root.render(createElement(SmallChannelFields, { cfg, patch: () => {}, onTest: async () => "", onDetect: async () => [] })));

describe("主配置按次计额度时提醒小模型分流", () => {
  it("自定义渠道、型号名带 pg- 前缀时出现提示", () => {
    render({ ...defaultConfig(), provider: "custom", model: "pg-gemini-3.8-flash" });
    expect(host.querySelector("[data-testid='small-channel-quota-note']")?.textContent).toContain("flash-lite");
  });

  it("普通主配置不出现", () => {
    render({ ...defaultConfig(), provider: "custom", model: "gemini-3.8-flash" });
    expect(host.querySelector("[data-testid='small-channel-quota-note']")).toBeNull();
    render({ ...defaultConfig(), provider: "deepseek", model: "deepseek-chat" });
    expect(host.querySelector("[data-testid='small-channel-quota-note']")).toBeNull();
  });
});
