// PAOMA-3 新赛事走叙事先行通道：AI 失败零状态变化，成功才按预裁落账。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { judgeContest, readPaomaRecords } from "../../features/festival/logic.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const time = 29 * 24 + 13;
const prep = (over = {}) => gameStore.setState({
  time, room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场", flags: [], questProgress: {},
  char: { name: "主角", money: 100, special: { 根骨: 6, 体魄: 7, 身法: 5 } }, varTree: { 角色: {} }, inv: [], ...over,
});
const choices = ["xieli", "xieli", "xieli"];

describe("PAOMA-3 赛事叙事先行", () => {
  it("AI 失败：旗、银两、varTree 全不变", async () => {
    prep();
    const before = gameStore.getState();
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shuaijiao", choices }, narrateOverride: async () => ({ ok: false }), roomName: "后山平台" });
    const after = gameStore.getState();
    expect(after.flags).toEqual([]);
    expect(after.char.money).toBe(100);
    expect(after.varTree).toEqual(before.varTree);
  });

  it("AI 成功：按预裁成绩记赛绩，选择经 payload 透传", async () => {
    prep();
    const judged = judgeContest(gameStore.getState(), "shuaijiao", { choices });
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shuaijiao", choices }, narrateOverride: async () => ({ ok: true, text: "两条汉子抱作一团。" }), roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.flags.some((f) => f.startsWith("festival_shuaijiao_enter_"))).toBe(true);
    const rec = readPaomaRecords(st.varTree)[getPaomaCycleInfo(time).monthIndex].shuaijiao;
    expect(rec).toMatchObject({ score: judged.score, win: judged.win });
  });

  it("不在跑马场：探闸即拒，零落账", async () => {
    prep({ innerRoomName: "集市外围" });
    await narrateFestivalBeat({ kind: "contest", payload: { contestId: "shuaijiao", choices }, narrateOverride: async () => ({ ok: true, text: "x" }), roomName: "后山平台" });
    expect(gameStore.getState().flags).toEqual([]);
  });
});
