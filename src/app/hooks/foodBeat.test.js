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
  it("同伴代厨 AI 失败：银两、料仓、时辰全不变；成功才真扣", async () => {
    const prepDelegate = () => {
      prep();
      const st = gameStore.getState();
      gameStore.setState({
        companionState: { xmz: { unlocked: true, active: true, label: "夏明珠", data: { name: "夏明珠" } } },
        varTree: {
          角色: { 夏明珠: { 好感度: 40 } },
          世界: {
            灶艺: { cooked: 2 },
            食业: { apprentices: st.varTree.世界.食业.apprentices, shops: { yuding: { siteKey: "yuding", managerId: "resident_laosun", pots: [{ name: "熊山陶炖罐" }], dishes: [], lastSettledDay: 10, till: 0, arrears: 0, arrearsDays: 0 } } },
          },
        },
      });
    };
    prepDelegate();
    const before = gameStore.getState();
    await narrateFoodBeat({ kind: "delegate", payload: { budget: 60, innerRoomName: "老孙饭馆" }, narrateOverride: async () => ({ ok: false }), roomName: "鱼定村" });
    let after = gameStore.getState();
    expect(after.char).toEqual(before.char);
    expect(after.varTree).toEqual(before.varTree);
    expect(after.time).toBe(before.time);
    await narrateFoodBeat({ kind: "delegate", payload: { budget: 60, innerRoomName: "老孙饭馆" }, narrateOverride: async () => ({ ok: true, text: "夏明珠收下银子，挽起袖子。" }), roomName: "鱼定村" });
    after = gameStore.getState();
    expect(after.char.money).toBe(before.char.money - 60);
    expect(readFoodNetwork(after.varTree).pantry).toBe(60);
  });
});
