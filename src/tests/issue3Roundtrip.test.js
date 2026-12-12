import { afterEach, describe, expect, it } from "vitest";
import { bindTurnRuntime } from "../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../infra/turnMonitor.js";
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });
import { applyResult } from "../features/run.js";
import { deposit, withdraw } from "../features/bank/logic.js";
import { meditate } from "../features/cultivation/logic.js";
import { ensureMartialV2 } from "../domain/rules/combat/martialMigrateV2.js";
import { gameActions, gameStore, initGameStore } from "../store/gameStore.js";
import { snapshotFromStore } from "../store/persist.js";
import { tryRestoreSnapshot } from "../infra/saves.js";
import { buildInitialGameState, DEFAULT_PRESETS } from "../engine/newGame.js";
import { statsForQuality } from "../domain/rules/economy/equipment.js";

const PRESET = DEFAULT_PRESETS[0];
const ctx = { gameActions, setVarTree: gameActions.setVarTree }; // 打坐练功写练功日志（varTree）

// PR D4：开局与读档都落十八功 v2，潜能恒 0——夹具同口径，char 先迁移、pot 置 0
const v2 = (char) => ensureMartialV2(char, { isNew: true, skills: PRESET.skills }).char;
function freshGame(overrides = {}) {
  if (overrides.char) overrides = { ...overrides, char: v2(overrides.char) };
  initGameStore({
    preset: PRESET,
    room: PRESET.room,
    char: v2({ ...PRESET.char, hp: [50, 100] }),
    dao: PRESET.dao,
    skills: [...PRESET.skills],
    inv: [...PRESET.inv],
    log: [], convo: [], flags: [], mapData: {},
    time: 10, exp: 0, pot: 0, varTree: { 世界: {} },
    claimedMilestones: new Set(), questProgress: {},
    deposit: 0, depositedAt: null, pledgedItems: [], persuasionProgress: {},
    innerRoomName: "村口", companionState: null,
    ...overrides,
  });
}

// 把当前 store 快照按"读档"流程走一遍：序列化 → 兼容判定 → 重建初始状态。
function roundtrip() {
  const snap = snapshotFromStore({});
  const restored = tryRestoreSnapshot([PRESET], snap, { statsForQuality });
  expect(restored).toBeTruthy();
  return buildInitialGameState(restored, 1);
}

afterEach(() => initGameStore({}));

describe("Issue #3 状态/存档往返（本地操作 → 快照 → 读档一致）", () => {
  it("钱庄存款：存后 deposit/depositedAt 入账，读档一致", () => {
    freshGame({ char: { ...PRESET.char, hp: [50, 100], money: 200 } });
    applyResult(ctx, deposit(gameStore.getState(), 120));

    const state = gameStore.getState();
    expect(state.char.money).toBe(80);
    expect(state.deposit).toBe(120);
    expect(state.depositedAt).toBe(10);

    const restored = roundtrip();
    expect(restored.deposit).toBe(120);
    expect(restored.depositedAt).toBe(10);
    expect(restored.char.money).toBe(80);
  });

  it("钱庄取款：deposit 清零、本息回到随身银两，读档一致", () => {
    freshGame({ char: { ...PRESET.char, hp: [50, 100], money: 10 }, deposit: 100, depositedAt: 1 });
    applyResult(ctx, withdraw(gameStore.getState()));

    const before = gameStore.getState();
    expect(before.deposit).toBe(0);
    expect(before.char.money).toBeGreaterThan(10); // 本金+利息

    const restored = roundtrip();
    expect(restored.deposit).toBe(0);
    expect(restored.depositedAt).toBe(null);
    expect(restored.char.money).toBe(before.char.money);
  });

  it("打坐：不耗时辰、气血回复，读档一致", () => {
    freshGame({ char: { ...PRESET.char, hp: [10, 100] }, time: 7 });
    applyResult(ctx, meditate(gameStore.getState()));

    expect(gameStore.getState().time).toBe(7);
    expect(gameStore.getState().char.hp[0]).toBeGreaterThan(10);

    const restored = roundtrip();
    expect(restored.time).toBe(7);
    expect(restored.char.hp).toEqual(gameStore.getState().char.hp);
  });

  it("打坐练功：内功与耳功进十八功，读档一致（练内功/练外功按钮已随 PR D4 退场）", () => {
    freshGame({ char: { ...PRESET.char, hp: [10, 100] } });
    const before = gameStore.getState().char.martialDims.dims.内功;
    applyResult(ctx, meditate(gameStore.getState()));
    const after = gameStore.getState();
    expect(after.char.martialDims.dims.内功).toBe(before + 1);
    const restored = roundtrip();
    expect(restored.char.martialDims).toEqual(after.char.martialDims);
    expect(restored.char.neigong).toBe(after.char.neigong);
    expect(restored.pot).toBe(0);
  });

  it("claimedMilestones：函数式 changes 加里程碑，快照序列化为数组、读档还原为 Set", () => {
    freshGame();
    applyResult(ctx, {
      changes: { claimedMilestones: (prev) => new Set(prev).add("少侠:10") },
    });

    const snap = snapshotFromStore({});
    expect(Array.isArray(snap.claimedMilestones)).toBe(true);
    expect(snap.claimedMilestones).toEqual(["少侠:10"]);

    const restored = roundtrip();
    expect(restored.claimedMilestones instanceof Set).toBe(true);
    expect(restored.claimedMilestones.has("少侠:10")).toBe(true);
  });

  it("内层移动：innerRoomName 写入快照，读档回到同一内层房间", () => {
    freshGame({ innerRoomName: "溪边小屋" });
    expect(roundtrip().innerRoomName).toBe("溪边小屋");
  });
});
