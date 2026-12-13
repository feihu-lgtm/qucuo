// 赴约辞行：到点人还陪着你 → 转辞行并挂辞行戏；你走开 → 散场；告别 → 下一拍撤走；再留 → 延后到点再辞行。
import { describe, expect, it } from "vitest";
import { runRendezvous } from "./rendezvous.js";
import { FAREWELL, partingScene, partingView, settleParting } from "../../domain/rules/letters/rendezvousParting.js";
import { buildRendezvousInjectBlock } from "../../domain/rules/letters/rendezvousAgenda.js";

const rdv = (over = {}) => ({ id: "r1", npcName: "才旦", district: "鱼定村", inner: "村口", status: "met", arriveAt: 10, leaveAt: 34, metAt: 12, ...over });
const npc = { name: "才旦", rendezvousId: "r1", pursuitInnerRoom: "村口" };
const base = (over = {}) => ({
  time: 34, room: { name: "鱼定村", npcs: [npc] }, innerRoomName: "村口", roomCache: {}, flags: [], char: { special: {} },
  varTree: { 角色: { 才旦: { 好感度: 30 } }, 世界: { 约会: [rdv()] } }, ...over,
});
const applyTree = (state, res) => ({ ...state, varTree: res.changes.varTree(state.varTree), ...(res.changes.room ? { room: res.changes.room(state.room) } : {}) });

describe("赴约辞行", () => {
  it("到点人还在身边：转辞行、挂辞行戏，不一声不吭散场", () => {
    const res = runRendezvous(base(), { roomMap: {} });
    const next = applyTree(base(), res);
    expect(next.varTree.世界.约会[0].status).toBe("parting");
    expect(res.rdvMeetBeats).toEqual([expect.objectContaining({ kind: "parting", npcName: "才旦" })]);
    expect(res.rdvMeetBeats[0].forcedEvent).toContain("委婉");
    expect(partingView(next)).toMatchObject({ npc: "才旦", farewell: { label: "告别" } });
  });

  it("辞行时你自己走开：人随之散场", () => {
    const s = base({ innerRoomName: "老孙饭馆", varTree: { 角色: {}, 世界: { 约会: [rdv({ status: "parting", partingAt: 34 })] } } });
    const res = runRendezvous(s, { roomMap: {} });
    expect(res.changes.varTree(s.varTree).世界.约会[0].status).toBe("done");
  });

  it("告别：回到已见面并记告别，下一拍规则把人撤走", () => {
    const s = base({ varTree: { 角色: {}, 世界: { 约会: [rdv({ status: "parting", partingAt: 34 })] } } });
    const res = settleParting(s, "r1", FAREWELL);
    expect(res.narrationPrompt).toContain("道别");
    const after = applyTree(s, res);
    expect(after.varTree.世界.约会[0]).toMatchObject({ status: "met", farewell: true });
    const tick = runRendezvous({ ...after, time: 35 }, { roomMap: {} });
    expect(tick.changes.varTree(after.varTree).世界.约会[0].status).toBe("done");
  });

  it("再留两个时辰：延到 time+4、驻足锁跟上，到点再辞行一次", () => {
    const s = base({ varTree: { 角色: {}, 世界: { 约会: [rdv({ status: "parting", partingAt: 34 })] } } });
    const res = settleParting(s, "r1", "linger_4");
    const after = applyTree(s, res);
    expect(after.varTree.世界.约会[0]).toMatchObject({ status: "met", leaveAt: 38 });
    expect(after.varTree.世界.驻足锁.才旦).toBe(38);
    expect(partingScene(after)).toBeNull();
    const again = runRendezvous({ ...after, time: 38 }, { roomMap: {} });
    expect(again.changes.varTree(after.varTree).世界.约会[0].status).toBe("parting");
  });

  it("辞行期间对话注入：已说过该回去，正文不写人自己走了", () => {
    const block = buildRendezvousInjectBlock({ 世界: { 约会: [rdv({ status: "parting" })] } }, ["才旦"], 34);
    expect(block).toContain("该回去了");
  });
});
