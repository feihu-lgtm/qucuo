// COOK-7B 请厨差事 / 围炉夜话走 food.beat 叙事先行：AI 失败、空输出、stale、换房一律零状态
// （不扣菜不扣酒不结账不记线索）；AI 成功才落账。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { getResidentNpcByName } from "../../domain/data/npc/residentNpcs.js";
import { narrateFoodBeat } from "./foodBeat.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const D = 14;
const tusiId = `tusi_w${Math.floor(D / 7)}`;
const dish = (seq, over = {}) => ({ seq, name: `菜${seq}`, district: "鱼定土司", inner: null, time: D * 24 + 9, score: 75, techniqueId: "炒", materials: ["鱼定村野葱"], ...over });
const snap = () => {
  const s = gameStore.getState();
  return JSON.parse(JSON.stringify({ char: s.char, inv: s.inv, varTree: s.varTree, time: s.time, flags: s.flags }));
};
const prepErrand = (stage) => {
  const errand = stage === "take" ? undefined : {
    active: { id: tusiId, key: "tusi", week: Math.floor(D / 7), takenDay: D, mark: 0, delivered: stage === "report" ? { day: D, avg: 75, offendedNames: [], dishes: ["菜1", "菜2", "菜3"], wine: "青稞酒", delegate: false } : null },
    done: {},
  };
  gameStore.setState({
    time: D * 24 + 10, room: { name: "鱼定土司", npcs: [getResidentNpcByName("桑杰朵杰")] }, innerRoomName: null,
    flags: [], questProgress: {}, companionState: {}, char: { name: "主角", money: 100, special: {} },
    inv: [{ name: "青稞酒" }],
    varTree: { 角色: {}, 世界: { 势力声誉: {}, 灶艺: { dishes: [1, 2, 3].map((i) => dish(i)), dishSeq: 3 }, ...(errand ? { 请厨差事: errand } : {}) } },
  });
};
const payloadOf = { take: { errandId: tusiId }, deliver: {}, report: {} };
const kindOf = { take: "errandTake", deliver: "errandDeliver", report: "errandReport" };
const FAILS = [
  ["AI 失败", { narrateOverride: async () => ({ ok: false }) }],
  ["AI 空输出", { narrateOverride: async () => ({ ok: true, text: " " }) }],
  ["stale", { narrateOverride: async () => ({ ok: true, text: "好。" }), isStale: () => true }],
  ["换房", { narrateOverride: async () => { gameStore.setState({ room: { name: "鱼定村", npcs: [] } }); return { ok: true, text: "好。" }; } }],
];

describe("请厨差事叙事先行", () => {
  for (const stage of ["take", "deliver", "report"]) {
    for (const [label, opts] of FAILS) {
      it(`${stage} ${label}：零状态`, async () => {
        prepErrand(stage);
        const before = snap();
        await narrateFoodBeat({ kind: kindOf[stage], payload: payloadOf[stage], roomName: "鱼定土司", ...opts });
        const after = snap();
        if (label === "换房") delete after.room;
        expect(after).toEqual(before);
      });
    }
  }
  it("AI 成功三步走通：接单 → 上席扣酒 → 复命入银两与势力声誉", async () => {
    prepErrand("take");
    const ok = { narrateOverride: async () => ({ ok: true, text: "桑杰朵杰点了点头。" }), roomName: "鱼定土司" };
    await narrateFoodBeat({ kind: "errandTake", payload: { errandId: tusiId }, ...ok });
    const st = gameStore.getState();
    gameStore.setState({ varTree: { ...st.varTree, 世界: { ...st.varTree.世界, 灶艺: { dishes: [4, 5, 6].map((i) => dish(i)), dishSeq: 6 } } } });
    await narrateFoodBeat({ kind: "errandDeliver", payload: {}, ...ok });
    expect(gameStore.getState().inv).toEqual([]);
    await narrateFoodBeat({ kind: "errandReport", payload: {}, ...ok });
    const end = gameStore.getState();
    expect(end.char.money).toBeGreaterThan(100);
    expect(end.varTree.世界.势力声誉.鱼定土司府).toBeGreaterThan(0);
    expect(end.varTree.世界.请厨差事.active).toBeNull();
  });
});

describe("围炉夜话叙事先行", () => {
  const laosun = getResidentNpcByName("老孙");
  const prep = () => gameStore.setState({
    time: 20 * 24 + 20, room: { name: "鱼定村", npcs: [laosun] }, innerRoomName: "老孙饭馆",
    flags: [], questProgress: {}, companionState: {}, char: { name: "主角", money: 0, special: {} },
    inv: [{ name: "天都桂花酿" }],
    varTree: { 角色: {}, 世界: {
      已认识人物: ["老孙"],
      驻灶: { active: false, district: "鱼定村", innerRoom: "老孙饭馆", servedDay: 20, servedToday: 1 },
      灶艺: { dishes: [{ seq: 1, name: "菜", district: "鱼定村", inner: "老孙饭馆", time: 20 * 24 + 12, score: 75, techniqueId: "炒", materials: ["鱼定村野葱"] }], dishSeq: 1 },
    } },
  });
  const payload = { guests: ["老孙"], dayKey: "2026-12-07", innerRoomName: "老孙饭馆" };
  for (const [label, opts] of FAILS) {
    it(`${label}：不扣酒、不记线索、不推时辰`, async () => {
      prep();
      const before = snap();
      await narrateFoodBeat({ kind: "fireside", payload, roomName: "鱼定村", ...opts });
      expect(snap()).toEqual(before);
    });
  }
  it("AI 成功：扣酒、记已透露线索；AI 收到的只是事实包", async () => {
    prep();
    let seen = null;
    await narrateFoodBeat({ kind: "fireside", payload, roomName: "鱼定村", narrateOverride: async (beat) => { seen = beat; return { ok: true, text: "老孙压低嗓子说起一桩旧事。" }; } });
    const st = gameStore.getState();
    expect(st.inv).toEqual([]);
    expect(st.varTree.世界.围炉夜话.told.length).toBeGreaterThan(0);
    expect(seen.scene).toBe("打烊围炉夜话");
    expect(seen.prompt).toMatch(/只能透露以下线索事实/);
  });
});
