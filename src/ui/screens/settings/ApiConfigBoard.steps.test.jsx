// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ApiConfigBoard from "./ApiConfigBoard.jsx";
import { defaultConfig } from "../../../infra/apiConfig.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
const detect = { modelStatus: null, modelPickerTarget: null, modelErr: "", modelList: null, setModelList: () => {}, onDetect: () => {} };
const click = (el) => act(() => { el.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(text));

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

describe("说书人与判官 · 四步", () => {
  it("开局从章法起步、图解铺开；下一步依次走到方案", () => {
    act(() => root.render(createElement(ApiConfigBoard, { cfg: { ...defaultConfig(), apiKey: "sk-x" }, patch: () => {}, detect, firstRun: true })));
    expect(host.querySelector('.api-stepper-item[aria-current="step"]').textContent).toContain("章法");
    expect(host.textContent).toContain("一回合里，模型被叫了几次");
    click(btn("下一步"));
    expect(host.querySelector(".api-steps").dataset.step).toBe("2");
    expect(host.textContent).toContain("主钥匙 · 说书人");
    click(btn("下一步"));
    expect(host.querySelectorAll(".route-row").length).toBeGreaterThan(10);
    click(btn("下一步"));
    expect(host.textContent).toContain("已存的方案");
    expect(btn("下一步")).toBeUndefined();
    click(btn("←"));
    expect(host.querySelector(".api-steps").dataset.step).toBe("3");
    expect(host.querySelector(".api-step-pane").dataset.dir).toBe("back");
  });

  it("问号打开图解浮层，可切单/双调用，Esc 关上", () => {
    act(() => root.render(createElement(ApiConfigBoard, { cfg: defaultConfig(), patch: () => {}, detect })));
    click(host.querySelector(".api-guide-btn"));
    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.querySelectorAll(".flow-node")).toHaveLength(5);
    click([...dialog.querySelectorAll(".flow-mode button")].find((b) => b.textContent === "双调用"));
    expect(dialog.querySelectorAll(".flow-node")).toHaveLength(6);
    act(() => { dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it("添一把钥匙：进钥匙匣、展开新钥匙表单", () => {
    let cfg = defaultConfig();
    const patch = (p) => { cfg = { ...cfg, ...p }; act(() => root.render(createElement(ApiConfigBoard, { cfg, patch, detect }))); };
    act(() => root.render(createElement(ApiConfigBoard, { cfg, patch, detect })));
    click(btn("＋ 添一把钥匙"));
    expect(cfg.keyring).toHaveLength(1);
    expect(host.querySelector('.key-card[data-open=""]')).not.toBeNull();
  });

  it("开局时主钥匙还没填密钥：直接停在钥匙匣", () => {
    act(() => root.render(createElement(ApiConfigBoard, { cfg: defaultConfig(), patch: () => {}, detect, firstRun: true })));
    expect(host.querySelector(".api-steps").dataset.step).toBe("2");
    expect(host.textContent).toContain("主钥匙 · 说书人");
  });
});
