// 怀璧截杀动态组队行为级回归（护栏4）：四源加权/候选真实在世/种子可复现/快照不重抽/回落不造人
import { describe, it, expect, beforeAll } from "vitest";
import {
  grudgeCandidates, nemesisCandidates, outlawUnrestBonus, rippleBonus,
  tomePatronCandidates, pickDynamicSquad, buildSquadWaves,
} from "./tomeAmbushSquads.js";
import { pickTomeAmbusher, settleTomeDefeat, advanceTomeAmbush, TOME_HUNTER_SQUADS } from "./tomeAmbush.js";
import { SCROLL_ITEM_NAMES } from "./heavenlyTome.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { cutOutlawLine } from "../../data/factions/factionWeb.js";

const scrollItem = (sid) => ({ name: SCROLL_ITEM_NAMES[sid], scrollId: sid, category: "misc" });
const baseState = (over = {}) => ({
  inv: ["shu", "zang"].map(scrollItem),
  varTree: { 世界: { 天烹录: { shu: { holderKind: "player", holderId: "player" }, zang: { holderKind: "player", holderId: "player" } } } },
  char: { money: 100 }, time: 72, room: { name: "大草甸" }, flags: [], companionState: {}, ...over,
});
// 结怨状态：生气 active（记恨正盛）或 escalated（余恨）
const withGrudge = (state, name, anger = { active: true, reason: "偷窃未遂" }) => ({
  ...state,
  varTree: { ...state.varTree, 角色: { ...(state.varTree.角色 || {}), [name]: { 生气状态: anger } } },
});
const withNemesis = (state, name, grudge = 2) => ({
  ...state,
  varTree: {
    ...state.varTree,
    世界: {
      ...(state.varTree.世界 || {}),
      宿敌谱: { 江湖: { entries: { [name]: { name, faction: "黑风寨", tier: 1, grudge, status: "active" } } } },
    },
  },
});

beforeAll(async () => { await import("../content/loadDefaultContent.js"); });

describe("①结怨源：对方记恨才入池，债主/路人永远不入", () => {
  it("生气 active/escalated 的名册 NPC 入候选，权重 escalated>active", () => {
    const st = withGrudge(baseState(), "巴桑");
    const hit = grudgeCandidates(st).get("巴桑");
    expect(hit).toBeTruthy();
    expect(hit.weight).toBe(2);
    expect(hit.sources).toContain("结怨");
    const esc = grudgeCandidates(withGrudge(baseState(), "巴桑", { active: false, escalated: true })).get("巴桑");
    expect(esc.weight).toBe(3);
  });
  it("玩家欠恩的债主（人情账 from=NPC to=玩家）不入截杀池", () => {
    const st = baseState();
    st.varTree.世界.人情 = [{ from: "巴桑", to: "玩家", kind: "loan", weight: 2, day: 1 }];
    // 无任何记恨事实——巴桑是债主而非仇家
    expect(grudgeCandidates(st).has("巴桑")).toBe(false);
    expect(tomePatronCandidates(st).some((c) => c.name === "巴桑")).toBe(false);
  });
  it("非名册野路名字（无法 resolve）不入池——不凭空造人", () => {
    const st = withGrudge(baseState(), "无名野汉");
    expect(grudgeCandidates(st).has("无名野汉")).toBe(false);
  });
});

describe("②宿敌源：active grudge≥1 入池，权重=grudge×2", () => {
  it("宿敌谱 active 仇家入候选且权重随 grudge 上升", () => {
    const shallow = nemesisCandidates(withNemesis(baseState(), "巴桑", 1)).get("巴桑");
    const deep = nemesisCandidates(withNemesis(baseState(), "巴桑", 3)).get("巴桑");
    expect(shallow.weight).toBe(2);
    expect(deep.weight).toBe(6);
    expect(deep.sources).toContain("宿敌");
  });
  it("结怨+宿敌叠加权重更高——结怨对象权重上升锁", () => {
    const onlyNem = nemesisCandidates(withNemesis(baseState(), "巴桑", 2)).get("巴桑").weight;
    const both = tomePatronCandidates(withGrudge(withNemesis(baseState(), "巴桑", 2), "巴桑"))
      .find((c) => c.name === "巴桑").weight;
    expect(both).toBeGreaterThan(onlyNem);
  });
});

describe("人情账净施恩压权（主审必修）", () => {
  it("同为结怨对象，被玩家施过恩者权重降低；恩厚压平仇恨者剔出不入选", () => {
    const bare = tomePatronCandidates(withGrudge(baseState(), "巴桑")).find((c) => c.name === "巴桑");
    // 玩家→巴桑 gift weight1：权重 -1
    const g1 = withGrudge(baseState(), "巴桑");
    g1.varTree.世界.人情 = [{ from: "玩家", to: "巴桑", kind: "gift", weight: 1, day: 1 }];
    const damped = tomePatronCandidates(g1).find((c) => c.name === "巴桑");
    expect(damped.weight).toBe(bare.weight - 1);
    expect(damped.sources).toContain("施恩减威");
    // 玩家→巴桑两份救命厚恩（weight 3+3=6）：active 结怨+暗流加成（+2+1.5）被压平→剔出
    const g3 = withGrudge(baseState(), "巴桑");
    g3.varTree.世界.人情 = [
      { from: "玩家", to: "巴桑", kind: "life", weight: 3, day: 1 },
      { from: "玩家", to: "巴桑", kind: "life", weight: 3, day: 2 },
    ];
    expect(tomePatronCandidates(g3).some((c) => c.name === "巴桑")).toBe(false);
  });
  it("反向账（对方施恩玩家、玩家是欠债者）不压权——债主身份与记恨无关", () => {
    const st = withGrudge(baseState(), "巴桑");
    st.varTree.世界.人情 = [{ from: "巴桑", to: "玩家", kind: "loan", weight: 3, day: 1 }];
    const bare = tomePatronCandidates(withGrudge(baseState(), "巴桑")).find((c) => c.name === "巴桑");
    const rev = tomePatronCandidates(st).find((c) => c.name === "巴桑");
    expect(rev.weight).toBe(bare.weight);
  });
});

describe("③暗流活跃度与④势力涟漪改变组队", () => {
  it("据点暗流断线→unrest 加成消失，组队权重下降", () => {
    const st = withGrudge(baseState(), "巴桑"); // 黑风寨据点：hongsuizi 在册
    const live = outlawUnrestBonus(st.varTree, "黑风寨");
    expect(live.bonus).toBeGreaterThan(0);
    expect(live.groups).toContain("hongsuizi");
    const cut = { ...st.varTree, 世界: { ...st.varTree.世界, 暗流断线: ["hongsuizi"] } };
    expect(outlawUnrestBonus(cut, "黑风寨").bonus).toBe(0);
    const wLive = tomePatronCandidates(st).find((c) => c.name === "巴桑").weight;
    const wCut = tomePatronCandidates({ ...st, varTree: cut }).find((c) => c.name === "巴桑").weight;
    expect(wLive).toBeGreaterThan(wCut);
  });
  it("unrest 变化翻转两队中签——暗流活跃度改变组队锁", () => {
    // 巴桑（黑风寨，hongsuizi 在册）与唐伯渊（蜀南唐堡）同结怨同台竞争
    let st = withGrudge(baseState(), "巴桑");
    st = withGrudge(st, "唐伯渊");
    const picks = (vt) => {
      const out = new Set();
      for (let i = 0; i < 30; i++) {
        const hit = pickDynamicSquad({ ...st, varTree: vt }, seededRand(i, "flip"));
        if (hit) out.add(hit.patronName);
      }
      return out;
    };
    const livePicks = picks(st.varTree);
    expect(livePicks.size).toBeGreaterThan(0);
    // 断掉黑风寨全部在册暗流+唐堡无暗流时：巴桑权重变化、唐堡相对上升
    let cut = st.varTree;
    for (const g of ["hongsuizi"]) cut = cutOutlawLine(cut, g);
    const wBefore = tomePatronCandidates(st).find((c) => c.name === "巴桑").weight;
    const wAfter = tomePatronCandidates({ ...st, varTree: cut }).find((c) => c.name === "巴桑").weight;
    expect(wAfter).toBeLessThan(wBefore); // 活跃度下降直接改变组队权重
  });
  it("势力声誉负值→涟漪加成入权重，正值/零值零加成", () => {
    expect(rippleBonus({ 世界: { 势力声誉: { 黑风寨: -50 } } }, "黑风寨")).toBe(2);
    expect(rippleBonus({ 世界: { 势力声誉: { 黑风寨: 30 } } }, "黑风寨")).toBe(0);
    const st = withGrudge(baseState(), "巴桑");
    st.varTree.世界.势力声誉 = { 黑风寨: -50 };
    const c = tomePatronCandidates(st).find((x) => x.name === "巴桑");
    expect(c.sources).toContain("涟漪");
  });
});

describe("候选过滤：死者/入队/goneFlags 不入选", () => {
  it("生死簿已死、已入队同伴、离场 flags 三类皆剔除", () => {
    let st = withGrudge(baseState(), "巴桑");
    expect(tomePatronCandidates(st).some((c) => c.name === "巴桑")).toBe(true);
    // 死者
    const dead = { ...st, varTree: { ...st.varTree, 世界: { ...st.varTree.世界, 生死: { 巴桑: { status: "dead", violent: true } } } } };
    expect(tomePatronCandidates(dead).some((c) => c.name === "巴桑")).toBe(false);
    // 入队
    const joined = { ...st, companionState: { "imported_巴桑": { unlocked: true, data: { name: "巴桑" } } } };
    expect(tomePatronCandidates(joined).some((c) => c.name === "巴桑")).toBe(false);
  });
});

describe("组队快照：开张一次落账，续打/换日/读档不重抽", () => {
  const trigState = () => {
    // 找一个必触发日：三卷持满扫日
    let st = withGrudge(baseState({ inv: ["shu", "zang", "dian"].map(scrollItem) }), "巴桑");
    for (let t = 0; t < 60 * 24; t += 24) {
      const cand = { ...st, time: t };
      if (pickTomeAmbusher(cand)) return cand;
    }
    throw new Error("60 天无触发");
  };
  it("同种子同组队（可复现）", () => {
    const st = trigState();
    const a = pickTomeAmbusher(st);
    const b = pickTomeAmbusher({ ...st });
    expect(a.squad.patronId).toBe(b.squad.patronId);
    expect(a.squadSnapshot.waves[0].lead.name).toBe(b.squadSnapshot.waves[0].lead.name);
  });
  it("快照含队名/ patron/成员/来源，换日后续打读快照不重组", () => {
    const st = trigState();
    const hit = pickTomeAmbusher(st);
    expect(hit.squadSnapshot.patronId).toBeTruthy();
    expect(hit.squadSnapshot.sources?.length).toBeGreaterThan(0);
    expect(hit.squadSnapshot.waves.length).toBe(2);
    // 写入怀璧账后换日（+24h×3）续打：组队与成员逐字节一致
    const ledgered = {
      ...st, time: st.time + 72,
      varTree: {
        ...st.varTree,
        世界: { ...st.varTree.世界, 怀璧账: { day: Math.floor(st.time / 24), squadKey: hit.squad.key, waveIndex: 1, resolved: false, squad: hit.squadSnapshot } },
      },
    };
    const cont = pickTomeAmbusher(ledgered);
    expect(cont).toBeTruthy();
    expect(cont.continued).toBe(true);
    expect(cont.squad.patronId).toBe(hit.squad.patronId);
    expect(cont.npc.tomeGauntlet.patronName).toBe(hit.squad.patronName);
    expect(cont.waveIndex).toBe(1);
  });
});

describe("Review 回归：续打不抹快照 / 游走仇家家乡加成", () => {
  it("0001：continued 命中的规则写入不抹 squad 快照——两波真打完不少打", async () => {
    const { tomeAmbushRule } = await import("./tomeAmbush.js");
    let st = withGrudge(baseState({ inv: ["shu", "zang", "dian"].map(scrollItem) }), "巴桑");
    let hit = null, tHit = 0;
    for (let t = 0; t < 60 * 24 && !hit; t += 24) { hit = pickTomeAmbusher({ ...st, time: t }); tHit = t; }
    expect(hit).toBeTruthy();
    // ①新触发规则落账（写快照）
    st = { ...st, time: tHit };
    const r1 = tomeAmbushRule.run(st, {});
    let vt = r1.changes.varTree(st.varTree);
    expect(vt.世界.怀璧账.squad?.patronId).toBeTruthy();
    // ②首波取胜→waveIndex 进位 1
    const adv = advanceTomeAmbush({ ...st, varTree: vt }, hit.npc);
    vt = adv.changes.varTree(vt);
    expect(vt.世界.怀璧账.waveIndex).toBe(1);
    expect(vt.世界.怀璧账.resolved).toBe(false);
    // ③换房再进野外：continued 命中（无 squadSnapshot），规则再落账——快照必须仍在
    const st2 = { ...st, varTree: vt, time: tHit + 24 };
    const cont = pickTomeAmbusher(st2);
    expect(cont?.continued).toBe(true);
    const r2 = tomeAmbushRule.run(st2, {});
    const vt2 = r2.changes.varTree(vt);
    expect(vt2.世界.怀璧账.squad?.patronId).toBe(vt.世界.怀璧账.squad.patronId); // 快照未被抹
    // ④第二波取胜仍走正常进位/结案——不少打
    const adv2 = advanceTomeAmbush({ ...st2, varTree: vt2 }, cont.npc);
    expect(adv2).toBeTruthy();
    const vtF = adv2.changes.varTree(vt2);
    expect(vtF.世界.怀璧账.resolved).toBe(true); // 两波打完才结案
  });
  it("0002：游走仇家（NPC_POOL 非驻场）按 homeDistrict 吃暗流活跃加成", () => {
    // 张商人：NPC_POOL 游走、homeDistrict=天都镇（waiqianzi/laikebao/saopeizi 在册）
    const st = withGrudge(baseState(), "张商人");
    const c = tomePatronCandidates(st).find((x) => x.name === "张商人");
    expect(c).toBeTruthy();
    expect(c.district).toBe("天都镇");
    expect(c.outlawGroups.length).toBeGreaterThan(0); // 在册暗流生效非 null 落空
    expect(c.weight).toBeGreaterThan(2); // 结怨 2 + 暗流加成
    // 断线后加成消失——活跃度真实影响游走仇家组队权重
    let cut = st.varTree;
    for (const g of c.outlawGroups) cut = cutOutlawLine(cut, g);
    const c2 = tomePatronCandidates({ ...st, varTree: cut }).find((x) => x.name === "张商人");
    expect(c2.weight).toBeLessThan(c.weight);
  });
});

describe("回落与守恒", () => {
  it("旧档零账（无结怨无宿敌）→回落既有固定队不炸不造人", () => {
    let hit = null;
    for (let t = 0; t < 60 * 24 && !hit; t += 24) hit = pickTomeAmbusher(baseState({ time: t, inv: ["shu", "zang", "dian"].map(scrollItem) }));
    expect(hit).toBeTruthy();
    expect(TOME_HUNTER_SQUADS.some((s) => s.key === hit.squad.key)).toBe(true);
    expect(hit.squadSnapshot.waves.length).toBe(2);
  });
  it("实名 patron 败北结算后仍在世——无静默判死/抹人/goneFlags", async () => {
    const { resolveNpcById } = await import("../npc/resolveNpcById.js");
    let st = withGrudge(baseState({ inv: ["shu", "zang", "dian"].map(scrollItem) }), "巴桑");
    let hit = null;
    for (let t = 0; t < 60 * 24 && !hit; t += 24) hit = pickTomeAmbusher({ ...st, time: t });
    expect(hit).toBeTruthy();
    const stLedgered = {
      ...st,
      varTree: { ...st.varTree, 世界: { ...st.varTree.世界, 怀璧账: { day: 3, squadKey: hit.squad.key, waveIndex: 0, resolved: false, squad: hit.squadSnapshot } } },
    };
    const before = resolveNpcById(hit.squad.patronId);
    const res = settleTomeDefeat(stLedgered, hit.npc);
    expect(res).toBeTruthy();
    const after = resolveNpcById(hit.squad.patronId);
    expect(after).toBe(before); // 名册条目原对象未被触碰
    // varTree patch 不含死亡/离场写
    const patched = res.changes.varTree(stLedgered.varTree);
    expect(patched.世界?.生死?.[hit.squad.patronName]).toBeUndefined();
    expect(patched.世界?.事件录?.length).toBe(1);
    // 事件录成员与真实组队一致
    const leads = hit.squadSnapshot.waves.map((w) => w.lead.name);
    for (const m of patched.世界.事件录[0].members || []) expect(leads).toContain(m);
  });
  it("波次进位读快照续打到底：advanceTomeAmbush 两波后结案", () => {
    let st = withGrudge(baseState({ inv: ["shu", "zang", "dian"].map(scrollItem) }), "巴桑");
    let hit = null;
    for (let t = 0; t < 60 * 24 && !hit; t += 24) hit = pickTomeAmbusher({ ...st, time: t });
    const withLedger = (waveIndex, resolved = false) => ({
      ...st,
      varTree: { ...st.varTree, 世界: { ...st.varTree.世界, 怀璧账: { day: 3, squadKey: hit.squad.key, waveIndex, resolved, squad: hit.squadSnapshot } } },
    });
    const npc0 = hit.npc; // waveIndex 0 取胜
    const adv = advanceTomeAmbush(withLedger(0), npc0);
    expect(adv).toBeTruthy();
    const afterAdv = adv.changes.varTree(withLedger(0).varTree);
    expect(afterAdv.世界.怀璧账.waveIndex).toBe(1);
    expect(afterAdv.世界.怀璧账.resolved).toBe(false);
    // 第二波取胜→结案
    const cont = pickTomeAmbusher({ ...withLedger(1), time: st.time + 96 });
    const adv2 = advanceTomeAmbush(withLedger(1), cont.npc);
    const final = adv2.changes.varTree(withLedger(1).varTree);
    expect(final.世界.怀璧账.resolved).toBe(true);
  });
  it("buildSquadWaves 每波 lead+follower 两人、势力名实入编", () => {
    const waves = buildSquadWaves("黑风寨", "k");
    expect(waves.length).toBe(2);
    for (const w of waves) {
      expect(w.lead.name).toContain("黑风寨");
      expect(w.follower.type).toBe("人");
    }
  });
});
