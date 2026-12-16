import { describe, expect, it } from "vitest";
import { deferredInPerTurn, perTurnOnly, runtimeApiCfg, usesPerRequestQuota } from "./perTurn.js";

const pg = { provider: "custom", model: "pg-gemini-4-hydrogen", extractionEnabled: true };

describe("一回车一次", () => {
  it("按次计额度的渠道默认开；玩家选过以玩家为准", () => {
    expect(usesPerRequestQuota(pg)).toBe(true);
    expect(usesPerRequestQuota({ provider: "custom", model: "假流式-gemini-3.8-flash" })).toBe(true);
    expect(usesPerRequestQuota({ provider: "deepseek", model: "deepseek-chat" })).toBe(false);
    expect(perTurnOnly(pg)).toBe(true);
    expect(perTurnOnly({ ...pg, perTurnOnly: false })).toBe(false);
    expect(perTurnOnly({ provider: "deepseek", perTurnOnly: true })).toBe(true);
    expect(perTurnOnly({ ...pg, perTurnOnly: null })).toBe(true);
  });

  it("运行时改单调用，设置里的原配置不动", () => {
    const runtime = runtimeApiCfg(pg);
    expect(runtime.extractionEnabled).toBe(false);
    expect(pg.extractionEnabled).toBe(true);
    const off = { ...pg, perTurnOnly: false };
    expect(runtimeApiCfg(off)).toBe(off);
  });

  it("不按回车也会发的几类调用停用，回合里的调用照常", () => {
    for (const id of ["map.prerun", "inspect.describe", "world.prep", "day.summary", "pigeon.inbound"]) expect(deferredInPerTurn(id, null)).toBe(true);
    expect(deferredInPerTurn("storyteller.flavor", "flavor")).toBe(true);
    for (const id of ["turn.main", "pigeon.reply", "duel.report", "bookkeep.turn", "dungeon.event"]) expect(deferredInPerTurn(id, null)).toBe(false);
  });

  it("选了内置服务商接中转站也认得出（认型号名不认服务商）", () => {
    expect(usesPerRequestQuota({ provider: "openai", apiType: "openai", model: "抗截断-agy-gemini-4-neon-xhigh" })).toBe(true);
    expect(usesPerRequestQuota({ provider: "vertex", model: "pg-x" })).toBe(false);
    expect(usesPerRequestQuota({ provider: "gemini", apiType: "gemini", model: "pg-x" })).toBe(false);
  });
});
