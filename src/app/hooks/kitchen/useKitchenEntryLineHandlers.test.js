// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createKitchenEntryHandlers } from "./useKitchenEntryLineHandlers.js";
import { kitchenEntriesAt } from "../../../features/kitchen/entry.js";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync } = await import("node:fs");
  return { loadCopy: (name) => readFileSync(`src/copy/${name}`, "utf8") };
});

function harness() {
  let state = { room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", char: { money: 20 }, inv: [], varTree: {}, time: 10, flags: [] };
  const entry = kitchenEntriesAt(state)[0];
  const dispatch = vi.fn((result) => {
    for (const [key, value] of Object.entries(result.changes)) state = { ...state, [key]: typeof value === "function" ? value(state[key]) : value };
  });
  const move = vi.fn(() => { state = { ...state, innerRoomName: entry.targetRoom }; });
  const getState = () => state;
  const update = (patch) => { state = { ...state, ...patch }; };
  return { entry, dispatch, move, getState, update, getDungeonShell: () => null, captureUndo: vi.fn() };
}

const atStove = (overrides = {}) => {
  const h = harness();
  h.update({ innerRoomName: h.entry.targetRoom });
  return createKitchenEntryHandlers({ ...h, ...overrides });
}

describe("厨房直达处理器", () => {
  it("只走真实出口、借灶扣费一次、同一次点击进入现有起灶外壳", async () => {
    const h = harness();
    const handlers = createKitchenEntryHandlers(h);
    expect(await handlers.handleKitchenQuickEnter(h.entry.building.id)).toEqual({ ok: true });
    expect(h.move).toHaveBeenCalledWith(h.entry.dir, [], { forceLayer: "inner" });
    expect(h.getState().char.money).toBe(10);
    expect(h.getState().varTree.世界.驻灶).toMatchObject({ atStove: true, venueId: h.entry.building.id });
    expect(h.getState().varTree.世界.借灶.borrowed[h.entry.building.id]).toBeTruthy();
    expect((await handlers.handleKitchenQuickEnter(h.entry.building.id)).ok).toBe(false);
    expect(h.dispatch).toHaveBeenCalledTimes(1);
  });

  it("移动未到、切档与途中钱不够均不扣钱、不起灶", async () => {
    for (const mode of ["blocked", "stale", "poor"]) {
      const h = harness();
      const move = () => { if (mode !== "blocked") h.update({ innerRoomName: h.entry.targetRoom, ...(mode === "poor" ? { char: { money: 0 } } : {}) }); };
      const handlers = createKitchenEntryHandlers({ ...h, move, isStale: () => mode === "stale" });
      expect((await handlers.handleKitchenQuickEnter(h.entry.building.id)).ok).toBe(false);
      expect(h.dispatch).not.toHaveBeenCalled();
    }
  });

  it("地宫共屏期间入口不显示，直接调处理器也不移动、不落账", async () => {
    const h = harness();
    const shell = { id: "duanan_post", name: "断鞍古驿", mode: "map" };
    const handlers = createKitchenEntryHandlers({ ...h, getDungeonShell: () => shell });
    expect(kitchenEntriesAt({ ...h.getState(), dungeonShell: shell })).toEqual([]);
    expect(await handlers.handleKitchenQuickEnter(h.entry.building.id)).toEqual({ ok: false, refuse: "这口灶不在眼前。" });
    expect(h.move).not.toHaveBeenCalled();
    expect(h.dispatch).not.toHaveBeenCalled();
    expect(h.captureUndo).not.toHaveBeenCalled();
  });

  it("地宫在走过去的途中接管时，移动后的复核拒绝结算", async () => {
    const h = harness();
    let shell = null;
    const handlers = createKitchenEntryHandlers({ ...h, getDungeonShell: () => shell, move: () => {
      shell = { id: "duanan_post", name: "断鞍古驿" };
      h.update({ innerRoomName: h.entry.targetRoom });
    } });
    expect((await handlers.handleKitchenQuickEnter(h.entry.building.id)).ok).toBe(false);
    expect(h.dispatch).not.toHaveBeenCalled();
    expect(h.captureUndo).not.toHaveBeenCalled();
  });

  it("人已在灶房时写账前自捕回滚点；前屋直达沿用移动前的快照，不另捕", async () => {
    const h1 = harness();
    const inHand = createKitchenEntryHandlers({ ...h1, move: () => h1.update({ innerRoomName: h1.entry.targetRoom }) });
    expect((await inHand.handleKitchenQuickEnter(h1.entry.building.id)).ok).toBe(true);
    expect(h1.captureUndo).not.toHaveBeenCalled();
    const h2 = harness();
    const inRoom = createKitchenEntryHandlers({ ...h2, getState: () => ({ ...h2.getState(), innerRoomName: h2.entry.targetRoom }) });
    expect(await inRoom.handleKitchenQuickEnter(h2.entry.building.id)).toEqual({ ok: true });
    expect(h2.move).not.toHaveBeenCalled();
    expect(h2.captureUndo).toHaveBeenCalledTimes(1);
    expect(h2.dispatch).toHaveBeenCalledTimes(1);
  });

  it("连点只走一次，异步回来按最新账与位置复核", async () => {
    const h = harness();
    let finish;
    const move = () => new Promise((resolve) => { finish = resolve; });
    const handlers = createKitchenEntryHandlers({ ...h, move });
    const first = handlers.handleKitchenQuickEnter(h.entry.building.id);
    expect((await handlers.handleKitchenQuickEnter(h.entry.building.id)).ok).toBe(false);
    h.update({ innerRoomName: "村口" }); finish();
    expect((await first).ok).toBe(false);
    expect(h.dispatch).not.toHaveBeenCalled();
  });
});
