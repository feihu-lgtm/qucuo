// PAOMA-4b 下注/听墙角走叙事先行：AI 失败零银两零状态，成功按预裁落账。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { judgeBet, knownIntel } from "../../features/festival/logic.js";
import { bookWinner } from "../../domain/rules/festival/paomaBook.js";
import { setSeed } from "../../utils/rng.js";
import { FESTIVAL_CONTESTS } from "../../domain/data/festival/festivalData.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const time = 29 * 24 + 13;
const prep = () => gameStore.setState({
  time, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场", flags: [], questProgress: {},
  char: { name: "主角", money: 100, special: {} }, varTree: { 角色: {} }, inv: [],
});
const fail = async () => ({ ok: false });
const ok = async () => ({ ok: true, text: "庄家把银子往桌上一拍。" });
const payload = () => ({ contestId: "shuaijiao", bettorName: bookWinner("shuaijiao", 1, {}).name, bet: 20 });

describe("PAOMA-4b 叙事先行", () => {
  it("下注 AI 失败：银两、旗、账全不变", async () => {
    prep();
    const before = gameStore.getState();
    await narrateFestivalBeat({ kind: "bet", payload: payload(), narrateOverride: fail, roomName: "后山平台" });
    const after = gameStore.getState();
    expect(after.char.money).toBe(100);
    expect(after.flags).toEqual([]);
    expect(after.varTree).toEqual(before.varTree);
  });

  it("下注 AI 成功：按预裁赛果赔付", async () => {
    prep();
    const j = judgeBet(gameStore.getState(), "shuaijiao", payload().bettorName, 20);
    await narrateFestivalBeat({ kind: "bet", payload: payload(), narrateOverride: ok, roomName: "后山平台" });
    expect(gameStore.getState().char.money).toBe(100 - 20 + j.payout);
  });

  it("听墙角 AI 失败：时辰与情报不变；成功才记一条", async () => {
    prep();
    await narrateFestivalBeat({ kind: "intel", payload: { contestId: "shuaijiao", innerRoomName: "跑马场" }, narrateOverride: fail, roomName: "后山平台" });
    expect(gameStore.getState().time).toBe(time);
    expect(knownIntel(gameStore.getState().varTree, 1, "shuaijiao")).toEqual([]);
    await narrateFestivalBeat({ kind: "intel", payload: { contestId: "shuaijiao", innerRoomName: "跑马场" }, narrateOverride: ok, roomName: "后山平台" });
    expect(gameStore.getState().time).toBe(time + 1);
    expect(knownIntel(gameStore.getState().varTree, 1, "shuaijiao")).toHaveLength(1);
  });

  it("旧三项下注：正文所写赛果与落账一致（重裁不重抽）", async () => {
    const pick = FESTIVAL_CONTESTS.shejian.bettors[0].name;
    for (let seed = 1; seed <= 40; seed++) {
      prep();
      setSeed(seed);
      let prompt = "";
      const capture = async (beat) => { prompt = beat.prompt; return ok(); };
      await narrateFestivalBeat({ kind: "bet", payload: { contestId: "shejian", bettorName: pick, bet: 20 }, narrateOverride: capture, roomName: "后山平台" });
      expect(prompt, `seed ${seed}`).toMatch(/赛果：/);
      const won = prompt.match(/赢 (\d+) 两/);
      expect(gameStore.getState().char.money, `seed ${seed}`).toBe(100 - 20 + (won ? Number(won[1]) : 0));
    }
  });
});
