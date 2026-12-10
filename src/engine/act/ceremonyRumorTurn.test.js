// 回合末盛事风声：没填小模型渠道也没开双调用时不调用；填了渠道时这次小调用走小模型渠道，
// 判定有人提起就记进盛事知悉；模型乱答、调用失败、回合已回滚都静默跳过。
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gameActions, gameStore } from "../../store/gameStore.js";
import { turnMonitor } from "../../infra/turnMonitor.js";
import { createMockAi } from "../ports/ai.js";
import { runCeremonyRumorAfterTurn } from "./ceremonyRumorTurn.js";

const originalState = gameStore.getState();
const shou = { kind: "ceremony", status: "running", startHour: 96, clock: { hour: 96, stageStartHour: 96 },
  cast: { kind: "shou", district: "雅江", protagonist: "老道士", guests: ["一清道长"] } };
const narration = "一清道长捋须道：「过两日山下老道士做寿，少侠若得空，不妨来讨杯酒。」";
const small = { smallChannel: { provider: "zhipu", apiKey: "k", model: "glm-4.7-flash" } };

const run = ({ apiCfg = small, replies = ['{"mentions":[{"id":"shou_1","by":"一清道长"}]}'], onRequest, ctx = {} } = {}) =>
  runCeremonyRumorAfterTurn({
    ctx: { ai: createMockAi(replies, { onRequest }), apiCfg, getGameState: () => gameStore.getState(), gameActions, ...ctx },
    turn: { narrativeText: narration },
  });

describe("runCeremonyRumorAfterTurn", () => {
  beforeEach(() => gameStore.setState({ room: { name: "鱼定村", npcs: [] }, time: 100, varTree: { 世界: { 盛事: { shou_1: shou } } } }));
  afterEach(() => { gameStore.setState(originalState, true); turnMonitor.clear(); });

  it("没填小模型渠道也没开双调用：不发起调用，也不记账", async () => {
    let asked = 0;
    expect(await run({ apiCfg: {}, onRequest: () => { asked += 1; } })).toBeNull();
    expect(asked).toBe(0);
    expect(gameStore.getState().varTree.世界.盛事知悉).toBeUndefined();
  });

  it("填了小模型渠道：这次判定走小模型渠道，有人提起就记为风声", async () => {
    let seenCfg = null;
    const mentions = await run({ onRequest: (_m, opts) => { seenCfg = opts?.cfg || opts; } });
    expect(mentions).toEqual([{ id: "shou_1", by: "一清道长" }]);
    expect(gameStore.getState().varTree.世界.盛事知悉.shou_1).toEqual({ via: "风声", from: "一清道长", at: 100 });
    expect(JSON.stringify(seenCfg)).toContain("glm-4.7-flash");
  });

  it("模型乱答、调用失败、回合已回滚：静默跳过", async () => {
    expect(await run({ replies: ["我不知道"] })).toEqual([]);
    expect(await run({ replies: [] })).toEqual([]);
    expect(await run({ ctx: { isStale: () => true } })).toBeNull();
    expect(gameStore.getState().varTree.世界.盛事知悉).toBeUndefined();
  });
});
