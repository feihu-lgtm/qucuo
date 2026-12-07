// FEAST-2 PR-B 变体叙事先行行为验收：AI 失败/空正文零落账、成功才落账、
// facts 不进正文、换房整条丢弃、probe 拒零状态（与 weddingBeat 同口径锁）。
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFeastVariantBeat } from "./feastVariantBeat.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const ID = "shou_鱼定村_1";
const mkInst = () => {
  const config = buildVariantConfig("shou", { id: ID, district: "鱼定村" });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind: "shou", protagonist: "老张头", guests: ["宾客甲"], district: "鱼定村", dishSeqMark: 0 },
  };
};
const prep = (over = {}) => {
  gameStore.setState({
    time: 5,
    room: { name: "鱼定村", npcs: [] },
    char: { name: "主角", money: 100, hp: [80, 100], special: { 体魄: 5, 悟性: 5, 口才: 8, 魅力: 8 } },
    varTree: { 世界: { 盛事: { [ID]: mkInst() }, 灶艺: { dishes: [], dishSeq: 0 } } },
    inv: [], skills: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "寿堂上欢声一片，寿星笑得合不拢嘴。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });
const readInst = () => gameStore.getState().varTree?.世界?.盛事?.[ID];

describe("变体仪程叙事先行（FEAST-2 PR-B 铁律）", () => {
  it("AI 失败：零落账——仪程未办、time 不走", async () => {
    prep();
    await narrateFeastVariantBeat({ kind: "rite", payload: { id: ID, riteId: "拜寿礼" }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(readInst().doneRites).toHaveLength(0);
    expect(gameStore.getState().time).toBe(5);
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateFeastVariantBeat({ kind: "rite", payload: { id: ID, riteId: "拜寿礼" }, narrateOverride: emptyNarrate, roomName: "鱼定村" });
    expect(readInst().doneRites).toHaveLength(0);
  });

  it("AI 成功：仪程落账+time+1，正文进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateFeastVariantBeat({
      kind: "rite", payload: { id: ID, riteId: "拜寿礼" },
      narrateOverride: okNarrate, roomName: "鱼定村",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().doneRites).toContain("拜寿礼");
    expect(gameStore.getState().time).toBe(6);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("寿堂上");
    expect(narrated).not.toContain("系统事实");
  });

  it("换房：整条丢弃零落账", async () => {
    prep();
    await narrateFeastVariantBeat({ kind: "rite", payload: { id: ID, riteId: "拜寿礼" }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(readInst().doneRites).toHaveLength(0);
  });

  it("probe 拒（非当前阶段仪程）：零落账", async () => {
    prep();
    await narrateFeastVariantBeat({ kind: "rite", payload: { id: ID, riteId: "谢客礼" }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(readInst().doneRites).toHaveLength(0);
  });

  it("压轴文解叙事先行：AI 失败零扣银零结清，成功才化解", async () => {
    const climax = { type: "assassin", npc: "仇无痕", tier: 1, faction: "黑风寨", resolved: false };
    prep();
    gameStore.setState({
      varTree: { 世界: { 盛事: { [ID]: { ...mkInst(), cast: { ...mkInst().cast, climax } } }, 灶艺: { dishes: [], dishSeq: 0 } } },
    });
    await narrateFeastVariantBeat({ kind: "climaxTalk", payload: { id: ID }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(readInst().cast.climax.resolved).toBe(false);
    await narrateFeastVariantBeat({ kind: "climaxTalk", payload: { id: ID }, narrateOverride: okNarrate, roomName: "鱼定村" });
    expect(readInst().cast.climax.resolved).toBe(true);
    expect(gameStore.getState().time).toBe(6);
  });
});
