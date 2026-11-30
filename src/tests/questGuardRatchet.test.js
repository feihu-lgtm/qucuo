import { describe, it, expect } from "vitest";
import { scanQuestEntries, checkLayerRedLines, KNOWN_QUEST_TITLE_PREFIX_DEBT, KNOWN_QUEST_NAKED_PAIR_DEBT } from "../../scripts/ratchet.mjs";

const seg = (over = {}) => ({ id: `s${Math.random()}`, ...over });
const naked = () => seg({});
const legged = () => seg({ collect: { item: "证物", at: "锦官城·城门" } });

describe("scanQuestEntries 标题编号谱系", () => {
  it("官1·/山3.5·/官2-A· 编号标题计数", () => {
    const entries = [
      { file: "a.js", quest: { id: "q1", title: "官1·凤隐于青", stages: [] } },
      { file: "a.js", quest: { id: "q2", title: "山3.5·劫药", stages: [] } },
      { file: "a.js", quest: { id: "q3", title: "官2-A·投靠", stages: [] } },
    ];
    expect(scanQuestEntries(entries).titleBad).toBe(3);
  });
  it("干净标题不计", () => {
    const entries = [
      { file: "a.js", quest: { id: "q1", title: "凤隐于青", stages: [] } },
      { file: "a.js", quest: { id: "q2", title: "迷途救虎", stages: [] } },
    ];
    expect(scanQuestEntries(entries).titleBad).toBe(0);
  });
  it("同 id 拆件去重只计一次", () => {
    const entries = [
      { file: "a.js", quest: { id: "q1", title: "官1·x", stages: [] } },
      { file: "b.js", quest: { id: "q1", title: "官1·x", stages: [] } },
    ];
    expect(scanQuestEntries(entries).titleBad).toBe(1);
  });
});

describe("scanQuestEntries 连续裸点段", () => {
  it("连续两段裸点计 1", () => {
    const q = { id: "q1", title: "正经名", stages: [legged(), naked(), naked()] };
    expect(scanQuestEntries([{ file: "a.js", quest: q }]).nakedPairs).toBe(1);
  });
  it("中间有 collect/deliver/choices/requireLocation 打断不计", () => {
    for (const breaker of [
      { collect: { item: "x", at: "y" } },
      { deliver: { item: "x", to: "y" } },
      { choices: [{ label: "z" }] },
      { requireLocation: { district: "锦官城" } },
    ]) {
      const q = { id: "q1", title: "正经名", stages: [naked(), seg(breaker), naked()] };
      expect(scanQuestEntries([{ file: "a.js", quest: q }]).nakedPairs).toBe(0);
    }
  });
  it("localOnly 段跳过不计", () => {
    const q = { id: "q1", title: "正经名", localOnly: true, stages: [naked(), naked()] };
    expect(scanQuestEntries([{ file: "a.js", quest: q }]).nakedPairs).toBe(0);
  });
});

describe("checkLayerRedLines 超上限报错", () => {
  const metrics = { largeFiles: 0, externalInfraImports: {}, directAiCalls: 0, directStateWrites: 0, inlineStyles: 0, mudRpgHookArgs: 0 };
  it("编号/裸点超上限各报一条", () => {
    const { failures } = checkLayerRedLines(metrics, { titleBad: KNOWN_QUEST_TITLE_PREFIX_DEBT + 1, nakedPairs: KNOWN_QUEST_NAKED_PAIR_DEBT + 1 });
    expect(failures.some((f) => f.includes("任务标题内部编号"))).toBe(true);
    expect(failures.some((f) => f.includes("任务连续裸点段"))).toBe(true);
  });
  it("等于上限不报", () => {
    const { failures } = checkLayerRedLines(metrics, { titleBad: KNOWN_QUEST_TITLE_PREFIX_DEBT, nakedPairs: KNOWN_QUEST_NAKED_PAIR_DEBT });
    expect(failures.some((f) => f.includes("任务标题内部编号"))).toBe(false);
    expect(failures.some((f) => f.includes("任务连续裸点段"))).toBe(false);
  });
});
