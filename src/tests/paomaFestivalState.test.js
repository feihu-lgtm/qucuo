// U6 验收 C-13：paomaFestival 系统状态——写入存档能读回；新档权威 60；AI 的 mvu 写不到。
import { describe, expect, it } from "vitest";
import { snapshotFromStore } from "../store/persist.js";
import { gameStore, gameActions, GAME_KEYS } from "../store/gameStore.js";
import { applyWrite, add } from "../domain/rules/state/applyWrite.js";

describe("C-13 paomaFestival 系统状态", () => {
  it("GAME_KEYS 含 paomaFestival——快照持久化键在册", () => {
    expect(GAME_KEYS).toContain("paomaFestival");
  });

  it("写入存档后能读回（snapshotFromStore 往返）", () => {
    const pf = {
      authorityScore: 72, lastMonthIndex: 1,
      contests: { 1: { saima: { won: true, score: 88, rodePearl: false } } },
      midnight: { 1: { eventId: "zei", outcome: "defended" } },
    };
    gameStore.setState({ preset: { id: "test", name: "测试" } });
    gameActions.setPaomaFestival(pf);
    const snap = snapshotFromStore({});
    expect(snap.paomaFestival).toBeTruthy();
    expect(snap.paomaFestival.authorityScore).toBe(72);
    expect(snap.paomaFestival.midnight[1].outcome).toBe("defended");
    expect(snap.paomaFestival.contests[1].saima.score).toBe(88);
    gameActions.setPaomaFestival(undefined);
  });

  it("新档初始权威 60、contests/midnight 空、lastMonthIndex null", async () => {
    const { buildInitialGameState } = await import("../engine/newGame.js");
    const state = buildInitialGameState(null, 42);
    expect(state.paomaFestival).toBeTruthy();
    expect(state.paomaFestival.authorityScore).toBe(60);
    expect(state.paomaFestival.lastMonthIndex).toBeNull();
    expect(state.paomaFestival.contests).toEqual({});
    expect(state.paomaFestival.midnight).toEqual({});
  });

  it("AI 的 mvu（varTree 写账）碰不到 paomaFestival——applyWrite 只动 varTree", () => {
    const before = { authorityScore: 60, lastMonthIndex: null, contests: {}, midnight: {} };
    gameActions.setPaomaFestival(before);
    const state = gameStore.getState();
    // 模拟 AI mvu 写账：任一路径写操作都只落在 varTree 上
    const written = applyWrite({ ...state, varTree: state.varTree || {} }, add(["角色", "梅朵", "好感度"], 5));
    // applyWrite 是 varTree 纯函数写账——它的输出只承载 varTree 变更，
    // paomaFestival 引用原样穿透（绝不被 mvu 写动），varTree 路径之外无写点。
    expect(written.state.paomaFestival).toBe(before);
    expect(gameStore.getState().paomaFestival).toEqual(before); // store 原样
  });
});
