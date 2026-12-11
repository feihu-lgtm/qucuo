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

function Harness({ initialCfg, onTest, onDetect }) {
  const [cfg, setCfg] = useState(initialCfg);
  const patch = (fields) => setCfg((prev) => ({ ...prev, ...fields }));
  return createElement(SmallChannelFields, { cfg, patch, onTest, onDetect });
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

    expect(host.querySelector("#small-channel-proxy")).toBeNull();
    expect(host.textContent).not.toMatch(/CORS|代理/);
    const buttons = [...host.querySelectorAll(".small-channel-tabs button")];
    expect(buttons.map((b) => b.textContent)).toEqual([
      "沿用主配置", "智谱 GLM", "OpenRouter 免费模型", "英伟达 NIM", "自定义 OpenAI 兼容",
    ]);

    // 先测通智谱，出现连接成功提示
    const testBtn = [...host.querySelectorAll("button")].find((b) => b.textContent.includes("测试小模型渠道"));
    await act(async () => { testBtn.click(); });
    expect(host.querySelector(".small-channel-status[data-state='ok']")?.textContent).toContain("连接成功");
    expect(host.querySelector(".small-channel-status[data-state='ok']")?.textContent).toContain("pong");

    // 切到自定义渠道：旧 Key/Model 被隔离清空，旧测试提示状态清零，Endpoint 输入框出现
    const customBtn = buttons.find((b) => b.textContent === "自定义 OpenAI 兼容");
    await act(async () => { customBtn.click(); });
    expect(host.querySelector("#small-channel-proxy")).toBeNull();
    expect(host.textContent).not.toMatch(/CORS|代理/);
    expect(host.querySelector("#small-channel-endpoint")?.value).toBe("");
    expect(host.querySelector("#small-channel-key")?.value).toBe("");
    expect(host.querySelector("#small-channel-model")?.value).toBe("");
    expect(host.querySelector(".small-channel-status[data-state='ok']")).toBeNull();
    expect(host.textContent).toContain("先填 API Key和 API 地址，才能检测和测试。");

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
    expect(host.querySelector(".small-channel-status[data-state='ok']")).toBeNull();

    // 切回智谱，原有智谱草稿恢复
    const zhipuBtn = [...host.querySelectorAll(".small-channel-tabs button")].find((b) => b.textContent === "智谱 GLM");
    await act(async () => { zhipuBtn.click(); });
    expect(host.querySelector("#small-channel-key")?.value).toBe("zp-secret");
    expect(host.querySelector("#small-channel-model")?.value).toBe("glm-4.7-flash");
  });
});

describe("SmallChannelFields 免费模型清单", () => {
  const openrouter = (model = "") => ({
    ...defaultConfig(),
    smallChannel: { provider: "openrouter", endpoint: "", apiKey: "sk-or", model, corsProxy: "" },
  });
  const rowOf = (model) => [...host.querySelectorAll(".small-channel-model")]
    .find((li) => li.querySelector(".small-channel-model-name")?.textContent === model);

  it("预制免费模型一键选用，填进模型名", async () => {
    await act(async () => { root.render(createElement(Harness, { initialCfg: openrouter(), onTest: async () => "ok" })); });
    expect(rowOf("openrouter/free")).toBeTruthy();
    const pick = [...rowOf("openrouter/free").querySelectorAll("button")].find((b) => b.textContent === "选用");
    await act(async () => { pick.click(); });
    expect(host.querySelector("#small-channel-model").value).toBe("openrouter/free");
    expect(rowOf("openrouter/free").dataset.on).toBe("true");
  });

  it("每一行写清测试中、通、不通", async () => {
    let release;
    const onTest = vi.fn((cfg) => {
      if (cfg.smallChannel.model === "openrouter/free") return new Promise((r) => { release = () => r("收到"); });
      return Promise.reject(Object.assign(new Error("No endpoints found"), { status: 404 }));
    });
    await act(async () => { root.render(createElement(Harness, { initialCfg: openrouter(), onTest })); });
    const testBtn = (model) => [...rowOf(model).querySelectorAll("button")].find((b) => b.textContent === "测");
    await act(async () => { testBtn("openrouter/free").click(); });
    expect(rowOf("openrouter/free").querySelector(".small-channel-status").dataset.state).toBe("loading");
    expect(rowOf("openrouter/free").textContent).toContain("已等 0 秒");
    await act(async () => { release(); });
    const ok = rowOf("openrouter/free").querySelector(".small-channel-status");
    expect(ok.dataset.state).toBe("ok");
    expect(ok.textContent).toMatch(/连接成功：openrouter\/free · 用时 \d+ms · 回话「收到」/);

    const failing = "inclusionai/ling-3.2-flash:free";
    await act(async () => { testBtn(failing).click(); });
    const fail = rowOf(failing).querySelector(".small-channel-status");
    expect(fail.dataset.state).toBe("fail");
    expect(fail.textContent).toContain("没通：inclusionai/ling-3.2-flash:free");
    expect(fail.textContent).not.toContain("sk-or");
  });

  it("检测可用模型：OpenRouter 只列免费的，失败写明原因", async () => {
    const onDetect = vi.fn(async () => ["openai/gpt-5.6", "x/y-mini:free", "z/w:free"]);
    await act(async () => { root.render(createElement(Harness, { initialCfg: openrouter(), onTest: async () => "ok", onDetect })); });
    const detectBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "检测可用模型");
    await act(async () => { detectBtn.click(); });
    expect(host.textContent).toContain("拉到 3 个免费模型");
    expect(rowOf("x/y-mini:free")).toBeTruthy();
    expect(rowOf("openai/gpt-5.6")).toBeUndefined();
  });
});
