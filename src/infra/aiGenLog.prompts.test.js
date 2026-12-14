import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { _resetAiGenLogForTest, addAiGenRecord, getAiPrompt, PROMPT_KEEP_TURNS } from "./aiGenLog.js";

const prompt = (n) => ({ system: [{ role: "system", content: `系统${n}`, tavernLabel: "世界书" }], messages: [{ role: "user", content: `输入${n}` }] });

describe("aiGenLog · 提示词全文", () => {
  it("随记录另存、按 id 读回；没附提示词的读回 null", async () => {
    await addAiGenRecord({ id: "P1", ts: 1, turn: 1, branchId: "b", output: "o" }, { prompt: prompt(1) });
    await addAiGenRecord({ id: "P0", ts: 1, turn: 1, branchId: "b", output: "o" });
    expect(await getAiPrompt("P1")).toEqual({ id: "P1", ...prompt(1) });
    expect(await getAiPrompt("P0")).toBeNull();
  });

  it(`滚动只留最近 ${PROMPT_KEEP_TURNS} 个回合（同回合多次调用算一个），记录本身不删`, async () => {
    for (let turn = 1; turn <= PROMPT_KEEP_TURNS + 5; turn++) {
      await addAiGenRecord({ id: `R${turn}a`, ts: 100 + turn, turn, branchId: "main", output: "a" }, { prompt: prompt(turn) });
      await addAiGenRecord({ id: `R${turn}b`, ts: 100 + turn, turn, branchId: "main", output: "b" }, { prompt: prompt(turn) });
    }
    // 共 45 个回合：留第 6～45 回合，第 1～5 回合滚出去
    expect(await getAiPrompt("R1a")).toBeNull();
    expect(await getAiPrompt("R5b")).toBeNull();
    expect(await getAiPrompt("P1")).toBeNull(); // 更早回合的同样滚出去
    expect(await getAiPrompt("R6a")).not.toBeNull();
    expect(await getAiPrompt("R6b")).not.toBeNull();
    expect(await getAiPrompt(`R${PROMPT_KEEP_TURNS + 5}b`)).not.toBeNull();
    _resetAiGenLogForTest(); // 刷新后仍按库里的键继续滚：再来一个回合，第 6 回合滚出去
    await addAiGenRecord({ id: "R99", ts: 999, turn: 99, branchId: "main", output: "z" }, { prompt: prompt(99) });
    expect(await getAiPrompt("R6a")).toBeNull();
    expect(await getAiPrompt("R7a")).not.toBeNull();
    expect(await getAiPrompt("R99")).not.toBeNull();
  });
});
