// @vitest-environment jsdom
// API 设置最前面的「单调用 / 双调用」：默认单调用、双调用设置收起；点双调用才写配置并展开；
// 单调用时若配过小模型渠道，提一句它仍在替零碎判断出力。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CallModeChooser from "./CallModeChooser.jsx";
import FailureNotice from "./FailureNotice.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const radio = (name) => [...host.querySelectorAll('[role="radio"]')].find((b) => b.textContent.includes(name));
const recommend = () => host.querySelector(".call-mode-recommend");
const render = (cfg, patch = vi.fn()) => act(() => root.render(<CallModeChooser cfg={cfg} patch={patch} />));

describe("调用方式选择", () => {
  it("一回车一次、单调用、双调用三项并排；非按次渠道默认单调用，双调用标推荐", () => {
    render({ extractionEnabled: false });
    const radios = host.querySelectorAll('[role="radio"]');
    expect([...radios].map((r) => r.querySelector(".call-mode-name").firstChild.textContent)).toEqual(["一回车一次", "单调用", "双调用"]);
    expect(radio("单调用").getAttribute("aria-checked")).toBe("true");
    expect(radio("双调用").getAttribute("aria-checked")).toBe("false");
    expect(radio("双调用").querySelector(".call-mode-badge").textContent).toBe("推荐");
  });

  it("选着单调用时写出推荐，点「改用双调用」写入 extractionEnabled", () => {
    const patch = vi.fn();
    render({ extractionEnabled: false }, patch);
    expect(recommend().textContent).toContain("荐用双调用，配一个免费小模型");
    act(() => recommend().querySelector(".call-mode-recommend-go").click());
    expect(patch).toHaveBeenCalledWith({ perTurnOnly: false, extractionEnabled: true });
  });

  it("点卡片切换；再点已选项不重复写", () => {
    const patch = vi.fn();
    render({ extractionEnabled: false }, patch);
    act(() => radio("双调用").click());
    expect(patch).toHaveBeenCalledWith({ perTurnOnly: false, extractionEnabled: true });
    act(() => radio("单调用").click());
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("选了双调用就不再写推荐", () => {
    const patch = vi.fn();
    render({ extractionEnabled: true }, patch);
    expect(radio("双调用").getAttribute("aria-checked")).toBe("true");
    expect(recommend()).toBeNull();
    act(() => radio("单调用").click());
    expect(patch).toHaveBeenCalledWith({ perTurnOnly: false, extractionEnabled: false });
  });

  it("单调用而配过小模型渠道时，推荐里提一句零碎判断仍交小模型", () => {
    render({ extractionEnabled: false, smallChannel: { provider: "zhipu", apiKey: "k", model: "glm-4.7-flash", endpoint: "" } });
    expect(recommend().textContent).toContain("glm-4.7-flash");
    render({ extractionEnabled: false });
    expect(recommend().textContent).not.toContain("glm-4.7-flash");
  });
});

describe("失败说明卡", () => {
  const notice = { code: "401", kind: "auth", title: "密钥被拒（401）", why: "接口不认这把密钥。", steps: ["重新复制密钥", "核对服务商"] };
  it("标题带前缀，原因与步骤逐条列出", () => {
    act(() => root.render(<FailureNotice lead="没接通：" notice={notice} />));
    expect(host.querySelector(".failure-notice-title").textContent).toBe("没接通：密钥被拒（401）");
    expect(host.querySelector(".failure-notice-why").textContent).toBe("接口不认这把密钥。");
    expect([...host.querySelectorAll(".failure-notice-steps li")].map((li) => li.textContent)).toEqual(["重新复制密钥", "核对服务商"]);
    expect(host.querySelector(".failure-notice").getAttribute("role")).toBe("alert");
  });
  it("没有说明时什么都不画", () => {
    act(() => root.render(<FailureNotice notice={null} />));
    expect(host.innerHTML).toBe("");
  });
});

describe("一回车一次", () => {
  let host2;
  let root2;
  beforeEach(() => { host2 = document.createElement("div"); document.body.appendChild(host2); root2 = createRoot(host2); });
  afterEach(() => { act(() => root2.unmount()); host2.remove(); });
  const mount = (cfg, onPatch) => act(() => root2.render(React.createElement(CallModeChooser, { cfg, patch: onPatch })));
  const pick = (name) => [...host2.querySelectorAll('[role="radio"]')].find((r) => r.querySelector(".call-mode-name").firstChild.textContent === name);

  it("主钥匙是 PG 渠道时默认选中一回车一次并标荐；玩家选过以玩家为准", () => {
    mount({ provider: "custom", model: "pg-gemini-3.8-flash", extractionEnabled: true }, () => {});
    expect(pick("一回车一次").getAttribute("aria-checked")).toBe("true");
    expect(pick("一回车一次").querySelector(".call-mode-badge").textContent).toContain("按次");
    mount({ provider: "custom", model: "pg-gemini-3.8-flash", extractionEnabled: true, perTurnOnly: false }, () => {});
    expect(pick("双调用").getAttribute("aria-checked")).toBe("true");
  });

  it("点一回车一次写入 perTurnOnly 并改单调用", () => {
    const onPatch = vi.fn();
    mount({ provider: "deepseek", model: "deepseek-chat" }, onPatch);
    act(() => { pick("一回车一次").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(onPatch).toHaveBeenCalledWith({ perTurnOnly: true, extractionEnabled: false });
  });
});
