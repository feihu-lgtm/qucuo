// 裁决行为测试（2026-12-01）：买断净额恒 -80、闸读回合初余额、不足零扣零推进。
import { describe, it, expect } from "vitest";
import { materializeFacts } from "../effects/materializeFacts.js";
import { questFlagRule } from "./rules.js";

const QUEST_ID = "huanhua_1_jinshuiduanxian";

// 玩家已进 s2（买断/战斗分支段），flag 已写（模拟 AI 叙事回执写了买断旗）
function mkState(startMoney, { withFact = null, payee = "鬼算子韩九" } = {}) {
  const base = {
    char: { money: startMoney, hp: [100, 100], special: {} },
    inv: [], flags: ["quest_huanhua1_coin", "quest_huanhua1_buy"], time: 100,
    room: { name: "锦官城", npcs: [] }, innerRoomName: "桥洞鬼灯集",
    questProgress: { [QUEST_ID]: { status: "active", currentStageIndex: 1 } },
    varTree: {}, dao: {}, skills: [], exp: 0, pot: 0,
  };
  if (withFact == null) return { state: base, factPaid: 0 };
  // 模拟 AI 叙述付款事实先落账（materializeFacts 纯函数，直读 changes.char）
  const wit = payee ? ["主角", payee] : [];
  const out = materializeFacts(base, [{ id: "P1", op: "CHANGE_VITALS_SILVER", moneyDelta: -withFact, payee, witnesses: wit }], {});
  const nextChar = typeof out.changes?.char === "function" ? out.changes.char(base.char) : (out.changes?.char || base.char);
  return { state: { ...base, char: { ...base.char, ...nextChar } }, factPaid: withFact };
}

function runRule(state) {
  const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
  if (!r?.changes) return { state, rewards: [] };
  // 应用 questProgress/flags/char.money 变化（rewards patches 经 commitPatches→setters，这里手动合并关键路径）
  let next = { ...state };
  for (const [key, val] of Object.entries(r.changes)) {
    if (key === "questProgress") next.questProgress = typeof val === "function" ? val(state.questProgress) : val;
    if (key === "flags") next.flags = typeof val === "function" ? val(state.flags) : val;
    if (key === "char") next.char = typeof val === "function" ? val(state.char) : { ...state.char, ...val };
  }
  // rewards 里的 money patch：createUpdateCollector 的 add("char.money") 形态未知，直接扫 patches
  return { state: next, raw: r };
}

describe("买断净额裁决", () => {
  for (const [written, label] of [[80, "AI 写付80"], [0, "AI 不写"], [50, "AI 写付50"], [120, "AI 写付120"]]) {
    it(`${label}：开局 200 两，回合后正好少 80`, () => {
      const { state } = mkState(200, { withFact: written || null });
      // written=0 时无付款事实
      const before = state.char.money;
      const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
      expect(r).toBeTruthy();
      // 推进成功
      const qp = typeof r.changes?.questProgress === "function" ? r.changes.questProgress(state.questProgress) : r.changes?.questProgress;
      expect(qp?.[QUEST_ID]?.currentStageIndex).toBe(2);
      // 净额：rewards patches 的 money 增量 + 事实已扣 = -80
      // 净额验证：rewards 的 char.money patch 应用到事实扣款后的余额——最终恒为 200-80=120
      const nextChar = typeof r.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r.changes?.char || {}) };
      expect(nextChar.money).toBe(120);
    });
  }
  it("开局 100 两（80~159 区间）：付了 80 也必须能买断", () => {
    const { state } = mkState(100, { withFact: 80 });
    expect(state.char.money).toBe(20); // 事实已扣
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const qp = typeof r.changes?.questProgress === "function" ? r.changes.questProgress(state.questProgress) : r.changes?.questProgress;
    expect(qp?.[QUEST_ID]?.currentStageIndex).toBe(2); // 闸读回合初 100≥80，推进
  });
  it("开局 60 两：不推进、叙述付款全退（净扣 0）", () => {
    const { state } = mkState(60, { withFact: 80 });
    // 事实扣款被 clamp 到 0：60-80→0，实扣 60
    expect(state.char.money).toBe(0);
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const qp = typeof r.changes?.questProgress === "function" ? r.changes.questProgress(state.questProgress) : r.changes?.questProgress;
    expect((qp?.[QUEST_ID] ?? state.questProgress[QUEST_ID]).currentStageIndex).toBe(1); // 不推进
    // 退款奖励存在：money +paidOut 与 marker 旗（changes 值多为函数，须 apply 后验证）
    const nextFlags = typeof r.changes?.flags === "function" ? r.changes.flags(state.flags) : (r.changes?.flags ?? state.flags);
    expect(nextFlags).toContain("buyout_refund_quest_huanhua1_buy");
    // 退款额 = 实付 60（clamp 后）：char.money patch 应用到 0 上得 60
    const nextChar = typeof r.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r.changes?.char || {}) };
    expect(nextChar.money).toBe(60);
  });
});

describe("收款人归因（裁决 2026-12-01 二裁）", () => {
  it("同回合送礼 50 给别人+买断：送礼不退，净扣 130", () => {
    // 先送礼 50 给柳青鸢、再买断付 80 给韩九——同回合两笔事实
    const base = {
      char: { money: 200, hp: [100, 100], special: {} },
      inv: [], flags: ["quest_huanhua1_coin", "quest_huanhua1_buy"], time: 100,
      room: { name: "锦官城", npcs: [] }, innerRoomName: "桥洞鬼灯集",
      questProgress: { [QUEST_ID]: { status: "active", currentStageIndex: 1 } },
      varTree: {}, dao: {}, skills: [], exp: 0, pot: 0,
    };
    const out = materializeFacts(base, [
      // witnesses 顺序韩九在前——见证顺序不得干扰归因，50 必须仍归柳青鸢（协调者钉的案子）
      { id: "G1", op: "CHANGE_VITALS_SILVER", moneyDelta: -50, payee: "柳青鸢", witnesses: ["主角", "鬼算子韩九", "柳青鸢"] },
      { id: "P1", op: "CHANGE_VITALS_SILVER", moneyDelta: -80, payee: "鬼算子韩九", witnesses: ["主角", "鬼算子韩九", "柳青鸢"] },
    ], {});
    const nc = typeof out.changes?.char === "function" ? out.changes.char(base.char) : out.changes.char;
    const state = { ...base, char: { ...base.char, ...nc } };
    expect(state.char.money).toBe(70); // 事实扣 130
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const nextChar = typeof r.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r.changes?.char || {}) };
    // 只退付给韩九的 80；onReach -80 净扣；送礼 50 不退——最终 70+80-80=70，总净扣 130
    expect(nextChar.money).toBe(70);
    expect(200 - nextChar.money).toBe(130);
  });
  it("仅 witnesses 无显式 payee 也算未归因不退", () => {
    const base = {
      char: { money: 200, hp: [100, 100], special: {} },
      inv: [], flags: ["quest_huanhua1_coin", "quest_huanhua1_buy"], time: 100,
      room: { name: "锦官城", npcs: [] }, innerRoomName: "桥洞鬼灯集",
      questProgress: { [QUEST_ID]: { status: "active", currentStageIndex: 1 } },
      varTree: {}, dao: {}, skills: [], exp: 0, pot: 0,
    };
    // witnesses 里明明有韩九，但没有显式 payee——不许拿 witnesses 猜
    const out = materializeFacts(base, [{ id: "P1", op: "CHANGE_VITALS_SILVER", moneyDelta: -80, witnesses: ["主角", "鬼算子韩九"] }], {});
    const nc = typeof out.changes?.char === "function" ? out.changes.char(base.char) : out.changes.char;
    const st = { ...base, char: { ...base.char, ...nc } };
    const r = questFlagRule.run(st, { getNow: () => 1700000000000 });
    const nextChar = typeof r.changes?.char === "function" ? r.changes.char(st.char) : { ...st.char, ...(r.changes?.char || {}) };
    expect(nextChar.money).toBe(40); // 80 不退 + onReach -80
  });
  it("未归因付款不退：无 witnesses 的叙述付款留在账上", () => {
    const { state } = mkState(200, { withFact: 80, payee: null });
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const nextChar = typeof r.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r.changes?.char || {}) };
    // 事实扣 80 不退 + onReach -80 → 200-160=40（未归因不退是裁决口径）
    expect(nextChar.money).toBe(40);
  });
  it("付给买断对象的 120 全退、净扣 80（二裁修订）", () => {
    const { state } = mkState(200, { withFact: 120, payee: "鬼算子韩九" });
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const nextChar = typeof r.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r.changes?.char || {}) };
    expect(nextChar.money).toBe(120); // 200-80
  });
});

describe("可用额闸（裁决D）", () => {
  const mkMixed = (start, giftTo, giftAmt, payToHm, ) => {
    const base = {
      char: { money: start, hp: [100, 100], special: {} },
      inv: [], flags: ["quest_huanhua1_coin", "quest_huanhua1_buy"], time: 100,
      room: { name: "锦官城", npcs: [] }, innerRoomName: "桥洞鬼灯集",
      questProgress: { [QUEST_ID]: { status: "active", currentStageIndex: 1 } },
      varTree: {}, dao: {}, skills: [], exp: 0, pot: 0,
    };
    const facts = [];
    if (giftAmt) facts.push({ id: "G1", op: "CHANGE_VITALS_SILVER", moneyDelta: -giftAmt, payee: giftTo, witnesses: ["主角", giftTo] });
    if (payToHm) facts.push({ id: "P1", op: "CHANGE_VITALS_SILVER", moneyDelta: -payToHm, payee: "鬼算子韩九", witnesses: ["主角", "鬼算子韩九"] });
    if (!facts.length) return base;
    const out = materializeFacts(base, facts, {});
    const nc = typeof out.changes?.char === "function" ? out.changes.char(base.char) : out.changes.char;
    return { ...base, char: { ...base.char, ...nc } };
  };
  const settle = (state) => {
    const r = questFlagRule.run(state, { getNow: () => 1700000000000 });
    const qp = typeof r?.changes?.questProgress === "function" ? r.changes.questProgress(state.questProgress) : (r?.changes?.questProgress ?? state.questProgress);
    const nextChar = typeof r?.changes?.char === "function" ? r.changes.char(state.char) : { ...state.char, ...(r?.changes?.char || {}) };
    return { stage: qp?.[QUEST_ID]?.currentStageIndex, money: nextChar.money };
  };
  it("开局 100 送礼 50 给柳青鸢 + 买断 → 不推进、余额 50", () => {
    const st = mkMixed(100, "柳青鸢", 50, 0);
    expect(st.char.money).toBe(50);
    const r = settle(st);
    expect(r.stage).toBe(1); // 可用额 50+0 < 80 不推进
    expect(r.money).toBe(50); // 未付韩九，无退款，余额不变
  });
  it("开局 200 送礼 50 + 买断 → 推进、余额 70", () => {
    const st = mkMixed(200, "柳青鸢", 50, 0);
    const r = settle(st);
    expect(r.stage).toBe(2); // 可用额 150 ≥ 80
    expect(r.money).toBe(70); // 150-80
  });
  it("开局 100、AI 写付韩九 80 → 推进、余额 20", () => {
    const st = mkMixed(100, null, 0, 80);
    expect(st.char.money).toBe(20);
    const r = settle(st);
    expect(r.stage).toBe(2); // 可用额 20+80=100 ≥ 80
    expect(r.money).toBe(20); // 退 80、净扣 80
  });
});
