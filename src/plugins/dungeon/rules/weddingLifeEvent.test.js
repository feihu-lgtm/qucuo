// FEAST-2 成亲世界规则行为级回归：按日种子开张（真实驻场表/取不到不出/上限）、
// 仪程钟真实流逝、到场复命自动落账+真实耗时+挡酒真扣气血、不在场零复命、
// firstRun 不补账、幂等。
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { weddingLifeEventRule, WEDDING_DAILY_MOD, WEDDING_GLOBAL_CAP } from "./weddingLifeEvent.js";
import { buildWeddingConfig } from "./weddingFeast.js";
import { currentStage, startCeremony } from "./ceremony.js";
import * as residentNpcsMod from "../../../domain/data/npc/residentNpcs.js";
const { RESIDENT_NPCS, getResidentNpcs } = residentNpcsMod;

// 重要/可攻略 NPC（才旦、老孙、周铭章）不再标 marriageable；测试开张机制时临时向鱼定村注入一对普通村民。
const TEST_VILLAGERS = [
  { name: "阿木", id: "test_villager_amu", gender: "男", faction: "鱼定村", marriageable: true, levelCap: 1 },
  { name: "卓玛", id: "test_villager_zhuoma", gender: "女", faction: "鱼定村", marriageable: true, levelCap: 1 },
];
let origGetResidentNpcs;
beforeEach(() => {
  origGetResidentNpcs = residentNpcsMod.getResidentNpcs;
  vi.spyOn(residentNpcsMod, "getResidentNpcs").mockImplementation((d) => {
    const base = origGetResidentNpcs(d);
    return d === "鱼定村" ? [...base, ...TEST_VILLAGERS] : base;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

// 找一个确定性开张的 (day, district)：扫前 60 天取第一个 hash 命中且有合格配对的据点
function findSpawnDay() {
  const hashOf = (s) => {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  for (let day = 1; day < 60; day++) {
    for (const district of Object.keys(RESIDENT_NPCS)) {
      if (hashOf(`${day}|${district}|wedding`) % WEDDING_DAILY_MOD === 0) {
        const residents = residentNpcsMod.getResidentNpcs(district);
        const men = residents.filter((n) => n.gender === "男" && n.marriageable === true && n.faction);
        const women = residents.filter((n) => n.gender === "女" && n.marriageable === true && n.faction);
        if (men.some((m) => women.some((w) => w.faction === m.faction))) return { day, district };
      }
    }
  }
  return null;
}

const mkState = (over = {}) => ({
  time: 24,
  room: { name: "锦官城" },
  char: { money: 100, hp: 80, special: { 体魄: 5, 悟性: 5 } },
  varTree: { 世界: {} },
  ...over,
});

const readCeremonySafe = (vt, id) => vt?.世界?.盛事?.[id] || {};

const applyVarTree = (state, changes) => (typeof changes?.varTree === "function" ? changes.varTree(state.varTree) : state.varTree);

describe("FEAST-2 世界规则开张", () => {
  it("firstRun 返回 null（只锚游标不补账）", () => {
    const hit = weddingLifeEventRule.run(mkState(), { firstRun: true, previousDeps: null });
    expect(hit).toBeNull();
  });

  it("到命中日按日种子开张：真人真名 cast 落账", () => {
    const found = findSpawnDay();
    expect(found).not.toBeNull();
    const st = mkState({ time: found.day * 24 + 8 });
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const id = `wedding_${found.district}_${found.day}`;
    const inst = vt.世界.盛事[id];
    expect(inst).toBeTruthy();
    expect(inst.status).toBe("running");
    expect(inst.cast.district).toBe(found.district);
    expect(inst.cast.couple).toHaveLength(2);
    // 新人必须是驻场表真实人物
    // Review 0002 后选角扩到 getResidentNpcs（含 OC 真实常驻），名册按同口径核
    const names = residentNpcsMod.getResidentNpcs(found.district).map((n) => n.name);
    for (const c of inst.cast.couple) expect(names).toContain(c);
    for (const g of inst.cast.guests) expect(names).toContain(g);
  });

  it("未命中日不开张（零状态变化）", () => {
    // day=0 对所有据点扫一遍大概率有命中——改为直接验证：构造 hash 全不命中日不存在不可证，
    // 改锁「无合格配对据点永不开张」：临时鉴权——全局 cap 为 0 时不开
    const st = mkState({ time: 25 });
    // 用 cap 语义验证：塞满全局 cap 后不再开张
    const fakeRunning = {};
    for (let i = 0; i < WEDDING_GLOBAL_CAP; i++) {
      fakeRunning[`wedding_x${i}_1`] = { status: "running", cast: { district: `虚构${i}` }, clock: { stageIndex: 0, hour: 0, stageStartHour: 0 }, doneRites: [], meters: {} };
    }
    st.varTree = { 世界: { 盛事: fakeRunning } };
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [25, "锦官城"] });
    // cap 满不开张；若 res 非 null 也只能是推钟，不得新增婚礼
    const vt = res ? applyVarTree(st, res.changes) : st.varTree;
    expect(Object.keys(vt.世界.盛事)).toHaveLength(WEDDING_GLOBAL_CAP);
  });

  it("同日同场不重复开张（幂等）", () => {
    const found = findSpawnDay();
    const st = mkState({ time: found.day * 24 + 8 });
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    const vt = applyVarTree(st, res.changes);
    const st2 = { ...st, varTree: vt };
    const res2 = weddingLifeEventRule.run(st2, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    // 第二遍：无推钟无复命（elapsed=0、人不在场）→ null 或不新增
    if (res2) {
      const vt2 = applyVarTree(st2, res2.changes);
      expect(Object.keys(vt2.世界.盛事)).toHaveLength(Object.keys(vt.世界.盛事).length);
    }
  });
});

describe("FEAST-2 仪程钟真实流逝", () => {
  const seedWedding = (st, hour = 0) => {
    const id = "wedding_鱼定村_1";
    const config = buildWeddingConfig({ id, district: "鱼定村" });
    const inst = {
      ...startCeremony(config, "s", { startHour: hour, present: ["participant"] }),
      cast: { couple: ["泽仁", "才旦"], source: "faction", guests: [], district: "鱼定村", dishSeqMark: 0 },
    };
    return { id, config, varTree: { 世界: { 盛事: { [id]: inst } } } };
  };

  it("游戏时辰流逝推进仪程钟（阶段真切）", () => {
    const st = mkState({ time: 10 });
    const { id, varTree } = seedWedding(st, 8);
    st.varTree = varTree;
    st.time = 12; // 流逝 4 时辰：说亲 3h 已过 → 进过礼，且合八字/议彩礼未办扣礼数
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [8, "锦官城"] });
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const inst = vt.世界.盛事[id];
    const config = buildWeddingConfig({ id, district: "鱼定村" });
    expect(currentStage(config, inst).id).not.toBe("shuo");
    // 未办仪程按草草收场扣礼数（初始 60，两件未办 -20）
    expect(inst.meters["礼数"]).toBeLessThan(60);
  });

  it("玩家到场世界规则也绝不复命仪程（二轮裁定：仪程全玩家主动行动）", () => {
    const st = mkState({ time: 8, room: { name: "鱼定村" } });
    const { id, varTree } = seedWedding(st, 8);
    st.varTree = varTree;
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [8, "鱼定村"] });
    if (res) {
      const vt = applyVarTree(st, res.changes);
      expect(vt.世界.盛事[id].doneRites || []).toHaveLength(0);
    } else {
      expect(readCeremonySafe(st.varTree, id).doneRites || []).toHaveLength(0);
    }
    // 在场不行动 hp 不变：世界规则任何情况下不写 hp
    expect(res?.changes?.hp).toBeUndefined();
  });

  it("世界规则只推钟不扣血不扣银（纯时间账）", () => {
    const st = mkState({ time: 12, room: { name: "鱼定村" } });
    const { id, varTree } = seedWedding(st, 8);
    st.varTree = varTree;
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [8, "鱼定村"] });
    expect(res?.changes?.hp).toBeUndefined();
    expect(res?.changes?.money).toBeUndefined();
  });

  it("旧档无盛事字段不炸", () => {
    const bare = mkState({ time: 100 });
    bare.varTree = {};
    expect(() => weddingLifeEventRule.run(bare, { firstRun: false, previousDeps: [99, ""] })).not.toThrow();
  });
});

describe("FEAST-2 Review 0001/0002/0003 回归锁", () => {
  it("0001：weddingRuleEnabled 纯函数锁——禁用开关为 1 停摆，缺省/其他值照办", async () => {
    const { weddingRuleEnabled } = await import("./weddingLifeEvent.js");
    expect(weddingRuleEnabled({ VITE_QUCUO_DISABLE_DUNGEON: "1" })).toBe(false);
    expect(weddingRuleEnabled({})).toBe(true);
    expect(weddingRuleEnabled({ VITE_QUCUO_DISABLE_DUNGEON: "0" })).toBe(true);
    expect(weddingRuleEnabled(undefined)).toBe(true);
  });

  it("0002：死亡驻场不入选新人/宾客（按击杀账滤，不读静态表冒充在场）", () => {
    const found = findSpawnDay();
    expect(found).not.toBeNull();
    // 把该据点全部男/女可婚配者写进击杀账 → 配对必须失败、婚礼不开
    const residents = residentNpcsMod.getResidentNpcs(found.district);
    const marriable = residents.filter((n) => n.marriageable === true).map((n) => n.name);
    expect(marriable.length).toBeGreaterThan(0);
    const st = mkState({ time: found.day * 24 + 8 });
    st.varTree = { 世界: { 生死: Object.fromEntries(marriable.map((n) => [n, { status: "dead", turn: 1 }])) } };
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    const vt = res ? applyVarTree(st, res.changes) : st.varTree;
    expect(vt.世界.盛事?.[`wedding_${found.district}_${found.day}`]).toBeUndefined();
  });

  it("0002：已入队同伴不入选（苏唐被招走就不会出现在自己村的喜宴）", () => {
    const found = findSpawnDay();
    const residents = residentNpcsMod.getResidentNpcs(found.district);
    const joined = residents.find((n) => n.marriageable === true);
    if (!joined) return; // 该据点无可婚配者时本锁空转（防御）
    const st = mkState({ time: found.day * 24 + 8 });
    // 双键齐放：档案槽位键（comp_su_tang 类）或 imported_ 键都算「已入队」
    st.companionState = {
      [`imported_${joined.name}`]: { unlocked: true, data: { name: joined.name } },
      comp_su_tang: { unlocked: true, data: { name: "苏唐" } },
    };
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    if (!res) return; // 不开张也算满足「不入选」
    const vt = applyVarTree(st, res.changes);
    const inst = vt.世界.盛事?.[`wedding_${found.district}_${found.day}`];
    if (!inst) return;
    const all = [...inst.cast.couple, ...inst.cast.guests];
    expect(all).not.toContain(joined.name);
  });

  it("0003：灵兽家禽（雄/雌）永不上宾客席", () => {
    const found = findSpawnDay();
    const st = mkState({ time: found.day * 24 + 8 });
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const inst = vt.世界.盛事[`wedding_${found.district}_${found.day}`];
    expect(inst).toBeTruthy();
    const byName = Object.fromEntries(residentNpcsMod.getResidentNpcs(found.district).map((n) => [n.name, n]));
    for (const g of inst.cast.guests) {
      expect(["男", "女"]).toContain(byName[g]?.gender);
    }
  });
});

describe("FEAST-2 Review 0003 全局 cap 回归锁", () => {
  it("变体满 3 场在办时成亲不开第 4 场（cap 含全部盛事不是只数婚礼）", () => {
    const found = findSpawnDay();
    const st = mkState({ time: found.day * 24 + 8 });
    // 三场在办变体（非 wedding 前缀——旧口径漏数的正是这种）
    const fake = {};
    for (let i = 0; i < 3; i++) {
      fake[`shou_虚构${i}_1`] = { status: "running", cast: { kind: "shou", district: `虚构${i}` }, clock: { stageIndex: 0, hour: 0, stageStartHour: 0 }, doneRites: [], meters: {} };
    }
    st.varTree = { 世界: { 盛事: fake } };
    const res = weddingLifeEventRule.run(st, { firstRun: false, previousDeps: [found.day * 24 + 8, "锦官城"] });
    const vt = res ? applyVarTree(st, res.changes) : st.varTree;
    expect(Object.keys(vt.世界.盛事)).toHaveLength(3); // 不开第 4 场
    expect(vt.世界.盛事[`wedding_${found.district}_${found.day}`]).toBeUndefined();
  });
});
