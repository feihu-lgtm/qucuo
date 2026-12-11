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
const reveal = () => host.querySelector(".call-mode > .call-mode-reveal");
const render = (cfg, patch = vi.fn()) => act(() => root.render(
  <CallModeChooser cfg={cfg} patch={patch}><div className="dual-stub">双调用设置</div></CallModeChooser>,
));

describe("调用方式选择", () => {
  it("单调用与双调用两项并排，默认单调用、双调用设置收起且不可聚焦", () => {
    render({ extractionEnabled: false });
    const radios = host.querySelectorAll('[role="radio"]');
    expect([...radios].map((r) => r.querySelector(".call-mode-name").firstChild.textContent)).toEqual(["单调用", "双调用"]);
    expect(radio("单调用").getAttribute("aria-checked")).toBe("true");
    expect(radio("双调用").getAttribute("aria-checked")).toBe("false");
    expect(reveal().hasAttribute("data-open")).toBe(false);
    expect(reveal().querySelector(".call-mode-reveal-inner").hasAttribute("inert")).toBe(true);
  });

  it("双调用一项写明宜配小模型", () => {
    render({ extractionEnabled: false });
    expect(radio("双调用").querySelector(".call-mode-badge").textContent).toBe("宜配小模型");
  });

  it("点双调用写入 extractionEnabled；再点已选项不重复写", () => {
    const patch = vi.fn();
    render({ extractionEnabled: false }, patch);
    act(() => radio("双调用").click());
    expect(patch).toHaveBeenCalledWith({ extractionEnabled: true });
    act(() => radio("单调用").click());
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it("双调用时展开设置、可聚焦；点单调用写回 false", () => {
    const patch = vi.fn();
    render({ extractionEnabled: true }, patch);
    expect(radio("双调用").getAttribute("aria-checked")).toBe("true");
    expect(reveal().hasAttribute("data-open")).toBe(true);
    expect(reveal().querySelector(".call-mode-reveal-inner").hasAttribute("inert")).toBe(false);
    expect(host.querySelector(".dual-stub")).not.toBeNull();
    act(() => radio("单调用").click());
    expect(patch).toHaveBeenCalledWith({ extractionEnabled: false });
  });

  it("单调用而配过小模型渠道时，提示零碎判断仍交小模型", () => {
    render({ extractionEnabled: false, smallChannel: { provider: "zhipu", apiKey: "k", model: "glm-4.7-flash", endpoint: "" } });
    expect(host.querySelector(".call-mode-aside")?.textContent).toContain("glm-4.7-flash");
    render({ extractionEnabled: false });
    expect(host.querySelector(".call-mode-aside")).toBeNull();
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
