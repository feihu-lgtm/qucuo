// @vitest-environment jsdom
// 对方就在这间屋里：书信页不给写信附礼的栏，提示当面说、当面送。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});
const { ThreadPane } = await import("./LettersView.jsx");

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("同一间屋里不走飞鸽", () => {
  it("同屋：提示当面送礼，没有附礼与放飞信鸽", () => {
    act(() => root.render(<ThreadPane name="鱼定大娘" sameRoom pigeons={2} />));
    expect(host.textContent).toContain("鱼定大娘就在这间屋里");
    expect(host.textContent).toContain("送礼也当面送");
    expect(host.textContent).not.toContain("放飞信鸽");
    expect(host.textContent).not.toContain("附礼");
  });
  it("不在身边：照常写信附礼", () => {
    act(() => root.render(<ThreadPane name="鱼定大娘" pigeons={2} />));
    expect(host.textContent).toContain("放飞信鸽");
    expect(host.textContent).toContain("附礼");
  });
});
