// COOK-9a 食业网走叙事先行：AI 失败/空输出零状态（不扣本金、不移锅、不收徒、不入银两）。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFoodBeat } from "./foodBeat.js";
import { readFoodNetwork } from "../../domain/rules/kitchen/foodNetwork.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const grad = { npcId: "resident_laosun", name: "老孙", 厨艺: 70, 掌柜: 60, 胆气: 30, trainedDay: null, copied: [] };
const prep = () => gameStore.setState({
  time: 10 * 24 + 8, room: { name: "鱼定村", npcs: [{ id: "resident_laosun", name: "老孙" }] }, innerRoomName: "老孙饭馆",
  flags: [], questProgress: {}, char: { name: "主角", money: 300, special: {} },
  inv: [{ name: "熊山陶炖罐" }], varTree: { 角色: {}, 世界: { 食业: { apprentices: { resident_laosun: grad }, shops: {} } } },
});
const payload = { managerId: "resident_laosun", pots: ["熊山陶炖罐"], dishes: ["牦牛骨汤", "冷锅鱼", "烤乳扇"], innerRoomName: "老孙饭馆" };

describe("COOK-9a 叙事先行", () => {
  for (const [label, narr] of [["AI 失败", async () => ({ ok: false })], ["AI 空输出", async () => ({ ok: true, text: "  " })]]) {
    it(`盘店 ${label}：银两、背包、食业账、时辰全不变`, async () => {
      prep();
      const before = gameStore.getState();
      await narrateFoodBeat({ kind: "open", payload, narrateOverride: narr, roomName: "鱼定村" });
      const after = gameStore.getState();
      expect(after.char).toEqual(before.char);
      expect(after.inv).toEqual(before.inv);
      expect(after.varTree).toEqual(before.varTree);
      expect(after.time).toBe(before.time);
    });
  }
  it("AI 成功：本金扣、锅入分号", async () => {
    prep();
    await narrateFoodBeat({ kind: "open", payload, narrateOverride: async () => ({ ok: true, text: "老孙接过锅，掂了掂。" }), roomName: "鱼定村" });
    const st = gameStore.getState();
    expect(st.char.money).toBe(0);
    expect(st.inv).toEqual([]);
    expect(readFoodNetwork(st.varTree).shops.yuding.pots).toEqual([{ name: "熊山陶炖罐" }]);
  });
  it("换房丢弃：AI 返回时人已离开，零落账", async () => {
    prep();
    const before = gameStore.getState();
    await narrateFoodBeat({
      kind: "open", payload, roomName: "鱼定村",
      narrateOverride: async () => { gameStore.setState({ innerRoomName: "歇马居" }); return { ok: true, text: "……" }; },
    });
    const after = gameStore.getState();
    expect(after.char).toEqual(before.char);
    expect(after.varTree).toEqual(before.varTree);
  });
});
