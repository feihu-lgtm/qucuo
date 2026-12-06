// PAOMA-4c 下料/坐庄走叙事先行：AI 失败零银两零状态（不扣毒药、不耗时辰、不写马况与庄账）。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { readPaomaBook } from "../../features/festival/logic.js";
import { bankFloor } from "../../domain/rules/festival/paomaBook.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const at = (hour) => 29 * 24 + hour;
const prep = (over = {}) => gameStore.setState({
  time: at(7), room: { name: "后山平台", npcs: [] }, innerRoomName: "客栈后院大马厩", flags: [], questProgress: {},
  char: { name: "主角", money: 500, special: {} }, inv: [{ name: "见血封喉毒粉" }],
  varTree: { 角色: {}, 世界: { 人生: { 名号: { 商名: bankFloor() } } } }, ...over,
});
const fail = async () => ({ ok: false });
const empty = async () => ({ ok: true, text: "" });
const ok = async () => ({ ok: true, text: "夜里马厩的铃铛响成一片。" });
const dope = { npcId: "resident_meiduo", itemName: "见血封喉毒粉" };

describe("PAOMA-4c 叙事先行", () => {
  for (const [label, narr] of [["AI 失败", fail], ["AI 空输出", empty]]) {
    it(`下料 ${label}：毒药、时辰、旗、马况全不变`, async () => {
      prep();
      const before = gameStore.getState();
      await narrateFestivalBeat({ kind: "dope", payload: dope, narrateOverride: narr, roomName: "后山平台" });
      const after = gameStore.getState();
      expect(after.inv).toEqual(before.inv);
      expect(after.time).toBe(before.time);
      expect(after.flags).toEqual([]);
      expect(after.varTree).toEqual(before.varTree);
    });

    it(`坐庄 ${label}：银两、旗、庄账全不变`, async () => {
      prep({ time: at(13), innerRoomName: "跑马场", inv: [] });
      const before = gameStore.getState();
      await narrateFestivalBeat({ kind: "bank", payload: { contestId: "shuaijiao" }, narrateOverride: narr, roomName: "后山平台" });
      const after = gameStore.getState();
      expect(after.char.money).toBe(500);
      expect(after.flags).toEqual([]);
      expect(after.varTree).toEqual(before.varTree);
    });
  }

  it("AI 成功：下料扣 1 件耗 1 时辰；坐庄落庄账", async () => {
    prep();
    await narrateFestivalBeat({ kind: "dope", payload: dope, narrateOverride: ok, roomName: "后山平台" });
    expect(gameStore.getState().inv).toEqual([]);
    expect(gameStore.getState().time).toBe(at(8));
    prep({ time: at(13), innerRoomName: "跑马场", inv: [] });
    await narrateFestivalBeat({ kind: "bank", payload: { contestId: "shuaijiao" }, narrateOverride: ok, roomName: "后山平台" });
    const rec = readPaomaBook(gameStore.getState().varTree)[1].banks.shuaijiao;
    expect(gameStore.getState().char.money).toBe(500 + rec.house);
  });
});
