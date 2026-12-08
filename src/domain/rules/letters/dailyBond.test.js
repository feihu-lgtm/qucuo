// MAIL-6b 留守想念、双人联名、失联预警、江湖趣味菜单（试刀/秘传/私密情信/试酿/黑市留件/匿名挑战书）与全链路幂等领礼单测
import { describe, expect, it } from "vitest";
import {
  INTIMATE_COOL_DAYS,
  missingContactAlerts,
  scanDailyBondReasons,
  stationedMoodOf,
} from "./dailyBond.js";
import { inboundLetterResult, queueInboundLetter } from "../../../features/pigeon/inbound.js";
import { claimLetterGift } from "../../../features/pigeon/logic.js";
import { threadOf } from "./threads.js";
import { itineraryView } from "../../../store/itineraryView.js";
import { SMITHY_TRIALS } from "../../data/shops/smithyTrials.js";

const T = (day, hour = 10) => day * 24 + hour;
const mkState = ({ day = 10, known = [], roles = {}, world = {}, flags = [], companionState = {}, settings = {} } = {}) => ({
  time: T(day),
  room: { name: "鱼定村", npcs: [] },
  char: { name: "主角", pigeons: 0 },
  inv: [],
  flags,
  companionState,
  settings,
  varTree: { 世界: { 已认识人物: known, ...world }, 角色: roles },
});

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result?.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : (v?.apply ? v.apply(state) : v);
  return next;
};

describe("MAIL-6b 留守想念、双人联名与长期失联预警", () => {
  it("留守超过 7 日寄想念信附小物；连续 21 日不理情绪转 low，回信后恢复", () => {
    expect(stationedMoodOf(7, 7)).toBe("missing");
    expect(stationedMoodOf(21, 21)).toBe("low");
    expect(stationedMoodOf(21, 2)).toBe("missing");

    const state = mkState({
      day: 25,
      known: ["苏唐"],
      roles: { 苏唐: { 好感度: 70 } },
      companionState: {
        suTang: { unlocked: true, label: "苏唐", data: { name: "苏唐" }, stationed: { district: "鱼定村", roomName: "溪边小屋", since: T(1) } },
      },
    });
    const list = scanDailyBondReasons(state).filter((c) => c.reason === "miss_you");
    expect(list).toHaveLength(1);
    expect(list[0].facts.mood).toBe("low");
    expect(list[0].giftItem.name).toContain("留守心意包");
  });

  it("双人联名：companionBonds 达新阶同署一封（每阶一次），全链路透传 coSenders", () => {
    const s0 = mkState({
      day: 10,
      known: ["元朵朵", "余味"],
      roles: { 元朵朵: { 好感度: 60 }, 余味: { 好感度: 40 } },
      companionState: {
        bonds: { "元朵朵|余味": { score: 55, tier: "默契", lastBeat: "合做一道菜" } },
      },
    });
    const queued = queueInboundLetter(s0, () => 0);
    const s1 = apply(s0, queued);
    const pending = s1.varTree.世界.来信待发[0];
    expect(pending.reason).toBe("joint");
    expect(pending.coSenders).toEqual(["元朵朵", "余味"]);

    // 即使 AI 失败，兜底句保留事实且合做小物确定性随信
    const landed = inboundLetterResult({ ...s1, time: pending.arriveTime }, pending, "", () => 0);
    const s2 = apply(s1, landed);
    const thread = threadOf(s2.varTree, "元朵朵");
    expect(thread[0].coSenders).toEqual(["元朵朵", "余味"]);
    expect(thread[0].giftItem.name).toBe("元朵朵与余味的合做小物");

    // 幂等领礼：点两次只入包 1 件
    const claimRes = claimLetterGift(s2, "元朵朵", 0);
    const s3 = apply(apply(s2, claimRes), claimRes);
    expect(s3.inv.filter((it) => it.fromLetter === pending.letterId)).toHaveLength(1);

    // 同阶不重复寄
    expect(scanDailyBondReasons(s2).filter((c) => c.reason === "joint")).toHaveLength(0);
  });

  it("高好感熟人超过 30 日断信 → itineraryView 渲染 kind: missing 失联预警", () => {
    const state = mkState({
      day: 45,
      known: ["苏唐"],
      roles: { 苏唐: { 好感度: 75, 据点: "鱼定村", 飞鸽: [{ dir: "recv", turn: T(5), content: "安好" }] } },
    });
    expect(missingContactAlerts(state)).toHaveLength(1);
    const view = itineraryView(state);
    expect(view.all.some((it) => it.kind === "missing" && it.npcName === "苏唐")).toBe(true);
  });
});

describe("MAIL-6b 江湖趣味菜单六项与护栏", () => {
  it("1. 铁匠铺试刀寄兵（与 smithyTrial 共享 trialMemoryKey 终身锁）", () => {
    const smith = SMITHY_TRIALS[0];
    const list = scanDailyBondReasons(mkState({ day: 10, known: [smith.smith], roles: { [smith.smith]: { 好感度: 55 } } }));
    const hit = list.find((c) => c.facts.menuKind === "smithy_trial");
    expect(hit).toBeTruthy();
    expect(hit.smithyTrial).toEqual({ key: smith.key, item: smith.item });
  });

  it("2. 至交秘传武学 / 孤本菜谱（好感 ≥ 75 终身 1 次 + 研读按钮）", () => {
    const list = scanDailyBondReasons(mkState({ day: 10, known: ["余味"], roles: { 余味: { 好感度: 80, 信任度: 70 } } }));
    const hit = list.find((c) => c.facts.menuKind === "secret_manual");
    expect(hit.facts.title).toBe("《水煮牦牛肉配方》");
    expect(hit.actions[0].id).toBe("study_recipe");
  });

  it("3. 私密情人诱惑私物与夜约（成年白名单、好感 ≥ 80、15 日冷却、可关闭、落约会行程）", () => {
    const s0 = mkState({ day: 10, known: ["笑敖", "元朵朵"], roles: { 笑敖: { 好感度: 85 }, 元朵朵: { 好感度: 95 } } });
    const list = scanDailyBondReasons(s0).filter((c) => c.facts.menuKind === "intimate_night_date");
    // 只有白名单成年角色笑敖命中，非白名单不触发
    expect(list.map((c) => c.npcName)).toEqual(["笑敖"]);
    expect(list[0].giftItem.name).toBe("银蝠缎带与欢喜露");
    expect(list[0].itinerary.kind).toBe("date");

    // 设置关闭后不再触发
    const off = scanDailyBondReasons({ ...s0, settings: { intimateLetters: false } }).filter((c) => c.facts.menuKind === "intimate_night_date");
    expect(off).toHaveLength(0);

    // 15 日冷却内不重复触发
    const cooled = scanDailyBondReasons(mkState({
      day: 10 + INTIMATE_COOL_DAYS - 1,
      known: ["笑敖"],
      roles: { 笑敖: { 好感度: 85 } },
      world: { 信件记忆: { "daily_bond:intimate:笑敖": 10 } },
    })).filter((c) => c.facts.menuKind === "intimate_night_date");
    expect(cooled).toHaveLength(0);
  });

  it("4/5/6. 酒肆试酿、黑市奇货留件单（urgent 行程）与匿名挑战书（威望 ≥ 40）", () => {
    const s0 = mkState({
      day: 10,
      known: ["余味", "燕绾烟"],
      roles: { 余味: { 好感度: 50 }, 燕绾烟: { 好感度: 60 } },
      world: { 威望: 50 },
    });
    const list = scanDailyBondReasons(s0);
    expect(list.find((c) => c.facts.menuKind === "tasting").actions).toHaveLength(3);
    const pawn = list.find((c) => c.facts.menuKind === "pawn_hold");
    expect(pawn.itinerary.kind).toBe("urgent");
    const chal = list.find((c) => c.facts.menuKind === "anonymous_challenge");
    expect(chal.actions.map((a) => a.id)).toEqual(["accept_duel", "tear_letter"]);

    // 落地后 itinerary 自动入 世界.约会
    const q = queueInboundLetter(mkState({ day: 10, known: ["燕绾烟"], roles: { 燕绾烟: { 好感度: 60 } } }), () => 0);
    const s1 = apply(s0, q);
    const pending = s1.varTree.世界.来信待发[0];
    const landed = apply(s1, inboundLetterResult({ ...s1, time: pending.arriveTime }, pending, "", () => 0));
    expect(landed.varTree.世界.约会.some((d) => d.kind === "urgent" && d.npcName === "燕绾烟")).toBe(true);
  });
});
