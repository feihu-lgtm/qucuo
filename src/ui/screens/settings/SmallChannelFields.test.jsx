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
      "沿用主配置", "智谱 GLM", "OpenRouter 免费模型", "英伟达 NIM", "自定义 OpenAI 兼容", "编程套餐",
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

describe("SmallChannelFields 各渠道各记各的", () => {
  const zhipu = (extra = {}) => ({
    ...defaultConfig(),
    smallChannel: { provider: "zhipu", endpoint: "", apiKey: "zp-secret", model: "glm-4.7-flash", corsProxy: "", ...extra },
  });
  const tab = (label) => [...host.querySelectorAll(".small-channel-tabs button")].find((b) => b.textContent === label);
  const rowOf = (model) => [...host.querySelectorAll(".small-channel-model")]
    .find((li) => li.querySelector(".small-channel-model-name")?.textContent === model);

  it("检测到的列表和测试结论，切到别的渠道再切回来都还在", async () => {
    const onDetect = vi.fn(async () => ["glm-4.7-flash", "glm-5.3-flash"]);
    await act(async () => { root.render(createElement(Harness, { initialCfg: zhipu(), onTest: async () => "好", onDetect })); });
    const detectBtn = [...host.querySelectorAll("button")].find((b) => b.textContent === "检测可用模型");
    await act(async () => { detectBtn.click(); });
    const testBtn = [...rowOf("glm-4.7-flash").querySelectorAll("button")].find((b) => b.textContent === "测");
    await act(async () => { testBtn.click(); });
    expect(rowOf("glm-5.3-flash")).toBeTruthy();

    await act(async () => { tab("OpenRouter 免费模型").click(); });
    expect(rowOf("glm-5.3-flash")).toBeFalsy();
    await act(async () => { tab("智谱 GLM").click(); });
    expect(rowOf("glm-5.3-flash")).toBeTruthy();
    expect(rowOf("glm-4.7-flash").querySelector(".small-channel-status").dataset.state).toBe("ok");
    expect(host.querySelector("#small-channel-key").value).toBe("zp-secret");
  });

  it("换了 Key，这一渠道旧的测试结论作废", async () => {
    await act(async () => { root.render(createElement(Harness, { initialCfg: zhipu(), onTest: async () => "好" })); });
    const testBtn = [...rowOf("glm-4.7-flash").querySelectorAll("button")].find((b) => b.textContent === "测");
    await act(async () => { testBtn.click(); });
    await act(async () => { setNativeInput(host.querySelector("#small-channel-key"), "zp-new"); });
    expect(rowOf("glm-4.7-flash").querySelector(".small-channel-status").dataset.state).toBe("idle");
    await act(async () => { tab("OpenRouter 免费模型").click(); });
    await act(async () => { tab("智谱 GLM").click(); });
    expect(rowOf("glm-4.7-flash").querySelector(".small-channel-status").dataset.state).toBe("idle");
  });

  it("思考档按模型各记一份，并写明这个模型实际收到什么", async () => {
    await act(async () => { root.render(createElement(Harness, { initialCfg: zhipu({ model: "glm-5.3-flash" }), onTest: async () => "好" })); });
    const choices = () => [...host.querySelectorAll(".small-channel-thinking-tabs button")];
    expect(choices().map((b) => b.textContent)).toEqual(["自动（最低档）", "低", "中", "高"]);
    expect(choices()[0].dataset.on).toBe("true");
    expect(host.querySelector(".small-channel-thinking").textContent).toMatch(/不能关闭思考.*「自动」按轻量思考发送/);
    await act(async () => { choices()[3].click(); });
    expect(choices()[3].dataset.on).toBe("true");
    await act(async () => { setNativeInput(host.querySelector("#small-channel-model"), "glm-4.7-flash"); });
    expect(choices()[0].dataset.on).toBe("true");
    expect(host.querySelector(".small-channel-thinking").textContent).toMatch(/只能开或关思考.*「自动」不让它思考/);
    await act(async () => { setNativeInput(host.querySelector("#small-channel-model"), "glm-5.3-flash"); });
    expect(choices()[3].dataset.on).toBe("true");
  });
});

describe("SmallChannelFields 列表标题", () => {
  const cfgOf = (provider) => ({
    ...defaultConfig(),
    smallChannel: { provider, endpoint: "", apiKey: "k", model: "", corsProxy: "" },
  });
  const title = () => host.querySelector(".small-channel-models-head span")?.textContent;
  const detect = async () => {
    const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === "检测可用模型");
    await act(async () => { btn.click(); });
  };

  it("智谱检测回来含付费模型，标题写「可用模型」；没检测时仍是预制免费款", async () => {
    const onDetect = async () => ["glm-4.7-flash", "glm-5.3", "glm-5.4"];
    await act(async () => { root.render(createElement(Harness, { initialCfg: cfgOf("zhipu"), onTest: async () => "好", onDetect })); });
    expect(title()).toBe("免费模型（预制）");
    await detect();
    expect(title()).toBe("可用模型（预制的免费款与检测到的全部，含付费）");
    expect(host.textContent).toContain("拉到 3 个可用模型");
  });

  it("OpenRouter 只列免费款，标题仍是「免费模型」", async () => {
    const onDetect = async () => ["openrouter/free", "a/b:free", "c/d"];
    await act(async () => { root.render(createElement(Harness, { initialCfg: cfgOf("openrouter"), onTest: async () => "好", onDetect })); });
    await detect();
    expect(title()).toBe("免费模型（预制与检测到的）");
  });
});

describe("SmallChannelFields 编程套餐", () => {
  it("点「编程套餐」进第一家，换家、换地区，实际请求地址跟着变，写明密钥格式与须知", async () => {
    const initial = { ...defaultConfig(), smallChannel: { provider: "", endpoint: "", apiKey: "", model: "", corsProxy: "" } };
    await act(async () => { root.render(createElement(Harness, { initialCfg: initial })); });
    const tab = () => [...host.querySelectorAll(".small-channel-tabs button")].find((b) => b.textContent === "编程套餐");
    await act(async () => { tab().click(); });
    expect(tab().getAttribute("data-on")).toBe("true");
    const select = host.querySelector("#small-channel-plan");
    expect(select.value).toBe("volc-coding");
    const preview = () => host.querySelector("[data-testid='small-channel-endpoint-preview']").textContent;
    expect(preview()).toContain("https://ark.cn-beijing.volces.com/api/coding/v3/chat/completions");
    expect(host.querySelector("#small-channel-key").getAttribute("placeholder")).toContain("方舟");

    // 换成 Kimi，再点「海外」
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set;
      setter.call(select, "kimi-code");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(preview()).toContain("https://api.kimi.com/coding/v1/chat/completions");
    expect(host.textContent).toContain("篡改客户端标识");
    const overseas = [...host.querySelectorAll("[aria-label='套餐地区'] button")].find((b) => b.textContent === "海外");
    await act(async () => { overseas.click(); });
    expect(preview()).toContain("https://api.kimi.ai/coding/v1/chat/completions");
    // 预制套餐模型可一键选用
    expect(host.textContent).toContain("kimi-for-coding");

    // 照文档贴 Base URL 也补全
    const endpoint = host.querySelector("#small-channel-endpoint");
    await act(async () => { setNativeInput(endpoint, "https://api.kimi.com/coding/v1"); });
    expect(preview()).toContain("https://api.kimi.com/coding/v1/chat/completions");
  });
});
