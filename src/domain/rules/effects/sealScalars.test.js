// SEAL-1 扁平尾章契约：beat / salience 合法值、缺省回退、越界拒绝、嵌套拒绝、
// 不影响校对结论与落账、同输入重放结果逐字节一致。
import { describe, expect, it } from "vitest";
import { readSealScalars, SEAL_BEATS, SEAL_SCALAR_DEFAULTS } from "./sealScalars.js";
import { verifySealAndMaterialize } from "./sealVerifier.js";
import { appendConvo } from "../../../engine/act/postCommit/convoAppend.js";
import { ROLLBACK_KEYS } from "../../../engine/playTurn.js";

const STATE = {
  time: 42, inv: [], skills: [], exp: 0, pot: 0, flags: [],
  char: { hp: [80, 100], neigong: 10, special: { 体魄: 5 } },
  room: { name: "鱼定村·茶馆", items: [], npcs: [] },
};
const VERDICT = {
  causalTier: "T2", pacingWords: 320,
  facts: [{ id: "F42_1", op: "TRANSFER_ITEM", itemId: "it_8f3a", itemName: "霜牙短刀", from: "player", to: "才旦", witnesses: ["主角", "才旦"] }],
  warrants: [], allowSpontaneousPact: false, reactionGuides: [{ npc: "才旦" }],
};
const verify = (seal) => verifySealAndMaterialize({
  sealText: typeof seal === "string" ? seal : JSON.stringify(seal),
  screenText: "递刀。⟦F42_1⟧", verdict: VERDICT, anchorIds: ["F42_1"], state: STATE, turn: 42,
});

describe("readSealScalars", () => {
  it("合法值原样读出：六个节拍枚举与 0 至 3 的整数分量", () => {
    expect(SEAL_BEATS).toEqual(["none", "reveal", "turn", "clash", "bond", "loss"]);
    for (const beat of SEAL_BEATS) {
      for (const salience of [0, 1, 2, 3]) {
        expect(readSealScalars({ beat, salience })).toEqual({ beat, salience, fallbacks: [] });
      }
    }
  });

  it("缺省回退默认值且不记 fallback；整份尾章缺失或不是对象同样回退", () => {
    expect(SEAL_SCALAR_DEFAULTS).toEqual({ beat: "none", salience: 0 });
    for (const data of [{}, null, undefined, "x", 3, [1, 2]]) {
      expect(readSealScalars(data)).toEqual({ beat: "none", salience: 0, fallbacks: [] });
    }
  });

  it("越界与类型不符一律回退默认值并记 fallback", () => {
    for (const beat of ["NONE", "betrayal", "", 1, true, ["turn"]]) {
      expect(readSealScalars({ beat })).toEqual({ beat: "none", salience: 0, fallbacks: ["beat"] });
    }
    for (const salience of [-1, 4, 1.5, "2", NaN, Infinity, null, true, [2]]) {
      expect(readSealScalars({ salience })).toEqual({ beat: "none", salience: 0, fallbacks: ["salience"] });
    }
  });

  it("嵌套对象一律拒绝，不做任何深取", () => {
    expect(readSealScalars({ beat: { value: "turn" }, salience: { value: 2 } }))
      .toEqual({ beat: "none", salience: 0, fallbacks: ["beat", "salience"] });
  });
});

describe("SEAL-1 接入尾章校对", () => {
  it("非法标量不进 warnings、不改落账；尾章其余部分照常生效", () => {
    const base = verify({ fills: {} });
    const bad = verify({ fills: {}, beat: "betrayal", salience: 9 });
    expect(bad.scalars).toEqual({ beat: "none", salience: 0, fallbacks: ["beat", "salience"] });
    expect(bad.warnings).toEqual(base.warnings);
    expect(bad.missingAnchors).toEqual([]);
    expect(bad.materialized).toEqual(base.materialized);
  });

  it("合法标量读出，且不影响落账（标量只描述叙事，不产生任何状态写入）", () => {
    const base = verify({ fills: {} });
    const out = verify({ fills: {}, beat: "clash", salience: 2 });
    expect(out.scalars).toEqual({ beat: "clash", salience: 2, fallbacks: [] });
    expect(out.materialized).toEqual(base.materialized);
  });

  it("尾章自带的欠账、恩怨、心智、因果边等键一律无效，落账只由判官 verdict 派生", () => {
    const base = verify({ fills: {} });
    const smuggled = verify({
      fills: {}, beat: "bond", salience: 1,
      ledger: [{ npc: "才旦", owes: "一条命" }], grudge: { 才旦: 99 }, mind: { 才旦: "敬畏" }, edges: [["才旦", "主角", "欠"]],
    });
    expect(smuggled.materialized).toEqual(base.materialized);
    expect(smuggled.facts).toEqual(base.facts);
  });

  it("尾章 JSON 解析失败时标量回退默认值，告警口径与原先一致", () => {
    const out = verify("{not json");
    expect(out.scalars).toEqual({ beat: "none", salience: 0, fallbacks: [] });
    expect(out.warnings).toContain("尾章 JSON 解析失败，天机券无法填空");
  });

  it("同一输入重放两次，校对结果与落账逐字节一致（回滚重放一致性）", () => {
    const seal = { fills: {}, beat: "turn", salience: 3, respondedNpcs: ["才旦"] };
    expect(JSON.stringify(verify(seal))).toBe(JSON.stringify(verify(seal)));
  });
});

describe("SEAL-1 标量随 convo 落条", () => {
  const args = (p) => ({ newConvo: [{ role: "user", content: "递刀" }], rawFull: "递刀。", p, time: 42 });

  it("判官尾章回合把 beat / salience 扁平写进本轮 assistant 条目", () => {
    const { changes } = appendConvo(args({ sealBeat: "clash", sealSalience: 2 }));
    const last = changes.convo.at(-1);
    expect(last).toMatchObject({ role: "assistant", beat: "clash", salience: 2 });
  });

  it("标量只落在 convo 条目上，而 convo 在回合回滚快照里，零额外快照成本", () => {
    expect(ROLLBACK_KEYS).toContain("convo");
  });

  it("非判官回合不写这两个字段，旧形状不变", () => {
    const { changes } = appendConvo(args({}));
    expect(changes.convo.at(-1)).not.toHaveProperty("beat");
    expect(changes.convo.at(-1)).not.toHaveProperty("salience");
  });
});
