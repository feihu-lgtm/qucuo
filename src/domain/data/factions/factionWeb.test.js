import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  applyFactionRipple, CUT_SELF_RATE, CUT_SUPPLIER_RATE, cutOutlawLine, EDGE_KINDS, FACTION_CIRCLES, FACTION_EDGES,
  isFactionNode, isOutlawNode, outlawUnrestRate, RIPPLE_MAX_DELTA,
} from "./factionWeb.js";
import { BASE_TENSION, tensionKey } from "./npcFactions.js";
import { FACTIONS } from "../map/factions.js";
import { OUTLAW_GROUPS, outlawGroupsAt } from "../livingWorld/outlawGroups.js";
import { maybeStartCrime } from "../../rules/livingWorld/streetCrime.js";

const FACTION_NAMES = FACTIONS.map((f) => f.name);
const OUTLAW_IDS = OUTLAW_GROUPS.map((o) => o.id);
const NODES = [...FACTION_NAMES, ...OUTLAW_IDS];
const pair = (a, b) => [a, b].sort().join("|");
const kindOf = (a, b) => FACTION_EDGES.find((e) => pair(e.from, e.to) === pair(a, b))?.kind;
const districtDir = fileURLToPath(new URL("../../../content/residentGroup/", import.meta.url));
const DISTRICTS = readdirSync(districtDir).filter((f) => f.endsWith(".js")).map((f) => f.replace(/\.js$/, ""));

function deepFreeze(obj) {
  Object.values(obj).forEach((v) => v && typeof v === "object" && deepFreeze(v));
  return Object.freeze(obj);
}

describe("23 势力 × 12 暗流关系网", () => {
  it("节点数对齐 FACTIONS 与 OUTLAW_GROUPS", () => {
    expect(FACTION_NAMES).toHaveLength(23);
    expect(OUTLAW_IDS).toHaveLength(12);
  });

  it("边两端真实存在、无自环、每对节点至多一条边、种类合法且五种都用上", () => {
    const seen = new Set();
    for (const e of FACTION_EDGES) {
      expect(NODES).toContain(e.from);
      expect(NODES).toContain(e.to);
      expect(e.from).not.toBe(e.to);
      expect(EDGE_KINDS).toContain(e.kind);
      expect(seen.has(pair(e.from, e.to))).toBe(false);
      seen.add(pair(e.from, e.to));
    }
    expect(new Set(FACTION_EDGES.map((e) => e.kind))).toEqual(new Set(EDGE_KINDS));
  });

  it("边方向合乎语义：dirtyGlove 势力→暗流，outcast 暗流→势力，ally 只连势力", () => {
    for (const e of FACTION_EDGES) {
      if (e.kind === "dirtyGlove") expect([isFactionNode(e.from), isOutlawNode(e.to)]).toEqual([true, true]);
      if (e.kind === "outcast") expect([isOutlawNode(e.from), isFactionNode(e.to)]).toEqual([true, true]);
      if (e.kind === "ally") expect([isFactionNode(e.from), isFactionNode(e.to)]).toEqual([true, true]);
    }
  });

  it("每个节点都入网，且恰属四大生态圈之一", () => {
    const members = Object.values(FACTION_CIRCLES).flat();
    expect(Object.keys(FACTION_CIRCLES)).toHaveLength(4);
    expect(members.slice().sort()).toEqual(NODES.slice().sort());
    for (const n of NODES) expect(FACTION_EDGES.some((e) => e.from === n || e.to === n)).toBe(true);
  });

  it("与既有数据一致：FACTIONS.foes 全是 foe；暗流 rivals 是 foe 或 outcast，feuds 是 foe", () => {
    for (const f of FACTIONS) for (const foe of f.foes) expect(kindOf(f.name, foe)).toBe("foe");
    for (const o of OUTLAW_GROUPS) {
      for (const r of o.rivals) expect(["foe", "outcast"]).toContain(kindOf(o.id, r));
      for (const f of o.feuds) expect(kindOf(o.id, f)).toBe("foe");
    }
  });

  it("盟友不与既有基线张力或宿敌冲突", () => {
    for (const e of FACTION_EDGES.filter((x) => x.kind === "ally")) {
      expect(BASE_TENSION[tensionKey(e.from, e.to)]).toBeUndefined();
    }
  });

  it("黑指姆向疯背篼、烂经筒、骚胚子三路供货", () => {
    for (const id of ["fengbeidou", "lanjingtong", "saopeizi"]) {
      expect(FACTION_EDGES).toContainEqual({ from: "heizhimu", to: id, kind: "tradeLink" });
    }
  });

  it("全部据点都有过路暗流可抽，且每路都在网内", () => {
    for (const d of DISTRICTS) {
      const groups = outlawGroupsAt(d);
      expect(groups.length).toBeGreaterThan(0);
      for (const g of groups) expect(isOutlawNode(g.id)).toBe(true);
    }
  });
});

describe("applyFactionRipple 声誉涟漪", () => {
  it("势力目标：主目标 delta，盟友 ×0.3，宿敌反向 ×0.5，不改入参", () => {
    const vt = deepFreeze({ 世界: { 势力声誉: { 峨眉派: 5 } }, 角色: {} });
    const { varTree, applied } = applyFactionRipple(vt, "峨眉派", 10);
    expect(applied).toEqual({ 峨眉派: 10, 青城派: 3, 丐帮三星分舵: 3, 百花门: 3, 天龙教: -5, 五仙教: -5 });
    expect(varTree.世界.势力声誉.峨眉派).toBe(15);
    expect(vt.世界.势力声誉).toEqual({ 峨眉派: 5 });
    expect(varTree.角色).toBe(vt.角色);
  });

  it("打弃徒：本宗 +|delta|×0.6；暗流自身不占声誉槽", () => {
    const { varTree, applied } = applyFactionRipple({}, "heizhimu", -10);
    expect(applied).toEqual({ 唐门: 6 });
    expect(varTree.世界.势力声誉.heizhimu).toBeUndefined();
  });

  it("打脏手套：主子暗扣 |delta|×0.3，百姓威望涨，受害一方（宿敌）反向得利", () => {
    const vt = deepFreeze({ 世界: { 威望: 7 } });
    const { varTree, applied } = applyFactionRipple(vt, "wulagui", -10);
    expect(applied).toEqual({ 鱼定土司府: -3, 威望: 3, 鱼定村: 5 });
    expect(varTree.世界.威望).toBe(10);
    expect(vt.世界.威望).toBe(7);
  });

  it("幅度封顶 RIPPLE_MAX_DELTA，声誉夹在 -100~100", () => {
    const { applied } = applyFactionRipple({}, "唐门", 500);
    expect(applied.唐门).toBe(RIPPLE_MAX_DELTA);
    expect(applied.青城派).toBe(-RIPPLE_MAX_DELTA / 2);
    const top = applyFactionRipple({ 世界: { 势力声誉: { 唐门: 98, 青城派: -99 } } }, "唐门", 10);
    expect(top.varTree.世界.势力声誉).toMatchObject({ 唐门: 100, 青城派: -100 });
    expect(top.applied).toMatchObject({ 唐门: 2, 青城派: -1 });
  });

  it("未知目标、零增量原样返回同一对象", () => {
    const vt = { 世界: {} };
    expect(applyFactionRipple(vt, "不存在的帮", 10)).toEqual({ varTree: vt, applied: {} });
    expect(applyFactionRipple(vt, "唐门", 0).varTree).toBe(vt);
  });

  it("商道依存不传声誉", () => {
    expect(applyFactionRipple({}, "跑马山", 10).applied).toEqual({ 跑马山: 10 });
  });
});

describe("端掉黑指姆地下物流线", () => {
  it("存档里的断线标记被写成非数组时按未断线处理，不抛错", () => {
    for (const bad of [true, "heizhimu", { heizhimu: true }, 1]) {
      const vt = { 世界: { 暗流断线: bad } };
      expect(() => outlawUnrestRate(vt, "fengbeidou")).not.toThrow();
      expect(outlawUnrestRate(vt, "fengbeidou")).toBe(1);
      expect(cutOutlawLine(vt, "heizhimu").世界.暗流断线).toEqual(["heizhimu"]);
    }
  });

  it("未断线时全部作乱率为 1；断黑指姆后本路降到 CUT_SELF_RATE，三路下游同步降", () => {
    for (const id of OUTLAW_IDS) expect(outlawUnrestRate({}, id)).toBe(1);
    const vt = deepFreeze({ 世界: {} });
    const cut = cutOutlawLine(vt, "heizhimu");
    expect(vt.世界.暗流断线).toBeUndefined();
    expect(cutOutlawLine(cut, "heizhimu")).toBe(cut);
    expect(cutOutlawLine(cut, "不存在")).toBe(cut);
    expect(outlawUnrestRate(cut, "heizhimu")).toBe(CUT_SELF_RATE);
    for (const id of ["fengbeidou", "lanjingtong", "saopeizi"]) expect(outlawUnrestRate(cut, id)).toBe(CUT_SUPPLIER_RATE);
    for (const id of OUTLAW_IDS.filter((x) => !["heizhimu", "fengbeidou", "lanjingtong", "saopeizi"].includes(x))) {
      expect(outlawUnrestRate(cut, id)).toBe(1);
    }
  });

  it("市井恶行：断线后关联暗流过路作乱次数下降，未断线时种子序列不变", () => {
    const room = { name: "焚风渡", npcs: [{ name: "渡口船工", gender: "男" }, { name: "卖酥油的阿姐", gender: "女" }] };
    const count = (varTree, id) => {
      const byGroup = {};
      let total = 0;
      for (let t = 0; t < 6000; t += 1) {
        const res = maybeStartCrime({ time: t, room, innerRoomName: null, varTree, dao: { karma: 0 } });
        if (!res) continue;
        const active = res.changes.varTree(varTree).世界.市井恶行.active;
        byGroup[active.outlaw] = (byGroup[active.outlaw] || 0) + 1;
        total += 1;
      }
      return { n: byGroup[id] || 0, byGroup, total };
    };
    const base = count({ 世界: {} }, "fengbeidou");
    const unrelated = count({ 世界: { 暗流断线: ["wulagui"] } }, "fengbeidou");
    const cut = count(cutOutlawLine({ 世界: {} }, "heizhimu"), "fengbeidou");
    expect(base.n).toBeGreaterThan(10);
    expect(unrelated.byGroup).toEqual(base.byGroup);
    expect(cut.n).toBeLessThan(base.n * 0.8);
    for (const [id, n] of Object.entries(base.byGroup)) if (id !== "fengbeidou") expect(cut.byGroup[id]).toBe(n);
  });
});
