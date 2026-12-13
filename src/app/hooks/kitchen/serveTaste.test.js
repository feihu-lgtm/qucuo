// 驻灶上菜对照西蜀豆花庄：口味按客人本人档案推、好感合口/馋料各 +1、上完写品尝戏。
import { describe, expect, it, vi } from "vitest";
import { diningProfileOf, serveFavorOf, serveBandOf, STOVE_SERVE_DESTINATION } from "../../../domain/rules/kitchen/serveRules.js";
import { parseTasteScene, tasteSceneMessages, verdictOfBand } from "../../../domain/rules/kitchen/tasteScene.js";
import { tasteSceneInBackground, withTasteSceneSlot } from "./useServeLineHandlers.js";

describe("口味档案按本人推（不再只拿名字）", () => {
  it("史燕 likes 偏爱甜口、点名酥油糌粑：推出甜味型，菜里有酥油就算馋的料", () => {
    const p = diningProfileOf({}, "史燕", { materials: ["酥油", "雅江嫩豆腐"] });
    expect(p.flavors).toContain("tian");
    expect(p.cravings).toEqual(["酥油"]);
  });
  it("料名剥产地前缀再比，不凭空猜", () => {
    expect(diningProfileOf({}, "史燕", { materials: ["狼曲冷水鱼"] }).cravings).toEqual([]);
  });
});

describe("好感（西蜀 affDeltaFor）", () => {
  const band = serveBandOf(33);
  it("劣品不合口不加；合口 +1、馋料再 +1", () => {
    expect(serveFavorOf(band, { flavors: [], cravings: [] }, { flavorId: "xianxiang", materials: [] })).toBe(0);
    expect(serveFavorOf(band, { flavors: ["tian"], cravings: ["酥油"] }, { flavorId: "tian", materials: ["酥油"] })).toBe(2);
  });
  it("结算里落的好感与账行一致", () => {
    const state = {
      time: 10, char: { money: 0 }, inv: [], room: { name: "鱼定村", npcs: [] },
      varTree: { 世界: { 驻灶: { atStove: true, queue: ["史燕"], dishStore: [{ seq: 1, name: "酥油甜糕", base: 33, flavorId: "tian", techniqueId: "蒸", materials: ["酥油"], portions: 1 }] } } },
    };
    const res = STOVE_SERVE_DESTINATION.settle(state, [{ seq: 1, guest: "史燕" }]);
    expect(res.served[0].favor).toBeGreaterThanOrEqual(2);
    expect(res.logs[0].text).toContain(`好感 +${res.served[0].favor}`);
    const tree = res.changes.varTree(state.varTree);
    expect(tree.角色.史燕.好感度).toBeGreaterThan(0);
  });
});

describe("品尝戏", () => {
  const served = [{ guest: "史燕", dish: "野葱冷水鱼炖豆腐", band: "劣品", score: 33, hits: [], violations: [], by: "玩家" }];
  it("按档写观感，不报分数", () => {
    const { user, sys } = tasteSceneMessages(served, { place: "鱼定村·灶房" });
    expect(user).toContain("不太满意");
    expect(user).not.toContain("33");
    expect(sys).toContain("不越档夸");
    expect(verdictOfBand("仙品")).toBe("赞不绝口");
  });
  it("最后一行账打回填 key，品尝戏插在账行下面；没配 AI 只留账行", async () => {
    const { settled, key } = withTasteSceneSlot({ logs: [{ t: "stat", text: "  账" }], served });
    expect(settled.logs.at(-1).fillKey).toBe(key);
    let log = [...settled.logs];
    const setLog = (fn) => { log = fn(log); };
    await tasteSceneInBackground(key, served, { getState: () => ({ room: { name: "鱼定村" } }), canAsk: () => true, setLog, ask: vi.fn(async () => "史燕夹了一筷，眉头微皱。\n\n「差点意思。」") });
    expect(log.at(-1).text).toContain("史燕夹了一筷");
    const ask = vi.fn();
    expect(await tasteSceneInBackground(key, served, { canAsk: () => false, setLog, ask, getState: () => ({}) })).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });
  it("回包不像中文正文就丢", () => {
    expect(parseTasteScene("note: background")).toBeNull();
    expect(parseTasteScene("她放下筷子。\n\n「还行。」")).toEqual(["她放下筷子。\n\n「还行。」"]);
  });
});
