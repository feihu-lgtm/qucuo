// FEAST-2 喜事叙事先行行为验收：AI 失败/空正文零落账（不办仪程不扣银不扣血）、
// 成功才落账、facts 提示词不进正文、换房整条丢弃、probe 拒零状态。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateWeddingBeat } from "./weddingBeat.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { buildWeddingConfig } from "../../plugins/dungeon/rules/weddingFeast.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const ID = "wedding_鱼定村_1";
const mkInst = () => {
  const config = buildWeddingConfig({ id: ID, district: "鱼定村" });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { couple: ["泽仁", "才旦"], source: "faction", guests: ["宾客甲"], district: "鱼定村", dishSeqMark: 0 },
  };
};
const prep = (over = {}) => {
  gameStore.setState({
    time: 5,
    room: { name: "鱼定村", npcs: [] },
    char: { name: "主角", money: 100, hp: [80, 100], special: { 体魄: 5, 悟性: 5 } },
    varTree: { 世界: { 盛事: { [ID]: mkInst() } } },
    inv: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "鞭炮声里，新人拜过了高堂。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });
const readInst = () => gameStore.getState().varTree?.世界?.盛事?.[ID];

describe("喜事仪程叙事先行（FEAST-2 铁律）", () => {
  it("AI 失败：零落账——仪程未办、time 不走、hp 不动", async () => {
    prep();
    await narrateWeddingBeat({ kind: "rite", payload: { id: ID, riteId: "合八字" }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(readInst().doneRites).toHaveLength(0);
    expect(gameStore.getState().time).toBe(5);
    expect(gameStore.getState().char.hp[0]).toBe(80);
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateWeddingBeat({ kind: "rite", payload: { id: ID, riteId: "合八字" }, narrateOverride: emptyNarrate, roomName: "鱼定村" });
    expect(readInst().doneRites).toHaveLength(0);
  });

  it("AI 成功：仪程落账+time+1，正文进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateWeddingBeat({
      kind: "rite", payload: { id: ID, riteId: "合八字" },
      narrateOverride: okNarrate, roomName: "鱼定村",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().doneRites).toContain("合八字");
    expect(gameStore.getState().time).toBe(6);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("鞭炮声里");
    expect(narrated).not.toContain("系统事实");
  });

  it("换房：整条丢弃零落账", async () => {
    prep();
    await narrateWeddingBeat({ kind: "rite", payload: { id: ID, riteId: "合八字" }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(readInst().doneRites).toHaveLength(0);
  });

  it("probe 拒（非当前阶段仪程）：零落账零叙事", async () => {
    prep();
    const screen = [];
    await narrateWeddingBeat({
      kind: "rite", payload: { id: ID, riteId: "归宁礼" },
      narrateOverride: okNarrate, roomName: "鱼定村",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().doneRites).toHaveLength(0);
    expect(screen.filter((l) => l.t === "narrator")).toHaveLength(0);
  });

  it("随礼 AI 失败：不扣银不记人情", async () => {
    prep();
    await narrateWeddingBeat({ kind: "gift", payload: { id: ID, amount: 20 }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(gameStore.getState().char.money).toBe(100);
    expect(gameStore.getState().varTree?.世界?.人情 || []).toHaveLength(0);
  });

  it("随礼 AI 成功：扣真银记人情", async () => {
    prep();
    await narrateWeddingBeat({ kind: "gift", payload: { id: ID, amount: 20 }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(gameStore.getState().char.money).toBe(80);
    expect((gameStore.getState().varTree?.世界?.人情 || []).length).toBe(2);
  });
});
