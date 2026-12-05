import { describe, expect, it } from "vitest";
import { clashKindOf, formatClashFact } from "./clashFact.js";

const atk = (name) => ({ name, type: "攻击" });
const def = (name) => ({ name, type: "防御" });
const heal = (name) => ({ name, type: "状态", slot: "回气" });

describe("交叉动作矩阵", () => {
  it("招式归类", () => {
    expect(clashKindOf(atk("拼力一击"))).toBe("ATK");
    expect(clashKindOf(def("铁布衫"))).toBe("DEF");
    expect(clashKindOf(heal("回气"))).toBe("HEAL");
    expect(clashKindOf({ name: "点穴", type: "状态" })).toBe("STA");
    expect(clashKindOf(null)).toBe("IDLE");
  });

  it("ATK×HEAL 趁隙打断：保留出手人与招式，不再出匿名「被趁隙打了」", () => {
    const out = formatClashFact({
      a: { name: "云无月", move: heal("回气"), hp: [1177, 1245] },
      b: { name: "主角", isPlayer: true, move: atk("漫天花雨"), hp: [300, 400] },
      dmgToA: 68,
    });
    expect(out.placeholder).toContain("你趁隙以「漫天花雨」突袭云无月");
    expect(out.placeholder).toContain("68点");
    expect(out.placeholder).not.toContain("被趁隙打了");
    expect(out.promptFact).toContain("你趁隙以「漫天花雨」突袭云无月");
    expect(out.promptFact).toContain("轻创");
    expect(out.promptFact).not.toMatch(/\d/);
  });

  it("ATK×DEF 破防；致命一击后倒下紧跟其后", () => {
    const out = formatClashFact({
      a: { name: "云无月", move: atk("拼力一击"), hp: [1245, 1245] },
      b: { name: "珍珠", move: def("踏雪疾驰"), hp: [0, 305] },
      dmgToB: 365, fightKind: "lethal",
    });
    expect(out.placeholder).toMatch(/云无月以「拼力一击」攻向珍珠，珍珠运起「踏雪疾驰」护身招架/);
    expect(out.promptFact).toContain("致命绝杀，珍珠气绝身亡");
    expect(out.promptFact).not.toMatch(/\d/);
  });

  it("玩家归零恒写重伤倒地，生死战也不例外", () => {
    const out = formatClashFact({
      a: { name: "云无月", move: atk("拼力一击"), hp: [1245, 1245] },
      b: { name: "主角", isPlayer: true, move: atk("漫天花雨"), hp: [0, 400] },
      dmgToB: 500, fightKind: "lethal",
    });
    expect(out.promptFact).toContain("你重伤倒地");
    expect(out.promptFact).not.toContain("你气绝身亡");
  });

  it("转火前置；拆平无伤", () => {
    const out = formatClashFact({
      a: { name: "甲", move: atk("直拳"), hp: [100, 100] },
      b: { name: "乙", move: atk("横扫"), hp: [100, 100] },
      redirected: true,
    });
    expect(out.placeholder.startsWith("原定目标已倒，甲顺势转攻乙：")).toBe(true);
    expect(out.placeholder).toContain("双方劲力相抵");
  });
});
