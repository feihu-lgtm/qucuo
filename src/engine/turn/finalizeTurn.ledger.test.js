import { describe, expect, it } from "vitest";
import { finalizeTurn } from "./finalizeTurn.js";

describe("回合收尾把日志写手与过期判定交给提交", () => {
  it("commitRound 拿得到 setLog 与 isStale（心账具体内容回填账行、撤回后作废晚到回复）", async () => {
    let seen = null;
    const setLog = () => {};
    const isStale = () => false;
    const ctx = {
      commitDeps: () => ({}), setLog, isStale, bookkeep: false,
      commitRound: (deps) => { seen = deps; return { ok: true }; },
    };
    await finalizeTurn({ ctx, trace: null, turn: {}, turnOpts: {}, opts: {}, setPhase: () => {} }).catch(() => {});
    expect(seen.setLog).toBe(setLog);
    expect(seen.isStale).toBe(isStale);
  });
});
