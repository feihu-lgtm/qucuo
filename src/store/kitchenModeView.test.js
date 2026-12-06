// 切片 1·驻灶营业视图：给定 state 即可算一帧；未开灶/无苏唐时安全兜底；预估分与呈菜结算同源。
import { describe, expect, it } from "vitest";
import { SERVE_PAY, kitchenModeView, previewServeScore, tickLabel } from "./kitchenView.js";
import { cookLedgerOf, cookScore, scoreTier } from "../domain/rules/economy/cookArt.js";
import { COOKWARE_BY_ID } from "../domain/rules/economy/cooking.js";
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

  it("苏唐入队：下一道小吃按轮转、今日出过即锁、心情与全包按账读", () => {
    const companionState = { suTang: { unlocked: true, data: {}, snackRotation: 0, busySnackDay: null, mood: "吃醋", brewing: 12 } };
    const state = base({ companionState, varTree: { 角色: { 苏唐: { 好感度: 63 } } } });
    const v = kitchenModeView(state);
    expect(v.suTang).toMatchObject({ available: true, snackBlocked: null, snackDoneToday: false, mood: "吃醋", fullService: true, brewing: 12, favor: 63 });
    expect(v.suTang.nextSnack.name).toBe(SU_TANG_SNACKS[1].name);
    const day = Math.floor(state.time / 24);
    const done = kitchenModeView({ ...state, companionState: { suTang: { ...companionState.suTang, busySnackDay: day } } });
    expect(done.suTang).toMatchObject({ snackDoneToday: true, snackBlocked: "already_today" });
  });
});

describe("previewServeScore 与呈菜结算同源", () => {
  it("同输入下等于 cookScore，收银按评分档", () => {
    const state = base();
    const p = previewServeScore(state, { techniqueId: "炖", cookwareId: "jiutieguo", materials: [] });
    const expected = cookScore({ special: {}, ledger: cookLedgerOf(state), techniqueId: "炖", cookware: COOKWARE_BY_ID.jiutieguo, items: [], flavorId: null, day: 3 });
    expect(p.total).toBe(expected.total);
    expect(p.tier).toBe(scoreTier(expected.total).label);
    expect(p.pay).toBe(SERVE_PAY[p.tier]);
  });
  it("锅开不了这门火时给出原因；未知技法返回 null", () => {
    expect(previewServeScore(base(), { techniqueId: "蒸", cookwareId: "jiutieguo" }).blocked).toContain("开不了");
    expect(previewServeScore(base(), { techniqueId: "不存在" })).toBeNull();
  });
});

import { cookMeal } from "../features/buildings/venue.js";
import { kitchenAway, kitchenEnterResult, kitchenServeResult, presentGuestsOf } from "./kitchenView.js";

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
  it("离场时上菜：自动收灶、不扣料不收银、不记菜账；回到原处才走呈菜结算", () => {
    const s = opened();
    const away = { ...s, innerRoomName: "河滩", inv: ["牦牛腱子肉", "贡措海盐"] };
    const result = kitchenServeResult(away, { guestName: "老孙", dish: { name: "牦牛骨汤", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖" }, cookwareId: "jiutieguo" });
    expect(Object.keys(result.changes)).toEqual(["varTree"]);
    const vt = applyVt(result, away.varTree);
    expect(vt.世界.驻灶.active).toBe(false);
    expect(vt.世界.灶艺).toBeUndefined();
    expect(result.logs[0].text).toContain("驻灶自动收灶");
    const here = kitchenServeResult({ ...s, inv: ["牦牛腱子肉", "贡措海盐"] }, { guestName: "老孙", dish: { name: "牦牛骨汤", materials: ["牦牛腱子肉", "贡措海盐"], techniqueId: "炖" }, cookwareId: "jiutieguo" });
    expect(here.served).toMatchObject({ guest: "老孙" });
  });
});

describe("预估分与上菜结算同一口径（Review 修：菜谱/包浆/味型）", () => {
  const settle = (state, sel) => cookMeal(state, { ...sel, dish: { name: "试菜" } }).cook.score;
  const cases = [
    ["命中菜谱", base({ inv: ["牦牛腱子肉", "贡措海盐"] }), { techniqueId: "炖", cookwareId: "jiutieguo", materials: ["牦牛腱子肉", "贡措海盐"] }],
    ["锅具包浆", base({ inv: ["牦牛腱子肉"], varTree: { 世界: { 灶艺: { patina: { 溪边旧铁锅: { level: 2, fouled: false, streak: 6 } } } } } }), { techniqueId: "炖", cookwareId: "jiutieguo", materials: ["牦牛腱子肉"] }],
    ["非法味型（缺花椒的麻辣）", base({ inv: ["牦牛腱子肉"] }), { techniqueId: "炖", cookwareId: "jiutieguo", flavorId: "mala", materials: ["牦牛腱子肉"] }],
    ["有效味型（带海盐的鲜香）", base({ inv: ["牦牛腱子肉", "贡措海盐"] }), { techniqueId: "炖", cookwareId: "jiutieguo", flavorId: "xianxiang", materials: ["牦牛腱子肉", "贡措海盐"] }],
  ];
  it.each(cases)("%s：预估分 = cookMeal 实际评分", (_label, state, sel) => {
    expect(previewServeScore(state, sel).total).toBe(settle(state, sel));
  });
  it("命中菜谱、包浆加成、味型作废都在预估里说清", () => {
    expect(previewServeScore(cases[0][1], cases[0][2]).recipe).toBe("牦牛骨汤");
    expect(previewServeScore(cases[1][1], cases[1][2]).patinaBonus).toBeGreaterThan(0);
    expect(previewServeScore(cases[2][1], cases[2][2])).toMatchObject({ flavorDropped: true, flavorId: null });
    expect(previewServeScore(cases[3][1], cases[3][2])).toMatchObject({ flavorDropped: false, flavorId: "xianxiang" });
  });
});
