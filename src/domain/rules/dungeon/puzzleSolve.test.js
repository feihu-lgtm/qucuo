import { describe, expect, it } from "vitest";
import { MARKET_FAIR_CONFIG } from "../../data/dungeon/marketFair.js";
import { genDungeonMap } from "./genMap.js";
import { startMapRun, hydrateGridRoomEvent } from "./mapRun.js";
import { routeRoomText, settleBeatAction, BEAT_ACTIONS } from "./actionRouter.js";

// 造一个挂着序列复位谜题的 runState
const mkPuzzleRun = async () => {
  const { makePuzzle } = await import("./puzzles.js");
  const cfg = MARKET_FAIR_CONFIG.puzzles[0]; // sequenceReset 抢灶端菜
  const world = { seed: 9, map: genDungeonMap("pz-test", MARKET_FAIR_CONFIG) };
  let rs = startMapRun("村口大集", 9, { world, char: { hp: [100, 100], money: 300 } });
  const inst = makePuzzle(cfg.type, cfg.config);
  rs = { ...rs, activePuzzle: { instance: inst, state: inst.state, room: rs.current } };
  return { rs, cfg };
};

describe("副本谜题交互单元", () => {
  it("解开瞬间不落账——只出 beat（runState 无 solvedPuzzles/loot 变化）", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const order = cfg.config.items.join("、");
    const res = routeRoomText(rs, order, { attrs: { 悟性: 9 } });
    expect(res.done).toBe(true);
    expect(res.beat?.kind).toBe("puzzleSolve");
    // 未落账：solvedPuzzles 不写、loot 不动
    expect(res.runState.solvedPuzzles || []).not.toContain(rs.current);
    expect(res.runState.loot.money).toBe(rs.loot.money);
    expect(res.runState.activePuzzle).toBeUndefined();
  });

  it("settle 落账：solvedPuzzles 记一次、loot 发放、大集热闹度+1、AI 正文进 log", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const res = routeRoomText(rs, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    const settled = settleBeatAction(res.runState, res.beat, { narratedText: "机关轰然解开。" });
    expect(settled.applied).toBe(true);
    expect(settled.runState.solvedPuzzles).toContain(rs.current);
    expect(settled.runState.loot.pot - (res.runState.loot.pot || 0)).toBe(8);
    expect(settled.runState.envTags.buzz.level).toBe(1);
    expect(settled.runState.log).toContain("机关轰然解开。");
  });

  it("空正文/重裁已解——零落账", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const res = routeRoomText(rs, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    const empty = settleBeatAction(res.runState, res.beat, { narratedText: "" });
    expect(empty.applied).toBe(false);
    // 重裁：AI 返回前题已被解（solvedPuzzles 已含）→ settle 原样返回
    const preSolved = { ...res.runState, solvedPuzzles: [rs.current] };
    const again = settleBeatAction(preSolved, res.beat, { narratedText: "晚了。" });
    expect(again.runState).toBe(preSolved);
    // gate 同口径拒
    expect(BEAT_ACTIONS.puzzleSolve.gate(preSolved, { puzzleRoom: rs.current }).refuse).toBeTruthy();
  });

  it("同一题解开只记一次——二次 settle 不重复发奖", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const res = routeRoomText(rs, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    const first = settleBeatAction(res.runState, res.beat, { narratedText: "解开。" });
    const potAfterFirst = first.runState.loot.pot;
    const second = settleBeatAction(first.runState, res.beat, { narratedText: "又解。" });
    expect(second.runState).toBe(first.runState);
    expect(second.runState.loot.pot).toBe(potAfterFirst);
  });

  it("过程步不走 beat——中间步骤即时反馈、无奖励", async () => {
    const { rs } = await mkPuzzleRun();
    // 错误顺序：复位步
    const wrong = [...rs.activePuzzle.instance.state.correct].reverse().join("、");
    const res = routeRoomText(rs, wrong, { attrs: { 悟性: 1 } });
    expect(res.done).toBe(false);
    expect(res.beat).toBeUndefined();
    expect(res.runState.activePuzzle).toBeTruthy();
    expect(res.runState.loot.money).toBe(rs.loot.money);
  });

  it("自由文本与按钮同口径——parseIntent 吃同样的文本产出同样的 input", async () => {
    const { makePuzzle } = await import("./puzzles.js");
    const cfg = MARKET_FAIR_CONFIG.puzzles[1]; // timedAgility 套圈
    const inst = makePuzzle(cfg.type, cfg.config);
    // 按钮标签与手打同文本
    expect(inst.parseIntent("等待时机")).toEqual(inst.parseIntent("等待时机"));
    expect(inst.parseIntent("冲过去")?.kind).toBe("go");
    expect(inst.parseIntent("等待时机")?.kind).toBe("wait");
  });
});
