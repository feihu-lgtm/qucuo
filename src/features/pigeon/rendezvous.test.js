import { describe, expect, it } from "vitest";
import { runRendezvous, sendRendezvousLetter, pendingRendezvousWith, RENDEZVOUS_TUNE } from "./rendezvous.js";

const base = (over = {}) => ({
  time: 100,
  char: { pigeons: 2, special: { 魅力: 5 } },
  room: { name: "雅江", npcs: [] },
  innerRoomName: "东城门",
  roomCache: { 鱼定村: { npcs: [{ name: "鱼丽", id: "npc_yuli", carriedItems: [] }] }, 雅江: { npcs: [] } },
  varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: {} },
  ...over,
});

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  if (result.roomMap) next.roomCache = result.roomMap;
  return next;
};

describe("书信约会", () => {
  it("寄约信：耗一只信鸽，往来里记一封带约的信，约会单里记一桩，一日后到、再等一日", () => {
    const state = base();
    const r = sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷", note: "带上你的鱼竿" });
    expect(r.sent).toBe(true);
    const next = apply(state, r);
    const rdv = next.varTree.世界.约会[0];
    expect(rdv).toMatchObject({ npcName: "鱼丽", district: "雅江", inner: "熊猫谷", status: "pending", arriveAt: 100 + RENDEZVOUS_TUNE.travelTurns });
    expect(rdv.leaveAt - rdv.arriveAt).toBe(RENDEZVOUS_TUNE.waitTurns);
    expect(next.varTree.角色.鱼丽.飞鸽[0]).toMatchObject({ dir: "send", rendezvousId: rdv.id });
    expect(next.varTree.角色.鱼丽.飞鸽[0].content).toContain("熊猫谷");
    expect(pendingRendezvousWith(next.varTree, "鱼丽")).toBeTruthy();
    expect(sendRendezvousLetter(next, "鱼丽", { district: "雅江", inner: "江门街" }).sent).toBeUndefined();
  });

  it("没有信鸽约不成", () => {
    expect(sendRendezvousLetter(base({ char: { pigeons: 0 } }), "鱼丽", { district: "雅江", inner: "熊猫谷" }).sent).toBeUndefined();
  });

  it("到点：人从别处挪到约好的房间并钉住；玩家不在场时只记已到", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = { ...state, time: 124, roomCache: base().roomCache };
    const out = runRendezvous(state, { roomMap: state.roomCache });
    const next = apply(state, out);
    expect(next.room.npcs[0]).toMatchObject({ name: "鱼丽", pursuitInnerRoom: "熊猫谷", innerRoom: "熊猫谷" });
    // 测试里的鱼丽不在驻场名录：赴约时从别处名单挪走，不会一人两地
    expect(next.roomCache.鱼定村.npcs.some((n) => n.name === "鱼丽")).toBe(false);
    expect(next.varTree.世界.约会[0].status).toBe("arrived");
    expect(out.logs[0].text).toContain("已到雅江·熊猫谷");
  });

  it("玩家走进约好的房间：见到了，好感涨；等满一日收尾", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = apply({ ...state, time: 124 }, runRendezvous({ ...state, time: 124 }, { roomMap: base().roomCache }));
    state = { ...state, time: 126, innerRoomName: "熊猫谷" };
    const met = runRendezvous(state, { roomMap: state.roomCache });
    state = apply(state, met);
    expect(state.varTree.世界.约会[0].status).toBe("met");
    expect(state.varTree.角色.鱼丽.好感度).toBeGreaterThan(40);
    expect(met.logs[0].text).toContain("赴上了");
    state = { ...state, time: 148 };
    const done = runRendezvous(state, { roomMap: state.roomCache });
    state = apply(state, done);
    expect(state.varTree.世界.约会[0].status).toBe("done");
    expect(state.room.npcs.some((n) => n.name === "鱼丽")).toBe(false); // 不是雅江的人，约完离场
  });

  it("等满一日没等到：落空，好感减；生气的人不来", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = apply({ ...state, time: 124 }, runRendezvous({ ...state, time: 124 }, { roomMap: base().roomCache }));
    state = { ...state, time: 148 };
    const missed = apply(state, runRendezvous(state, { roomMap: state.roomCache }));
    expect(missed.varTree.世界.约会[0].status).toBe("missed");
    expect(missed.varTree.角色.鱼丽.好感度).toBe(38);

    let angry = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    angry = { ...angry, time: 124, varTree: { ...angry.varTree, 角色: { 鱼丽: { ...angry.varTree.角色.鱼丽, 生气状态: { active: true } } } } };
    const out = runRendezvous(angry, { roomMap: base().roomCache });
    expect(apply(angry, out).varTree.世界.约会[0].status).toBe("declined");
    expect(out.logs[0].text).toContain("气还没消");
  });

  it("游走冒险者赴约：游走册落点同步、驻足锁按到等满为止", () => {
    const wander = base({ varTree: { 角色: { 李逍遥: { 好感度: 20 } }, 世界: { 游走册: { 李逍遥: { at: "锦官城", inner: "锦华戏楼" } } } }, roomCache: { 锦官城: { npcs: [{ name: "李逍遥", id: "oc_lxy" }] }, 雅江: { npcs: [] } } });
    let state = apply(wander, sendRendezvousLetter(wander, "李逍遥", { district: "雅江", inner: "熊猫谷" }));
    state = { ...state, time: 124 };
    const next = apply(state, runRendezvous(state, { roomMap: wander.roomCache }));
    expect(next.varTree.世界.游走册.李逍遥).toMatchObject({ at: "雅江", inner: "熊猫谷" });
    expect(next.varTree.世界.驻足锁.李逍遥).toBe(148);
    expect(next.roomCache.锦官城.npcs.some((n) => n.name === "李逍遥")).toBe(false);
  });
});
