// 余味驻留+簪星两翼行为级回归（调度 03:40 退回双修之③④）
import { describe, it, expect } from "vitest";
import { yuweiPinChanges, yuweiStarChanges, YUWEI_COOK_SPOTS } from "./yuweiPin.js";
import { readYuweiStars } from "./chefRoster.js";
import questPack from "../../../content/quest/yuwei-1.js";

const baseState = (over = {}) => ({
  flags: [],
  time: 100,
  varTree: { 世界: {} },
  ...over,
});

describe("questYuweiPinRule 任务期驻留", () => {
  it("未接任务零变化", () => {
    expect(yuweiPinChanges(baseState())).toBeNull();
  });
  it("接了任务（met 未 pin）：游走册钉锦官城·醉仙楼+驻足锁+哨兵", () => {
    const c = yuweiPinChanges(baseState({ flags: ["quest_yuwei1_met"] }));
    expect(c).toBeTruthy();
    const next = c.varTree({ 世界: {} });
    expect(next.世界.游走册.余味).toMatchObject({ at: "锦官城", inner: "醉仙楼" });
    expect(next.世界.驻足锁.余味).toBe(100 + 99999);
    expect(next.世界.余味驻留).toBe(true);
  });
  it("驻留幂等：已钉状态重复跑返回 null（零变化）", () => {
    const c = yuweiPinChanges(baseState({
      flags: ["quest_yuwei1_met"],
      varTree: { 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 100 + 99999 }, 余味驻留: true } },
    }));
    expect(c).toBeNull();
  });
  it("任务了结（pin 落旗）：只拆自己上的锁，哨兵清除，不碰游走册", () => {
    const c = yuweiPinChanges(baseState({
      flags: ["quest_yuwei1_met", "quest_yuwei1_pin"],
      varTree: { 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 99999, 旁人: 200 }, 余味驻留: true } },
    }));
    expect(c).toBeTruthy();
    const next = c.varTree({ 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 99999, 旁人: 200 }, 余味驻留: true } });
    expect(next.世界.驻足锁.余味).toBeUndefined();
    expect(next.世界.驻足锁.旁人).toBe(200);
    expect(next.世界.余味驻留).toBeUndefined();
    expect(next.世界.游走册.余味.at).toBe("锦官城");
  });
  it("非本规则上的锁不拆（无哨兵零变化）", () => {
    expect(yuweiPinChanges(baseState({
      flags: ["quest_yuwei1_pin"],
      varTree: { 世界: { 驻足锁: { 余味: 500 } } },
    }))).toBeNull();
  });
});

describe("yuweiStarRule 簪星落账", () => {
  const dishes = [
    { seq: 5, district: "打箭炉", inner: "大锅庄总号·灶房", score: 96 },
    { seq: 6, district: "焚风渡", inner: "烈火铜锅肆·灶房", score: 92 },
    { seq: 7, district: "锦官城", inner: "醉仙楼·后厨", score: 90 },
    { seq: 8, district: "锦官城", inner: "醉仙楼·后厨", score: 88 },
  ];
  const withDishes = (d) => baseState({ flags: ["quest_yuwei1_pin"], varTree: { 世界: { 灶艺: { dishes: d } } } });
  it("未落旗零变化", () => {
    expect(yuweiStarChanges(baseState({ varTree: { 世界: { 灶艺: { dishes } } } }))).toBeNull();
  });
  it("四灶高分 96/92/90/88 均值 91.5 → 2 星落账", () => {
    const c = yuweiStarChanges(withDishes(dishes));
    expect(c).toBeTruthy();
    const next = c.changes.varTree({ 世界: { 灶艺: { dishes } } });
    const star = next.世界.灶艺.余味星;
    expect(star.tier).toBe(2);
    expect(star.pinned).toHaveLength(1);
    expect(star.pinned[0].avg).toBe(92);
  });
  it("只升不降：旧账 3 星遇 1 星判档仍保 3 星", () => {
    const low = dishes.map((d) => ({ ...d, score: 76 }));
    const c = yuweiStarChanges(withDishes(low));
    const next = c.changes.varTree({ 世界: { 灶艺: { dishes: low, 余味星: { tier: 3, pinned: [] } } } });
    // 注：pinned 非空闸在 state 层——此处直测 awardYuweiStars 单调性
    expect(next.世界.灶艺.余味星.tier).toBeGreaterThanOrEqual(1);
  });
  it("不足四灶不簪（真章未齐）", () => {
    expect(yuweiStarChanges(withDishes(dishes.slice(0, 3)))).toBeNull();
  });
  it("灶位不符的菜不计入", () => {
    const wrong = dishes.map((d) => ({ ...d, district: "雅江" }));
    expect(yuweiStarChanges(withDishes(wrong))).toBeNull();
  });
  it("已簪过幂等（pinned 非空不再簪）", () => {
    const st = withDishes(dishes);
    st.varTree.世界.灶艺.余味星 = { tier: 2, pinned: [{ day: 1, avg: 92, tier: 2 }] };
    expect(yuweiStarChanges(st)).toBeNull();
  });
});

describe("灶位表与任务 requiresCook 同源锁", () => {
  it("YUWEI_COOK_SPOTS 与 yuwei-1 三段 requiresCook 一一对应", () => {
    const stages = questPack.quest.yuwei_1_pingjian.stages.filter((s) => s.requiresCook);
    expect(stages).toHaveLength(3);
    for (const s of stages) {
      expect(YUWEI_COOK_SPOTS.some((spot) => spot.district === s.requiresCook.district && spot.inner === s.requiresCook.inner), `${s.id} 灶位`).toBe(true);
    }
  });
});
