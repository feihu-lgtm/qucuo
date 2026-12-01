// narrateEggPrize：U12 叙事先行——AI 写成才落账；失败/空正文/drop/纪元作废零落账。
import { describe, it, expect, vi, beforeEach } from "vitest";

const withAIMock = vi.hoisted(() => ({ impl: null }));
vi.mock("../../engine/ports/withAI.js", () => ({
  withAI: (...args) => withAIMock.impl(...args),
}));

import { narrateEggPrize, markEggPrizeOpen, clearEggPrizeOpen, eggPrizePending } from "./eggBackfill.js";

const duoduo = { name: "元朵朵" };
const goodData = {
  name: "铜铃小鼓", category: "misc", desc: "摇起来叮当作响。", mood: "small",
  reaction: "朵朵抢过去摇了两下。",
  narrative: "金鸟扑棱棱落在她肩头落下一颗金蛋。你当场敲开，滚出一只铜铃小鼓。",
};
const mkState = (time = 0, npcState = {}) => ({
  time, npcState, char: { special: { 气运: 5 }, money: 0 }, inv: [],
  room: { name: "村口", npcs: [] }, innerRoomName: null,
});
const baseOpts = (applied, state, extra = {}) => ({
  apply: (r) => applied.push(r),
  getState: () => state,
  getApiCfg: () => ({}),
  ai: {},
  rng: () => 0.5,
  canAsk: () => true,
  captureUndo: null,
  addLog: () => {},
  ...extra,
});

beforeEach(() => { clearEggPrizeOpen(); withAIMock.impl = null; });

describe("narrateEggPrize（U12 先 AI 后落账）", () => {
  it("AI 写成：奖品+签到+正文一次落账", async () => {
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData } });
    const applied = [];
    const state = mkState();
    await narrateEggPrize(duoduo, baseOpts(applied, state));
    expect(applied).toHaveLength(1);
    const r = applied[0];
    expect(r.item.name).toBe("铜铃小鼓");
    expect(r.changes.npcState({}).duoduoGoldenEgg.lastDay).toBe(0);
    expect(r.logs.map((l) => l.text).join("")).toContain("金鸟扑棱棱");
  });

  it("AI 失败：零落账——无签到、无奖品、无撤销点", async () => {
    withAIMock.impl = async () => ({ ok: false });
    const applied = [];
    const logs = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { addLog: (ls) => logs.push(...ls) }));
    expect(applied).toHaveLength(0);
    expect(logs.map((l) => l.text).join("")).toContain("天机未至");
  });

  it("空 narrative：零落账", async () => {
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, narrative: "" } });
    const applied = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState()));
    expect(applied).toHaveLength(0);
  });

  it("无 API：零落账走失败提示", async () => {
    withAIMock.impl = async () => { throw new Error("不应被调"); };
    const applied = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { canAsk: () => false }));
    expect(applied).toHaveLength(0);
  });

  it("重裁防重：飞行期间另一路已签到——notYet 零落账", async () => {
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData } });
    const applied = [];
    const state = mkState();
    const signedState = { ...state, npcState: { duoduoGoldenEgg: { lastDay: 0 } } };
    let flipped = false;
    const logs = [];
    await narrateEggPrize(duoduo, baseOpts(applied, state, {
      getState: () => (flipped ? signedState : state),
      addLog: (ls) => logs.push(...ls),
    }));
    // 预裁过闸时未签到；模拟飞行期间不翻——这条是控制组，先确认能落
    expect(applied).toHaveLength(1);

    // 真重裁：withAI 返回前把状态翻成已签
    applied.length = 0;
    withAIMock.impl = async () => {
      flipped = true;
      return { ok: true, data: { ...goodData } };
    };
    await narrateEggPrize(duoduo, baseOpts(applied, state, {
      getState: () => (flipped ? signedState : state),
      addLog: (ls) => logs.push(...ls),
    }));
    expect(applied).toHaveLength(0);
    expect(logs.map((l) => l.text).join("")).toContain("已经开过彩");
  });

  it("必开件名字不符硬拒（防正文开 A 行囊收 B）；未命中时保留物硬拒", async () => {
    // forced 命中但 AI 没照抄名字——整条不合规零落账（Review 修）
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, name: "歪名" } });
    const applied = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.01 }));
    expect(applied).toHaveLength(0);
    // 照抄正确则落必开件
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, name: "假阳具" } });
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.01 }));
    expect(applied[0].item.name).toBe("假阳具");
    // 未命中 forced（rng 0.5）但 AI 自造保留物——硬拒零落账
    applied.length = 0;
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, name: "女眷一次卡·不可拒绝" } });
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.5 }));
    expect(applied).toHaveLength(0);
  });

  it("pending 闸：markEggPrizeOpen/clearEggPrizeOpen 来回清", () => {
    expect(eggPrizePending()).toBe(false);
    markEggPrizeOpen();
    expect(eggPrizePending()).toBe(true);
    clearEggPrizeOpen();
    expect(eggPrizePending()).toBe(false);
  });
});

// ── U12 恢复的历史回归测试（按新 API 改写）──────
describe("历史回归：forced 强校/AI 失败重开/纪元作废", () => {
  it("命中卡券档：prompt 带 forced，AI 照抄则落卡券，乱起名整条硬拒顶不了包", async () => {
    let asked = null;
    withAIMock.impl = async (id, ctx) => {
      asked = { id, ctx };
      return { ok: true, data: { ...goodData, name: "女眷一次卡·不可拒绝" } };
    };
    const applied = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.1 })); // 0.1 ∈ [0.075,0.15) 卡券档
    expect(asked.ctx.forced).toBe("女眷一次卡·不可拒绝");
    expect(applied[0].item.name).toBe("女眷一次卡·不可拒绝");
    expect(applied[0].fact.摘要).toContain("女眷一次卡·不可拒绝");
    // 乱起名：名不符 = 正文也不可信，硬拒零落账（Review 修）
    applied.length = 0;
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, name: "瞎起的名" } });
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.1 }));
    expect(applied).toHaveLength(0);
  });

  it("onSettled 只在落账成功回调——AI 失败/空正文不回调（大集热闹度只认成功开奖）", async () => {
    const calls = [];
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData } });
    await narrateEggPrize(duoduo, baseOpts([], mkState(), { onSettled: () => calls.push(1) }));
    expect(calls).toHaveLength(1);
    calls.length = 0;
    withAIMock.impl = async () => ({ ok: false });
    await narrateEggPrize(duoduo, baseOpts([], mkState(), { onSettled: () => calls.push(1) }));
    expect(calls).toHaveLength(0);
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData, narrative: "" } });
    await narrateEggPrize(duoduo, baseOpts([], mkState(), { onSettled: () => calls.push(1) }));
    expect(calls).toHaveLength(0);
  });

  it("命中情趣物档且 AI 失败：零落账不签到、可重开——重开重掷不违规：玩家无法分辨掷档结果，无法选择性重开，成功开奖中特殊件分布仍是各 7.5%", async () => {
    withAIMock.impl = async () => ({ ok: false });
    const applied = [];
    const state = mkState();
    await narrateEggPrize(duoduo, baseOpts(applied, state, { rng: () => 0.01 })); // 情趣物档
    expect(applied).toHaveLength(0); // 零落账
    // 不签到：同日 gate 仍 pass，可重开
    const { gateGoldenEgg } = await import("../../features/npc/goldenEgg.js");
    expect(gateGoldenEgg(state, duoduo).pass).toBe(true);
  });

  it("回包到时存档已作废（读档/回滚）：什么都不落", async () => {
    let stale = false;
    withAIMock.impl = async () => { stale = true; return { ok: true, data: { ...goodData } }; };
    const applied = [];
    const logs = [];
    await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { isStale: () => stale, addLog: (ls) => logs.push(...ls) }));
    expect(applied).toHaveLength(0);
    // drop 不写系统提示
    expect(logs).toHaveLength(0);
  });

  it("开奖 fact 挂入记忆链：元朵朵目击知情", async () => {
    withAIMock.impl = async () => ({ ok: true, data: { ...goodData } });
    const applied = [];
    const state = { ...mkState(25), room: { name: "村口", npcs: [{ name: "元朵朵" }, { name: "路人甲" }] } };
    await narrateEggPrize(duoduo, baseOpts(applied, state));
    expect(applied[0].fact.标签).toBe("金蛋");
    expect(applied[0].fact.知晓者.some((k) => k.name === "元朵朵" && k.途径 === "目击")).toBe(true);
  });

  it("未命中必开档时 AI 开出保留物硬拒——零落账（U12 律：不再有兜底奖池）", async () => {
    for (const reserved of ["假阳具", "女眷一次卡·不可拒绝"]) {
      withAIMock.impl = async () => ({ ok: true, data: { ...goodData, name: reserved } });
      const applied = [];
      await narrateEggPrize(duoduo, baseOpts(applied, mkState(), { rng: () => 0.5 }));
      expect(applied).toHaveLength(0);
    }
  });

  it("AI 抛错/回包不合规/名字为空：全部零落账不签到", async () => {
    for (const impl of [
      async () => { throw new Error("boom"); },
      async () => ({ ok: false, data: null }),
      async () => ({ ok: true, data: { ...goodData, name: "" } }),
    ]) {
      withAIMock.impl = impl;
      const applied = [];
      const state = mkState();
      await narrateEggPrize(duoduo, baseOpts(applied, state));
      expect(applied).toHaveLength(0);
      const { gateGoldenEgg } = await import("../../features/npc/goldenEgg.js");
      expect(gateGoldenEgg(state, duoduo).pass).toBe(true); // 未签到可重开
    }
  });
});
