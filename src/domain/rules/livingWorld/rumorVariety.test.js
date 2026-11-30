// 风声不更新+重复播报修复验收（玩家实测：「近来风声」翻来覆去两条、同文并排躺）：
// ①编队步进歇脚揣度破锁步——10 天模拟须出现多对子、多节点交手，不再天天同一对
// ②事件正文带战果轻重细节分化——同一对子再交手也不一字不差
// ③确定性不失——同 seed 两遍逐字节一致
// ④展示口同文去重——getKnownEventsForDistrict 不出两行一字不差
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../../data/livingWorld/index.js";
import { stepLivingWorld } from "./worldPulse.js";
import { getKnownEventsForDistrict } from "./projectWorld.js";

const registry = buildDefaultRegistry();

function simulate(days = 10) {
  let state = { time: 1, varTree: { 世界: {} } };
  for (let time = 1; time <= 24 * days; time += 1) {
    state = { ...state, time };
    const out = stepLivingWorld(state, registry);
    if (out) state = { ...state, varTree: out.changes.varTree(state.varTree) };
  }
  return state;
}

describe("风声分化与去重", () => {
  it("10 天模拟：多个对子、多个事发节点（破锁步）", () => {
    const state = simulate(10);
    const events = state.varTree?.世界?.事件录 || [];
    expect(events.length).toBeGreaterThan(3);
    const pairs = new Set(events.map((e) => e.id.replace(/^wev_\d+_/, "")));
    expect(pairs.size).toBeGreaterThanOrEqual(3);
    const nodes = new Set(events.map((e) => e.district));
    expect(nodes.size).toBeGreaterThanOrEqual(2);
  });

  it("事件正文带战果细节——同一对子的交手不逐字重复成同一版本", () => {
    const state = simulate(10);
    const events = state.varTree?.世界?.事件录 || [];
    // 正文须含胜负之外的伤情措辞（折/伤/退 类字眼），且整体文本多样性足够
    expect(events.some((e) => /折|伤|退|亏|挫/.test(e.text))).toBe(true);
    const uniqueRatio = new Set(events.map((e) => e.text)).size / events.length;
    expect(uniqueRatio).toBeGreaterThan(0.5);
  });

  it("确定性不失：同 seed 两遍事件录逐字节一致", () => {
    const a = simulate(5).varTree?.世界?.事件录 || [];
    const b = simulate(5).varTree?.世界?.事件录 || [];
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("展示口同文去重：一字不差的风声只留最新一条", () => {
    const mk = (id, turn, text) => ({
      id, day: 1, turn, kind: "编队冲突", text,
      district: "打箭炉", knownDistricts: ["打箭炉"],
    });
    const dup = "打箭炉一带，甲队与乙队遭遇交手，甲队占了上风。";
    const state = {
      time: 100,
      varTree: { 世界: { 事件录: [mk("wev_1", 10, dup), mk("wev_2", 20, dup), mk("wev_3", 30, "另一桩异文。")] } },
    };
    const got = getKnownEventsForDistrict(state, "打箭炉", 5);
    expect(got).toHaveLength(2);
    expect(got.map((e) => e.id)).toContain("wev_2"); // 同文留最新
    expect(got.map((e) => e.id)).not.toContain("wev_1");
    expect(new Set(got.map((e) => e.text)).size).toBe(got.length);
  });
});
