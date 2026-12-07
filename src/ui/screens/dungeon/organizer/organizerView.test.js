// 切片 2·组织者后台预演：与后端定后台 / 招商唱账同函数同入参——造价、主家拨银、认购簿、盈亏逐项一致。
import { describe, expect, it } from "vitest";
import { draftConfig, feastDraftFor, organizerTargets, previewOrganizer } from "./organizerView.js";
import { buildWeddingConfig } from "../../../../domain/rules/dungeon/weddingFeast.js";
import { startCeremony } from "../../../../domain/rules/dungeon/ceremony.js";
import { organizerCostOf, validateOrganizerConfig } from "../../../../domain/rules/dungeon/organizerBackend.js";
import { settleOrganizerSetup, settleOrganizerVendors } from "../../../../features/dungeon/feastVariant.js";
import { settlePaomaOrganizerSetup } from "../../../../features/dungeon/paomaOrganizer.js";

const wedding = () => {
  const cfg = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
  return { ...startCeremony(cfg, "wedding_1|seed", { startHour: 24 * 3 + 8 }), cast: { couple: ["阿甲", "阿乙"], guests: ["老孙", "拉姆"], district: "鱼定村" } };
};
const state = (patch = {}) => ({ time: 24 * 3 + 8, room: { name: "鱼定村" }, char: { money: 300, special: {} }, varTree: { 世界: { 盛事: { wedding_1: wedding() } } }, ...patch });
const withVendors = (cfg) => ({ ...cfg, 招商外售: [{ kind: "席位", price: 6 }, { kind: "外围摊位", price: 35 }, { kind: "观礼雅座", price: 15 }] });

describe("起手草稿与场次", () => {
  it("红白喜事草稿八维齐备、校验通过；宾客座次取在册宾客", () => {
    const d = feastDraftFor(state(), "wedding_1");
    expect(validateOrganizerConfig(d)).toEqual([]);
    expect(d.宾客座次).toEqual(["老孙", "拉姆"]);
    expect(organizerTargets(state()).feasts.map((f) => [f.id, f.configured])).toEqual([["wedding_1", false]]);
  });
  it("会首草稿 8+3 维、赛程至少三项", () => {
    const p = previewOrganizer(state({ room: { name: "后山平台" } }), { mode: "paoma", config: draftConfig("paoma") });
    expect(p.errors).toEqual([]);
    expect(p.opening).toEqual(expect.objectContaining({ 人气: expect.any(Number), 秩序: expect.any(Number) }));
  });
});

describe("预演与后端结算逐项一致", () => {
  it("喜事：造价、主家拨银与定后台落账同值；招商唱账的认购簿与预演同一份", () => {
    const s = state();
    const config = withVendors(feastDraftFor(s, "wedding_1"));
    const p = previewOrganizer(s, { mode: "feast", id: "wedding_1", config });
    expect(p.cost).toBe(organizerCostOf(config));
    const setup = settleOrganizerSetup(s, { id: "wedding_1", config });
    const vt = setup.changes.varTree(s.varTree);
    const backend = vt.世界.盛事.wedding_1.后台;
    expect([backend.cost, backend.hostGrant]).toEqual([p.cost, p.hostGrant]);
    const after = { ...s, varTree: vt, time: setup.changes.time, char: setup.changes.char || s.char };
    const vend = settleOrganizerVendors(after, { id: "wedding_1" });
    const ledger = vend.changes.varTree(vt).世界.盛事.wedding_1.招商;
    const p2 = previewOrganizer(after, { mode: "feast", id: "wedding_1", config });
    expect(ledger.buyers).toEqual(p2.buyers);
    expect(ledger.budget).toEqual(p2.budget);
  });
  it("会首：造价、主家拨银、聘金与定后台落账同值", () => {
    const s = state({ room: { name: "后山平台" }, time: 24 * 3 + 8 });
    const config = draftConfig("paoma");
    const p = previewOrganizer(s, { mode: "paoma", config });
    const setup = settlePaomaOrganizerSetup(s, { config });
    expect(setup.changes.varTree).toBeTruthy();
    const backend = setup.changes.varTree(s.varTree).世界.盛事[p.eventId].后台;
    expect([backend.cost, backend.hostGrant, backend.judgeFee]).toEqual([p.cost, p.hostGrant, p.judgeFee]);
  });
});

describe("险兆与校验", () => {
  it("撤空设伏标鸿门宴、压乱归零；报价低于底价校验拦下；腰包不够垫付记不可定", () => {
    const s = state();
    const base = feastDraftFor(s, "wedding_1");
    expect(previewOrganizer(s, { mode: "feast", id: "wedding_1", config: { ...base, 安保: "撤空设伏" } })).toMatchObject({ hongmen: true, suppress: 0 });
    expect(previewOrganizer(s, { mode: "feast", id: "wedding_1", config: { ...base, 招商外售: [{ kind: "冠名", price: 1 }] } }).errors[0]).toContain("冠名报价低于底价");
    expect(previewOrganizer(s, { mode: "feast", id: "wedding_1", config: { ...base, 预算: { 垫付: 999 } } }).affordable).toBe(false);
  });
  it("只算不写", () => {
    const s = state();
    const before = JSON.stringify(s);
    previewOrganizer(s, { mode: "feast", id: "wedding_1", config: withVendors(feastDraftFor(s, "wedding_1")) });
    expect(JSON.stringify(s)).toBe(before);
  });
});
