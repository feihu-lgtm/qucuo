// 切片 1·驻灶营业视图：给定 state 即可算一帧；未开灶/无苏唐时安全兜底；在座客读契约 queue。
import { describe, expect, it } from "vitest";
import { kitchenModeView, tickLabel } from "./kitchenView.js";
import { SU_TANG_SNACKS } from "../domain/rules/companion/suTangKitchen.js";

const DAY = 24 * 3;
const base = (patch = {}) => ({ time: DAY + 11, inv: [], char: { special: {}, hp: [100, 100], money: 0 }, skills: [], flags: [], companionState: {}, varTree: {}, ...patch });

describe("kitchenModeView", () => {
  it("未开灶：active=false、无客、菜库与锅照常列出，苏唐未入队为 null", () => {
    const v = kitchenModeView(base());
    expect(v.active).toBe(false);
    expect(v.guests).toEqual([]);
    expect(v.cookware.map((c) => c.name)).toContain("溪边旧铁锅");
    expect(v.menu.length).toBeGreaterThan(0);
    expect(v.menu.length).toBeLessThanOrEqual(8);
    expect(v.suTang).toBeNull();
    expect(v.clock).toMatchObject({ openLabel: "辰正", closeLabel: "酉正", label: "巳正" });
    expect(v.open).toBe(true);
  });

  it("开灶：在座真客人带好感与稳定的 ⟦心愿⟧，点将明日标记，缺料逐道列出", () => {
    const state = base({ varTree: { 世界: { 驻灶: { active: true, venueId: "溪边小屋", seats: ["老孙", "拉姆"], draft: ["拉姆"] } }, 角色: { 老孙: { 好感度: 76 } } } });
    const v = kitchenModeView(state, { presentNpcs: [{ name: "老孙", brief: "饭馆掌柜" }, { name: "拉姆" }] });
    expect(v.active).toBe(true);
    expect(v.guests.map((g) => [g.name, g.favor, g.drafted])).toEqual([["老孙", 76, false], ["拉姆", null, true]]);
    expect(v.guests[0].brief).toBe("饭馆掌柜");
    expect(v.guests[0].wish).toBe(kitchenModeView(state, { presentNpcs: [{ name: "老孙", brief: "饭馆掌柜" }] }).guests[0].wish);
    expect(v.menu.every((d) => Array.isArray(d.missing))).toBe(true);
    expect(v.menu[0].missing).toEqual(v.menu[0].materials);
  });

  it("时辰窗：辰正（tick 9）开、酉正（tick 19）收", () => {
    expect(kitchenModeView(base({ time: DAY + 8 })).open).toBe(false);
    expect(kitchenModeView(base({ time: DAY + 9 })).open).toBe(true);
    expect(kitchenModeView(base({ time: DAY + 19 })).open).toBe(false);
    expect([9, 19, 0].map(tickLabel)).toEqual(["辰正", "酉正", "子初"]);
  });

  it("苏唐入队：小吃库与心情/全包/酿酒按账读，留守时副厨锁止", () => {
    const companionState = { suTang: { unlocked: true, data: {}, mood: "吃醋", brewing: 12 } };
    const state = base({ companionState, varTree: { 角色: { 苏唐: { 好感度: 63 } }, 世界: { 驻灶: { snackStore: { 冰粉: 3 } } } } });
    const v = kitchenModeView(state);
    expect(v.suTang).toMatchObject({ available: true, snackBlocked: null, snackStore: { 冰粉: 3 }, mood: "吃醋", fullService: true, brewing: 12, favor: 63 });
    expect(v.suTang.nextSnack.name).toBe(SU_TANG_SNACKS[0].name);
    const away = kitchenModeView({ ...state, companionState: { suTang: { ...companionState.suTang, stationed: { roomName: "村口" } } } });
    expect(away.suTang).toMatchObject({ available: false, snackBlocked: "unavailable" });
  });
});

import { kitchenAway, kitchenEnterResult, presentGuestsOf } from "./kitchenView.js";

const applyVt = (result, vt) => result.changes.varTree(vt);

describe("开灶落座只请当前内室真在场的客人（Review 修）", () => {
  const room = { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }, { name: "拉姆", pursuitInnerRoom: "河滩" }] };
  it("视图与开灶同口径：只取当前内室可见的人", () => {
    expect(presentGuestsOf({ room, innerRoomName: "老孙饭馆" }).map((n) => n.name)).toEqual(["老孙"]);
  });
  it("空灶：内室里没人时照样开灶、零客落座，并绑进据点与内室", () => {
    const state = base({ room, innerRoomName: "灶房" });
    const result = kitchenEnterResult(state, { venueId: "灶房" });
    const vt = applyVt(result, {});
    expect(vt.世界.驻灶).toMatchObject({ active: true, venueId: "灶房", seats: [], district: "鱼定村", innerRoom: "灶房" });
    expect(result.logs[0].text).toContain("还没有客人");
    const v = kitchenModeView({ ...state, varTree: vt });
    expect(v.guests).toEqual([]);
  });
});

describe("离开灶房后不得对旧客席上菜（Review 修）", () => {
  const room = { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }] };
  const opened = () => {
    const s = base({ room, innerRoomName: "老孙饭馆", time: DAY + 11 });
    return { ...s, varTree: applyVt(kitchenEnterResult(s, { venueId: "老孙饭馆" }), {}) };
  };
  it("换内室或跨区即判离场，视图挂起", () => {
    const s = opened();
    expect(kitchenAway(s)).toBe(false);
    expect(kitchenAway({ ...s, innerRoomName: "河滩" })).toBe(true);
    expect(kitchenAway({ ...s, room: { name: "雅江", npcs: [] } })).toBe(true);
    expect(kitchenModeView({ ...s, innerRoomName: "河滩" }).away).toBe(true);
  });
});

describe("在座客读契约 queue（起灶统一 W4-1）", () => {
  it("野炊火边来客只记在 queue，视图照样列出；旧档 seats 由 readStove 兜底读作 queue", () => {
    const camp = base({ varTree: { 世界: { 驻灶: { atStove: true, service: "closed", queue: ["过路人"], scene: { kind: "camp" } } } } });
    expect(kitchenModeView(camp, { presentNpcs: [] }).guests.map((g) => g.name)).toEqual(["过路人"]);
    const legacy = base({ varTree: { 世界: { 驻灶: { active: true, seats: ["老孙"] } } } });
    expect(kitchenModeView(legacy, { presentNpcs: [] }).guests.map((g) => g.name)).toEqual(["老孙"]);
  });
  it("开灶落座同时写进 queue；野炊这一摊没收时不在别处另开灶", () => {
    const room = { name: "鱼定村", npcs: [{ name: "老孙", pursuitInnerRoom: "老孙饭馆" }] };
    const s = base({ room, innerRoomName: "老孙饭馆" });
    const vt = applyVt(kitchenEnterResult(s, { venueId: "老孙饭馆" }), {});
    expect(vt.世界.驻灶).toMatchObject({ seats: ["老孙"], queue: ["老孙"], atStove: true, service: "open" });
    const camping = { ...s, varTree: { 世界: { 驻灶: { atStove: true, service: "closed", queue: [], scene: { kind: "camp", district: "大草甸" } } } } };
    expect(kitchenEnterResult(camping, { venueId: "老孙饭馆" })).toBeNull();
  });
});
