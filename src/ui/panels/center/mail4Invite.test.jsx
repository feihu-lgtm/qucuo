// @vitest-environment jsdom
// MAIL-4 接线：邀约会面失约不叠加约会通用扣分（两档另由 questInviteRule 结算）；邀约信三按钮渲染与调用。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runRendezvous, sendRendezvousLetter } from "../../../features/pigeon/rendezvous.js";
import { ThreadPane } from "./LettersView.jsx";
import { inviteAnswerableOf } from "../../../store/letterView.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const base = () => ({
  time: 100, char: { pigeons: 2, special: { 魅力: 5 } }, room: { name: "雅江", npcs: [] }, innerRoomName: "东城门",
  roomCache: { 鱼定村: { npcs: [{ name: "鱼丽", id: "npc_yuli", carriedItems: [] }] }, 雅江: { npcs: [] } },
  varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: {} },
});
const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  if (result.roomMap) next.roomCache = result.roomMap;
  return next;
};

describe("邀约会面失约不叠加约会通用扣分", () => {
  it("同样等满一日没等到：普通约会 -2，邀约会面不扣（交给邀约两档）", () => {
    const run = (kind) => {
      let s = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
      if (kind) s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 约会: s.varTree.世界.约会.map((r) => ({ ...r, kind, questId: "q1" })) } } };
      s = apply({ ...s, time: 124 }, runRendezvous({ ...s, time: 124 }, { roomMap: base().roomCache }));
      s = { ...s, time: 148 };
      return apply(s, runRendezvous(s, { roomMap: s.roomCache }));
    };
    expect(run(null).varTree.角色.鱼丽.好感度).toBe(38);
    const inv = run("invite");
    expect(inv.varTree.世界.约会[0].status).toBe("missed");
    expect(inv.varTree.角色.鱼丽.好感度).toBe(40);
  });
});

describe("邀约信三按钮", () => {
  let host, root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const letter = { id: "L1", letterId: "L1", npcName: "乌婆婆", turn: 100, reason: "invite", meta: { invite: true, questId: "q1", place: { district: "喇嘛庙" } }, facts: { summary: "想请你同办" } };
  const thread = [{ index: 0, fromMe: false, kind: "letter", content: "想请你同办「雪山寒露」。", turn: 100, letterId: "L1", reason: "invite", channel: "quest_invite" }];

  it("未定论的邀约：出应下 / 婉拒 / 回头再说，分别调 answerInvite；已定论不出", () => {
    const vt = { 世界: { 来信箱: [letter] } };
    expect(inviteAnswerableOf(vt, thread[0], 100)).toBe(true);
    expect(inviteAnswerableOf({ 世界: { 来信箱: [letter], 邀约: { q1: { status: "accepted" } } } }, thread[0], 100)).toBe(false);
    const answerInvite = vi.fn();
    act(() => root.render(<ThreadPane name="乌婆婆" thread={thread} pigeonHandlers={{ answerInvite }} inviteOpen={(msg) => inviteAnswerableOf(vt, msg, 100)} />));
    const btns = [...host.querySelectorAll(".letters-invite button")];
    expect(btns.map((b) => b.textContent)).toEqual(["应下", "婉拒", "回头再说"]);
    btns.forEach((b) => act(() => b.click()));
    expect(answerInvite.mock.calls).toEqual([["L1", "accept"], ["L1", "decline"], ["L1", "defer"]]);
    expect(host.textContent).toContain("邀约");
    act(() => root.render(<ThreadPane name="乌婆婆" thread={thread} pigeonHandlers={{ answerInvite }} inviteOpen={() => false} />));
    expect(host.querySelector(".letters-invite")).toBeNull();
  });
});

describe("未访据点的邀约（PR #967 Review）", () => {
  const rdvTo = (district, extra = {}) => ({ id: "rv", npcName: "鱼丽", district, inner: null, sentAt: 80, arriveAt: 100, leaveAt: 124, status: "pending", kind: "invite", questId: "q1", ...extra });
  const st = (time, roomName, roomCache = { 鱼定村: { npcs: [{ name: "鱼丽", id: "npc_yuli", carriedItems: [] }] } }) => ({
    time, char: {}, room: { name: roomName, npcs: [] }, innerRoomName: null, roomCache,
    varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: { 约会: [rdvTo("喇嘛庙")] } },
  });
  it("到点时目的地据点未加载：留在待放置，不取消；玩家进了据点即放上去开篇", () => {
    const s1 = st(100, "雅江");
    const r1 = runRendezvous(s1, { roomMap: s1.roomCache });
    expect(r1 ? apply(s1, r1).varTree.世界.约会[0].status : "pending").toBe("pending");
    const s2 = { ...s1, time: 110, room: { name: "喇嘛庙", npcs: [] } };
    const after = apply(s2, runRendezvous(s2, { roomMap: s2.roomCache }));
    expect(after.varTree.世界.约会[0].status).toBe("met");
    expect(after.room.npcs.some((n) => n.name === "鱼丽")).toBe(true);
  });
  it("整个等候窗口都没去：按失约结（邀约不叠加通用扣分）", () => {
    const s = st(124, "雅江");
    const after = apply(s, runRendezvous(s, { roomMap: s.roomCache }));
    expect(after.varTree.世界.约会[0].status).toBe("missed");
    expect(after.varTree.角色.鱼丽.好感度).toBe(40);
  });
});
