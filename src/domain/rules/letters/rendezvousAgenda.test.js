import { describe, expect, it } from "vitest";
import { agendaButtons, agendaScene, buildRendezvousInjectBlock, errandDeliveryResult, inferAgendaKind, planAgenda, recentlyStoodUp, settleAgenda } from "./rendezvousAgenda.js";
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
  it("托付挑别处常驻的人当收件人，写明东西、地方与酬银", () => {
    const a = planAgenda(baseState(), { npcName: "元朵朵", district: "鱼定村", hint: "托付", seedTime: 7 });
    expect(a.kind).toBe("errand");
    expect(a.params.to).not.toBe("元朵朵");
    expect(a.text).toContain(a.params.to);
    expect(a.text).toContain(`${a.params.reward}两`);
  });
});

describe("见面后的抉择落地", () => {
  it("看货：七折实扣银两、东西过手、从她身上挪走", () => {
    const st = withRdv(metRdv({ kind: "wares", label: "看稀奇货", text: "x", params: {} }));
    const scene = agendaScene(st);
    expect(agendaButtons(scene)[0].label).toContain("42两");
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.changes.char({ money: 150 }).money).toBe(108);
    expect(res.changes.inv([]).map((i) => i.name)).toEqual(["豆种玉坠"]);
    expect(res.changes.room(st.room).npcs[0].carriedItems).toHaveLength(0);
    expect(res.changes.varTree(st.varTree).世界.约会[0].agendaStatus).toBe("done");
  });
  it("同游：耗一个时辰、好感上涨、记共同往事", () => {
    const st = withRdv(metRdv({ kind: "outing", label: "同游", text: "x", params: { spot: "溪边" } }));
    const res = settleAgenda(st, "rdv_x", "accept");
    expect(res.changes.time).toBe(30);
    expect(res.changes.varTree(st.varTree).角色.元朵朵.好感度).toBeGreaterThan(10);
  });
  it("切磋：交给上层开打", () => {
    const st = withRdv(metRdv({ kind: "spar", label: "切磋讨教", text: "x", params: {} }));
    expect(settleAgenda(st, "rdv_x", "accept").sparNpc.name).toBe("元朵朵");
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
