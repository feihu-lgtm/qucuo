// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

function setNativeInput(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function Harness({ initialCfg, onTest }) {
  const [cfg, setCfg] = useState(initialCfg);
  const patch = (fields) => setCfg((prev) => ({ ...prev, ...fields }));
  return createElement(SmallChannelFields, { cfg, patch, onTest });
}

describe("SmallChannelFields", () => {
  it("提供自定义 OpenAI 兼容按钮与 Endpoint 输入框，切渠道隔离 Key/Model 并重置测试状态", async () => {
    const onTest = vi.fn(async () => "pong");
    const initial = {
      ...defaultConfig(),
      smallChannel: { provider: "zhipu", endpoint: "", apiKey: "zp-secret", model: "glm-4.7-flash", corsProxy: "" },
    };
    await act(async () => {
      root.render(createElement(Harness, { initialCfg: initial, onTest }));
    });

    const buttons = [...host.querySelectorAll(".small-channel-tabs button")];
    expect(buttons.map((b) => b.textContent)).toEqual([
      "沿用主配置", "智谱 GLM", "OpenRouter 免费模型", "英伟达 NIM", "自定义 OpenAI 兼容",
    ]);

    // 先测通智谱，出现连接成功提示
    const testBtn = [...host.querySelectorAll("button")].find((b) => b.textContent.includes("测试小模型渠道"));
    await act(async () => { testBtn.click(); });
    expect(host.querySelector(".small-channel-status[data-state='ok']")?.textContent).toContain("连接成功：pong");

    // 切到自定义渠道：旧 Key/Model 被隔离清空，旧测试提示状态清零，Endpoint 输入框出现
    const customBtn = buttons.find((b) => b.textContent === "自定义 OpenAI 兼容");
    await act(async () => { customBtn.click(); });
    expect(host.querySelector("#small-channel-endpoint")?.value).toBe("");
    expect(host.querySelector("#small-channel-key")?.value).toBe("");
    expect(host.querySelector("#small-channel-model")?.value).toBe("");
    expect(host.querySelector(".small-channel-status[data-state]")).toBeNull();
    expect(host.textContent).toContain("API 地址、API Key 和模型名都填好后才生效。");

    // 填全 custom（/v1 地址）并测试，再改输入应重置测试状态
    await act(async () => {
      setNativeInput(host.querySelector("#small-channel-endpoint"), "https://relay.example/v1");
      setNativeInput(host.querySelector("#small-channel-key"), "sk-custom");
      setNativeInput(host.querySelector("#small-channel-model"), "gpt-4o-mini");
    });
    const customTestBtn = [...host.querySelectorAll("button")].find((b) => b.textContent.includes("测试小模型渠道"));
    await act(async () => { customTestBtn.click(); });
    expect(host.querySelector(".small-channel-status[data-state='ok']")?.textContent).toContain("连接成功");

    await act(async () => {
      setNativeInput(host.querySelector("#small-channel-model"), "gpt-4.1-mini");
    });
    expect(host.querySelector(".small-channel-status[data-state]")).toBeNull();

    // 切回智谱，原有智谱草稿恢复
    const zhipuBtn = [...host.querySelectorAll(".small-channel-tabs button")].find((b) => b.textContent === "智谱 GLM");
    await act(async () => { zhipuBtn.click(); });
    expect(host.querySelector("#small-channel-key")?.value).toBe("zp-secret");
    expect(host.querySelector("#small-channel-model")?.value).toBe("glm-4.7-flash");
  });
});
