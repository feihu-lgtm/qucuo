// U12 金蛋链：gate/settle 纯函数行为测试。
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { gateGoldenEgg, settleEggNarrative, eggSignInChange, isDuoduo } from "./goldenEgg.js";
import { eggAlreadyClaimed, eggGameDay } from "../../domain/rules/npc/goldenEgg.js";

const duoduo = { name: "元朵朵" };
const mkState = (time = 0, npcState = {}) => ({
  time, npcState, char: { special: { 气运: 5 } }, inv: [],
  room: { name: "村口", npcs: [] }, innerRoomName: null,
});
const aiPrize = { name: "铜铃小鼓", category: "misc", desc: "摇起来叮当作响。", mood: "small", reaction: "朵朵抢过去摇了两下。", narrative: "金鸟扑棱棱落在她肩头，尾羽一抖落下一颗金蛋。你接过来当场敲开——里头滚出一只铜铃小鼓。朵朵抢过去先摇了两下。" };

describe("gateGoldenEgg", () => {
  it("非朵朵拒、今日已领拒、可开带品阶", () => {
    expect(gateGoldenEgg(mkState(), { name: "张三" }).pass).toBe(false);
    const claimed = mkState(0, { duoduoGoldenEgg: { lastDay: 0 } });
    const g2 = gateGoldenEgg(claimed, duoduo);
    expect(g2.pass).toBe(false);
    expect(g2.alreadyClaimed).toBe(true);
    const ok = gateGoldenEgg(mkState(), duoduo, { quality: "绿" });
    expect(ok.pass).toBe(true);
    expect(ok.quality).toBe("绿");
  });
  it("跨日可再领", () => {
    const s = mkState(24, { duoduoGoldenEgg: { lastDay: 0 } });
    expect(gateGoldenEgg(s, duoduo).pass).toBe(true);
  });
});

describe("settleEggNarrative", () => {
  it("AI 正文进日志、奖品按品阶落真物件、签到记账、目击记忆", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    expect(res).toBeTruthy();
    expect(res.item.name).toBe("铜铃小鼓");
    expect(res.item.quality).toBe("绿");
    expect(res.item.goldenEgg).toBe(true);
    const all = res.logs.map((l) => l.text).join("");
    expect(all).toContain("金鸟扑棱棱落在她肩头");
    expect(all).toContain("已入行囊");
    // 签到账与行囊都是函数式/值写入
    const npcStateAfter = res.changes.npcState({});
    expect(npcStateAfter.duoduoGoldenEgg.lastDay).toBe(0);
    expect(res.changes.inv([])).toHaveLength(1);
    expect(res.fact.摘要).toContain("铜铃小鼓");
  });

  it("空正文/无奖品——零落账（返回 null）", () => {
    const state = mkState();
    expect(settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: "", openingState: state })).toBeNull();
    expect(settleEggNarrative(state, { prize: null, quality: "绿", narrativeText: "有正文", openingState: state })).toBeNull();
  });

  it("正文不含预制句——开场两行与手写兜底句不得直出（grep 守卫同口径）", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    const all = res.logs.map((l) => l.text).join("");
    // 预制开场两行原句
    expect(all).not.toContain("才不情不愿递过来：开吧开吧");
    // 手写兜底反应原句
    expect(all).not.toContain("那是她的鸟！她的金蛋！");
    expect(all).not.toContain("你的手气比我的鸟还抠");
  });

  it("同日重裁防重——签到写入后 gate 即拒（重裁落空零落账）", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    const npcState = res.changes.npcState(state.npcState);
    const after = { ...state, npcState };
    expect(eggAlreadyClaimed(npcState, state.time)).toBe(true);
    expect(gateGoldenEgg(after, duoduo).pass).toBe(false);
  });
});

describe("U12 grep 守卫：预制句只作提示词 facts，不得直出玩家正文", () => {
  const PREWRITTEN = [
    "才不情不愿递过来",
    "那是她的鸟！她的金蛋！",
    "你的手气比我的鸟还抠",
    "越描越黑，最后跺着脚",
  ];
  it("features/app 落账链源码不含预制开场/兜底句", () => {
    for (const f of ["src/features/npc/goldenEgg.js", "src/app/hooks/eggBackfill.js", "src/app/hooks/useScreenHandlers.js"]) {
      const src = readFileSync(f, "utf8");
      for (const line of PREWRITTEN) {
        expect(src.includes(line), `${f} 不应含预制句「${line}」`).toBe(false);
      }
    }
  });
  it("预制句只留在 domain 提示词素材区", () => {
    const src = readFileSync("src/domain/rules/npc/goldenEgg.js", "utf8");
    expect(src).toContain("只作提示词 facts");
  });
});

// ── U12 恢复的历史回归测试（按新 API 改写，核心律法：出过的 bug 一律变测试）──────
import { GOLDEN_EGG_STATE_KEY, INTIMATE_TICKET_NAME, eggGameDay as eggDay, eggAlreadyClaimed as already, EGG_CATALOG_PICKS, EGG_PRIZE_SCHEMA, eggPrizePrompt, parseEggPrize, rollEggSpecial } from "../../domain/rules/npc/goldenEgg.js";
import { intimateTicketNote } from "../../domain/rules/npc/intimacy.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { eggFact } from "./goldenEgg.js";

describe("日界与判门（历史回归）", () => {
  it("游戏日 = floor(time/24)：同日被拦，过 24 整数倍可再领", () => {
    expect(eggDay(0)).toBe(0);
    expect(eggDay(23.5)).toBe(0);
    expect(eggDay(24)).toBe(1);
    const npcState = { [GOLDEN_EGG_STATE_KEY]: { lastDay: eggDay(30) } };
    expect(already(npcState, 30)).toBe(true);
    expect(already(npcState, 47.9)).toBe(true);
    expect(already(npcState, 48)).toBe(false);
  });
  it("旧档按真实日期存的 lastDate 不挡今天", () => {
    expect(already({ [GOLDEN_EGG_STATE_KEY]: { lastDate: "2026-11-23" } }, 30)).toBe(false);
  });
  it("只认元朵朵", () => {
    expect(isDuoduo({ name: "张三" })).toBe(false);
    expect(isDuoduo(duoduo)).toBe(true);
    expect(gateGoldenEgg(mkState(), { name: "张三" }).pass).toBe(false);
  });
});

describe("rollEggSpecial 边界（系统侧 7.5% 约束）", () => {
  it("<7.5% 情趣物、7.5%~15% 卡券、其余 null", () => {
    expect(rollEggSpecial(() => 0.0)).toBe("假阳具");
    expect(rollEggSpecial(() => 0.0749)).toBe("假阳具");
    expect(rollEggSpecial(() => 0.075)).toBe("女眷一次卡·不可拒绝");
    expect(rollEggSpecial(() => 0.1499)).toBe("女眷一次卡·不可拒绝");
    expect(rollEggSpecial(() => 0.15)).toBeNull();
    expect(rollEggSpecial(() => 0.9)).toBeNull();
  });
});

describe("女眷一次卡（历史回归——模块未动，测试随行）", () => {
  it("「亲自」类日常词不判亲密，亲吻族仍命中", async () => {
    const { isIntimateInput } = await import("../../domain/rules/prompt/inputIntent.js");
    for (const bad of ["我亲自去过锦官城", "她父亲来看她", "亲信来报", "亲王的车驾", "口吻温和", "吻合"]) {
      expect(isIntimateInput(bad), bad).toBe(false);
    }
    for (const good of ["亲吻元朵朵", "搂她入怀", "亲一口", "跟她亲热"]) {
      expect(isIntimateInput(good), good).toBe(true);
    }
  });
  it("焚卡只在 commit 成功消耗一张", async () => {
    const { burnIntimateTicket } = await import("../../engine/act/postCommit/intimateTicket.js");
    expect(burnIntimateTicket({ intimateTicket: null })).toBeNull();
    const card = { name: INTIMATE_TICKET_NAME };
    const res = burnIntimateTicket({ intimateTicket: "铁伯" });
    expect(res.changes.inv([card, card, { name: "旧物" }])).toHaveLength(2);
    expect(res.logs.map((l) => l.text).join("")).toContain("无人能拒");
  });
  it("catalog 有词条（红档，带价）", () => {
    expect(CATALOG_INDEX[INTIMATE_TICKET_NAME].quality).toBe("红");
  });
  it("强开注入行：含凭卡说明，附 nsfw 与画风", () => {
    const note = intimateTicketNote({ name: "铁伯", intimacy: { forbidden: true }, nsfw: "【nsfw】造物无情人有情。" });
    expect(note).toContain("凭「女眷一次卡·不可拒绝」强开");
    expect(note).toContain("无从推拒");
    expect(note).toContain("造物无情人有情");
  });
});

describe("AI 开奖落账（settleEggNarrative 口径的历史回归）", () => {
  it("AI 新起名物件按系统品阶算数值价格，函数式叠进最新行囊、带 buyPrice/sellPrice 可卖回朵朵店", () => {
    const state = mkState();
    const prize = { name: "雪鸮翎扇", category: "accessory", desc: "扇骨里藏着一根白翎。", mood: "small", reaction: "", narrative: "开蛋正文。" };
    const res = settleEggNarrative(state, { prize, quality: "紫", narrativeText: prize.narrative, openingState: state });
    expect(res.item.quality).toBe("紫");
    expect(res.item.goldenEgg).toBe(true);
    expect(res.item.buyPrice).toBeGreaterThan(0);
    expect(res.item.sellPrice).toBeGreaterThan(0);
    expect(res.changes.inv([{ name: "旧物" }]).map((i) => i.name)).toEqual(["旧物", "雪鸮翎扇"]);
  });
  it("AI 照抄现成物件名时数值以物件志为准", () => {
    const state = mkState();
    const prize = { name: "金疮药", category: "weapon", desc: "", mood: "small", reaction: "", narrative: "开蛋正文。" };
    const res = settleEggNarrative(state, { prize, quality: "红", narrativeText: prize.narrative, openingState: state });
    const catalog = CATALOG_INDEX["金疮药"];
    expect(res.item.category).toBe(catalog.category);
    expect(res.item.quality).not.toBe("红");
  });
  it("现成物件名单不含情趣物与卡券，且都在物件志里", () => {
    expect(EGG_CATALOG_PICKS).not.toContain(INTIMATE_TICKET_NAME);
    expect(EGG_CATALOG_PICKS).not.toContain("假阳具");
    for (const name of EGG_CATALOG_PICKS) expect(CATALOG_INDEX[name], name).toBeTruthy();
  });
  it("提示词带品阶与现成物件+朵朵口吻 facts，schema 六键全必填含 narrative", () => {
    const { sys, user } = eggPrizePrompt({ quality: "橙" });
    expect(sys).toContain("元朵朵");
    expect(user).toContain("橙");
    expect(user).toContain("松子糖");
    expect(user).toContain("narrative");
    expect(EGG_PRIZE_SCHEMA.schema.required).toEqual(Object.keys(EGG_PRIZE_SCHEMA.schema.properties));
    expect(EGG_PRIZE_SCHEMA.schema.required).toContain("narrative");
  });
  it("parseEggPrize 裁长度、去引号、非法枚举归位，空名判无效", () => {
    expect(parseEggPrize(null)).toBeNull();
    expect(parseEggPrize({ name: "  " })).toBeNull();
    const p = parseEggPrize({ name: "「一二三四五六七八九十十一十二」", category: "food", desc: "x\ny", mood: "huge", reaction: "r", narrative: "正文" });
    expect(p.name).not.toMatch(/[「」]/);
    expect(p.name.length).toBeLessThanOrEqual(12);
    expect(p.category).toBe("misc");
    expect(p.mood).toBe("small");
    expect(p.desc).toBe("x y");
    expect(p.narrative).toBe("正文");
  });
});

describe("开奖 fact 记忆链（历史回归）", () => {
  it("fact 挂元朵朵目击知情，同房 NPC 亦目击", () => {
    const state = { ...mkState(25), room: { name: "村口", npcs: [{ name: "元朵朵" }, { name: "路人甲" }] } };
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    expect(res.fact.标签).toBe("金蛋");
    expect(res.fact.知晓者.some((k) => k.name === "元朵朵" && k.途径 === "目击")).toBe(true);
    expect(res.fact.知晓者.some((k) => k.name === "路人甲")).toBe(true);
  });
  it("目击按开蛋时刻状态算——落账前换房不带入新房客", () => {
    const opening = { ...mkState(25), room: { name: "鱼定村", npcs: [{ name: "元朵朵" }] }, innerRoomName: null };
    const later = { ...opening, room: { name: "青城山", npcs: [{ name: "远山客" }] } };
    const res = settleEggNarrative(later, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: opening });
    expect(res.fact.知晓者.some((k) => k.name === "元朵朵")).toBe(true);
    expect(res.fact.知晓者.some((k) => k.name === "远山客")).toBe(false);
  });
  it("内层房间外层的 NPC 不列目击（isNpcVisibleInInnerRoom 收窄）", () => {
    const fact = eggFact({
      time: 1,
      room: { name: "鱼定村", npcs: [{ name: "元朵朵", innerRoom: "村口" }, { name: "外屋人", innerRoom: "别处" }] },
      innerRoomName: "村口",
    }, "松子糖");
    expect(fact.知晓者.some((k) => k.name === "外屋人")).toBe(false);
  });
});
