// 十七功日常小练（端详/听言/行路/亲密）与金蛋随手翻物、闺房私密事实不外传
import { describe, expect, it, afterEach } from "vitest";
import { practiceResult } from "./lifePractice.js";
import { setMartialV2 } from "./martialScale.js";
import { createDefaultMartialDims } from "./martialDims.js";
import { sampleEggPicks } from "../npc/goldenEgg.js";
import { composeJudgeMemory } from "../../../engine/turn/judgeTail.js";

const st = () => ({ char: { martialDims: { version: 2, ...createDefaultMartialDims() } }, varTree: {}, time: 0, skills: [] });

describe("日常小练", () => {
  afterEach(() => setMartialV2(false));
  it("亲密按层级倍数长软功，四次交合攒满一点；开关关时不练", () => {
    setMartialV2(true);
    let s = st();
    const before = s.char.martialDims.dims.软功;
    for (let i = 0; i < 4; i++) {
      const r = practiceResult(s, "亲密", 3);
      s = { ...s, char: r.changes.char, varTree: r.changes.varTree?.(s.varTree) ?? s.varTree };
    }
    expect(s.char.martialDims.dims.软功).toBe(before + 3);
    setMartialV2(false);
    expect(practiceResult(st(), "端详")).toBeNull();
  });
});

describe("金蛋随手翻物", () => {
  it("不出情趣物与卡券，不止一类", () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const picks = sampleEggPicks(rng);
    expect(picks.length).toBeGreaterThan(3);
    expect(picks).not.toContain("假阳具");
    expect(picks).not.toContain("女眷一次卡·不可拒绝");
  });
});

describe("闺房事实", () => {
  it("记一句谁与谁温存，不记玩家原话", () => {
    const text = composeJudgeMemory({
      judgeVerdict: { facts: [{ op: "MUTATE_SOCIAL", npc: "元朵朵", reason: "闺房温存" }] },
      deps: { judgePipelineActive: true }, ctx: {}, isTalk: false, cmd: "（露骨原话）", playerName: "水木",
    });
    expect(text).toBe("水木与元朵朵温存了一番");
  });
});
