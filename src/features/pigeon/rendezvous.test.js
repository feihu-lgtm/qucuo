import { describe, expect, it } from "vitest";
import { runRendezvous, sendRendezvousLetter, pendingRendezvousWith, RENDEZVOUS_TUNE, decideRendezvous } from "./rendezvous.js";
import { applyPigeonReply } from "./logic.js";

const base = (over = {}) => ({
  time: 100,
  char: { pigeons: 2, special: { 魅力: 5 } },
  room: { name: "雅江", npcs: [] },
  innerRoomName: "东城门",
  roomCache: { 鱼定村: { npcs: [{ name: "鱼丽", id: "npc_yuli", carriedItems: [] }] }, 雅江: { npcs: [] } },
  varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: {} },
  ...over,
});

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  if (result.roomMap) next.roomCache = result.roomMap;
  return next;
};

describe("书信约会", () => {
  it("寄约信：耗一只信鸽，往来里记一封带约的信，约会单里记一桩，一日后到、再等一日", () => {
    const state = base();
    const r = sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷", note: "带上你的鱼竿" });
    expect(r.sent).toBe(true);
    const next = apply(state, r);
    const rdv = next.varTree.世界.约会[0];
    expect(rdv).toMatchObject({ npcName: "鱼丽", district: "雅江", inner: "熊猫谷", status: "pending", arriveAt: 100 + RENDEZVOUS_TUNE.travelTurns });
    expect(rdv.leaveAt - rdv.arriveAt).toBe(RENDEZVOUS_TUNE.waitTurns);
    expect(next.varTree.角色.鱼丽.飞鸽[0]).toMatchObject({ dir: "send", rendezvousId: rdv.id });
    expect(next.varTree.角色.鱼丽.飞鸽[0].content).toContain("熊猫谷");
    expect(pendingRendezvousWith(next.varTree, "鱼丽")).toBeTruthy();
    expect(sendRendezvousLetter(next, "鱼丽", { district: "雅江", inner: "江门街" }).sent).toBeUndefined();
  });

  it("几日后见、等几日由玩家定：到点、收尾、信里的话与日志都跟着变；越界的夹回一到七日、一到三日", () => {
    const state = base();
    const r = sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷", days: 3, stay: 2 });
    const next = apply(state, r);
    const rdv = next.varTree.世界.约会[0];
    expect(rdv.arriveAt).toBe(100 + 3 * RENDEZVOUS_TUNE.travelTurns);
    expect(rdv.leaveAt - rdv.arriveAt).toBe(2 * RENDEZVOUS_TUNE.waitTurns);
    expect(next.varTree.角色.鱼丽.飞鸽[0].content).toContain("三日后此时，我在那里等你两日");
    expect(r.logs.map((l) => l.text).join("\n")).toContain("约莫三日后到雅江·熊猫谷，在那里等你两日");
    // 回信照旧赶在赴约前到
    const pending = next.varTree.世界.飞鸽待回[0];
    expect(pending.arriveTime).toBeLessThanOrEqual(rdv.arriveAt - RENDEZVOUS_TUNE.replyLeadTurns);

    const far = apply(state, sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷", days: 30, stay: 9 })).varTree.世界.约会[0];
    expect(far.arriveAt).toBe(100 + 7 * RENDEZVOUS_TUNE.travelTurns);
    expect(far.leaveAt - far.arriveAt).toBe(3 * RENDEZVOUS_TUNE.waitTurns);
    // 缺省仍是明日此时、等一日（与旧版一致）
    const plain = apply(state, sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    expect(plain.varTree.角色.鱼丽.飞鸽[0].content).toContain("明日此时，我在那里等你。");
  });

  it("约信也进回信队列：回信至迟赶在赴约前到，带着系统定好的表态", () => {
    const state = base();
    const next = apply(state, sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    const pending = next.varTree.世界.飞鸽待回[0];
    expect(pending).toMatchObject({ npcName: "鱼丽", rendezvousId: next.varTree.世界.约会[0].id, rendezvous: { place: "雅江·熊猫谷", answer: "accept" } });
    expect(pending.arriveTime).toBeLessThanOrEqual(100 + RENDEZVOUS_TUNE.travelTurns - RENDEZVOUS_TUNE.replyLeadTurns);
  });

  it("答不答应由系统先定：生气的、交情太浅的婉拒", () => {
    expect(decideRendezvous(base(), "鱼丽").answer).toBe("accept");
    expect(decideRendezvous(base({ varTree: { 角色: { 鱼丽: { 好感度: 5 } } } }), "鱼丽")).toEqual({ answer: "decline", reason: "stranger" });
    expect(decideRendezvous(base({ varTree: { 角色: { 鱼丽: { 好感度: 80, 生气状态: { active: true } } } } }), "鱼丽").reason).toBe("angry");
  });

  it("回信落地：应约的记已表态；婉拒的这一约就此作罢、到点也不来", () => {
    const ok = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    const okLetter = ok.varTree.世界.飞鸽待回[0];
    const okReply = applyPigeonReply({ ...ok, time: okLetter.arriveTime }, okLetter, "好，我一定到。");
    const okTree = okReply.changes.varTree(ok.varTree);
    expect(okTree.世界.约会[0]).toMatchObject({ replied: true, status: "pending" });
    expect(okTree.世界.飞鸽待回).toEqual([]);
    expect(okReply.logs.at(-1).text).toContain("应下了雅江·熊猫谷之约");

    const cold = base({ varTree: { 角色: { 鱼丽: { 好感度: 5 } }, 世界: {} } });
    const sent = apply(cold, sendRendezvousLetter(cold, "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    const letter = sent.varTree.世界.飞鸽待回[0];
    const reply = applyPigeonReply({ ...sent, time: letter.arriveTime }, letter, "近来事忙，改日罢。");
    const tree = reply.changes.varTree(sent.varTree);
    expect(tree.世界.约会[0]).toMatchObject({ replied: true, status: "declined" });
    expect(reply.logs.at(-1).text).toContain("婉拒了");
    const later = { ...sent, varTree: tree, time: 124 };
    expect(runRendezvous(later, { roomMap: base().roomCache })).toBeNull();
  });

  it("约信结果形状合 whenSent 契约：寄成 sent:true 收弹层，拒约无 sent 不收（ picker 不吞选址）", async () => {
    const { whenSent } = await import("../../ui/panels/center/LettersView.jsx");
    let closed = 0;
    const close = () => { closed += 1; };
    // 寄成：sent:true → 收
    const ok = sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" });
    expect(await whenSent(ok, close)).toBe(true);
    expect(closed).toBe(1);
    // 拒约（没鸽子）：无 sent → 不收，选址不丢
    const nope = sendRendezvousLetter(base({ char: { pigeons: 0 } }), "鱼丽", { district: "雅江", inner: "熊猫谷" });
    expect(await whenSent(nope, close)).toBe(false);
    expect(closed).toBe(1);
  });

  it("没有信鸽约不成", () => {
    expect(sendRendezvousLetter(base({ char: { pigeons: 0 } }), "鱼丽", { district: "雅江", inner: "熊猫谷" }).sent).toBeUndefined();
  });

  it("提前一个时辰（2 格）就到场钉住；未到提前窗不动；婉拒单不会提前到场", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    // arriveAt = 124：121（提前 3 格）还不到
    expect(runRendezvous({ ...state, time: 121, roomCache: base().roomCache }, { roomMap: base().roomCache })).toBeNull();
    // 122（提前 2 格 = 1 个时辰）：到场并钉住，leaveAt 仍是 148
    const earlyState = { ...state, time: 122, roomCache: base().roomCache };
    const out = runRendezvous(earlyState, { roomMap: earlyState.roomCache });
    const next = apply(earlyState, out);
    expect(next.room.npcs[0]).toMatchObject({ name: "鱼丽", pursuitInnerRoom: "熊猫谷", innerRoom: "熊猫谷" });
    expect(next.varTree.世界.约会[0]).toMatchObject({ status: "arrived", leaveAt: 148 });
    expect(next.varTree.世界.驻足锁.鱼丽).toBe(148);
    expect(out.logs[0].text).toContain("提前到了雅江·熊猫谷");

    // 婉拒单在提前窗（122）不得提前到场
    const cold = base({ varTree: { 角色: { 鱼丽: { 好感度: 5 } }, 世界: {} } });
    const declinedSent = apply(cold, sendRendezvousLetter(cold, "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    expect(runRendezvous({ ...declinedSent, time: 122, roomCache: base().roomCache }, { roomMap: base().roomCache })).toBeNull();
  });

  it("到点：人从别处挪到约好的房间并钉住；玩家不在场时只记已到", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = { ...state, time: 124, roomCache: base().roomCache };
    const out = runRendezvous(state, { roomMap: state.roomCache });
    const next = apply(state, out);
    expect(next.room.npcs[0]).toMatchObject({ name: "鱼丽", pursuitInnerRoom: "熊猫谷", innerRoom: "熊猫谷" });
    // 测试里的鱼丽不在驻场名录：赴约时从别处名单挪走，不会一人两地
    expect(next.roomCache.鱼定村.npcs.some((n) => n.name === "鱼丽")).toBe(false);
    expect(next.varTree.世界.约会[0].status).toBe("arrived");
    expect(out.logs[0].text).toContain("已到雅江·熊猫谷");
  });

  it("提前一个时辰（2 格）就到场并钉死等候，更早不到", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    // arriveAt = 124；121（差 1.5 时辰）尚早，不提前到场
    expect(runRendezvous({ ...state, time: 121 }, { roomMap: base().roomCache })).toBeNull();
    // 122（提前 1 时辰 = 2 格）：提前到场并钉死在熊猫谷，等到 leaveAt=148
    const earlyState = { ...state, time: 122, roomCache: base().roomCache };
    const out = runRendezvous(earlyState, { roomMap: earlyState.roomCache });
    const next = apply(earlyState, out);
    expect(next.room.npcs[0]).toMatchObject({ name: "鱼丽", pursuitInnerRoom: "熊猫谷", innerRoom: "熊猫谷" });
    expect(next.varTree.世界.约会[0].status).toBe("arrived");
    expect(next.varTree.世界.驻足锁.鱼丽).toBe(148);
    expect(out.logs[0].text).toContain("提前到了雅江·熊猫谷");
  });

  it("等候期内若跨子夜重刷丢了钉点，runRendezvous 自动补钉防乱走", () => {
    const rdv = { id: "rdv_mid", npcName: "鱼丽", district: "雅江", inner: "熊猫谷", sentAt: 100, arriveAt: 124, leaveAt: 148, status: "arrived", answer: "accept" };
    // 模拟子夜换日重刷把鱼丽身上的 pursuitInnerRoom 与 rendezvousId 洗掉了
    const state = base({
      time: 130,
      room: { name: "雅江", npcs: [{ name: "鱼丽", id: "npc_yuli", innerRoom: "东城门" }] },
      varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: { 约会: [rdv] } },
    });
    const out = runRendezvous(state, { roomMap: state.roomCache });
    expect(out).not.toBeNull();
    const next = apply(state, out);
    expect(next.room.npcs.find((n) => n.name === "鱼丽")).toMatchObject({
      pursuitInnerRoom: "熊猫谷",
      innerRoom: "熊猫谷",
      rendezvousId: "rdv_mid",
    });
  });

  it("玩家走进约好的房间：见到了，好感涨；等满一日收尾", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = apply({ ...state, time: 124 }, runRendezvous({ ...state, time: 124 }, { roomMap: base().roomCache }));
    state = { ...state, time: 126, innerRoomName: "熊猫谷" };
    const met = runRendezvous(state, { roomMap: state.roomCache });
    state = apply(state, met);
    expect(state.varTree.世界.约会[0].status).toBe("met");
    expect(state.varTree.角色.鱼丽.好感度).toBeGreaterThan(40);
    expect(met.logs[0].text).toContain("✦ 赴约·鱼丽｜雅江·熊猫谷");
    // 等满一日、人还陪着：先转辞行（委婉告别，等你回话），你走开才散场
    state = { ...state, time: 148 };
    state = apply(state, runRendezvous(state, { roomMap: state.roomCache }));
    expect(state.varTree.世界.约会[0].status).toBe("parting");
    state = { ...state, time: 149, innerRoomName: null };
    const done = runRendezvous(state, { roomMap: state.roomCache });
    state = apply(state, done);
    expect(state.varTree.世界.约会[0].status).toBe("done");
    expect(state.room.npcs.some((n) => n.name === "鱼丽")).toBe(false); // 不是雅江的人，约完离场
  });

  it("等满一日没等到：落空，好感减；生气的人不来", () => {
    let state = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    state = apply({ ...state, time: 124 }, runRendezvous({ ...state, time: 124 }, { roomMap: base().roomCache }));
    state = { ...state, time: 148 };
    const missed = apply(state, runRendezvous(state, { roomMap: state.roomCache }));
    expect(missed.varTree.世界.约会[0].status).toBe("missed");
    expect(missed.varTree.角色.鱼丽.好感度).toBe(38);

    let angry = apply(base(), sendRendezvousLetter(base(), "鱼丽", { district: "雅江", inner: "熊猫谷" }));
    angry = { ...angry, time: 124, varTree: { ...angry.varTree, 角色: { 鱼丽: { ...angry.varTree.角色.鱼丽, 生气状态: { active: true } } } } };
    const out = runRendezvous(angry, { roomMap: base().roomCache });
    expect(apply(angry, out).varTree.世界.约会[0].status).toBe("declined");
    expect(out.logs[0].text).toContain("气还没消");
  });

  it("游走冒险者赴约：游走册落点同步、驻足锁按到等满为止", () => {
    const wander = base({ varTree: { 角色: { 李逍遥: { 好感度: 20 } }, 世界: { 游走册: { 李逍遥: { at: "锦官城", inner: "锦华戏楼" } } } }, roomCache: { 锦官城: { npcs: [{ name: "李逍遥", id: "oc_lxy" }] }, 雅江: { npcs: [] } } });
    let state = apply(wander, sendRendezvousLetter(wander, "李逍遥", { district: "雅江", inner: "熊猫谷" }));
    state = { ...state, time: 124 };
    const next = apply(state, runRendezvous(state, { roomMap: wander.roomCache }));
    expect(next.varTree.世界.游走册.李逍遥).toMatchObject({ at: "雅江", inner: "熊猫谷" });
    expect(next.varTree.世界.驻足锁.李逍遥).toBe(148);
    expect(next.roomCache.锦官城.npcs.some((n) => n.name === "李逍遥")).toBe(false);
  });
});

describe("Review 四修实证", () => {
  it("1) 异地散场不丢礼：唯一副本被清时身上的礼寄存进「收到的礼」", () => {
    // 鱼丽（鱼定村驻场、非游走）赴约到雅江——非本地非游走，散场唯一副本被 strip
    const gift = { id: "gift_1", name: "银镯子", gift: true };
    const pinned = { name: "鱼丽", id: "npc_yuli", pursuitInnerRoom: "熊猫谷", rendezvousId: "rdv_x", carriedItems: [gift] };
    const state = base({
      time: 200,
      room: { name: "天都镇", npcs: [] },
      roomCache: { 雅江: { npcs: [pinned] }, 鱼定村: { npcs: [] } },
      varTree: { 角色: { 鱼丽: { 好感度: 40 } }, 世界: { 约会: [{ id: "rdv_x", npcName: "鱼丽", district: "雅江", inner: "熊猫谷", arriveAt: 150, leaveAt: 198, status: "arrived", answer: "accept" }] } },
    });
    const out = runRendezvous(state, { roomMap: state.roomCache });
    expect(out).not.toBeNull();
    const tree = out.changes.varTree(state.varTree);
    const owed = tree.角色?.鱼丽?.收到的礼 || [];
    expect(owed.some((e) => e?.name === "银镯子"), "礼应寄存进收到的礼账本").toBe(true);
  });

  it("2) 赴约在外的人老家日更名单不重建——无两地双身", async () => {
    const { residentNpcRule } = await import("../../domain/rules/npc/rules.js");
    const mk = (withRdv) => ({
      room: { name: "鱼定村", npcs: [] },
      time: 200,
      questProgress: {}, flags: [],
      companionState: {}, importedVer: 0,
      char: { special: { 气运: 5 } },
      varTree: { 角色: {}, 世界: withRdv ? { 约会: [{ id: "rdv_x", npcName: "泽仁", district: "雅江", inner: "熊猫谷", arriveAt: 150, leaveAt: 220, status: "arrived", answer: "accept" }] } : {} },
    });
    const stubRegistry = { getImportedForDistrict: () => [], getImportedResidentNames: () => [] };
    const out = residentNpcRule.run(mk(true), { importedRegistry: stubRegistry, roomMap: {} });
    if (out) {
      const npcs = out.changes.room({ name: "鱼定村", npcs: [] }).npcs;
      expect(npcs.some((n) => n.name === "泽仁"), "赴约在外的泽仁不得在老家重建").toBe(false);
    }
    // 对照：无约会时她确实在老家名单——实证非空
    const ctrl = residentNpcRule.run(mk(false), { importedRegistry: stubRegistry, roomMap: {} });
    const ctrlNpcs = ctrl.changes.room({ name: "鱼定村", npcs: [] }).npcs;
    expect(ctrlNpcs.some((n) => n.name === "泽仁"), "对照组泽仁应在老家名单").toBe(true);
  });


  it("3a) 不可达房间寄约信被 features 层拒掉（唯一通路未解锁）", () => {
    // 广汉 古墟秘藏阁：自身无锁，唯一通路 祭祀坑·碎铜坪 锁着（sanxing_pit_pass）
    const r = sendRendezvousLetter(base({ flags: [], questProgress: {} }), "鱼丽", { district: "广汉", inner: "祭祀坑西石室·古墟秘藏阁" });
    expect(r.sent, "不可达房间不得寄成").toBeUndefined();
  });

  it("3b) 通路解锁后同一房间可寄（对照组）", () => {
    const r = sendRendezvousLetter(base({ flags: ["sanxing_pit_pass", "sanxingdui_found"], questProgress: {} }), "鱼丽", { district: "广汉", inner: "祭祀坑西石室·古墟秘藏阁" });
    expect(r.sent).toBe(true);
  });

  it("4) 同伴在队寄约信直接拒——人就在身边用不着飞鸽", async () => {
    const { initCompanionState, unlockImportedCompanion } = await import("../../domain/rules/companion/companion.js");
    let cs = initCompanionState();
    cs = unlockImportedCompanion(cs, { name: "鱼丽" });
    const state = base({ companionState: cs });
    const r = sendRendezvousLetter(state, "鱼丽", { district: "雅江", inner: "熊猫谷" });
    expect(r.sent).toBeUndefined();
    expect((r.logs || []).some((l) => /身边|同行|同伴/.test(l.text))).toBe(true);
  });
});
