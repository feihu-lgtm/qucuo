// FEAST-2 Review 0001 回归锁：将散未散的空壳不占并发额——长跳转跨午夜不挤没当日婚礼。
import { describe, it, expect } from "vitest";
import { projectedRunningFeasts } from "./feastCap.js";
import { buildVariantConfig } from "./feastVariants.js";
import { buildWeddingConfig } from "./weddingFeast.js";
import { startCeremony } from "./ceremony.js";

describe("FEAST-2 并发额投影", () => {
  it("本 tick 内钟耗尽的盛事不占额（投影散席）；余量还长的照占", () => {
    const id = "shou_鱼定村_1";
    const config = buildVariantConfig("shou", { id, district: "鱼定村" });
    // 全程 2+3+1=6 时辰：startHour 0，elapsed 6 正好散尽
    const inst = { ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }), cast: { kind: "shou", district: "鱼定村" } };
    const vt = { 世界: { 盛事: { [id]: inst } } };
    expect(projectedRunningFeasts(vt, 0)).toBe(1); // 无流逝全占
    expect(projectedRunningFeasts(vt, 1)).toBe(1); // 流逝 1 还在办
    expect(projectedRunningFeasts(vt, 6)).toBe(0); // 流逝 6 全程耗尽→散席不占额
    expect(projectedRunningFeasts(vt, 24)).toBe(0); // 长跳转跨午夜更不占
  });

  it("婚礼与变体同口径投影；非 running/未知 id 不炸", () => {
    const wid = "wedding_鱼定村_1";
    const wconfig = buildWeddingConfig({ id: wid, district: "鱼定村" });
    const winst = { ...startCeremony(wconfig, "s", { startHour: 0, present: ["participant"] }), cast: { district: "鱼定村" } };
    const vt = { 世界: { 盛事: { [wid]: winst, mystery_1: { status: "running", cast: {} }, done_1: { status: "ended" } } } };
    // 婚礼全程 3+2+2+2+3+2=14 时辰
    expect(projectedRunningFeasts(vt, 14)).toBe(1); // 婚礼散、mystery 无法投影仍占
    expect(projectedRunningFeasts(vt, 1)).toBe(2);
    expect(projectedRunningFeasts(undefined, 5)).toBe(0); // 旧档无字段不炸
  });

  it("FEAST-6 Review 锁：在办大赛不占宴事并发额——有无 cookoff 计数逐字一致", () => {
    const wid = "wedding_鱼定村_1";
    const wconfig = buildWeddingConfig({ id: wid, district: "鱼定村" });
    const winst = { ...startCeremony(wconfig, "s", { startHour: 0, present: ["participant"] }), cast: { district: "鱼定村" } };
    const cookoff = { status: "running", cast: { kind: "cookoff", cityKey: "jinguan", district: "锦官城" } };
    const base = { 世界: { 盛事: { [wid]: winst } } };
    const withCookoff = { 世界: { 盛事: { [wid]: winst, cookoff_jinguan_30: cookoff } } };
    for (const elapsed of [0, 1, 6, 14, 24]) {
      expect(projectedRunningFeasts(withCookoff, elapsed)).toBe(projectedRunningFeasts(base, elapsed));
    }
    // 大赛散场后同样不占
    const ended = { 世界: { 盛事: { cookoff_jinguan_30: { ...cookoff, status: "ended" } } } };
    expect(projectedRunningFeasts(ended, 0)).toBe(0);
  });
});

describe("婚丧嫁娶据点月限与已婚/主角去重", () => {
  it("每据点 30 天内合计最多一次婚丧嫁娶（跨成亲/寿宴/白事生效）且已婚者记入 marriedNamesOf", async () => {
    const { districtHasRecentCeremony, marriedNamesOf, protagonistHostedVariantRecently, DISTRICT_CEREMONY_COOLDOWN_DAYS } = await import("./feastCap.js");
    const vt = {
      世界: {
        盛事: {
          wedding_鱼定村_3: { status: "ended", cast: { district: "鱼定村", couple: ["阿木", "卓玛"], day: 3 } },
          shou_黑风寨_1: { status: "ended", cast: { kind: "shou", district: "黑风寨", protagonist: "老阿雅婶", day: 1 } },
        },
      },
    };
    expect(DISTRICT_CEREMONY_COOLDOWN_DAYS).toBe(30);
    expect(districtHasRecentCeremony(vt, "鱼定村", 9)).toBe(true);
    expect(districtHasRecentCeremony(vt, "鱼定村", 32)).toBe(true);
    expect(districtHasRecentCeremony(vt, "鱼定村", 33)).toBe(false);
    expect(districtHasRecentCeremony(vt, "黑风寨", 10)).toBe(true);
    expect(districtHasRecentCeremony(vt, "丹霞城", 10)).toBe(false);
    expect(marriedNamesOf(vt).has("阿木")).toBe(true);
    expect(marriedNamesOf(vt).has("卓玛")).toBe(true);
    expect(protagonistHostedVariantRecently(vt, "shou", "老阿雅婶", 200, 360)).toBe(true);
    expect(protagonistHostedVariantRecently(vt, "shou", "老阿雅婶", 361, 360)).toBe(false);
  });
});
