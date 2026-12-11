import { describe, expect, it } from "vitest";
import { agendaButtons, agendaScene, buildRendezvousInjectBlock, completeSparAgenda, sparAgendaStillOpen, errandDeliveryResult, inferAgendaKind, planAgenda, recentlyStoodUp, settleAgenda } from "./rendezvousAgenda.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { getPublicInnerRoomNames } from "../map/innerMap.js";
import { parsePromise, promiseFromLetter } from "../../../features/pigeon/letterPromises.js";
import { letterDrifted } from "../../../app/hooks/useNpcLetters.js";

const duo = { name: "元朵朵", gender: "女", carriedItems: [{ id: "it_jade", name: "豆种玉坠", category: "accessory", quality: "绿", buyPrice: 60 }] };
const baseState = (over = {}) => ({
  time: 28, flags: [], inv: [], char: { money: 150, special: { 魅力: 2 } },
  room: { name: "鱼定村", npcs: [duo] }, innerRoomName: "村口",
  varTree: { 角色: { 元朵朵: { 好感度: 10 } }, 世界: {} },
  ...over,
});
const metRdv = (agenda) => ({ id: "rdv_x", npcName: "元朵朵", district: "鱼定村", inner: "村口", status: "met", agendaStatus: "open", arriveAt: 32, leaveAt: 56, metAt: 32, agenda });
const withRdv = (rdv, over = {}) => baseState({ varTree: { 角色: { 元朵朵: { 好感度: 10 } }, 世界: { 约会: [rdv] } }, ...over });

describe("存档回放：第 14 格写的信第 28 格才落地", () => {
  it("约定基准取落地时刻，不会一落地就过期，日志写明她要干什么", () => {
    const { meet } = parsePromise("……快来寻我。⟦约:鱼定村·村口|0|商议发财大计兼瞧稀奇货⟧");
    const p = promiseFromLetter(baseState(), "元朵朵", meet, { at: 14 });
    expect(p.entry.arriveAt).toBeGreaterThanOrEqual(28 + 4);
    expect(p.entry.agenda.kind).toBe("wares");
    expect(p.logs[0].text).toContain("约定已记下｜元朵朵约你");
    expect(p.logs[0].text).toContain("她要");
    expect(p.logs[0].text).toContain("待赴约");
  });
  it("写信与落地跨日或差两个时辰以上算漂移，要重写", () => {
    expect(letterDrifted(14, 28)).toBe(true);
    expect(letterDrifted(14, 15)).toBe(false);
    expect(letterDrifted(23, 24)).toBe(true);
  });
});

describe("事务类型", () => {
  it("标记第四段优先，其次按事由推断", () => {
    expect(inferAgendaKind("随便", "切磋")).toBe("spar");
    expect(inferAgendaKind("托你把药捎给周掌柜")).toBe("errand");
    expect(inferAgendaKind("陪我去溪边走走")).toBe("outing");
    expect(inferAgendaKind("有事相商")).toBe(null);
  });
  it("推不出类型时按种子挑一种，同种子恒定", () => {
    const a = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", matter: "有事相商", seedTime: 40 });
    const b = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", matter: "有事相商", seedTime: 40 });
    expect(a).toEqual(b);
    expect(a.text.length).toBeGreaterThan(4);
  });
  it("同游去处取自该据点真实公共内层房，不再凭空拼接不存在的地名", () => {
    const valid = getPublicInnerRoomNames("鱼定村");
    for (let t = 0; t < 12; t++) {
      const a = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", hint: "同游", seedTime: t });
      expect(a.kind).toBe("outing");
      expect(valid).toContain(a.params.spot);
      expect(a.text).toContain(`鱼定村·${a.params.spot}`);
      expect(a.text).not.toContain("寺前转经道");
    }
  });
  it("托付以信里点到的常驻者与东西为准", () => {
    const [district, list] = Object.entries(RESIDENT_NPCS).find(([, l]) => (l || []).some((n) => n?.name && n.name !== "元朵朵" && !n.beast));
    const who = list.find((n) => n?.name && n.name !== "元朵朵" && !n.beast).name;
    const a = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", matter: `托你把伤药捎给${who}`, seedTime: 3 });
    expect(a.kind).toBe("errand");
    expect(a.params.to).toBe(who);
    expect(a.params.toDistrict).toBe(district);
    expect(a.params.item).toBe("伤药");
  });
  it("托付兼容「送X给Y」「给Y送X」等无「把」句式，并在提及多名常驻者时锁定真正收件人", () => {
    const residents = Object.entries(RESIDENT_NPCS)
      .flatMap(([d, l]) => (l || []).map((n) => ({ d, n })))
      .filter(({ n }) => n?.name && n.name !== "元朵朵" && !n.beast);
    const bystander = residents[0];
    const target = residents.find(({ n }) => n.name !== bystander.n.name);
    const a1 = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: "帮忙跑一趟",
      hint: "托付",
      letterText: `昨日我在集市遇见${bystander.n.name}，聊起近况。明日麻烦你送一包伤药给${target.n.name}。`,
      seedTime: 5,
    });
    expect(a1.kind).toBe("errand");
    expect(a1.params.to).toBe(target.n.name);
    expect(a1.params.toDistrict).toBe(target.d);
    expect(a1.params.item).toBe("一包伤药");

    const a2 = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: `给${target.n.name}送伤药`,
      hint: "托付",
      seedTime: 5,
    });
    expect(a2.params.to).toBe(target.n.name);
    expect(a2.params.item).toBe("伤药");
  });
  it("事由中的收件人与含收件人名/动词字的物件不被正文往事或内嵌动词截断", () => {
    const residents = Object.entries(RESIDENT_NPCS)
      .flatMap(([d, l]) => (l || []).map((n) => ({ d, n })))
      .filter(({ n }) => n?.name && n.name !== "元朵朵" && !n.beast);
    const pastPerson = residents[0];
    const target = residents.find(({ n }) => n.name !== pastPerson.n.name);

    const aPast = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: `把伤药送至${target.n.name}家`,
      hint: "托付",
      letterText: `昨日我把银子交给${pastPerson.n.name}。明日请把伤药送至${target.n.name}家。`,
      seedTime: 9,
    });
    expect(aPast.params.to).toBe(target.n.name);
    expect(aPast.params.item).toBe("伤药");

    const aOwned = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: `把${target.n.name}的账册送给${target.n.name}`,
      hint: "托付",
      seedTime: 10,
    });
    expect(aOwned.params.to).toBe(target.n.name);
    expect(aOwned.params.item).toBe(`${target.n.name}的账册`);

    const aEmbedded = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: `把刚递来的信送给${target.n.name}`,
      hint: "托付",
      seedTime: 11,
    });
    expect(aEmbedded.params.to).toBe(target.n.name);
    expect(aEmbedded.params.item).toBe("刚递来的信");

    const aGenuineDi = planAgenda(baseState(), {
      npcName: "元朵朵",
      district: "鱼定村",
      matter: `把一封急信递给${target.n.name}`,
      hint: "托付",
      seedTime: 12,
    });
    expect(aGenuineDi.params.to).toBe(target.n.name);
    expect(aGenuineDi.params.item).toBe("一封急信");
  });
  it("同游只挑据点真实存在的公共内层房，不再拼出不存在的地名", () => {
    const publicRooms = getPublicInnerRoomNames("鱼定村");
    for (let t = 0; t < 20; t += 1) {
      const a = planAgenda(baseState(), { npcName: "鹤鸣皋", district: "鱼定村", hint: "同游", seedTime: t });
      expect(a.kind).toBe("outing");
      expect(publicRooms).toContain(a.params.spot);
      expect(a.text).toContain(`鱼定村·${a.params.spot}`);
      expect(a.text).not.toContain("寺前转经道");
    }
  });
  it("托付挑别处常驻的人当收件人，写明东西、地方与酬银", () => {
    const a = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", hint: "托付", seedTime: 7 });
    expect(a.kind).toBe("errand");
    expect(a.params.to).not.toBe("元朵朵");
    expect(a.text).toContain(a.params.to);
    expect(a.text).toContain(`${a.params.reward}两`);
  });
});

describe("见面后的抉择落地", () => {
  it("看货：新收来的货七折实扣银两入包，不动她身上的家当", () => {
    const ware = { name: "错金银小刀", category: "weapon", quality: "绿" };
    const st = withRdv(metRdv({ kind: "wares", label: "看稀奇货", text: "x", params: { ware } }), { char: { money: 500, special: { 魅力: 2 } } });
    const scene = agendaScene(st);
    const price = scene.offer.price;
    expect(agendaButtons(scene)[0].label).toContain(`${price}两`);
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.changes.char({ money: 500 }).money).toBe(500 - price);
    const [item] = res.changes.inv([]);
    expect(item.name).toBe("错金银小刀");
    expect(item.id).toBe("rdv_ware_rdv_x");
    // 按品阶出攻防与回收价：能装备、能卖回铺子
    expect(item.atk).toBeGreaterThan(0);
    expect(item.sellPrice).toBeGreaterThan(0);
    expect(price).toBe(Math.round(item.buyPrice * 0.7));
    expect(res.changes.room).toBeUndefined();
    expect(res.changes.varTree(st.varTree).世界.约会[0].agendaStatus).toBe("done");
  });
  it("赠物：亲手做的小物件，不从她身上挪", () => {
    const st = withRdv(metRdv({ kind: "gift", label: "当面赠物", text: "x", params: {} }));
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.changes.room).toBeUndefined();
    const [gift] = res.changes.inv([]);
    expect(gift.name.startsWith("元朵朵")).toBe(true);
    expect(gift.sellPrice).toBeGreaterThan(0);
  });
  it("同游：耗一个时辰、好感上涨、记共同往事", () => {
    const st = withRdv(metRdv({ kind: "outing", label: "同游", text: "x", params: { spot: "溪边" } }));
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.changes.time).toBe(30);
    expect(res.changes.varTree(st.varTree).角色.元朵朵.好感度).toBeGreaterThan(10);
  });
  it("切磋：应下时不落账，打完才算赴约；取消则仍待表态", () => {
    const st = withRdv(metRdv({ kind: "spar", label: "切磋讨教", text: "x", params: {} }));
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.sparNpc.name).toBe("元朵朵");
    expect(res.sparAgendaId).toBe("rdv_x");
    expect(res.changes).toBeUndefined();
    expect(agendaScene(st)).not.toBe(null);
    const tree = completeSparAgenda(st, "rdv_x", "win").changes.varTree(st.varTree);
    expect(tree.世界.约会[0].agendaStatus).toBe("done");
    // 推辞过的约不再放行确认开打
    expect(sparAgendaStillOpen(st, "rdv_x")).toBe(true);
    const declined = settleAgenda(st, "rdv_x", "decline").changes.varTree(st.varTree);
    expect(sparAgendaStillOpen({ ...st, varTree: declined }, "rdv_x")).toBe(false);
  });
  it("推辞：记 declined，抉择条消失", () => {
    const st = withRdv(metRdv({ kind: "gift", label: "当面赠物", text: "x", params: {} }));
    const tree = settleAgenda(st, "rdv_x", "decline").changes.varTree(st.varTree);
    expect(agendaScene({ ...st, varTree: tree })).toBe(null);
  });
  it("托付：接下入包，到收件人据点点对话交付领酬", () => {
    const agenda = { kind: "errand", label: "托付差事", text: "x", params: { to: "周铭章", toDistrict: "天都镇", item: "一包伤药", reward: 40 } };
    const st = withRdv(metRdv(agenda));
    const res = settleAgenda(st, "rdv_x", "accept");
    const inv = res.changes.inv([]);
    const tree = res.changes.varTree(st.varTree);
    expect(tree.世界.托付[0].status).toBe("carrying");
    const there = { ...st, inv, varTree: tree, room: { name: "天都镇", npcs: [{ name: "周铭章" }] } };
    const done = errandDeliveryResult(there, { name: "周铭章" });
    expect(done.changes.inv(inv)).toHaveLength(0);
    expect(done.changes.char({ money: 0 }).money).toBe(40);
    expect(done.changes.varTree(tree).世界.托付[0].status).toBe("done");
    expect(errandDeliveryResult({ ...there, room: { name: "鱼定村" } }, { name: "周铭章" })).toBe(null);
  });
});

describe("对话注入与交谈暖意", () => {
  it("未到时辰的约写明不许说主角失约", () => {
    const block = buildRendezvousInjectBlock({ 世界: { 约会: [{ npcName: "元朵朵", district: "鱼定村", status: "pending", answer: "accept", arriveAt: 34, agenda: { text: "托你捎药" } }] } }, ["元朵朵"], 28);
    expect(block).toContain("不得自行判定");
    expect(block).toContain("不许说主角失约");
    expect(block).toContain("托你捎药");
  });
  it("不在场的人不注入；真失约两日内交谈不涨好感", () => {
    const vt = { 世界: { 约会: [{ npcName: "元朵朵", district: "鱼定村", status: "missed", endedAt: 40, arriveAt: 16 }] } };
    expect(buildRendezvousInjectBlock(vt, ["苏唐"], 41)).toBe("");
    expect(recentlyStoodUp(vt, "元朵朵", 60)).toBe(true);
    expect(recentlyStoodUp(vt, "元朵朵", 100)).toBe(false);
  });
});

describe("事由优先于 hint", () => {
  it("信里写了切磋，hint 说同游也判切磋；事由读不出时才用 hint", () => {
    expect(inferAgendaKind("帮忙推豆花车至大草甸并切磋步法", "同游")).toBe("spar");
    expect(inferAgendaKind("见一面", "同游")).toBe("outing");
  });
});
