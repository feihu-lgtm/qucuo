// PAOMA-5c 会首后台 features 回归：本人到场+开张前设定、垫付+聘金真扣不足拒零状态、裁判取真实在世非入队、
// 招商单次结算 settled 幂等+结余回账、散会空账垫付有去有回、开张偏移一次性/未设零偏移、
// 盛事.paomaFair_<届> 对红白事/婚礼规则与 feastCap 零影响。
import { describe, it, expect, beforeAll } from "vitest";
import { ORGANIZER_SETUP_HOURS, hostGrantOf, SECURITY_TIERS } from "../../plugins/dungeon/rules/organizerBackend.js";
import { PAOMA_JUDGES, paomaOpeningShift, paomaOrganizerCost } from "../../plugins/dungeon/rules/paomaOrganizer.js";
import { fairOf } from "../../plugins/dungeon/rules/paomaFair.js";

const t = (day, hour) => (day - 1) * 24 + hour;
const cfg = (over = {}) => ({
  规格: "大宴", 预算: { 垫付: 50 }, 规矩: "康巴藏人", 席面: "全羊席", 礼乐: "锣鼓班", 宾客座次: [],
  安保: "镖局护院", 招商外售: [{ kind: "席位", price: 5 }],
  赛程: ["saima", "shejian", "wubi"], 裁判: "驯马老汉", 会期招商: [{ kind: "夜市炭烤摊", price: 20 }], ...over,
});
const base = (over = {}) => ({
  time: t(20, 8), room: { name: "后山平台", npcs: [] }, char: { name: "主角", money: 500 },
  varTree: { 世界: {}, 角色: {} }, flags: [], companionState: {}, paomaFestival: null, inv: [], ...over,
});
const apply = (state, changes) => ({
  ...state, ...changes,
  varTree: typeof changes.varTree === "function" ? changes.varTree(state.varTree) : (changes.varTree ?? state.varTree),
});

let F;
let rules;
beforeAll(async () => {
  await import("../../domain/rules/content/loadDefaultContent.js");
  F = await import("./paomaOrganizer.js");
  rules = await import("./paomaFair.js");
});

const setUp = (state = base(), config = cfg()) => apply(state, F.settlePaomaOrganizerSetup(state, { config }).changes);

describe("会首后台设定闸", () => {
  it("通过：扣垫付+聘金、耗 2 时辰、落 盛事.paomaFair_1（无 status），拨银按主家土司财力档推导", () => {
    const s = base();
    expect(F.probePaomaOrganizerSetup(s, { config: cfg() }).pass).toBe(true);
    const out = F.settlePaomaOrganizerSetup(s, { config: cfg() });
    expect(out.changes.char.money).toBe(500 - 50 - PAOMA_JUDGES.驯马老汉.fee);
    expect(out.changes.time).toBe(t(20, 8) + ORGANIZER_SETUP_HOURS);
    const rec = out.changes.varTree(s.varTree).世界.盛事.paomaFair_1;
    expect(rec.kind).toBe("paomaFair");
    expect("status" in rec).toBe(false);
    expect(rec.后台).toMatchObject({ configured: true, hostGrant: hostGrantOf(3, "大宴"), cost: paomaOrganizerCost(cfg()) });
    expect(out.facts).toContain("驯马老汉");
  });

  it("不在后山平台 / 会期已开张 / 已定过 / 非法配置：拒且零状态", () => {
    const refuse = (s, c = cfg()) => {
      expect(F.probePaomaOrganizerSetup(s, { config: c }).pass).toBe(false);
      expect(F.settlePaomaOrganizerSetup(s, { config: c }).changes).toEqual({});
    };
    refuse(base({ room: { name: "天都镇", npcs: [] } }));
    refuse(base({ time: t(28, 2) }));
    refuse(setUp());
    refuse(base(), cfg({ 预算: { 垫付: 0, 主家拨银: 1e9 } }));
    refuse(base(), cfg({ 聘金: 0 }));
  });

  it("银两不足（垫付+聘金合计）拒零状态；恰好够则扣到 0 不为负", () => {
    const need = 50 + PAOMA_JUDGES.余味.fee;
    const poor = base({ char: { money: need - 1 } });
    expect(F.probePaomaOrganizerSetup(poor, { config: cfg({ 裁判: "余味" }) }).pass).toBe(false);
    expect(F.settlePaomaOrganizerSetup(poor, { config: cfg({ 裁判: "余味" }) }).changes).toEqual({});
    const exact = F.settlePaomaOrganizerSetup(base({ char: { money: need } }), { config: cfg({ 裁判: "余味" }) });
    expect(exact.changes.char.money).toBe(0);
  });

  it("裁判只取在册在世非入队：生死簿死者/入队同伴不出现在可聘表且聘之拒", () => {
    expect(F.hireableJudges(base()).sort()).toEqual(Object.keys(PAOMA_JUDGES).sort());
    const dead = base({ varTree: { 世界: { 生死: { 余味: { status: "dead" } } }, 角色: {} } });
    expect(F.hireableJudges(dead)).not.toContain("余味");
    expect(F.probePaomaOrganizerSetup(dead, { config: cfg({ 裁判: "余味" }) }).pass).toBe(false);
    const joined = base({ companionState: { imported_余味: { unlocked: true, data: { name: "余味" } } } });
    expect(F.hireableJudges(joined)).not.toContain("余味");
    expect(F.probePaomaOrganizerSetup(joined, { config: cfg({ 裁判: "余味" }) }).pass).toBe(false);
  });
});

describe("会首招商结算", () => {
  it("后台未定拒；结算一次 settled、净额=拨银+垫付+认购−硬开支 回账；再结拒零状态", () => {
    expect(F.probePaomaOrganizerVendors(base()).pass).toBe(false);
    const s1 = setUp();
    const r = F.settlePaomaOrganizerVendors(s1);
    const s2 = apply(s1, r.changes);
    const rec = s2.varTree.世界.盛事.paomaFair_1;
    expect(rec.招商.settled).toBe(true);
    expect(rec.招商.budget.net).toBe(rec.后台.hostGrant + 50 + rec.招商.revenue - rec.后台.cost);
    expect(s2.char.money).toBe(Math.max(0, s1.char.money + rec.招商.budget.net));
    expect(F.probePaomaOrganizerVendors(s2).pass).toBe(false);
    expect(F.settlePaomaOrganizerVendors(s2).changes).toEqual({});
    const again = F.settlePaomaOrganizerVendors(s1);
    expect(apply(s1, again.changes)).toEqual(s2);
  });

  it("会期散后仍可结一次空账：零认购，垫付经净额回账（有去有回）", () => {
    const s1 = setUp();
    const later = { ...s1, time: t(33, 8) };
    const r = F.settlePaomaOrganizerVendors(later, { monthIndex: 1 });
    const rec = apply(later, r.changes).varTree.世界.盛事.paomaFair_1;
    expect(rec.招商).toMatchObject({ settled: true, ended: true, revenue: 0, buyers: [] });
    expect(r.changes.char.money).toBe(Math.max(0, later.char.money + rec.后台.hostGrant + 50 - rec.后台.cost));
  });
});

describe("世界规则：开张偏移 + 子夜安保", () => {
  const open = (s) => apply(s, rules.paomaFairRule.run(s)?.changes || {});
  it("玩家已设后台：开张一次性写入人气/秩序偏移并钉 organizerApplied，重跑不叠加", () => {
    const plain = open(base({ time: t(28, 1) }));
    const set = setUp();
    const opened = open({ ...set, time: t(28, 1) });
    const a = fairOf(plain.paomaFestival, 1).meters;
    const b = fairOf(opened.paomaFestival, 1);
    const shift = paomaOpeningShift(cfg());
    expect(b.organizerApplied).toBe(true);
    expect(b.meters.人气 - a.人气).toBe(shift.人气);
    expect(b.meters.秩序 - a.秩序).toBe(shift.秩序);
    const again = open(opened);
    expect(fairOf(again.paomaFestival, 1).meters).toEqual(b.meters);
  });

  it("玩家未设后台：零偏移、不代配（不写盛事账、不钉 organizerApplied）", () => {
    const s = open(base({ time: t(28, 1) }));
    expect(fairOf(s.paomaFestival, 1).organizerApplied).toBeUndefined();
    expect(s.varTree.世界.盛事).toBeUndefined();
  });

  it("子夜安保读会首后台：缺省无；设了按档；赛程超额折减", () => {
    expect(rules.midnightSecurityOf(base())).toBe(SECURITY_TIERS.无);
    expect(rules.midnightSecurityOf(setUp())).toBe(SECURITY_TIERS.镖局护院);
    const big = setUp(base(), cfg({ 赛程: ["saima", "shejian", "wubi", "shicai", "duige", "doujiu"] }));
    expect(rules.midnightSecurityOf(big).suppress).toBe(0.4);
  });
});

describe("盛事.paomaFair_<届> 对既有遍历盛事规则零影响", () => {
  const strip = (tree) => {
    const { paomaFair_1: _drop, ...rest } = tree?.世界?.盛事 || {};
    return { ...tree, 世界: { ...(tree?.世界 || {}), 盛事: rest } };
  };
  const resolve = (res, tree) => {
    if (!res) return null;
    const ch = res.changes || {};
    const vt = typeof ch.varTree === "function" ? ch.varTree(tree) : ch.varTree;
    return JSON.stringify({ ...res, changes: { ...ch, varTree: vt ? strip(vt) : vt } });
  };
  it("婚礼/红事变体/白事规则与 feastCap 在有无该条目时输出一致，且不改写该条目", async () => {
    const { feastVariantLifeEventRule } = await import("../../plugins/dungeon/rules/feastVariantLifeEvent.js");
    const { funeralLifeEventRule } = await import("../../plugins/dungeon/rules/funeralLifeEvent.js");
    const { weddingLifeEventRule } = await import("../../plugins/dungeon/rules/weddingLifeEvent.js");
    const { projectedRunningFeasts } = await import("../../plugins/dungeon/rules/feastCap.js");
    const withRec = setUp();
    const rec = withRec.varTree.世界.盛事.paomaFair_1;
    const without = { ...withRec, varTree: strip(withRec.varTree) };
    for (const rule of [weddingLifeEventRule, feastVariantLifeEventRule, funeralLifeEventRule]) {
      for (const hour of [withRec.time + 1, withRec.time + 30]) {
        const ctx = { firstRun: false, previousDeps: [withRec.time] };
        const a = rule.run({ ...withRec, time: hour }, ctx);
        const b = rule.run({ ...without, time: hour }, ctx);
        expect(resolve(a, withRec.varTree)).toBe(resolve(b, without.varTree));
        const vt = a?.changes?.varTree;
        const after = typeof vt === "function" ? vt(withRec.varTree) : (vt || withRec.varTree);
        expect(after.世界.盛事.paomaFair_1).toEqual(rec);
      }
    }
    expect(projectedRunningFeasts(withRec.varTree, 0)).toBe(projectedRunningFeasts(without.varTree, 0));
    expect(projectedRunningFeasts(withRec.varTree, 5)).toBe(0);
  });
  it("#888 lifeEventsRule：有无该条目时请帖/事件录输出一致，且不改写该条目、不发帖不记事", async () => {
    const { lifeEventsRule } = await import("../../plugins/dungeon/rules/lifeEventsRule.js");
    const base = setUp();
    const rec = base.varTree.世界.盛事.paomaFair_1;
    const others = {
      wedding_x: { status: "running", cast: { kind: "wedding", district: "天都镇", host: "桑杰朵杰" } },
      funeral_y: { status: "ended", cast: { kind: "funeral", district: "天都镇", host: "桑杰朵杰" } },
    };
    const withRec = { ...base, varTree: { ...base.varTree, 世界: { ...base.varTree.世界, 盛事: { ...base.varTree.世界.盛事, ...others } } } };
    const without = { ...withRec, varTree: strip(withRec.varTree) };
    for (const tree of [{ withRec, without }, { withRec: base, without: { ...base, varTree: strip(base.varTree) } }]) {
      const a = lifeEventsRule.run(tree.withRec, { firstRun: false });
      const b = lifeEventsRule.run(tree.without, { firstRun: false });
      expect(resolve(a, tree.withRec.varTree)).toBe(resolve(b, tree.without.varTree));
      const vt = a?.changes?.varTree;
      const after = typeof vt === "function" ? vt(tree.withRec.varTree) : (vt || tree.withRec.varTree);
      expect(after.世界.盛事.paomaFair_1).toEqual(rec);
      expect((after.世界.事件录 || []).some((e) => e?.feastId === "paomaFair_1")).toBe(false);
    }
    expect(lifeEventsRule.run(base, { firstRun: false })).toBeNull();
  });
});
