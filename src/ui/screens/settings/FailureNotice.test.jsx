// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import FailureNotice from "./FailureNotice.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("FailureNotice 附对方原话", () => {
  let host; let root;
  const render = (notice, props = {}) => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root.render(<FailureNotice notice={notice} {...props} />));
  };
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("正文没引用的原话附在最后", () => {
    render({ code: "403", title: "你电脑上的模型服务没有放行这次请求（403）", why: "请求已经送到了。", steps: ["允许本网页来连"], vendor: "forbidden by origin policy" });
    const vendor = host.querySelector(".failure-notice-vendor");
    expect(vendor.textContent).toBe("对方原话forbidden by origin policy");
    expect(host.querySelector(".failure-notice-steps").compareDocumentPosition(vendor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("正文已引用原话或没有原话时不重复", () => {
    render({ code: "400", title: "参数被拒", why: "对方的原话：「model not found」", steps: [], vendor: "model not found" });
    expect(host.querySelector(".failure-notice-vendor")).toBeNull();
    act(() => root.render(<FailureNotice notice={{ code: "404", title: "找不到", why: "", steps: [], vendor: "" }} />));
    expect(host.querySelector(".failure-notice-vendor")).toBeNull();
  });
});
