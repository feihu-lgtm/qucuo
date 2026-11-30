// 存档窗口丢奖实证（券账持久化修复）行为级测试。
// 实证现状：银两同步已扣、第二段演绎未完时存档再读档——heldWarrants 纯内存
// 蒸发，券面器物永不授予（玩家白花钱）。
import { describe, it, expect } from "vitest";
import { settleRoadEventChoice } from "./settle.js";
import { rollRoadEvent } from "../../domain/rules/livingWorld/roadEvents.js";

const makeState = () => ({
  time: 100,
  char: { special: { 气运: 5, 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5 }, silver: 500, hp: [100, 100], attrs: {} },
  varTree: { 世界: {} },
  flags: [], inv: [], kungfu: [], companionState: {}, room: { name: "打箭炉", npcs: [] },
  questProgress: {}, exp: {}, pot: {}, dao: {},
});

function scanWarrantCase() {
  for (let attempt = 0; attempt < 400; attempt++) {
    const state = makeState();
    const roll = rollRoadEvent(state, "打箭炉", { rng: Math.random, luck: 5 });
    if (!roll) continue;
    for (const key of ["main", "alt"]) {
      const settled = settleRoadEventChoice({ roll, optionKey: key, state, rng: () => 0.01, luck: 5 });
      if (settled.heldWarrants?.length) return { roll, key, state, settled };
    }
  }
  return null;
}

const found = scanWarrantCase();
const applyVarTree = (state, changes) =>
  typeof changes.varTree === "function" ? changes.varTree(state.varTree) : state.varTree;

describe("券账持久化（存档窗口丢奖修复）", () => {
  it("结算同步段：heldWarrants 随 varTree 落盘（roadPendingWarrants）", () => {
    expect(found).toBeTruthy();
    const tree = applyVarTree(found.state, found.settled.changes);
    const idSeed = `${found.roll.eventId}_${found.roll.turn}`;
    expect(tree.roadPendingWarrants?.[idSeed]?.heldWarrants?.length).toBe(found.settled.heldWarrants.length);
    // 落盘的券账可 JSON 序列化（存档通道硬要求）
    expect(() => JSON.stringify(tree.roadPendingWarrants)).not.toThrow();
  });

  it("读档补结：pending 券保底授予且同一把清账，再调幂等不重发", async () => {
    const { settlePendingWarrantsAfterLoad } = await import("../../app/hooks/roadResolutionBackfill.js");
    const tree = applyVarTree(found.state, found.settled.changes);
    const loadedState = { ...found.state, varTree: JSON.parse(JSON.stringify(tree)) };
    const applied = [];
    const yes = settlePendingWarrantsAfterLoad({
      getState: () => loadedState,
      apply: (r) => applied.push(r),
    });
    expect(yes).toBe(true);
    expect(applied.length).toBeGreaterThan(0);
    // 授予与清账同一把 changes：器物/武学落账 + roadPendingWarrants 清空
    const all = applied[applied.length - 1];
    const tree2 = typeof all.changes.varTree === "function" ? all.changes.varTree(loadedState.varTree) : loadedState.varTree;
    expect(tree2.roadPendingWarrants?.[`${found.roll.eventId}_${found.roll.turn}`]).toBeUndefined();
    const hasGrant = Object.keys(all.changes).some((k) => ["inv", "kungfu", "skills"].includes(k));
    expect(hasGrant).toBe(true);
    // 幂等：清账后的 tree 再补结不再授予
    const again = [];
    const no = settlePendingWarrantsAfterLoad({
      getState: () => ({ ...loadedState, varTree: tree2 }),
      apply: (r) => again.push(r),
    });
    expect(no).toBe(false);
    expect(again).toHaveLength(0);
  });

  it("多笔 pending 合并落盘：两笔券都到手不互相覆盖（Review 实证）", async () => {
    const { settlePendingWarrantsAfterLoad } = await import("../../app/hooks/roadResolutionBackfill.js");
    const tree = applyVarTree(found.state, found.settled.changes);
    // 复制出第二笔不同 idSeed 的 pending（同券异事件）
    const rec = tree.roadPendingWarrants[`${found.roll.eventId}_${found.roll.turn}`];
    // 第二笔是不同事件的真券——warrantId/fact 都按 evtB 换籍（同券同 id 幂等去重是合法行为）
    const cloned = rec.heldWarrants.map((h, i) => ({
      warrant: { ...h.warrant, warrantId: `rdw_evtB_200_${i}`, factId: `rdw_evtB_200_${i}` },
      fact: { ...h.fact, id: `fB_${i}`, warrant: { ...h.fact.warrant, warrantId: `rdw_evtB_200_${i}` } },
    }));
    tree.roadPendingWarrants["evtB_200"] = { roll: { eventId: "evtB", turn: 200 }, heldWarrants: cloned };
    const loadedState = { ...found.state, varTree: JSON.parse(JSON.stringify(tree)) };
    const applied = [];
    settlePendingWarrantsAfterLoad({ getState: () => loadedState, apply: (r) => applied.push(r) });
    expect(applied).toHaveLength(1); // 单次合并落盘
    const all = applied[0];
    // 两笔券的授予同表共存（整表应用后件数翻倍）
    for (const root of ["inv", "kungfu", "skills"]) {
      if (!all.changes[root]) continue;
      const list = typeof all.changes[root] === "function" ? all.changes[root](found.state[root] || []) : all.changes[root];
      expect(list.length).toBeGreaterThanOrEqual(2);
    }
    const tree2 = typeof all.changes.varTree === "function" ? all.changes.varTree(loadedState.varTree) : loadedState.varTree;
    expect(tree2.roadPendingWarrants).toBeUndefined();
  });

  it("正常演绎路径清账：settleWarrants 的落账 changes 同时清掉同 idSeed 记录", async () => {
    const { startRoadResolution } = await import("../../app/hooks/roadResolutionBackfill.js");
    const idSeed = `${found.roll.eventId}_${found.roll.turn}`;
    const tree = applyVarTree(found.state, found.settled.changes);
    expect(tree.roadPendingWarrants?.[idSeed]).toBeTruthy();
    const state = { ...found.state, varTree: tree };
    const applied = [];
    startRoadResolution(
      { roll: found.roll, outcome: {}, heldWarrants: found.settled.heldWarrants },
      {
        getState: () => state,
        canAsk: () => false, // 无 AI——走保底落地路径
        apply: (r) => applied.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    const settleApply = applied.find((a) => a.changes && Object.keys(a.changes).length);
    expect(settleApply).toBeTruthy();
    const tree2 = typeof settleApply.changes.varTree === "function" ? settleApply.changes.varTree(state.varTree) : state.varTree;
    expect(tree2.roadPendingWarrants?.[idSeed]).toBeUndefined();
  });
});
