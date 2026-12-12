import { describe, expect, it } from "vitest";
import { meditate } from "./logic.js";

const makeState = (overrides = {}) => ({
  char: {
    name: "少侠",
    neigong: 5,
    waigong: 5,
    special: { 体魄: 5 },
    hp: [50, 116],
    ...(overrides.char || {}),
  },
  skills: [],
  pot: 10,
  time: 6,
  ...overrides,
});

describe("cultivation logic", () => {
  it("meditates and restores health up to the effective cap", () => {
    expect(meditate(makeState())).toEqual({
      changes: { char: { ...makeState().char, hp: [67, 116] } },
      logs: [
        { t: "cmd", text: "> 打坐运功" },
        { t: "desc", text: "  你盘膝调息，气血回转了些。" },
        { t: "stat", text: "  气血 50→67", repeat: { key: "meditate", from: 50, to: 67, count: 1 } },
      ],
      note: { text: "打坐调息一回，气血回转了些。", source: "dumb" },
    });
  });

  it("does not meditate beyond the effective health cap（B12：满血不写 char 不记相等气血）", () => {
    const state = makeState({ char: { hp: [116, 116] } });
    const r = meditate(state);
    expect(r.changes.char).toBeUndefined();
    expect(r.changes.time).toBeUndefined();
    expect(r.logs.some((l) => l.t === "stat")).toBe(false);
    // 超顶残差（hp 超过 cap）仍会被钳回 cap——nextHp !== hp[0] 走原路
    const over = meditate(makeState({ char: { hp: [130, 116] } }));
    expect(over.changes.char.hp[0]).toBeLessThanOrEqual(over.changes.char.hp[1]);
  });

  it("打坐不耗时辰：残血、满血两种结果都不写 time", () => {
    expect("time" in meditate(makeState()).changes).toBe(false);
    expect("time" in meditate(makeState({ char: { hp: [116, 116] } })).changes).toBe(false);
  });

  // 运气练内功、拆招练外功、花潜能突破武学已随 PR D4 删除：内外功由十八功派生，武学境界随出招熟练度自动晋阶
  // （见 domain/rules/combat/martialV2.test.js「A4 练功总线」）。
});
