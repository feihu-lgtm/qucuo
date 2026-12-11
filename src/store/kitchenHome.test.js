import { describe, it, expect } from "vitest";
import { kitchenSeatsFor, kitchenEnterResult, kitchenExitResult } from "./kitchenView.js";
import { inviteePronoun } from "../features/npc/inviteCompanion.js";
import { questFlagIsBehind } from "../domain/rules/effects/materializeFacts.js";
import { memoryLedgerResult } from "../domain/rules/memory/memoryLedger.js";
import { companionCarryOf } from "../features/npc/exchange.js";

const home = (patch = {}) => ({
  time: 24 + 10,
  room: { name: "鱼定村", npcs: [
    { name: "鱼定大娘", gender: "女", innerRoom: "大娘家" },
    { name: "大公鸡", gender: "雄", beast: true, innerRoom: "村口" },
  ] },
  innerRoomName: "灶房",
  companionState: {},
  varTree: { 世界: { 已认识人物: ["鱼定大娘"], 驻灶: { venueId: "kitchen_xibian" } }, 角色: { 鱼定大娘: { 好感度: 10 } } },
  ...patch,
});

describe("自家灶：没人来吃饭的修复", () => {
  it("炊烟引来认识的街坊，禽兽不来", () => {
    const seats = kitchenSeatsFor(home(), { venueId: "kitchen_xibian" });
    expect(seats).toContain("鱼定大娘");
    expect(seats).not.toContain("大公鸡");
  });
  it("别人的灶不引客", () => {
    expect(kitchenSeatsFor(home(), { venueId: "kitchen_laosun" })).toEqual([]);
  });
  it("开灶那一行分开写谁落座、谁循着炊烟来", () => {
    const res = kitchenEnterResult(home(), { venueId: "kitchen_xibian" });
    expect(res.logs[0].text).toContain("循着香味过来");
  });
  it("一个熟人都没有时，提示去黄历点将", () => {
    const res = kitchenEnterResult(home({ room: { name: "鱼定村", npcs: [] } }), { venueId: "kitchen_xibian" });
    expect(res.logs[0].text).toContain("黄历点将");
  });
  it("自家灶出灶不提掌柜", () => {
    const state = home({ varTree: { 世界: { 驻灶: { venueId: "kitchen_xibian", active: true, atStove: true, queue: [] } } } });
    const res = kitchenExitResult(state);
    if (res) expect(res.logs[0].text).not.toContain("掌柜");
  });
});

describe("散修几条", () => {
  it("邀同行按人兽性别用代词", () => {
    expect(inviteePronoun({ beast: true })).toBe("它");
    expect(inviteePronoun({ gender: "女" })).toBe("她");
    expect(inviteePronoun({ gender: "男" })).toBe("他");
  });
  it("随从只写了人设 carry 的，交易按 carry 起底", () => {
    expect(companionCarryOf({ carry: [{ name: "桂花糖粒" }] })).toEqual([{ name: "桂花糖粒" }]);
    expect(companionCarryOf({ carriedItems: [], carry: [{ name: "x" }] })).toEqual([]);
  });
  it("已走过那一段的旗不算推进", () => {
    const quest = { stages: [{ completionFlag: "a" }, { choices: [{ flag: "b" }] }, { completionFlag: "c" }] };
    expect(questFlagIsBehind(quest, { status: "active", currentStageIndex: 2 }, "b")).toBe(true);
    expect(questFlagIsBehind(quest, { status: "active", currentStageIndex: 2 }, "c")).toBe(false);
    expect(questFlagIsBehind(quest, { status: "completed", currentStageIndex: 3 }, "c")).toBe(true);
  });
  it("同一句传闻的几条事实并成一行，同一人只列一次", () => {
    const fact = (who) => ({ 摘要: "苏唐·同办溪边借灶", 知晓者: { [who]: { 途径: "传闻" } } });
    const res = memoryLedgerResult({ beforeTree: {}, afterTree: { 世界: { 知识领域: { 事实: { f1: fact("珍珠"), f2: fact("珍珠"), f3: fact("元朵朵") } } } } });
    expect(res.logs).toHaveLength(1);
    expect(res.logs[0].text).toContain("珍珠、元朵朵知道了");
  });
});
