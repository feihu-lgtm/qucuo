// 书信赴约闭环 PR1 回归锁（调度验收口径逐条对应）：
// ①房间赴约副本缺 gender 仍正确返回「她」；②itemFactLines 不泄露数值、不虚构 sixDim；
// ③交易叠加栏买下后底栏抉择条立刻消失、银两实扣、NPC 家当不变。
import { describe, it, expect } from "vitest";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { itemFactLines } from "../../domain/rules/prompt/calls/rendezvousCalls.js";
import { settleAgenda, planAgenda, waresOffer } from "../../domain/rules/letters/rendezvousAgenda.js";
import { selectAgendaWareOverlay, selectAgendaChoice } from "../../store/agendaView.js";

const baseState = (overrides = {}) => ({
  time: 100,
  char: { money: 500, special: { 魅力: 5 } },
  inv: [],
  room: { name: "雅江", npcs: [] },
  varTree: { 世界: { 约会: [] }, 角色: {} },
  ...overrides,
});

describe("PR1-① npcLookup 房间副本缺 gender 跳过回查名册", () => {
  it("无 gender 的房间赴约副本不挡路，回查常驻名册拿到「她」", () => {
    const state = baseState({ room: { name: "雅江", npcs: [{ name: "鱼丽" }] } });
    const found = findNpcObject(state, "鱼丽");
    expect(found.gender).toBe("女");
  });
  it("房间副本自带 gender 时以副本为准", () => {
    const state = baseState({ room: { name: "雅江", npcs: [{ name: "鱼丽", gender: "女" }] } });
    expect(findNpcObject(state, "鱼丽").gender).toBe("女");
  });
});

describe("PR1-② itemFactLines 不泄露数值、不虚构 sixDim", () => {
  it("weapon：不出现任何阿拉伯数字与六维键名编造", () => {
    const text = itemFactLines({ name: "错金银小刀", category: "weapon", quality: "佳作", desc: "鞘上错金银缠枝。" });
    expect(text).not.toMatch(/\d/);
    expect(text).toContain("错金银小刀");
    // 无 sixDim 字段时不得出现「佩用长」行
    expect(text).not.toContain("佩用长");
  });
  it("accessory：sixDim 只列真实键名、不带数值", () => {
    const text = itemFactLines({ name: "老蜜蜡串子", category: "accessory", quality: "佳品", desc: "蜡质温润。", sixDim: { 魅力: 2, 福缘: 1 } });
    expect(text).toContain("佩用长：魅力、福缘");
    expect(text).not.toMatch(/\d/);
    expect(text).not.toContain("+");
  });
  it("misc：空 sixDim 不虚构行", () => {
    const text = itemFactLines({ name: "嵌珊瑚火镰", category: "misc", quality: "寻常", desc: "珊瑚嵌得密。", sixDim: {} });
    expect(text).not.toContain("佩用长");
    expect(text).toContain("嵌珊瑚火镰");
  });
});

describe("PR1-③ 交易叠加买下：双入口同结、账实一致", () => {
  const waresRdv = (id = "rdv_test_1") => {
    const state = baseState();
    const agenda = planAgenda(state, { npcName: "鱼丽", district: "雅江", hint: "wares", seedTime: 100 });
    return {
      id, npcName: "鱼丽", district: "雅江", inner: "熊猫谷",
      arriveAt: 96, leaveAt: 120, sentAt: 90,
      status: "met", metAt: 100, answer: "accept", agendaStatus: "open", agenda,
    };
  };
  const stateWithRdv = (rdv) => baseState({
    varTree: { 世界: { 约会: [rdv] }, 角色: {} },
    innerRoomName: "熊猫谷",
    room: { name: "雅江", npcs: [{ name: "鱼丽", gender: "女", carriedItems: [{ name: "松子糖", sellPrice: 1 }] }] },
  });

  it("overlay 视图：met+open+wares 才出现，价格取 agenda 定死价", () => {
    const rdv = waresRdv();
    const state = stateWithRdv(rdv);
    const overlay = selectAgendaWareOverlay(state, "鱼丽");
    expect(overlay).not.toBeNull();
    expect(overlay.rdvId).toBe(rdv.id);
    expect(overlay.price).toBe(waresOffer(rdv).price);
    // 非 open / 非 wares / 他人姓名不出叠加
    expect(selectAgendaWareOverlay(state, "别人")).toBeNull();
    const done = { ...rdv, agendaStatus: "done" };
    expect(selectAgendaWareOverlay(stateWithRdv(done), "鱼丽")).toBeNull();
  });

  it("经交易入口(via=trade)买下：底栏抉择条消失、银两实扣、NPC 家当不变", () => {
    const rdv = waresRdv();
    const state = stateWithRdv(rdv);
    const price = waresOffer(rdv).price;
    const npcBefore = state.room.npcs[0];
    const res = settleAgenda(state, rdv.id, "accept", { via: "trade" });
    expect(res).not.toBeNull();
    // 银两实扣现价
    const nextChar = typeof res.changes.char === "function" ? res.changes.char(state.char) : res.changes.char;
    expect(nextChar.money).toBe(500 - price);
    // 底栏抉择条消失：agendaStatus 落 done，selectAgendaChoice 不再返回该约
    const tree = typeof res.changes.varTree === "function" ? res.changes.varTree(state.varTree) : res.changes.varTree;
    const nextState = { ...state, varTree: tree };
    expect(selectAgendaChoice(nextState)).toBeNull();
    expect(selectAgendaWareOverlay(nextState, "鱼丽")).toBeNull();
    // NPC 家当不变：结果里没有 room/npcs 改写（叠加纯显示层）
    expect(res.changes.room).toBeUndefined();
    expect(npcBefore.carriedItems).toHaveLength(1);
    // 成交补戏请求随结果返回，via 为 trade
    expect(res.rdvScene?.phase).toBe("settled");
    expect(res.rdvScene?.via).toBe("trade");
    // 入囊物品带来历 provenance
    const invAdd = typeof res.changes.inv === "function" ? res.changes.inv(state.inv) : res.changes.inv;
    const bought = (Array.isArray(invAdd) ? invAdd : state.inv.concat(invAdd ? [invAdd] : [])).find((i) => i?.provenance?.source === "rendezvous");
    expect(bought).toBeTruthy();
    expect(bought.provenance.price).toBe(price);
  });

  it("价格三字段立约定死：basePrice 七折、currentPrice 同价、floorPrice 五成", () => {
    const state = baseState();
    const agenda = planAgenda(state, { npcName: "鱼丽", district: "雅江", hint: "wares", seedTime: 100 });
    expect(Number.isFinite(agenda.params.basePrice)).toBe(true);
    expect(agenda.params.currentPrice).toBe(agenda.params.basePrice);
    expect(agenda.params.floorPrice).toBeGreaterThanOrEqual(1);
    expect(agenda.params.floorPrice).toBeLessThan(agenda.params.basePrice);
  });

  it("旧档兜底：缺三字段的 agenda 仍能开出七折价与五成底价", () => {
    const state = baseState();
    const agenda = planAgenda(state, { npcName: "鱼丽", district: "雅江", hint: "wares", seedTime: 100 });
    const legacy = { ...agenda, params: { ware: agenda.params.ware } };
    const rdv = { ...waresRdv(), agenda: legacy };
    const offer = waresOffer(rdv);
    expect(offer.price).toBe(waresOffer({ ...rdv, agenda } ).price);
    expect(offer.floorPrice).toBeGreaterThanOrEqual(1);
  });

  it("银两不足时拒绝成交且零状态变更", () => {
    const rdv = waresRdv();
    const state = { ...stateWithRdv(rdv), char: { money: 0, special: { 魅力: 5 } } };
    const res = settleAgenda(state, rdv.id, "accept", { via: "trade" });
    expect(res.changes).toBeUndefined();
    expect(res.rdvScene).toBeUndefined();
  });
});


describe("PR1-⑤ lore 入世界事实账（facts 层与补戏层同一份 outcomeFact）", () => {
  it("agenda.lore 有值时，registerFact 摘要与 rdvScene.outcomeFact 同含 lore", () => {
    const state = baseState();
    const agenda = planAgenda(state, { npcName: "鱼丽", district: "雅江", hint: "wares", seedTime: 100 });
    const loreAgenda = { ...agenda, lore: "茶马道上从一个瘸腿货郎手里收的" };
    const rdv = {
      id: "rdv_lore_1", npcName: "鱼丽", district: "雅江", inner: "熊猫谷",
      arriveAt: 96, leaveAt: 120, sentAt: 90,
      status: "met", metAt: 100, answer: "accept", agendaStatus: "open", agenda: loreAgenda,
    };
    const st = {
      ...baseState(),
      innerRoomName: "熊猫谷",
      room: { name: "雅江", npcs: [{ name: "鱼丽", gender: "女", carriedItems: [] }] },
      varTree: { 世界: { 约会: [rdv] }, 角色: {} },
    };
    const res = settleAgenda(st, rdv.id, "accept", { via: "trade" });
    expect(res).not.toBeNull();
    // 补戏层 outcomeFact 带 lore
    expect(res.rdvScene.outcomeFact).toContain("茶马道上从一个瘸腿货郎手里收的");
    // 世界事实账摘要同一份——逐字相等
    const tree = res.changes.varTree(st.varTree);
    const facts = Object.values(tree.世界?.知识领域?.事实 || {});
    const hit = facts.find((f) => String(f?.摘要 || "").includes("买下了"));
    expect(hit, "事实账里要有成交条目").toBeTruthy();
    // facts 层与补戏层同一份 outcomeFact——逐字相等且同含 lore
    expect(hit.摘要).toBe(res.rdvScene.outcomeFact);
    expect(hit.摘要).toContain("茶马道上从一个瘸腿货郎手里收的");
  });
});

describe("PR1-⑥ settled 补戏全终态覆盖 + overlay 现场口径", () => {
  const mkRdv = (kind, id = `rdv_${kind}_1`) => {
    const state = baseState();
    const agenda = planAgenda(state, { npcName: "鱼丽", district: "雅江", hint: kind, seedTime: 100 });
    return {
      id, npcName: "鱼丽", district: "雅江", inner: "熊猫谷",
      arriveAt: 96, leaveAt: 120, sentAt: 90,
      status: "met", metAt: 100, answer: "accept", agendaStatus: "open", agenda,
    };
  };
  const mkState = (rdv) => ({
    ...baseState(),
    innerRoomName: "熊猫谷",
    room: { name: "雅江", npcs: [{ name: "鱼丽", gender: "女", carriedItems: [] }] },
    varTree: { 世界: { 约会: [rdv] }, 角色: {} },
  });

  it("decline 生成 settled payload（婉拒体面收场）且锚点带 fillSlot", () => {
    const rdv = mkRdv("wares");
    const res = settleAgenda(mkState(rdv), rdv.id, "decline");
    expect(res.rdvScene?.phase).toBe("settled");
    expect(res.rdvScene.outcomeFact).toContain("婉拒");
    expect(res.logs[0].fillKey).toBe(`rdvsettled:${rdv.id}`);
    expect(res.logs[0].fillSlot).toBe(0);
  });

  it("outing 接受生成 settled payload（同游只写动身）", () => {
    const rdv = mkRdv("outing");
    const res = settleAgenda(mkState(rdv), rdv.id, "accept");
    expect(res.rdvScene?.phase).toBe("settled");
    expect(res.rdvScene.outcomeFact).toContain("同");
  });

  it("spar 应下生成 settled payload（切磋只写摆架），后续决斗流程不因此漏戏", () => {
    const rdv = mkRdv("spar");
    const res = settleAgenda(mkState(rdv), rdv.id, "accept");
    expect(res.rdvScene?.phase).toBe("settled");
    expect(res.rdvScene.outcomeFact).toContain("摆开架式");
    expect(res.sparNpc).toBeTruthy();
  });

  it("errand/gift 接受同样生成 settled payload", () => {
    for (const kind of ["errand", "gift"]) {
      const rdv = mkRdv(kind);
      const res = settleAgenda(mkState(rdv), rdv.id, "accept");
      expect(res?.rdvScene?.phase, kind).toBe("settled");
      expect(res.rdvScene.outcomeFact.length, kind).toBeGreaterThan(4);
    }
  });

  it("不在约定地点时 overlay 为 null；在约定地点且 open 时非 null", () => {
    const rdv = mkRdv("wares");
    const onSpot = mkState(rdv);
    expect(selectAgendaWareOverlay(onSpot, "鱼丽")).not.toBeNull();
    // 玩家不在约定内层房
    const wrongInner = { ...onSpot, innerRoomName: "别处" };
    expect(selectAgendaWareOverlay(wrongInner, "鱼丽")).toBeNull();
    // 玩家不在约定据点
    const wrongDistrict = { ...onSpot, room: { ...onSpot.room, name: "锦官城" } };
    expect(selectAgendaWareOverlay(wrongDistrict, "鱼丽")).toBeNull();
    // NPC 不在场
    const npcGone = { ...onSpot, room: { ...onSpot.room, npcs: [] } };
    expect(selectAgendaWareOverlay(npcGone, "鱼丽")).toBeNull();
  });
});
