// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApiSetupStep from "./ApiSetupStep.jsx";
import { defaultConfig, saveConfigProfile } from "../../infra/apiConfig.js";
import { providerSwitchPatch } from "./settings/apiKit.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
let latestCfg;

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function setNativeInput(input, value) {
  const proto = input.tagName === "SELECT" ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(input, value);
  input.dispatchEvent(new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
}

function Harness({ initialCfg, ...props }) {
  const [cfg, setCfg] = useState(initialCfg);
  latestCfg = cfg;
  return createElement(ApiSetupStep, { cfg, setCfg, ...props });
}

// 开局从第一步「章法」开始；钥匙相关的用例先点到第二步「钥匙匣」
function toStep(label) {
  const item = [...host.querySelectorAll(".api-stepper-item")].find((b) => b.textContent.includes(label));
  if (item) act(() => { item.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
}

function render(props, { step = "钥匙匣" } = {}) {
  act(() => root.render(createElement(Harness, { initialCfg: { ...defaultConfig() }, onDone: () => {}, onBack: () => {}, ...props })));
  if (step) toStep(step);
}

const button = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

describe("ApiSetupStep 开局接通说书人", () => {
  it("新开局把说书人排在步骤线首，没填密钥时不能接通", () => {
    render({});
    const steps = [...host.querySelectorAll(".character-create-step")].map((li) => li.textContent);
    expect(steps).toEqual(["说书人", "名号", "形貌", "七维", "武学"]);
    expect(host.querySelector('[aria-current="step"]').textContent).toBe("说书人");
    expect(button("接通，去报名号").disabled).toBe(true);
  });

  it("读档进来没有步骤线，按钮写回到江湖", () => {
    render({ newGame: false });
    expect(host.querySelector(".character-create-steps")).toBeNull();
    expect(host.textContent).toContain("重返江湖");
    expect(button("接通，回到江湖")).toBeTruthy();
  });

  it("填了密钥测通即往下走", async () => {
    const onDone = vi.fn();
    const probe = vi.fn(async () => ({ ok: true, model: "m", ms: 1 }));
    render({ onDone, probe });
    act(() => setNativeInput(host.querySelector("#api-key"), "sk-test"));
    expect(latestCfg.apiKey).toBe("sk-test");
    await act(async () => { button("接通，去报名号").click(); });
    expect(probe).toHaveBeenCalledWith(expect.objectContaining({ apiKey: "sk-test" }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("没测通时报错码、原因与修法，可以不测直接往下走", async () => {
    const onDone = vi.fn();
    const probe = vi.fn(async () => ({ ok: false, code: "401", cause: "密钥不对", fix: "重新复制一遍密钥" }));
    render({ onDone, probe });
    act(() => setNativeInput(host.querySelector("#api-key"), "sk-bad"));
    await act(async () => { button("接通，去报名号").click(); });
    const status = host.querySelector(".api-setup-status");
    expect(status.dataset.state).toBe("error");
    expect(status.textContent).toContain("401 · 密钥不对");
    expect(status.textContent).toContain("重新复制一遍密钥");
    expect(onDone).not.toHaveBeenCalled();
    act(() => button("不测了，直接往下走").click());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("测试途中卸载，迟到的结果不再往下走", async () => {
    const onDone = vi.fn();
    const pending = deferred();
    render({ onDone, probe: () => pending.promise });
    act(() => setNativeInput(host.querySelector("#api-key"), "sk-slow"));
    await act(async () => { button("接通，去报名号").click(); });
    expect(host.querySelector("fieldset").disabled).toBe(true);
    act(() => root.unmount());
    await act(async () => { pending.resolve({ ok: true, model: "m", ms: 1 }); });
    expect(onDone).not.toHaveBeenCalled();
    root = createRoot(host);
  });

  it("换服务商时旧模型名不在新清单里就换成新清单第一项", () => {
    render({});
    const select = host.querySelector("#api-provider");
    act(() => setNativeInput(select, "gemini"));
    expect(latestCfg.provider).toBe("gemini");
    expect(latestCfg.model).toBe("gemini-3.8-flash");
    expect(providerSwitchPatch({ model: "gemini-2.5-pro" }, "gemini")).toEqual({});
    expect(providerSwitchPatch({ model: "x" }, "custom")).toEqual({});
  });

  it("开局设置在切换厂商和展开接口后也不出现 CORS 选项", () => {
    render({});
    expect(host.querySelector("#api-cors-proxy")).toBeNull();
    act(() => setNativeInput(host.querySelector("#api-provider"), "zhipu"));
    act(() => button("▸ 接口地址").click());
    expect(host.querySelector("#api-cors-proxy")).toBeNull();
    expect(host.textContent).not.toMatch(/CORS|代理/);
  });

  it("已存的配置可以一键取用", () => {
    saveConfigProfile("我的中转", { ...defaultConfig(), provider: "deepseek", apiType: "openai", apiKey: "sk-saved", model: "deepseek-chat" });
    render({});
    act(() => button("我的中转").click());
    expect(latestCfg.apiKey).toBe("sk-saved");
    expect(latestCfg.model).toBe("deepseek-chat");
    expect(button("接通，去报名号").disabled).toBe(false);
  });

  it("来回切服务商：各家的 Key 与模型各记各的，不串号", () => {
    render({});
    act(() => setNativeInput(host.querySelector("#api-provider"), "deepseek"));
    act(() => setNativeInput(host.querySelector("#api-key"), "sk-deepseek"));
    act(() => setNativeInput(host.querySelector("#api-provider"), "zhipu"));
    expect(latestCfg.provider).toBe("zhipu");
    expect(latestCfg.apiKey).toBe("");
    expect(host.querySelector("#api-key").value).toBe("");
    act(() => setNativeInput(host.querySelector("#api-key"), "zhipu-key"));
    act(() => setNativeInput(host.querySelector("#api-model"), "glm-5.3-flash"));
    act(() => setNativeInput(host.querySelector("#api-provider"), "deepseek"));
    expect(latestCfg.apiKey).toBe("sk-deepseek");
    expect(latestCfg.model).toBe("deepseek-chat");
    act(() => setNativeInput(host.querySelector("#api-provider"), "zhipu"));
    expect(latestCfg.apiKey).toBe("zhipu-key");
    expect(latestCfg.model).toBe("glm-5.3-flash");
  });

  it("说书人卡里有主模型思考档，按模型各记一份，并写明判官的思考在小模型卡里", () => {
    render({});
    const section = () => host.querySelector("[aria-label='说书人思考档']");
    expect(section().textContent).toContain("思考档 · 说书人（主模型）");
    expect(section().textContent).toContain("「判官 · 小模型」卡里单独设");
    const mode = (label) => [...section().querySelectorAll("button")].find((b) => b.textContent === label);
    act(() => setNativeInput(host.querySelector("#api-provider"), "zhipu"));
    act(() => setNativeInput(host.querySelector("#api-model"), "glm-5.3-flash"));
    expect(section().textContent).toMatch(/当前模型 glm-5.3-flash 不能关闭思考/);
    act(() => mode("高").click());
    expect(latestCfg.thinkingMode).toBe("high");
    act(() => setNativeInput(host.querySelector("#api-model"), "glm-5.2"));
    act(() => mode("关闭").click());
    act(() => setNativeInput(host.querySelector("#api-model"), "glm-5.3-flash"));
    expect(latestCfg.thinkingMode).toBe("high");
    expect(mode("高").dataset.on).toBe("true");
  });
});
