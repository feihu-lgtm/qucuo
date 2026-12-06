// PAOMA-4d 放假风声走叙事先行：AI 失败/空输出零状态（不耗时辰、不置旗、不改盘口与好感侠名）。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFestivalBeat } from "./festivalBeat.js";
import { rumorsOf } from "../../features/festival/logic.js";
import { oddsTable } from "../../domain/rules/festival/paomaBook.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const at = (hour) => 29 * 24 + hour;
const target = oddsTable("shuaijiao", 1, {})[0].npcId;
const prep = () => gameStore.setState({
  time: at(7), room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场", flags: [], questProgress: {},
  char: { name: "主角", money: 100, special: {} }, inv: [], varTree: { 角色: {}, 世界: { 人生: { 名号: { 侠名: 200 } } } },
});
const payload = { contestId: "shuaijiao", npcId: target };

describe("PAOMA-4d 叙事先行", () => {
  for (const [label, narr] of [["AI 失败", async () => ({ ok: false })], ["AI 空输出", async () => ({ ok: true, text: "" })]]) {
    it(`放风声 ${label}：时辰、旗、盘口、好感侠名全不变`, async () => {
      prep();
      const before = gameStore.getState();
      await narrateFestivalBeat({ kind: "rumor", payload, narrateOverride: narr, roomName: "后山平台" });
      const after = gameStore.getState();
      expect(after.time).toBe(before.time);
      expect(after.flags).toEqual([]);
      expect(after.varTree).toEqual(before.varTree);
      expect(after.char).toEqual(before.char);
    });
  }

  it("AI 成功：耗 1 时辰并落旗（得手写 rumors / 识破落侠名，二者择一）", async () => {
    prep();
    await narrateFestivalBeat({ kind: "rumor", payload, narrateOverride: async () => ({ ok: true, text: "场边的闲话越传越真。" }), roomName: "后山平台" });
    const st = gameStore.getState();
    expect(st.time).toBe(at(8));
    expect(st.flags).toHaveLength(1);
    const wrote = rumorsOf(st.varTree, 1, "shuaijiao").includes(target);
    expect(wrote || st.varTree.世界.人生.名号.侠名 < 200).toBe(true);
  });
});
