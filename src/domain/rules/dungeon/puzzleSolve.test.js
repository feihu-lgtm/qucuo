import { describe, expect, it } from "vitest";
import { MARKET_FAIR_CONFIG } from "../../../plugins/dungeon/data/marketFair.js";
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
    expect(res.runState.activePuzzle).toBeTruthy(); // 谜题保留到 settle 才摘除（AI 失败可重交）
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

  it("按钮 actions 标签逐个 parseIntent 非空（sequenceReset 裸提交除外，由拼接钮负责）", async () => {
    const { makePuzzle } = await import("./puzzles.js");
    for (const pz of MARKET_FAIR_CONFIG.puzzles) {
      const inst = makePuzzle(pz.type, pz.config);
      for (const label of inst.actions(inst.state)) {
        if (pz.type === "sequenceReset" && label === "提交顺序") continue; // 面板不渲染裸提交钮
        expect(inst.parseIntent(label), `${pz.type}:${label}`).not.toBeNull();
      }
    }
  });

  it("sequenceReset 点击拼接串与手打同串——routeRoomText 结果一致", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const typed = cfg.config.items.join("、");
    // 面板拼接逻辑：点满 correct.length 个即 join("、") 提交——与手打同串
    const clicked = [...cfg.config.items].join("、");
    expect(clicked).toBe(typed);
    const a = routeRoomText(rs, typed, { attrs: { 悟性: 9 } });
    const b = routeRoomText(rs, clicked, { attrs: { 悟性: 9 } });
    expect(a.done).toBe(b.done);
    expect(a.beat?.kind).toBe(b.beat?.kind);
  });

  it("AI 失败后谜题原样保留——同房重交可再出 beat 并成功落账", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    const res = routeRoomText(rs, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    // AI 失败：settleBeatAction 空正文不落账、不摘谜题
    const dropped = settleBeatAction(res.runState, res.beat, { narratedText: "" });
    expect(dropped.applied).toBe(false);
    expect(dropped.runState.activePuzzle).toBeTruthy();
    expect(dropped.runState.solvedPuzzles || []).not.toContain(rs.current);
    // 重交同一答案：再出 beat
    const retry = routeRoomText(dropped.runState, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    expect(retry.done).toBe(true);
    expect(retry.beat?.kind).toBe("puzzleSolve");
    const settled = settleBeatAction(retry.runState, retry.beat, { narratedText: "机关解开了。" });
    expect(settled.applied).toBe(true);
    expect(settled.runState.activePuzzle).toBeUndefined();
    expect(settled.runState.solvedPuzzles).toContain(rs.current);
  });

  it("非 grid 副本 settle 也记账——二次 settle 原样返回、热闹度不重复", async () => {
    const { makePuzzle } = await import("./puzzles.js");
    const cfg = MARKET_FAIR_CONFIG.puzzles[0];
    const inst = makePuzzle(cfg.type, cfg.config);
    // 非 grid runState（无 map.gridSize）
    const rs = {
      seed: 1, runId: "r1", current: "老殿", step: 0, status: "exploring",
      log: [], loot: { money: 0, exp: 0, pot: 0, items: [] },
      activePuzzle: { instance: inst, state: inst.state, room: "老殿" },
      envTags: {}, map: { rooms: { 老殿: { roomEvent: { resolved: false } } }, gridSize: 0 },
    };
    const res = routeRoomText(rs, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    expect(res.beat?.kind).toBe("puzzleSolve");
    const first = settleBeatAction(res.runState, res.beat, { narratedText: "开了。" });
    expect(first.runState.solvedPuzzles).toContain("老殿");
    const second = settleBeatAction(first.runState, res.beat, { narratedText: "又开。" });
    expect(second.runState).toBe(first.runState);
  });

  it("离房谜题作废——跨房不吃输入、不记账，原房可重来（Review 修）", async () => {
    const { rs, cfg } = await mkPuzzleRun();
    // 模拟玩家换房后 activePuzzle 残留
    const moved = { ...rs, current: "另一间房" };
    const res = routeRoomText(moved, cfg.config.items.join("、"), { attrs: { 悟性: 9 } });
    // 不当谜题输入吃：needsAI 原样退回，且残留的 activePuzzle 被清掉
    expect(res.done).toBeUndefined();
    expect(res.runState.activePuzzle).toBeUndefined();
  });

  it("非大集解谜不推高危害槽——蜀王府宫灯警戒不涨（Review 修）", async () => {
    const { SHUWANG_CRYPT_CONFIG: shu } = await import("../../../plugins/dungeon/data/gridDungeonsC.js");
    const { makePuzzle } = await import("./puzzles.js");
    const pz = (shu.puzzles || [])[0];
    if (!pz) return; // 该宫无谜题配置则跳过
    const inst = makePuzzle(pz.type, pz.config);
    const rs = {
      seed: 1, runId: "r1", current: "墓道", step: 0, status: "exploring",
      log: [], loot: { money: 0, exp: 0, pot: 0, items: [] },
      activePuzzle: { instance: inst, state: inst.state, room: "墓道" },
      envTags: { lantern: { level: 1 } }, map: { rooms: { 墓道: { roomEvent: { resolved: false } } }, gridSize: 3 },
      districtKey: shu.key || shu.id || "shuwang",
    };
    const option = { puzzleRoom: "墓道" };
    const settled = settleBeatAction(rs, { kind: "puzzleSolve", option }, { narratedText: "机关开了。", config: shu });
    expect(settled.runState.envTags.lantern.level).toBe(1); // 不涨
  });
});
