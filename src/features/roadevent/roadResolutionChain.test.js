// WO-25Q 验收：路遇两段式全链路 + 旧档降级 + 天机券编译兜底。
import { describe, it, expect } from "vitest";
import { settleRoadEventChoice, nameWarrantFacts } from "./settle.js";
import { compileEmergentItem } from "../../domain/rules/effects/compileEmergentItem.js";
import { compileEmergentSkill } from "../../domain/rules/effects/compileEmergentSkill.js";
import { materializeFacts } from "../../domain/rules/effects/materializeFacts.js";
import { parseSealJson } from "../../domain/rules/effects/sealVerifier.js";
import { buildRoadResolutionUserContent } from "../../domain/rules/prompt/calls/roadResolutionCalls.js";
import { rollRoadEvent } from "../../domain/rules/livingWorld/roadEvents.js";

const makeState = () => ({
  time: 100,
  char: { special: { 气运: 5, 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5 }, silver: 500, hp: [100, 100], attrs: {} },
  varTree: { 世界: {} },
  flags: [], inv: [], kungfu: [], companionState: {}, room: { name: "打箭炉", npcs: [] },
  questProgress: {}, exp: {}, pot: {}, dao: {},
});

// 在真实 400 件池里扫一场带天机券（warrant 事实）的路遇——覆盖 item:/skill: 码的事件。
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

describe("WO-25Q 全链路", () => {
  const found = scanWarrantCase();

  it("真实池扫得到带券路遇（item:/skill: 码在册）", () => {
    expect(found).toBeTruthy();
    for (const h of found.settled.heldWarrants) {
      expect(h.warrant.warrantId).toMatch(/^rdw_/);
      expect(["GRANT_ITEM", "BESTOW_SKILL"]).toContain(h.warrant.op);
      expect(h.warrant.conditional).toBe(false);
    }
  });

  it("同步段拆券：器物/武学不在同步 changes 落账，结算日志照常", () => {
    expect(found.settled.logs.length).toBeGreaterThan(0);
    expect(typeof found.settled.changes.varTree).toBe("function");
  });

  it("天机券编译落账——fills 填名后 materializeFacts 授名器物", () => {
    const compiledWarrants = {};
    const facts = [];
    for (const { warrant, fact } of found.settled.heldWarrants) {
      const fill = { name: "霜刃", desc: "雪域匠人打的短刀" };
      const compiled = warrant.op === "GRANT_ITEM"
        ? compileEmergentItem(warrant, fill, { luck: 5 })
        : compileEmergentSkill(warrant, fill);
      expect(compiled).toBeTruthy();
      expect(compiled.name).toBe("霜刃");
      compiledWarrants[warrant.warrantId] = compiled;
      compiledWarrants[fact.id || warrant.factId] = compiled;
      facts.push(fact);
    }
    const mat = materializeFacts(found.state, facts, compiledWarrants);
    expect(
      Object.keys(mat.changes || {}).length + (mat.patches || []).length + (mat.receipts || []).length,
    ).toBeGreaterThan(0);
  });

  it("无 fill 兜底——暂定名确定性授予不蒸发", () => {
    const rawFacts = found.settled.heldWarrants.map((h) => h.fact);
    const named = nameWarrantFacts(rawFacts, `${found.roll.eventId}_${found.roll.turn}`);
    const mat = materializeFacts(found.state, named, {});
    expect(
      Object.keys(mat.changes || {}).length + (mat.patches || []).length + (mat.logs || []).length,
    ).toBeGreaterThan(0);
  });

  it("用户切片点名券键——fills 键名与 warrantId 一致", () => {
    const content = buildRoadResolutionUserContent({
      roll: found.roll, outcome: found.settled.resolutionOutcome,
      warrants: found.settled.heldWarrants.map((h) => h.warrant),
    });
    expect(content).toContain("天机券券键");
    for (const h of found.settled.heldWarrants) expect(content).toContain(h.warrant.warrantId);
  });

  it("SEAL 解析——尾章 JSON fills 按键取用", () => {
    const data = parseSealJson('{"fills":{"rdw_ev_100_0":{"name":"霜刃","desc":"短刀"}}}');
    expect(data.fills.rdw_ev_100_0.name).toBe("霜刃");
  });

  it("旧档降级——无事件录/据点局势字段结算安全不炸", () => {
    const state = makeState();
    delete state.varTree;
    const roll = rollRoadEvent(makeState(), "打箭炉", { rng: Math.random, luck: 5 });
    if (!roll) return;
    expect(() => settleRoadEventChoice({ roll, optionKey: "leave", state, rng: () => 0 })).not.toThrow();
    const settled = settleRoadEventChoice({ roll, optionKey: "leave", state, rng: () => 0 });
    if (typeof settled.changes.varTree === "function") {
      expect(() => settled.changes.varTree(undefined)).not.toThrow();
    }
  });
});
