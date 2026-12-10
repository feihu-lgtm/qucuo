// 起灶统一 W1-G：五坊拍子节奏、内功加速、世界.工坊 slots 落账与工坊门面单测
import { describe, expect, it } from "vitest";
import { DISTILLER_ITEM } from "./cellarBrewing.js";
import { readWorkshop } from "./qizaoLedger.js";
import {
  NEIGONG_INSTANT_THRESHOLD,
  NEIGONG_SPEED_TIERS,
  applyAiNamingToSlot,
  atWorkshop,
  computeBeatDelta,
  computeNeigongSpeedup,
  isOnSweetSpot,
  probeWorkshopChannelNeigong,
  probeWorkshopHarvest,
  probeWorkshopStart,
  probeWorkshopTend,
  settleWorkshopCancel,
  settleWorkshopChannelNeigong,
  settleWorkshopHarvest,
  settleWorkshopStart,
  settleWorkshopTend,
  slotBeatStatus,
  slotsInWorkshop,
  tickWorkshopSlots,
  uniqueSlotId,
  workshopPatch,
  workshopRule,
  workshopSlotCap,
} from "./workshopRules.js";

const DAY10_TIME = 240; // calendarOf(240).day === 10

const mkState = (over = {}) => ({
  time: DAY10_TIME,
  room: { name: "鱼定村" },
  innerRoomName: "灶房",
  inv: [],
  char: { special: { 根骨: 3, 悟性: 3, 体魄: 5, 身法: 5 } }, // 内功 = 30
  varTree: { 世界: { 驻灶: { atStove: false }, 借灶: { borrowed: {} }, 黄历: { pages: [] } } },
  ...over,
});

const applyChanges = (state, res) => {
  const ch = res?.changes || {};
  return {
    ...state,
    ...(ch.time !== undefined ? { time: ch.time } : {}),
    ...(ch.inv !== undefined ? { inv: typeof ch.inv === "function" ? ch.inv(state.inv) : ch.inv } : {}),
    ...(ch.varTree !== undefined ? { varTree: typeof ch.varTree === "function" ? ch.varTree(state.varTree) : ch.varTree } : {}),
  };
};

describe("地点闸、槽位上限与世界.工坊写账隔离", () => {
  it("溪边小屋内层与直读房名均放行，别据点拒绝", () => {
    expect(atWorkshop(mkState(), "cellar")).toBe(true);
    expect(atWorkshop(mkState({ innerRoomName: "菜园子" }), "garden")).toBe(true);
    expect(atWorkshop(mkState({ innerRoomName: "菜园子" }), "cellar")).toBe(false);
    expect(atWorkshop(mkState({ room: { name: "天都镇" }, innerRoomName: "灶房" }), "cellar")).toBe(false);
    expect(atWorkshop(mkState({ room: { name: "灶房" }, innerRoomName: undefined }), "eaves")).toBe(true);
    expect(atWorkshop(mkState(), "unknown")).toBe(false);
    expect(workshopSlotCap("cellar")).toBe(3);
    expect(workshopSlotCap("unknown")).toBe(0);
  });

  it("workshopPatch 只写 世界.工坊.slots，不破坏其他轨道账本", () => {
    const prev = { 世界: { 驻灶: { atStove: true }, 借灶: { borrowed: { k: 1 } }, 黄历: { pages: [{ day: 1 }] }, 工坊: { note: "保留" } } };
    const next = workshopPatch(prev, [{ id: "s1", workshopId: "cellar" }]);
    expect(next.世界.驻灶).toEqual({ atStove: true });
    expect(next.世界.借灶).toEqual({ borrowed: { k: 1 } });
    expect(next.世界.黄历).toEqual({ pages: [{ day: 1 }] });
    expect(next.世界.工坊.note).toBe("保留");
    expect(readWorkshop(next).slots).toHaveLength(1);
    expect(slotsInWorkshop(next, "cellar")).toHaveLength(1);
    expect(uniqueSlotId([{ id: "ws_cellar_c_1_1" }], "cellar", "c", 1)).toBe("ws_cellar_c_1_2");
  });
});

describe("内功加速 computeNeigongSpeedup", () => {
  it("内功 ≥ 50 时 instantNeigong 工艺立等可成（0 拍）", () => {
    expect(NEIGONG_INSTANT_THRESHOLD).toBe(50);
    expect(NEIGONG_SPEED_TIERS.length).toBeGreaterThanOrEqual(4);
    const instant = computeNeigongSpeedup("cellar_rice_wine", 50);
    expect(instant.instant).toBe(true);
    expect(instant.effectiveBeats).toBe(0);

    const slow = computeNeigongSpeedup("cellar_rice_wine", 20);
    expect(slow.instant).toBe(false);
    expect(slow.effectiveBeats).toBe(2);
  });

  it("非立等工艺按内功档位 + 功法/古方减拍，下限 1 拍", () => {
    const base = computeNeigongSpeedup("eaves_ham", 10); // baseBeats 7
    const ng80 = computeNeigongSpeedup("eaves_ham", 80); // -2 => 5
    const ng95 = computeNeigongSpeedup("eaves_ham", 95, { manualCut: 2, cellarBeatCut: 1 }); // -6 => 1
    expect(base.effectiveBeats).toBe(7);
    expect(ng80.effectiveBeats).toBe(5);
    expect(ng80.neigongScoreBonus).toBe(8);
    expect(ng95.effectiveBeats).toBe(1);
    expect(ng95.neigongScoreBonus).toBe(12);
  });
});

describe("自由下料开槽、拒绝零状态与酒窖 18 方端到端", () => {
  it("缺料、超料、缺蒸馏器、满槽一律拒绝且零状态变化", () => {
    const s = mkState({ inv: [{ name: "藏香猪五花" }] });
    expect(probeWorkshopStart(s, { workshopId: "eaves", craftId: "eaves_cured_pork", materials: ["藏香猪五花"] }).pass).toBe(false);
    const refused = settleWorkshopStart(s, { workshopId: "eaves", craftId: "eaves_cured_pork", materials: ["藏香猪五花"] });
    expect(refused.changes).toEqual({});
    expect(refused.slot).toBeNull();

    // 蒸馏烈酒无蒸馏器被拒
    const noDist = mkState({ inv: [{ name: "鱼定村青稞" }, { name: "大曲" }] });
    expect(probeWorkshopStart(noDist, { workshopId: "cellar", craftId: "cellar_distilled_baijiu", materials: ["鱼定村青稞", "大曲"] }).pass).toBe(false);

    // 满 3 槽后第 4 槽被拒
    const full = mkState({
      inv: [{ name: "野韭" }, { name: "蕨菜" }],
      varTree: { 世界: { 工坊: { slots: [
        { id: "a", workshopId: "garden" }, { id: "b", workshopId: "garden" }, { id: "c", workshopId: "garden" },
      ] } } },
    });
    expect(probeWorkshopStart(full, { workshopId: "garden", craftId: "garden_leafy", materials: ["野韭"] }).pass).toBe(false);
  });

  it("酒窖自由下料命中 18 方（含蒸馏器）落账到 世界.工坊.slots 并继承古方加成与名录标签", () => {
    const s0 = mkState({
      char: { special: { 根骨: 6, 悟性: 6, 体魄: 5, 身法: 5 } }, // 内功 60
      inv: [{ name: "鱼定村青稞" }, { name: "大曲" }, { name: DISTILLER_ITEM }],
    });
    const started = settleWorkshopStart(s0, {
      workshopId: "cellar",
      craftId: "cellar_distilled_baijiu",
      materials: ["鱼定村青稞", "大曲"],
    });
    expect(started.slot).not.toBeNull();
    expect(started.slot.cellarMatch?.canonicalResult).toBe("青稞烧刀子");
    // baseBeats 5 - neigong(60 => 1) - cellarBeatCut(1) = 3
    expect(started.slot.targetBeats).toBe(3);

    const s1 = applyChanges(s0, started);
    expect(s1.inv.map((i) => i.name)).toEqual([DISTILLER_ITEM]); // 蒸馏器保留，原料已扣
    expect(readWorkshop(s1.varTree).slots).toHaveLength(1);

    // 推进 3 天后起收
    const s2 = { ...s1, time: s1.time + 24 * 3 };
    const ticked = workshopRule.run(s2);
    expect(ticked).not.toBeNull();
    const s3 = applyChanges(s2, ticked);
    expect(slotBeatStatus(readWorkshop(s3.varTree).slots[0]).ready).toBe(true);

    const harvested = settleWorkshopHarvest(s3, { slotId: started.slot.id });
    expect(harvested.product.name).toBe("青稞烧刀子");
    expect(harvested.product.tags).toContain("酒");
    expect(harvested.product.stars).toBeGreaterThanOrEqual(3);
    const s4 = applyChanges(s3, harvested);
    expect(readWorkshop(s4.varTree).slots).toHaveLength(0);
    expect(s4.inv.some((i) => i.name === "青稞烧刀子")).toBe(true);
  });
});

describe("拍子节奏、节拍照料、运功催熟与 AI 起名落槽", () => {
  it("拍子推进、甜点照料、运功催熟（每日限一次）与 AI 动态起名全链路", () => {
    const s0 = mkState({
      char: { special: { 根骨: 4, 悟性: 4, 体魄: 5, 身法: 5 } }, // 内功 40（>=30 可运功，非立等）
      inv: [{ name: "藏香猪五花", quality: "绿" }, { name: "贡措海盐", quality: "蓝" }, { name: "熊山花椒", quality: "绿" }],
    });
    const resStart = settleWorkshopStart(s0, {
      workshopId: "eaves",
      craftId: "eaves_cured_pork", // baseBeats 5, ng 40 => -1 => 4 拍
      materials: ["藏香猪五花", "贡措海盐", "熊山花椒"],
    });
    let st = applyChanges(s0, resStart);
    const slotId = resStart.slot.id;
    expect(resStart.slot.targetBeats).toBe(4);
    expect(probeWorkshopHarvest(st, { slotId }).pass).toBe(false);

    // 推进 1 天（1 拍）→ 进入甜点窗
    st = { ...st, time: st.time + 24 };
    expect(computeBeatDelta(readWorkshop(st.varTree).slots[0], 11)).toBe(1);
    const plan1 = tickWorkshopSlots(st);
    expect(plan1.slots[0].beatsDone).toBe(1);
    st = { ...st, varTree: workshopPatch(st.varTree, plan1.slots) };
    expect(isOnSweetSpot(readWorkshop(st.varTree).slots[0])).toBe(true);

    // 节拍照料：踩中甜点 +1 拍且 rhythmHits+1，同拍再照料被拒
    expect(probeWorkshopTend(st, { slotId }).pass).toBe(true);
    const tended = settleWorkshopTend(st, { slotId });
    st = applyChanges(st, tended);
    expect(readWorkshop(st.varTree).slots[0].beatsDone).toBe(2);
    expect(readWorkshop(st.varTree).slots[0].rhythmHits).toBe(1);

    // 主动运功催熟（内功 40 => +1 拍），同日二次运功被拒
    expect(probeWorkshopChannelNeigong(st, { slotId }).pass).toBe(true);
    const channeled = settleWorkshopChannelNeigong(st, { slotId });
    st = applyChanges(st, channeled);
    expect(readWorkshop(st.varTree).slots[0].beatsDone).toBe(3);
    expect(probeWorkshopChannelNeigong(st, { slotId }).pass).toBe(false);

    // 再推 2 拍（含 1 拍超拍陈化）
    const plan2 = tickWorkshopSlots(st, { beatsDelta: 2 });
    st = { ...st, varTree: workshopPatch(st.varTree, plan2.slots) };
    const beatInfo = slotBeatStatus(readWorkshop(st.varTree).slots[0]);
    expect(beatInfo.ready).toBe(true);
    expect(beatInfo.state).toBe("aged");
    expect(beatInfo.agingBonus).toBe(2);

    // AI 动态起名落槽（受 [minStars, maxStars] 钳制）
    const named = applyAiNamingToSlot(st.varTree, slotId, {
      name: "柏烟雪盐腊五花",
      stars: 5,
      tastingNote: "柏枝熏透、脂香清润，切薄片蒸熟油亮生津。",
      flavorTags: ["烟熏", "咸香"],
    }, st);
    expect(named.naming.source).toBe("ai");
    expect(named.naming.name).toBe("柏烟雪盐腊五花");
    st = { ...st, varTree: named.varTree };

    // 起收成货
    const done = settleWorkshopHarvest(st, { slotId });
    expect(done.product.name).toBe("柏烟雪盐腊五花");
    expect(done.product.tastingNote).toContain("柏枝熏透");
    expect(done.product.noRandomDrop).toBe(true);
    expect(done.product.freshnessDays).toBeNull();
  });

  it("内功不足 30 不可运功催熟；abandon/cancel 干净移除槽位", () => {
    const lowNg = mkState({
      char: { special: { 根骨: 1, 悟性: 1, 体魄: 5, 身法: 5 } }, // 内功 10
      inv: [{ name: "冰粉籽" }],
    });
    const started = settleWorkshopStart(lowNg, {
      workshopId: "coldcellar",
      craftId: "cold_ice_jelly",
      materials: ["冰粉籽"],
    });
    const s1 = applyChanges(lowNg, started);
    expect(probeWorkshopChannelNeigong(s1, { slotId: started.slot.id }).pass).toBe(false);

    const cancelled = settleWorkshopCancel(s1, { slotId: started.slot.id });
    const s2 = applyChanges(s1, cancelled);
    expect(readWorkshop(s2.varTree).slots).toHaveLength(0);
    expect(settleWorkshopCancel(s2, { slotId: "missing" }).changes).toEqual({});
  });

  it("workshopRule.deps 随天数与槽位状态变化，空槽 run 返回 null", () => {
    const empty = mkState();
    expect(workshopRule.run(empty)).toBeNull();
    expect(workshopRule.deps(empty)[0]).toBe(10);
  });
});
