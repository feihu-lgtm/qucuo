// @vitest-environment jsdom
// MAIL-3 任务卡「来信催促」角标：封次标签与色阶、未读、催信摘要、「回信」跳到与写信人的书信往来。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NudgeBadge } from "./NudgeBadge.jsx";
import { sessionUiStore } from "../../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("NudgeBadge", () => {
  it("第三封标「最后通牒」、未读、摘要；点回信切到书信视图并打开写信人", () => {
    sessionUiStore.setState({ centerView: "story", letterContact: null });
    act(() => root.render(<NudgeBadge nudge={{ level: 3, npcName: "老孙", summary: "「护送商队」已搁了 21 日，盼你早些料理", read: false }} />));
    const badge = host.querySelector(".nudge-badge");
    expect(badge.dataset.level).toBe("3");
    expect(host.textContent).toContain("来信催促 · 最后通牒");
    expect(host.textContent).toContain("老孙 · 未读");
    expect(host.textContent).toContain("已搁了 21 日");
    act(() => host.querySelector(".nudge-badge-reply").click());
    expect(sessionUiStore.getState()).toMatchObject({ centerView: "letters", letterContact: "老孙" });
  });
  it("第一封标「提醒」，已读不标未读", () => {
    act(() => root.render(<NudgeBadge nudge={{ level: 1, npcName: "甲", summary: "x", read: true }} />));
    expect(host.textContent).toContain("来信催促 · 提醒");
    expect(host.textContent).not.toContain("未读");
  });
});
