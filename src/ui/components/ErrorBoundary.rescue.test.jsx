// @vitest-environment jsdom
// 回归：赴约见面的副作用里抛 Unregistered command: rdvMeet，整页掀成出错页、进度只能靠刷新碰运气。
// 现在最外层出错页：白话原因 + 报错原文全文、自动下载出错前存档、可回滚到出错前一步或带着出错时进度续玩。
import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary.jsx";
import { _resetCrashRescueForTest, registerCrashRescue } from "../../store/crashRescue.js";
import { autoSave, importSave, listSlots, loadAutoSave, loadSlot } from "../../infra/saves.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const snap = (tag) => ({ preset: { id: "p", name: "曲措" }, char: { name: tag }, savedAt: 1, time: 255 });

function Boom() {
  useEffect(() => { throw new Error("Unregistered command: rdvMeet"); }, []);
  return <div>游戏</div>;
}

let host, root, blobs, consoleError;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  blobs = [];
  URL.createObjectURL = vi.fn((b) => { blobs.push(b); return "blob:test"; });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  _resetCrashRescueForTest();
  vi.restoreAllMocks();
});

const mount = (props) => act(() => root.render(
  <ErrorBoundary label="程序" rescue onReset={() => {}} {...props}><Boom /></ErrorBoundary>,
));
const button = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

describe("最外层出错页的救援", () => {
  it("显示白话原因与报错原文全文，并自动下载出错前存档（能被导入）", async () => {
    registerCrashRescue({ previous: () => snap("出错前一步"), current: () => snap("出错时") });
    mount();
    const text = host.textContent;
    expect(text).toContain("程序出错了");
    expect(text).toContain("「rdvMeet」");
    expect(text).toContain("Unregistered command: rdvMeet");
    expect(text).toContain("程序调用栈");
    expect(text).toMatch(/已自动下载上一次还好的存档（你最近一次行动之前的进度）：曲措-出错前存档-\d{8}-\d{6}\.json/);
    expect(blobs).toHaveLength(1);
    const id = importSave(await blobs[0].text());
    expect(loadSlot(id).char.name).toBe("出错前一步");
  });

  it("回到出错前一步：自动存档换成撤销点，出错时进度另存槽位，然后刷新", async () => {
    registerCrashRescue({ previous: () => snap("出错前一步"), current: () => snap("出错时") });
    const reload = vi.fn();
    mount({ reload });
    await act(async () => { button("回到出错前一步").click(); });
    await flush();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(loadAutoSave().char.name).toBe("出错前一步");
    const kept = listSlots().find((s) => s.rescueKind === "出错时进度");
    expect(loadSlot(kept.id).char.name).toBe("出错时");
  });

  it("带着出错时的进度：自动存档换成当下，出错前一步另存槽位", async () => {
    registerCrashRescue({ previous: () => snap("出错前一步"), current: () => snap("出错时") });
    const reload = vi.fn();
    mount({ reload });
    await act(async () => { button("带着出错时的进度").click(); });
    await flush();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(loadAutoSave().char.name).toBe("出错时");
    const kept = listSlots().find((s) => s.rescueKind === "出错前一步");
    expect(loadSlot(kept.id).char.name).toBe("出错前一步");
  });

  it("没有撤销点时回滚按钮不可点，退回下载最后一次自动存档", () => {
    registerCrashRescue({ previous: () => null, current: () => snap("出错时") });
    mount();
    expect(button("回到出错前一步").disabled).toBe(true);
    expect(host.textContent).toContain("最后一次自动存档");
  });

  it("没有撤销点时带着出错时进度续玩：先把那份自动存档留进槽位再覆盖（Devin Review #1166）", async () => {
    autoSave(snap("旧自动存档"));
    registerCrashRescue({ previous: () => null, current: () => snap("出错时") });
    const reload = vi.fn();
    mount({ reload });
    expect(host.textContent).toContain("出错留存·上一次自动存档");
    await act(async () => { button("带着出错时的进度").click(); });
    await flush();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(loadAutoSave().char.name).toBe("出错时");
    const kept = listSlots().find((s) => s.rescueKind === "上一次自动存档");
    expect(loadSlot(kept.id).char.name).toBe("旧自动存档");
  });

  it("存档写不进去就不刷新，留在出错页并给下载按钮（Devin Review #1166）", async () => {
    registerCrashRescue({ previous: () => snap("出错前一步"), current: () => snap("出错时") });
    const reload = vi.fn();
    mount({ reload });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    await act(async () => { button("带着出错时的进度").click(); });
    await flush();
    expect(reload).not.toHaveBeenCalled();
    expect(host.textContent).toContain("页面没有刷新，进度都还在");
    expect(button("下载出错时进度")).toBeTruthy();
  });

  it("局部出错页（不开 rescue）不下载存档、不给续玩按钮，但照样给白话与原文", () => {
    act(() => root.render(<ErrorBoundary label="切磋界面" onReset={() => {}}><Boom /></ErrorBoundary>));
    expect(blobs).toHaveLength(0);
    expect(button("回到出错前一步")).toBeUndefined();
    expect(host.textContent).toContain("Unregistered command: rdvMeet");
    expect(button("关闭，返回")).toBeTruthy();
    expect(consoleError).toBeDefined();
  });
});
