// 书信赴约互动闭环回归锁：人称、物件事实共用、叠加栏与底栏同源、五种表态的事实与 outcome、
// 言语表态尾标的裁决（来路只认头一回、底价、钱不够纠偏一拍）、对话注入按状态点亮、见面本步已定情节。
import { describe, it, expect } from "vitest";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { itemFactBeat, itemFactLines } from "../../domain/rules/prompt/itemFacts.js";
import {
  applyAgendaTag, buildRendezvousInjectBlock, meetForcedEvent, planAgenda, settleAgenda, waresOffer,
} from "../../domain/rules/letters/rendezvousAgenda.js";
import { selectAgendaChoice, selectAgendaWareOverlay } from "../../store/agendaView.js";
import { parseMainResponse, pullTailTag } from "../../engine/act/parseResponse.js";
import { settleAgendaTag } from "../../engine/act/postCommit/agendaSettle.js";

const base = (overrides = {}) => ({
  time: 100,
  char: { money: 500, special: { 魅力: 5 } },
  inv: [],
  room: { name: "雅江", npcs: [] },
  varTree: { 世界: { 约会: [] }, 角色: {} },
  ...overrides,
});
const agendaOf = (hint) => planAgenda(base(), { npcName: "鱼丽", district: "雅江", hint, seedTime: 100 });
const rdvOf = (agenda, extra = {}) => ({
  id: "rdv_test_1", npcName: "鱼丽", district: "雅江", inner: "熊猫谷",
  arriveAt: 96, leaveAt: 120, sentAt: 90, status: "met", metAt: 100, answer: "accept", agendaStatus: "open", agenda, ...extra,
});
const at = (rdv, extra = {}) => base({
  varTree: { 世界: { 约会: [rdv] }, 角色: {} },
  innerRoomName: "熊猫谷",
  room: { name: "雅江", npcs: [{ name: "鱼丽", carriedItems: [{ name: "松子糖", sellPrice: 1 }] }] },
  ...extra,
});
const run = (fn, prev) => (typeof fn === "function" ? fn(prev) : fn);
const rdvAfter = (res, state) => run(res.changes.varTree, state.varTree).世界.约会[0];

describe("人称：房间赴约副本缺 gender 时回查名册", () => {
  it("裸壳副本拿到「女」，自带 gender 的副本以副本为准", () => {
    expect(findNpcObject(base({ room: { name: "雅江", npcs: [{ name: "鱼丽" }] } }), "鱼丽").gender).toBe("女");
    expect(findNpcObject(base({ room: { name: "雅江", npcs: [{ name: "鱼丽", gender: "女" }] } }), "鱼丽").gender).toBe("女");
  });
});

describe("物件事实行：拾物与赴约共用一份", () => {
  it("真实品阶键出成色，不泄数值、不虚构佩用", () => {
    const lines = itemFactLines(itemFactBeat({ name: "错金银小刀", category: "weapon", quality: "绿", desc: "刀背错着金银丝。" }));
    expect(lines.some((l) => l.startsWith("成色："))).toBe(true);
    expect(lines.join("")).not.toMatch(/\d/);
    expect(lines.join("")).not.toContain("佩用之后长");
    const acc = itemFactLines(itemFactBeat({ name: "老蜜蜡串子", category: "accessory", quality: "白", sixDim: { 魅力: 2 } })).join("\n");
    expect(acc).toContain("佩用之后长：魅力");
    expect(acc).not.toMatch(/\d/);
  });
});

describe("看货：叠加栏与底栏同源、按现价结算", () => {
  it("只在约定处显示叠加，走开就不显示", () => {
    const rdv = rdvOf(agendaOf("wares"));
    expect(selectAgendaWareOverlay(at(rdv), "鱼丽")?.rdvId).toBe(rdv.id);
    expect(selectAgendaWareOverlay(at(rdv, { innerRoomName: "别处" }), "鱼丽")).toBeNull();
    expect(selectAgendaWareOverlay(at(rdv), "别人")).toBeNull();
  });
  it("交易叠加买下：扣现价、带来历、记 outcome、底栏与叠加同灭、给出摊上成交的事实", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const state = at(rdv);
    const price = waresOffer(rdv).price;
    const res = settleAgenda(state, rdv.id, "accept", { via: "trade" });
    expect(run(res.changes.char, state.char).money).toBe(500 - price);
    const bought = run(res.changes.inv, state.inv).find((i) => i?.provenance?.source === "rendezvous");
    expect(bought.provenance.price).toBe(price);
    const next = { ...state, varTree: run(res.changes.varTree, state.varTree) };
    expect(selectAgendaChoice(next)).toBeNull();
    expect(selectAgendaWareOverlay(next, "鱼丽")).toBeNull();
    expect(next.varTree.世界.约会[0].outcome).toContain(`${price}两`);
    expect(res.narrationPrompt).toContain("从鱼丽的摊上");
    expect(res.changes.room).toBeUndefined();
  });
  it("银两不足：零状态变更、不给叙事事实", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const res = settleAgenda(at(rdv, { char: { money: 0, special: { 魅力: 5 } } }), rdv.id, "accept");
    expect(res.changes).toBeUndefined();
    expect(res.narrationPrompt).toBeUndefined();
  });
  it("价格三字段立约定死，旧档缺字段按同口径兜底", () => {
    const agenda = agendaOf("wares");
    expect(agenda.params.currentPrice).toBe(agenda.params.basePrice);
    expect(agenda.params.floorPrice).toBeLessThan(agenda.params.basePrice);
    const legacy = rdvOf({ ...agenda, params: { ware: agenda.params.ware } });
    expect(waresOffer(legacy).price).toBe(agenda.params.basePrice);
  });
  it("来路进世界事实账", () => {
    const rdv = rdvOf({ ...agendaOf("wares"), lore: "茶马道上从瘸腿货郎手里收的" });
    const state = at(rdv);
    const res = settleAgenda(state, rdv.id, "accept");
    const facts = Object.values(run(res.changes.varTree, state.varTree).世界?.知识领域?.事实 || {});
    expect(facts.some((f) => String(f?.摘要 || "").includes("茶马道上从瘸腿货郎手里收的"))).toBe(true);
  });
});

describe("其余表态都给本步已定情节事实与 outcome", () => {
  it("推辞：东西收回、不再兜售，outcome 记推辞", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const state = at(rdv);
    const res = settleAgenda(state, rdv.id, "decline");
    expect(res.narrationPrompt).toContain("把东西收了回去");
    expect(rdvAfter(res, state).agendaStatus).toBe("declined");
    expect(rdvAfter(res, state).outcome).toContain("推辞");
  });
  for (const kind of ["gift", "errand", "outing"]) {
    it(`${kind}：应下后有事实与 outcome`, () => {
      const rdv = rdvOf(agendaOf(kind));
      const state = at(rdv);
      const res = settleAgenda(state, rdv.id, "accept");
      expect(res.narrationPrompt).toBeTruthy();
      expect(rdvAfter(res, state).outcome).toBeTruthy();
    });
  }
});

describe("言语表态尾标：系统按现场重裁", () => {
  it("来路只认头一回", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const state = at(rdv);
    const res = applyAgendaTag(state, { id: rdv.id, choice: "none", price: 0, lore: "康定桥头替人解围收的" });
    const after = rdvAfter(res, state);
    expect(after.agenda.lore).toBe("康定桥头替人解围收的");
    const again = applyAgendaTag({ ...state, varTree: run(res.changes.varTree, state.varTree) }, { id: rdv.id, choice: "none", price: 0, lore: "另一套说法" });
    expect(again).toBeNull();
  });
  it("砍价：底价以上降现价，低于底价不认并纠偏", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const state = at(rdv);
    const { price, floorPrice } = waresOffer(rdv);
    const ok = applyAgendaTag(state, { id: rdv.id, choice: "none", price: price - 1 >= floorPrice ? price - 1 : floorPrice, lore: "" });
    expect(rdvAfter(ok, state).agenda.params.currentPrice).toBeLessThan(price + 1);
    const low = applyAgendaTag(state, { id: rdv.id, choice: "none", price: Math.max(1, floorPrice - 1), lore: "" });
    if (floorPrice > 1) {
      expect(rdvAfter(low, state).agendaCorrection).toContain(`${floorPrice}两`);
      expect(rdvAfter(low, state).agenda.params.currentPrice).toBe(price);
    }
  });
  it("说买就按现价成交；钱不够写纠偏、银两不动，下一拍清掉纠偏", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const rich = at(rdv);
    const res = applyAgendaTag(rich, { id: rdv.id, choice: "accept", price: 0, lore: "" });
    expect(run(res.changes.char, rich.char).money).toBe(500 - waresOffer(rdv).price);
    expect(rdvAfter(res, rich).agendaStatus).toBe("done");
    const poor = at(rdv, { char: { money: 0, special: { 魅力: 5 } } });
    const fail = applyAgendaTag(poor, { id: rdv.id, choice: "accept", price: 0, lore: "" });
    expect(fail.changes.char).toBeUndefined();
    const corrected = { ...poor, varTree: run(fail.changes.varTree, poor.varTree) };
    expect(corrected.varTree.世界.约会[0].agendaCorrection).toContain("银两不够");
    const cleared = applyAgendaTag(corrected, null);
    expect(run(cleared.changes.varTree, corrected.varTree).世界.约会[0].agendaCorrection).toBeUndefined();
  });
  it("编号对不上不认；切磋的言语应下不算数；本步已定情节回合不收标签", () => {
    const rdv = rdvOf(agendaOf("wares"));
    expect(applyAgendaTag(at(rdv), { id: "别的约", choice: "accept" })).toBeNull();
    const spar = rdvOf(agendaOf("spar"));
    expect(applyAgendaTag(at(spar), { id: spar.id, choice: "accept", price: 0, lore: "" })).toBeNull();
    expect(settleAgendaTag({ agendaResult: { id: rdv.id, choice: "accept" }, state: at(rdv), forcedEvent: true })).toBeNull();
  });
});

describe("对话注入「与在场者的约」按状态点亮", () => {
  it("待表态：物件、开价、付得起与尾标说明；本步已定情节回合不点亮尾标", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const state = at(rdv);
    const block = buildRendezvousInjectBlock(state.varTree, ["鱼丽"], 100, { state, money: 500, allowTag: true });
    expect(block).toContain(waresOffer(rdv).item.name);
    expect(block).toContain(`开价${waresOffer(rdv).price}两`);
    expect(block).toContain(`<agenda>{"id":"${rdv.id}"`);
    expect(block).toContain("付得起");
    const quiet = buildRendezvousInjectBlock(state.varTree, ["鱼丽"], 100, { state, money: 500, allowTag: false });
    expect(quiet).not.toContain("<agenda>");
  });
  it("办完：带 outcome，不再兜售", () => {
    const rdv = rdvOf(agendaOf("wares"), { agendaStatus: "done", outcome: "主角花十两买下了「X」" });
    const block = buildRendezvousInjectBlock({ 世界: { 约会: [rdv] } }, ["鱼丽"], 100, { state: at(rdv) });
    expect(block).toContain("主角花十两买下了「X」");
    expect(block).toContain("不再兜售第二回");
  });
});

describe("见面本步已定情节", () => {
  it("看货：东西、开价、付不付得起、件数以眼前为准、不讲来路、不写成交", () => {
    const rdv = rdvOf(agendaOf("wares"));
    const text = meetForcedEvent(at(rdv), rdv);
    expect(text).toContain(waresOffer(rdv).item.name);
    expect(text).toContain(`七折${waresOffer(rdv).price}两`);
    expect(text).toContain("以眼前这一件为准");
    expect(text).toContain("不讲这件东西的收货来路");
    expect(text).toContain("正文不写成交");
    expect(text).toContain("她");
  });
  it("没有事由的约不发见面情节", () => {
    expect(meetForcedEvent(at(rdvOf(null)), rdvOf(null))).toBe("");
  });
});

describe("结算尾标解析：赌石 <deal> 与赴约 <agenda> 同一个口", () => {
  it("两种标签都抠出且从正文剔除", () => {
    const r = parseMainResponse('{"output":["她笑了"]}\n<agenda>{"id":"x","choice":"accept","price":12,"lore":""}</agenda>');
    expect(r.agendaResult).toEqual({ id: "x", choice: "accept", price: 12, lore: "" });
    expect(r.p.output).toEqual(["她笑了"]);
    expect(pullTailTag('正文。\n<deal>{"priceMult":1.1}</deal>', "deal")).toEqual({ value: { priceMult: 1.1 }, text: "正文。" });
    expect(pullTailTag("没有标签", "agenda")).toEqual({ value: null, text: "没有标签" });
  });
});
