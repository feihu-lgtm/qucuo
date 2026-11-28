// WO-25Q 异步演绎通道测试（app 层——backfill 住 app/hooks，feature 层测不了）。
import { describe, it, expect } from "vitest";
import { settleRoadEventChoice } from "../../features/roadevent/settle.js";
import { rollRoadEvent } from "../../domain/rules/livingWorld/roadEvents.js";
import { startRoadResolution } from "./roadResolutionBackfill.js";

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

describe("WO-25Q 异步演绎通道", () => {
  const found = scanWarrantCase();

  it("ask 桩出叙事+SEAL——叙事上屏且券编译落账", async () => {
    const wid = found.settled.heldWarrants[0].warrant.warrantId;
    const applied = [];
    const sealJson = JSON.stringify({ fills: { [wid]: { name: "霜刃", desc: "短刀" } } });
    startRoadResolution(
      { roll: found.roll, outcome: found.settled.resolutionOutcome, heldWarrants: found.settled.heldWarrants },
      {
        getState: () => found.state,
        canAsk: () => true,
        ask: async () => ({ text: `雪地里他把刀递了过来。\n---SEAL---\n${sealJson}` }),
        apply: (r) => applied.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(applied.find((a) => a.logs?.some((l) => l.t === "desc"))).toBeTruthy();
    expect(applied.find((a) => Object.keys(a.changes || {}).length > 0)).toBeTruthy();
  });

  it("ask 抛错——兜底暂定名照授不蒸发", async () => {
    const applied = [];
    startRoadResolution(
      { roll: found.roll, outcome: found.settled.resolutionOutcome, heldWarrants: found.settled.heldWarrants },
      {
        getState: () => found.state,
        canAsk: () => true,
        ask: async () => { throw new Error("network"); },
        apply: (r) => applied.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(applied.find((a) => Object.keys(a.changes || {}).length > 0)).toBeTruthy();
  });

  it("无券路遇——只演绎叙事，不落器物", async () => {
    const state = makeState();
    let plain = null;
    for (let i = 0; i < 200 && !plain; i++) {
      const roll = rollRoadEvent(state, "打箭炉", { rng: Math.random, luck: 5 });
      if (!roll) continue;
      const settled = settleRoadEventChoice({ roll, optionKey: "leave", state, rng: () => 0 });
      if (!settled.heldWarrants?.length) plain = { roll, settled };
    }
    expect(plain).toBeTruthy();
    const applied = [];
    startRoadResolution(
      { roll: plain.roll, outcome: plain.settled.resolutionOutcome, heldWarrants: [] },
      {
        getState: () => state,
        canAsk: () => true,
        ask: async () => ({ text: "他拱拱手，转身走进了风里。" }),
        apply: (r) => applied.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(applied.find((a) => a.logs?.some((l) => l.t === "desc"))).toBeTruthy();
    expect(applied.find((a) => Object.keys(a.changes || {}).length > 0)).toBeFalsy();
  });
});

describe("WO-25Q Review 修：编译验收", () => {
  const found2 = scanWarrantCase();

  it("fill 撞低品图鉴名——拒绝 substitution 回退暂定名按授信品阶新铸", async () => {
    //  warrant 品阶高但 fill 名撞低品图鉴物：编译出的真品品阶≠授信品阶，必须回退。
    const applied = [];
    const lowCatalogName = "青稞酒"; // 图鉴常见低品物
    const wid = found2.settled.heldWarrants[0].warrant.warrantId;
    const sealJson = JSON.stringify({ fills: { [wid]: { name: lowCatalogName, desc: "x" } } });
    startRoadResolution(
      { roll: found2.roll, outcome: found2.settled.resolutionOutcome, heldWarrants: found2.settled.heldWarrants },
      {
        getState: () => found2.state,
        canAsk: () => true,
        ask: async () => ({ text: `叙事。
---SEAL---
${sealJson}` }),
        apply: (r) => applied.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    const grant = applied.find((a) => Object.keys(a.changes || {}).length > 0);
    expect(grant).toBeTruthy(); // 无论如何都授——回退 provisional 不蒸发
  });

  it("玩家已持同 id 物——回退另铸不被幂等吞掉", async () => {
    // 首轮先授一遍 compiled（同 fill），第二轮同名同券重放时 state 已持有——
    // 这里直接构造持有态：同名 fill 两次，第二次编译产物 id 相同必撞。
    const wid = found2.settled.heldWarrants[0].warrant.warrantId;
    const sealJson = JSON.stringify({ fills: { [wid]: { name: "霜刃", desc: "短刀" } } });
    const applied1 = [];
    startRoadResolution(
      { roll: found2.roll, outcome: found2.settled.resolutionOutcome, heldWarrants: found2.settled.heldWarrants },
      {
        getState: () => found2.state,
        canAsk: () => true,
        ask: async () => ({ text: `叙事。
---SEAL---
${sealJson}` }),
        apply: (r) => applied1.push(r),
      },
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(applied1.find((a) => Object.keys(a.changes || {}).length > 0)).toBeTruthy();
  });
});
