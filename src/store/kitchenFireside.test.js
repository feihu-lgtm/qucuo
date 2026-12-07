// COOK-7B 点将明日 + 围炉夜话闭环行为回归。
import { describe, expect, it } from "vitest";
import { getResidentNpcByName } from "../domain/data/npc/residentNpcs.js";
import { COOKWARE } from "../domain/rules/economy/cooking.js";
import { draftableNames, kitchenDraftResult, kitchenEnterResult, kitchenServeResult, probeFireside, settleFireside } from "./kitchenView.js";

const D = 20;
const laosun = getResidentNpcByName("老孙");
const xiaoling = getResidentNpcByName("钱小菱");
const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const base = (over = {}) => ({
  time: D * 24 + 10, room: { name: "鱼定村", npcs: [laosun, xiaoling] }, innerRoomName: "老孙饭馆",
  flags: [], inv: [], companionState: {}, char: { money: 0 },
  varTree: { 角色: {}, 世界: { 已认识人物: ["老孙", "钱小菱", "鱼定大娘", "苏唐"] } }, ...over,
});

describe("点将明日", () => {
  it("只收已相识、在册、在世、未入队，≤3 位", () => {
    const st = base({
      companionState: { suTang: { unlocked: true, data: {} } },
      varTree: { 角色: {}, 世界: { 已认识人物: ["老孙", "钱小菱", "鱼定大娘", "苏唐", "才旦", "泽仁"], 生死: { 泽仁: { status: "dead" } } } },
    });
    const { accepted, rejected } = draftableNames(st, ["老孙", "周铭章", "苏唐", "泽仁", "查无此人", "钱小菱", "鱼定大娘", "才旦", "老孙"]);
    expect(accepted).toEqual(["老孙", "钱小菱", "鱼定大娘"]);
    expect(Object.fromEntries(rejected.map((r) => [r.name, r.why]))).toEqual({
      周铭章: "还不相识", 苏唐: "已不在或正同行", 泽仁: "已不在或正同行", 查无此人: "名册里没有这个人", 才旦: "点将至多3位",
    });
  });
  it("一位也点不成时零状态", () => {
    expect(kitchenDraftResult(base(), ["周铭章", "查无此人"]).changes).toEqual({});
  });
  it("次日开灶：点将之人优先落座（哪怕此刻不在屋里），余位按日种子补；落座后名单清空", () => {
    const today = apply(base(), kitchenDraftResult(base(), ["鱼定大娘"]));
    expect(today.varTree.世界.驻灶).toMatchObject({ draft: ["鱼定大娘"], draftDay: D });
    const sameDay = apply(today, kitchenEnterResult(today, { venueId: "老孙饭馆" }));
    expect(sameDay.varTree.世界.驻灶.seats).not.toContain("鱼定大娘");
    expect(sameDay.varTree.世界.驻灶.draft).toEqual(["鱼定大娘"]);
    const tomorrow = { ...today, time: (D + 1) * 24 + 10 };
    const seated = apply(tomorrow, kitchenEnterResult(tomorrow, { venueId: "老孙饭馆" })).varTree.世界.驻灶;
    expect(seated.seats[0]).toBe("鱼定大娘");
    expect(seated.seats.slice(1).sort()).toEqual(["老孙", "钱小菱"].sort());
    expect(seated).toMatchObject({ draft: [], draftDay: null });
    const later = { ...today, time: (D + 2) * 24 + 10 };
    expect(apply(later, kitchenEnterResult(later, { venueId: "老孙饭馆" })).varTree.世界.驻灶.seats).not.toContain("鱼定大娘");
  });
});

describe("围炉夜话", () => {
  const dishes = [1, 2, 3].map((seq) => ({ seq, name: `菜${seq}`, district: "鱼定村", inner: "老孙饭馆", time: D * 24 + 12, score: 75, techniqueId: "炒", materials: ["鱼定村野葱"] }));
  const night = (over = {}) => base({
    time: D * 24 + 20,
    inv: [{ name: "天都桂花酿" }],
    varTree: { 角色: {}, 世界: {
      已认识人物: ["老孙", "钱小菱"],
      驻灶: { active: false, district: "鱼定村", innerRoom: "老孙饭馆", servedDay: D, servedToday: 2 },
      灶艺: { dishes, dishSeq: 3 },
    } },
    ...over,
  });
  const opts = { guests: ["老孙"], dayKey: "2026-12-07" };

  it("打烊、在场熟人、菜合口、好酒齐备才出事实包；只含锅具下落与今日黑市秘货两类", () => {
    const p = probeFireside(night(), opts);
    expect(p.pass).toBe(true);
    expect(p.clues.map((c) => c.type).sort()).toEqual(["锅具下落", "黑市秘货"]);
    for (const c of p.clues) expect(Object.keys(c).every((k) => ["id", "type", "name", "quality", "place", "how", "price", "when"].includes(k))).toBe(true);
  });
  it("事实包只含未持有：背包已有/已得旗/已透露的锅与秘货不出", () => {
    const first = probeFireside(night(), opts).clues;
    const pot = COOKWARE.find((c) => `cookware:${c.id}` === first[0].id);
    const bm = first.find((c) => c.type === "黑市秘货");
    const again = probeFireside(night({ inv: [{ name: "天都桂花酿" }, { name: pot.name }, { name: bm.name }] }), opts).clues;
    expect(again.some((c) => c.name === pot.name || c.name === bm.name)).toBe(false);
    const flagged = probeFireside(night({ flags: [`cookware_found_${pot.id}`] }), opts).clues;
    expect(flagged.some((c) => c.name === pot.name)).toBe(false);
  });
  it("不出正文：落账日志只记开酒，线索只在给 AI 的事实里；扣一壶酒、记已透露", () => {
    const st = night();
    const out = settleFireside(st, opts);
    const text = out.logs.map((l) => l.text).join("");
    for (const c of out.clues) {
      expect(text).not.toContain(c.name);
      expect(out.facts).toContain(c.name);
    }
    const after = apply(st, out);
    expect(after.inv).toEqual([]);
    expect(after.varTree.世界.围炉夜话).toMatchObject({ day: D, told: out.clues.map((c) => c.id) });
    expect(probeFireside(after, opts).pass).toBe(false); // 一夜一次
  });
  it("拒绝零状态：未打烊 / 酒不够醇 / 无酒 / 不熟 / 犯忌 / 不在灶房", () => {
    const cases = [
      night({ time: D * 24 + 15 }),
      night({ inv: [{ name: "青稞酒" }] }),
      night({ inv: [{ name: "醪糟" }] }),
      { ...night(), varTree: { ...night().varTree, 世界: { ...night().varTree.世界, 已认识人物: [] } } },
      { ...night(), varTree: { ...night().varTree, 世界: { ...night().varTree.世界, 灶艺: { dishes: dishes.map((d) => ({ ...d, materials: ["牦牛腱子肉"] })), dishSeq: 3 } } }, room: { name: "鱼定村", npcs: [{ ...laosun, likes: "吃素斋" }] } },
      night({ innerRoomName: null }),
    ];
    for (const st of cases) expect(settleFireside(st, opts).changes).toEqual({});
  });
});

describe("驻灶过夜不出灶", () => {
  it("次日首次呈菜先按当日点将重新落座、这一席不上；点将清空", () => {
    const today = apply(base(), kitchenDraftResult(base(), ["鱼定大娘"]));
    const open = apply(today, kitchenEnterResult(today, { venueId: "老孙饭馆" }));
    expect(open.varTree.世界.驻灶).toMatchObject({ active: true, seatedDay: D });
    const next = { ...open, time: (D + 1) * 24 + 10 };
    const out = kitchenServeResult(next, { guestName: "老孙", dish: { name: "x", materials: [], techniqueId: "炒" } });
    expect(out.feature).toBe("kitchen.enter");
    const st = apply(next, out).varTree.世界.驻灶;
    expect(st.seats[0]).toBe("鱼定大娘");
    expect(st).toMatchObject({ seatedDay: D + 1, draft: [], draftDay: null, active: true });
    expect(kitchenServeResult({ ...next, varTree: apply(next, out).varTree }, { guestName: "查无此人" }).feature).not.toBe("kitchen.enter");
  });
});
