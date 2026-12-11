import { describe, expect, it } from "vitest";
import { isTravelingWithYou } from "../../domain/rules/companion/companion.js";
import { dropPendingLetter, isMootLetter, pickLetterSender, queueInboundLetter } from "./inbound.js";
import { runRendezvous } from "./rendezvous.js";
import { itineraryView } from "../../store/itineraryView.js";

// 随你同行（出战 / 同行替补）的人就在身边：不写信、不约见；入队前寄出的信送到时作废；
// 挂着的约见就地了结（带事由的当作已见上，事由照常交抉择栏）。托管 / 自由驻地的随从照常通信。
const travelingState = (extra = {}) => ({
  time: 100,
  companionState: { asuka: { unlocked: true, active: true, data: { name: "明日香" } } },
  varTree: { 世界: { 已认识人物: ["明日香"], 来信箱: [], 约会: [] }, 角色: { 明日香: { 好感度: 80 } } },
  ...extra,
});

describe("随你同行的人不写信、不约见", () => {
  it("出战中的同伴算同行；没解锁的不算", () => {
    const s = travelingState();
    expect(isTravelingWithYou(s.companionState, "明日香")).toBe(true);
    expect(isTravelingWithYou({}, "明日香")).toBe(false);
  });

  it("寒暄挑寄信人时不会挑到同行者", () => {
    expect(pickLetterSender(travelingState(), () => 0)).toBeNull();
  });

  it("每个时辰的来信入队不会给同行者寄信", () => {
    for (let i = 0; i < 20; i += 1) {
      const res = queueInboundLetter(travelingState({ time: 100 + i * 12 }), () => 0);
      if (!res) continue;
      const next = res.changes.varTree(travelingState().varTree);
      expect((next.世界.来信待发 || []).some((l) => l.npcName === "明日香")).toBe(false);
    }
  });

  it("入队前寄出的信，送到时寄信人已同行：作废并从待发里撤掉", () => {
    const letter = { id: "letter_in_明日香_90", npcName: "明日香", arriveTime: 100 };
    expect(isMootLetter(travelingState(), letter)).toBe(true);
    const next = dropPendingLetter(letter).changes.varTree({ 世界: { 来信待发: [letter, { id: "other" }] } });
    expect(next.世界.来信待发).toEqual([{ id: "other" }]);
    expect(isMootLetter({ companionState: {} }, letter)).toBe(false);
  });

  it("挂着的约见就地了结：普通约见结束，带事由的当作已见上并把事由交出来", () => {
    const base = { id: "r1", npcName: "明日香", district: "鱼定村", inner: "", sentAt: 80, arriveAt: 120, leaveAt: 132, status: "pending" };
    const state = travelingState();
    state.varTree.世界.约会 = [base, { ...base, id: "r2", agenda: { label: "邀约", text: "同去茶马道" } }];
    const res = runRendezvous(state);
    const list = res.changes.varTree(state.varTree).世界.约会;
    expect(list.find((r) => r.id === "r1")).toMatchObject({ status: "done", together: true });
    expect(list.find((r) => r.id === "r2")).toMatchObject({ status: "met", together: true, agendaStatus: "open" });
  });

  it("挂任务的邀约不就地结（不动支线），但同行期间行程里不列", () => {
    const rdv = { id: "rq", npcName: "明日香", district: "鱼定村", inner: "", sentAt: 80, arriveAt: 120, leaveAt: 132, status: "pending", kind: "invite", questId: "q_x" };
    const state = travelingState();
    state.varTree.世界.约会 = [rdv];
    const res = runRendezvous(state);
    const after = res ? res.changes.varTree(state.varTree).世界.约会[0] : rdv;
    expect(after.status).toBe("pending");
    // 对照：同一桩约，对方不同行时照常列进行程；同行时不列
    expect(JSON.stringify(itineraryView({ ...state, companionState: {} }))).toContain("明日香");
    expect(JSON.stringify(itineraryView(state))).not.toContain("明日香");
  });
});
