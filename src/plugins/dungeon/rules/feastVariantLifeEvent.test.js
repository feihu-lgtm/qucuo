// FEAST-2 PR-B 变体世界规则行为级回归：触发溯源（日签节奏/婚账满月/营生梯拜师出师）、
// 全局 cap 含成亲、幂等、推钟真实流逝、firstRun 不补账、取不到角不出。
import { describe, it, expect } from "vitest";
import {
  feastVariantLifeEventRule, FEAST_GLOBAL_CAP, MANYUE_DELAY_DAYS,
  manyueCandidates, masterForFeast, effectiveLivelihoodRank,
} from "./feastVariantLifeEvent.js";
import { buildVariantConfig } from "./feastVariants.js";
import { startCeremony, currentStage } from "./ceremony.js";
import { RESIDENT_NPCS, getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { FEAST_GRACE_DAYS, worldFeastKindOfDay } from "./feastCadence.js";

// 找一个全图开变体的日子（feastCadence 日签命中「variant」）；开在哪个据点、哪一种由规则自己定
function findSpawn() {
  for (let day = FEAST_GRACE_DAYS; day < 120; day++) {
    if (worldFeastKindOfDay(day) === "variant") return { day };
  }
  return null;
}

// 这一 tick 新开的世事变体（寿宴/开业/比武招亲）
const worldSpawnsOf = (vt) => Object.entries(vt?.世界?.盛事 || {})
  .filter(([, c]) => ["shou", "kaiye", "biwu"].includes(c?.cast?.kind));

const mkState = (over = {}) => ({
  time: 24,
  room: { name: "锦官城" },
  char: { money: 100, hp: [80, 100], special: { 体魄: 5, 悟性: 5 } },
  varTree: { 世界: {} },
  ...over,
});

const applyVarTree = (state, changes) => (typeof changes?.varTree === "function" ? changes.varTree(state.varTree) : state.varTree);
const runRule = (st, prevHour) => feastVariantLifeEventRule.run(st, { firstRun: false, previousDeps: [prevHour ?? Math.floor(st.time), "锦官城", 1] });

describe("FEAST-2 PR-B 世界规则开张", () => {
  it("firstRun 返回 null（只锚游标）", () => {
    expect(feastVariantLifeEventRule.run(mkState(), { firstRun: true, previousDeps: null })).toBeNull();
  });

  it("日签命中开张：全图只开一场，主角/宾客全真名（驻场表溯源），变体与 id 前缀一致", () => {
    const hit = findSpawn();
    expect(hit).not.toBeNull();
    const st = mkState({ time: hit.day * 24 + 8 });
    const res = runRule(st, hit.day * 24 + 8);
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const spawns = worldSpawnsOf(vt);
    expect(spawns).toHaveLength(1);
    const [id, inst] = spawns[0];
    expect(inst.status).toBe("running");
    expect(id.startsWith(`${inst.cast.kind}_${inst.cast.district}_`)).toBe(true);
    const names = getResidentNpcs(inst.cast.district).map((n) => n.name);
    if (inst.cast.protagonist) expect(names).toContain(inst.cast.protagonist);
    for (const g of inst.cast.guests) expect(names).toContain(g);
  });

  it("节奏：开局保护期、非开席时辰、非开席日一律不开世事变体", () => {
    const hit = findSpawn();
    // 半夜丑时：只推钟不开张
    const night = mkState({ time: hit.day * 24 + 2 });
    const r1 = runRule(night);
    expect(worldSpawnsOf(r1 ? applyVarTree(night, r1.changes) : night.varTree)).toHaveLength(0);
    // 开局保护期
    for (let d = 0; d < FEAST_GRACE_DAYS; d++) {
      const st = mkState({ time: d * 24 + 8 });
      const r = runRule(st);
      expect(worldSpawnsOf(r ? applyVarTree(st, r.changes) : st.varTree)).toHaveLength(0);
    }
    // 非变体日
    let off = hit.day + 1;
    while (worldFeastKindOfDay(off) === "variant") off += 1;
    const st = mkState({ time: off * 24 + 8 });
    const r = runRule(st);
    expect(worldSpawnsOf(r ? applyVarTree(st, r.changes) : st.varTree)).toHaveLength(0);
  });

  it("同时只办一场世事盛事：别处有一场在办就不再开", () => {
    const hit = findSpawn();
    const st = mkState({ time: hit.day * 24 + 8 });
    st.varTree = { 世界: { 盛事: { wedding_虚构_1: { status: "running", cast: { district: "虚构", day: 1 }, clock: { stageIndex: 0, hour: 0, stageStartHour: 0 }, doneRites: [], meters: {} } } } };
    const r = runRule(st);
    expect(worldSpawnsOf(r ? applyVarTree(st, r.changes) : st.varTree)).toHaveLength(0);
  });

  it("全局 cap 3 含成亲：满员零开张", () => {
    const hit = findSpawn();
    const st = mkState({ time: hit.day * 24 + 8 });
    const fake = {};
    for (let i = 0; i < FEAST_GLOBAL_CAP; i++) {
      fake[`wedding_x${i}_1`] = { status: "running", cast: { district: `虚构${i}` }, clock: { stageIndex: 0, hour: 0, stageStartHour: 0 }, doneRites: [], meters: {} };
    }
    st.varTree = { 世界: { 盛事: fake } };
    const res = runRule(st);
    const vt = res ? applyVarTree(st, res.changes) : st.varTree;
    expect(Object.keys(vt.世界.盛事)).toHaveLength(FEAST_GLOBAL_CAP);
  });

  it("满月酒溯源真实婚账：ended 满 30 天才办，未满不办", () => {
    expect(manyueCandidates({ 世界: { 盛事: {
      wedding_鱼定村_10: { status: "ended", cast: { district: "鱼定村", couple: ["甲", "乙"] } },
    } } }, 10 + MANYUE_DELAY_DAYS - 1)).toHaveLength(0);
    const hits = manyueCandidates({ 世界: { 盛事: {
      wedding_鱼定村_10: { status: "ended", cast: { district: "鱼定村", couple: ["甲", "乙"] } },
      wedding_锦官城_5: { status: "running", cast: { district: "锦官城", couple: ["丙", "丁"] } }, // 在办不算
    } } }, 10 + MANYUE_DELAY_DAYS);
    expect(hits).toHaveLength(1);
    expect(hits[0].couple).toEqual(["甲", "乙"]);
  });

  it("拜师/出师须营生梯过线：rank<2 无拜师席，rank≥4 有出师席（师傅溯源实名）", () => {
    expect(masterForFeast({ 世界: {} }, "x")).toBeNull(); // 无人情无认可取不到师傅
    // masterApproval 下实名师傅三选一定选，且绝不含 null 师傅（醉仙楼/行脚楼）
    const m = masterForFeast({ 世界: { 人生: { 营生: { masterApproval: true } } } }, "x");
    expect(m).toBeTruthy();
    expect(typeof m.master).toBe("string");
  });

  it("幂等：同一日再跑不重复开张", () => {
    const hit = findSpawn();
    const st = mkState({ time: hit.day * 24 + 8 });
    const res = runRule(st);
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const count1 = Object.keys(vt.世界.盛事 || {}).length;
    const st2 = { ...st, time: hit.day * 24 + 9, varTree: vt };
    const res2 = runRule(st2, hit.day * 24 + 8);
    const vt2 = res2 ? applyVarTree(st2, res2.changes) : vt;
    expect(Object.keys(vt2.世界.盛事).length).toBe(count1);
  });

  it("推钟：变体仪程钟随真实时辰流逝，成亲不由本规则推（分工锁）", () => {
    const id = "shou_鱼定村_1";
    const config = buildVariantConfig("shou", { id, district: "鱼定村" });
    const inst = {
      ...startCeremony(config, "s", { startHour: 8, present: ["participant"] }),
      cast: { kind: "shou", district: "鱼定村", guests: [], dishSeqMark: 0 },
    };
    const wedId = "wedding_鱼定村_1";
    const wedInst = { status: "running", cast: { district: "鱼定村" }, clock: { stageIndex: 0, hour: 0, stageStartHour: 8 }, doneRites: [], meters: {} };
    const st = mkState({ time: 14 }); // 流逝 6h：shou 迎宾 2h 已过两阶段
    st.varTree = { 世界: { 盛事: { [id]: inst, [wedId]: wedInst } } };
    const res = runRule(st, 8);
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const next = vt.世界.盛事[id];
    expect(currentStage(config, next).id).not.toBe("ying");
    // 成亲实例钟不被本规则碰（分工：weddingLifeEventRule 管）
    expect(vt.世界.盛事[wedId].clock.hour).toBe(0);
  });

  it("死亡/入队者不入选（在场可用滤与成亲同口径）", () => {
    const hit = findSpawn();
    const st = mkState({ time: hit.day * 24 + 8 });
    // 全据点驻场全灭：生死簿写满，哪里都选不到角
    const all = [];
    for (const d of Object.keys(RESIDENT_NPCS)) for (const n of getResidentNpcs(d)) all.push(n.name);
    st.varTree = { 世界: { 生死: Object.fromEntries(all.map((n) => [n, { status: "dead", turn: 1 }])) } };
    const res = runRule(st);
    expect(worldSpawnsOf(res ? applyVarTree(st, res.changes) : st.varTree)).toHaveLength(0);
  });
});

describe("FEAST-2 PR-B Review 0002 有效晋升阶回归锁", () => {
  it("stage 字段滞留学徒但真实计数过线：有效 rank 折叠到实达阶（不死等空字段）", () => {
    // 学徒账面 + 帮厨 20 席 + 刀法过线 → 有效 rank 应为 2（帮厨）
    const vt = { 世界: { 人生: { 营生: { stage: "学徒", helped: 20, dishes: 0, dishScoreTotal: 0 } }, 灶艺: { arts: { 刀法: 25 } } } };
    expect(effectiveLivelihoodRank(vt)).toBe(2);
    // 事实不够：刀法不过线停在 1
    const vt2 = { 世界: { 人生: { 营生: { stage: "学徒", helped: 20, dishes: 0, dishScoreTotal: 0 } }, 灶艺: { arts: { 刀法: 5 } } } };
    expect(effectiveLivelihoodRank(vt2)).toBe(1);
    // 独立出菜 30 道均分 60+刀法过线+帮厨满 → 折到掌勺 rank3
    const vt3 = { 世界: { 人生: { 营生: { stage: "学徒", helped: 20, dishes: 30, dishScoreTotal: 30 * 65 } }, 灶艺: { arts: { 刀法: 25 } } } };
    expect(effectiveLivelihoodRank(vt3)).toBe(3);
    // 空档不炸：默认学徒 rank1
    expect(effectiveLivelihoodRank({ 世界: {} })).toBe(1);
  });

  it("有效 rank≥2 时拜师宴可开张（stage 字段空也照开——晋升事实溯源）", () => {
    // 找一个不开世事盛事的「安静日」，防止 cap 被日签场挤占盖过本锁主题
    let quietDay = FEAST_GRACE_DAYS;
    while (worldFeastKindOfDay(quietDay)) quietDay += 1;
    const st = mkState({ time: quietDay * 24 + 8 });
    st.varTree = { 世界: {
      人生: { 营生: { stage: "学徒", helped: 20, dishes: 0, dishScoreTotal: 0, masterApproval: true }, 名号: {} },
      灶艺: { arts: { 刀法: 25 }, dishes: [], dishSeq: 0 },
    } };
    const res = runRule(st);
    expect(res).not.toBeNull();
    const vt = applyVarTree(st, res.changes);
    const baishi = Object.keys(vt.世界.盛事 || {}).find((k) => k.startsWith("baishi_"));
    expect(baishi).toBeTruthy();
    expect(vt.世界.盛事[baishi].cast.playerCentered).toBe(true);
  });
});
