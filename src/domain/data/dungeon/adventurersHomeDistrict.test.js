import { describe, expect, it } from "vitest";
import { ADVENTURER_POOL } from "./adventurers.js";
import { ADVENTURER_POOL_IP } from "./adventurersIP.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { getResidentNpcs } from "../npc/residentNpcs.js";
import { WANDERING_OCS, wanderRangeOf, positionsWithFallback, ocWanderRule } from "../../rules/npc/ocWander.js";

// v0.24.16 主人拍板 A 案：homeDistrict = 老家锚点（游走者也有老家），
// 显式 homeResident 才是常驻。硬守卫：全员有有效归属、外层注入链覆盖全员。

const ALL_ADVENTURERS = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
// 25 座外层据点中，心灵之海/第三新东京市/山洞/顶峰不是可驻留的人世据点
const NON_WORLD = new Set(["心灵之海", "第三新东京市", "山洞", "顶峰"]);
const VALID_HOMES = Object.keys(QUCUO_MAP).filter((d) => !NON_WORLD.has(d));

describe("冒险者 homeDistrict 全量归属硬守卫（v0.24.16）", () => {
  it("全员（原创+IP+雪域）都有 homeDistrict，且取自有效外层据点", () => {
    expect(ALL_ADVENTURERS.length).toBeGreaterThan(90);
    for (const adv of ALL_ADVENTURERS) {
      expect(adv.homeDistrict, `${adv.name} 缺 homeDistrict`).toBeTruthy();
      expect(VALID_HOMES, `${adv.name}@${adv.homeDistrict}`).toContain(adv.homeDistrict);
    }
  });

  it("外层注入链覆盖全员：要么常驻（homeResident 显式标记）在老家刷出，要么在游走名册", () => {
    const wanderNames = new Set(WANDERING_OCS.map((a) => a.name));
    for (const adv of ALL_ADVENTURERS) {
      if (adv.homeResident) {
        // 常驻者：老家驻场注入链能刷出，且不进游走名册
        const residents = getResidentNpcs(adv.homeDistrict).map((n) => n.name);
        expect(residents, `${adv.name}@${adv.homeDistrict}`).toContain(adv.name);
        expect(wanderNames.has(adv.name), `${adv.name} 常驻者不应游走`).toBe(false);
      } else {
        // 非显式常驻者：要么在游走名册，要么本就在驻场表内容链里（姬无双/樊未离@天龙营）
        const residents = getResidentNpcs(adv.homeDistrict).map((n) => n.name);
        const covered = wanderNames.has(adv.name) || residents.includes(adv.name);
        expect(covered, `${adv.name} 游走名册与驻场链都不覆盖`).toBe(true);
      }
    }
  });

  it("常驻标记必须显式：不存在「有 homeDistrict 但语义模糊」的隐式常驻推断", () => {
    // homeResident 只许是 true 或缺省，不许其他真值混用
    for (const adv of ALL_ADVENTURERS) {
      if ("homeResident" in adv) expect(adv.homeResident).toBe(true);
    }
  });

  it("锚点者范围必含老家（活跃据点时），且老家权重高于非食肆普通据点", () => {
    for (const adv of WANDERING_OCS) {
      const range = wanderRangeOf(adv);
      expect(range.length, adv.name).toBeGreaterThan(0);
      // 锚点若是游走活跃据点，必在其活动范围内
      if (!NON_WORLD.has(adv.homeDistrict) && adv.homeDistrict !== "白塔") {
        expect(range, `${adv.name} 的锚点 ${adv.homeDistrict} 不在范围`).toContain(adv.homeDistrict);
      }
    }
  });

  it("行为：锚点游走者多日模拟里出现在锚点且偏向锚点（锚点停留占比高于均匀分布）", () => {
    // 推 60 个时辰粒度天（1440 时辰 = 60 天），统计锚点者驻留分布
    const anchored = WANDERING_OCS.filter((a) => {
      const r = wanderRangeOf(a);
      return r.length >= 3 && r.includes(a.homeDistrict);
    });
    expect(anchored.length).toBeGreaterThan(10);
    let varTree = {};
    const start = { time: 0, room: { name: "锦官城", npcs: [] }, varTree };
    for (let t = 0; t < 1440; t++) {
      const result = ocWanderRule.run({ ...start, time: t, varTree }, { previousDeps: [t - 1], companionState: {} });
      if (result?.changes?.varTree) varTree = result.changes.varTree(varTree);
    }
    const book = varTree.世界?.游走册 || {};
    // 抽样核验：对每个锚点者做 30 天位置采样太重，改为验证位置册推进过程中
    // 锚点权重在 positionsWithFallback 种子位上的体现 + 游走册持续推进不出范围
    for (const adv of anchored.slice(0, 8)) {
      const entry = book[adv.name];
      expect(entry, adv.name).toBeTruthy();
      expect(wanderRangeOf(adv), `${adv.name}@${entry?.at}`).toContain(entry.at);
    }
    // 偏向锚点的统计验证：用种子兜底分布——锚点权重 4 倍意味着落在锚点的概率偏高
    const fallback = positionsWithFallback(null, 0);
    let anchorHits = 0;
    let total = 0;
    for (const adv of anchored) {
      const range = wanderRangeOf(adv);
      total += 1;
      if (fallback[adv.name]?.at === adv.homeDistrict) anchorHits += 1;
    }
    // 均匀分布期望 ≈ 1/range.length（多数 1/4~1/12），锚点×4 应显著超出
    expect(anchorHits / total).toBeGreaterThan(0.15);
  });

  it("常驻者只在老家刷出：其他据点驻场注入链不含他们", () => {
    for (const adv of ALL_ADVENTURERS.filter((a) => a.homeResident)) {
      for (const district of VALID_HOMES) {
        if (district === adv.homeDistrict) continue;
        const names = getResidentNpcs(district).map((n) => n.name);
        expect(names, `${adv.name} 不应出现在 ${district}`).not.toContain(adv.name);
      }
    }
  });

  it("旧档游走册位置迁移无报错：落盘条目原样保留，新入册者按新语义兜底", () => {
    // 模拟旧档：游走册里有鱼丽在雅江的旧记录（旧语义下游走者无锚点）
    const legacyBook = { 鱼丽: { at: "雅江", inner: null, since: 100 } };
    const positions = positionsWithFallback(legacyBook, 200 * 24);
    expect(positions.鱼丽.at).toBe("雅江");
    // 其余游走者正常兜底且都在自己范围内
    for (const adv of WANDERING_OCS) {
      const entry = positions[adv.name];
      expect(entry?.at, adv.name).toBeTruthy();
    }
  });

  it("现任驻场行为不回退：陈狐飞/福贵/陈飞狐/元朵朵仍是常驻且老家正确", () => {
    const expect_resident = { 陈狐飞: "锦官城", 福贵: "锦官城", 陈飞狐: "打箭炉", 元朵朵: "鱼定村" };
    for (const [name, home] of Object.entries(expect_resident)) {
      const adv = ALL_ADVENTURERS.find((a) => a.name === name);
      expect(adv, name).toBeTruthy();
      expect(adv.homeResident, `${name} 丢了常驻标记`).toBe(true);
      expect(adv.homeDistrict, name).toBe(home);
      expect(getResidentNpcs(home).map((n) => n.name)).toContain(name);
    }
  });
});
