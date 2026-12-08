// PR #965（MAIL-5 + MAIL-6）Devin Review 全部 6 项 🔴 实质 Bug 端到端回归测试：
//   1. sideCalls.js pigeon.inbound 透传事件信 facts.summary / 赠礼 / 银两 / 行程 / 联名，不再退化为寒暄
//   2. LettersView.jsx 渲染 msg.actions 交互按钮 + resolveLetterAction 幂等结算与防重点击
//   3. inbound.js + claimLetterGift 随信银两 moneyGift 真实幂等入账（含物品+银两合并领取与重放防双领）
//   4. worldNews.js 对齐 foodNetwork.js settleOpenShop 真实账本 世界.食业.shops，触发开分号贺信
//   5. worldNews.js 对齐 streetCrime.js closeCrime("standby") 真实写入的 事件录 + 市井恶行.grudges
//   6. worldNews.js 对齐 corridorHub.js 真实写入的 世界.局势枢纽.langqu_corridor 结局字段
import { describe, expect, it } from "vitest";
import "../domain/rules/prompt/calls/sideCalls.js";
import { buildPrompt } from "../domain/rules/prompt/buildPrompt.js";
import { applyInboundLetter } from "../features/pigeon/inbound.js";
import { claimLetterGift, resolveLetterAction } from "../features/pigeon/logic.js";
import { threadOf } from "../domain/rules/letters/threads.js";
import { scanWorldNewsReasons } from "../domain/rules/letters/worldNews.js";
import { settleOpenShop } from "../features/buildings/foodNetwork.js";
import { COOKWARE, RECIPES } from "../domain/rules/economy/cooking.js";
import { CRIME_TYPES, closeCrime } from "../domain/rules/livingWorld/streetCrime.js";
import { HUB_LEDGER_KEY } from "../domain/rules/livingWorld/corridorHub.js";

const apply = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result?.changes || {})) {
    next[k] = typeof v === "function" ? v(state[k]) : (v?.apply ? v.apply(state) : v);
  }
  return next;
};

describe("PR #965 Devin Review 6 项 🔴 Bug 回归", () => {
  it("Bug #1：pigeon.inbound 提示词透传事件信 facts.summary、赠礼、银两、行程与联名，绝不落寒暄", () => {
    const state = {
      time: 240,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角", money: 100 },
      varTree: { 世界: { 已认识人物: ["元朵朵", "余味"] }, 角色: { 元朵朵: { 好感度: 80 } } },
    };
    const letter = {
      id: "L_fest_1",
      npcName: "元朵朵",
      channel: "festival_gift",
      reason: "festival",
      coSenders: ["元朵朵", "余味"],
      giftItem: { name: "核桃糕", quality: "绿" },
      moneyGift: 15,
      itinerary: { kind: "festival", district: "锦官城", note: "上元赏灯节会" },
      facts: { summary: "新正拜年问你新年打算，顺手塞了核桃糕与碎银十五两" },
    };
    const { system } = buildPrompt("pigeon.inbound", { state, letter, preset: {} });
    expect(system).toContain("这封信是因特定事由而写，严禁写成无关寒暄");
    expect(system).toContain("新正拜年问你新年打算，顺手塞了核桃糕与碎银十五两");
    expect(system).toContain("核桃糕");
    expect(system).toContain("15 两");
    expect(system).toContain("上元赏灯节会");
    expect(system).toContain("元朵朵、余味");
    expect(system).not.toContain("你心血来潮，主动给主角写信");
  });

  it("Bug #2：resolveLetterAction 结算研读/赴约/试酿评语/说书定调/挑战书，且幂等防重复点击", () => {
    const base = {
      time: 240,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角", money: 50, pigeons: 1 },
      pot: 10,
      inv: [],
      varTree: {
        世界: { 已认识人物: ["余味", "无名剑客", "茶楼说书人"], 威望: 20 },
        角色: {
          余味: {
            好感度: 80,
            飞鸽: [
              { dir: "recv", turn: 240, letterId: "L_study", content: "孤本", actions: [{ id: "study_manual", label: "拆封研读" }] },
              { dir: "recv", turn: 241, letterId: "L_taste", content: "新酒", actions: [{ id: "rate_mellow", label: "评：醇" }] },
            ],
          },
          无名剑客: {
            好感度: 0,
            飞鸽: [
              { dir: "recv", turn: 240, letterId: "L_duel", content: "战书", actions: [{ id: "accept_duel", label: "应战记入行程" }, { id: "tear_letter", label: "撕信不理" }] },
            ],
          },
          茶楼说书人: {
            好感度: 30,
            飞鸽: [
              { dir: "recv", turn: 240, letterId: "L_story", content: "采风", actions: [{ id: "tone_heroic", label: "渲染一刀定乾坤" }] },
            ],
          },
        },
      },
    };

    // 研读秘籍：潜能 +5，再次点击不再加
    const s1 = apply(base, resolveLetterAction(base, "余味", 0, "study_manual"));
    expect(s1.pot).toBe(15);
    expect(threadOf(s1.varTree, "余味")[0].actionDone).toBe("study_manual");
    expect(resolveLetterAction(s1, "余味", 0, "study_manual").changes).toBeUndefined();

    // 酒肆试酿评语：发免费赊酒券 + 记口碑
    const s2 = apply(s1, resolveLetterAction(s1, "余味", 1, "rate_mellow"));
    expect(s2.inv.some((it) => it.name === "余味免费赊酒券")).toBe(true);
    expect(s2.varTree.世界.试酿口碑.余味).toBe("评：醇");

    // 挑战书应战：落 urgent 行程进 世界.约会
    const s3 = apply(s2, resolveLetterAction(s2, "无名剑客", 0, "accept_duel"));
    expect(s3.varTree.世界.约会.some((d) => d.kind === "urgent" && d.npcName === "无名剑客")).toBe(true);

    // 说书人定调：记录定调 + 威望 +2
    const s4 = apply(s3, resolveLetterAction(s3, "茶楼说书人", 0, "tone_heroic"));
    expect(s4.varTree.世界.威望).toBe(22);
    expect(Object.values(s4.varTree.世界.说书定调)).toContain("渲染一刀定乾坤");
  });

  it("Bug #3：随信银两 moneyGift 落地透传并经 claimLetterGift 幂等入账（重放与再点绝不双发）", () => {
    const s0 = {
      time: 240,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角", money: 100, pigeons: 0 },
      inv: [],
      varTree: { 世界: { 已认识人物: ["元朵朵"] }, 角色: { 元朵朵: { 好感度: 75 } } },
    };
    const letter = {
      id: "L_silver_1",
      letterId: "L_silver_1",
      npcName: "元朵朵",
      arriveTime: 240,
      sentAt: 236,
      channel: "festival_gift",
      reason: "festival",
      moneyGift: 15,
    };
    const landed = applyInboundLetter(s0, letter, "新年大吉，塞你十五两碎银。", {
      giftItem: { id: "g1", name: "核桃糕", quality: "绿" },
      skipFavorLedger: true,
      note: false,
    });
    const s1 = apply(s0, landed);
    const msg = threadOf(s1.varTree, "元朵朵")[0];
    expect(msg.moneyGift).toBe(15);
    expect(msg.moneyClaimed).toBe(false);
    expect(msg.giftPending).toBe(true);

    // 一次领取：核桃糕入包 + 15 两入账
    const claimRes = claimLetterGift(s1, "元朵朵", 0);
    const s2 = apply(s1, claimRes);
    expect(s2.char.money).toBe(115);
    expect(s2.inv.some((it) => it.name === "核桃糕")).toBe(true);
    expect(threadOf(s2.varTree, "元朵朵")[0].moneyClaimed).toBe(true);

    // 幂等重放同一 result 与二次点击均不双发银两
    const s2Replay = apply(s2, claimRes);
    expect(s2Replay.char.money).toBe(115);
    expect(claimLetterGift(s2, "元朵朵", 0).changes).toBeUndefined();
  });

  it("Bug #4：真实 settleOpenShop 写入 世界.食业.shops 后，scanWorldNewsReasons 触发元朵朵与苏唐贺信", () => {
    const day = 12;
    const potName = COOKWARE.find((c) => !c.default).name;
    const dishNames = RECIPES.slice(0, 3).map((r) => r.name);
    const s0 = {
      time: day * 24 + 8,
      room: { name: "锦官城", npcs: [] },
      innerRoomName: "醉仙楼",
      char: { name: "主角", money: 2000 },
      inv: [{ id: "pot_1", name: potName, category: "cookware", equipped: false }],
      varTree: {
        世界: {
          已认识人物: ["元朵朵", "苏唐"],
          灶艺: { unlockedRecipes: dishNames },
          食业: {
            apprentices: {
              app_1: { npcId: "app_1", name: "阿牛", 厨艺: 70, 掌柜: 60, 胆气: 30, trainedDay: null, copied: [] },
            },
            shops: {},
          },
        },
        角色: { 元朵朵: { 好感度: 65 }, 苏唐: { 好感度: 70 } },
      },
    };
    const res = settleOpenShop(s0, {
      managerId: "app_1",
      pots: [potName],
      dishes: dishNames,
    });
    expect(res.changes?.varTree).toBeTruthy();
    const s1 = apply(s0, res);
    expect(s1.varTree.世界.食业.shops.jinguan).toBeTruthy();

    const news = scanWorldNewsReasons(s1).filter((c) => c.facts.eventType === "food_network_open");
    expect(news.map((c) => c.npcName)).toEqual(expect.arrayContaining(["元朵朵", "苏唐"]));
    expect(news.find((c) => c.npcName === "苏唐").giftItem.name).toBe("开张避坑小账本");
  });

  it("Bug #5：真实 closeCrime(state, 'standby') 写入 事件录 + grudges 后，scanWorldNewsReasons 触发袖手旁观来信", () => {
    const s0 = {
      time: 10 * 24 + 8,
      room: { name: "天都镇", npcs: [] },
      char: { name: "主角" },
      flags: [],
      varTree: {
        世界: {
          已认识人物: ["老孙"],
          市井恶行: {
            active: null,
            grudges: [],
          },
          事件录: [],
        },
        角色: { 老孙: { 好感度: 60 } },
      },
    };
    const active = {
      id: "crime_real_1",
      type: CRIME_TYPES[0].id,
      district: "天都镇",
      perp: "地痞甲",
      victim: "阿婆",
      turn: 10 * 24 + 8,
    };
    s0.varTree.世界.市井恶行.active = active;
    const closed = closeCrime(s0, active, { outcome: "standby" });
    const s1 = apply(s0, closed);
    const news = scanWorldNewsReasons(s1).filter((c) => c.facts.eventType === "street_crime");
    expect(news).toHaveLength(1);
    expect(news[0].npcName).toBe("老孙");
    expect(news[0].facts.summary).toContain("袖手旁观");
  });

  it("Bug #6：corridorHub.js 真实账本 世界.局势枢纽.langqu_corridor（o_player_broker / o_tusi_enforce）触发巴桑对应来信", () => {
    const mkHubState = (resolutionId) => ({
      time: 15 * 24 + 8,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角" },
      flags: [],
      varTree: {
        世界: {
          已认识人物: ["巴桑", "陈狐飞"],
          [HUB_LEDGER_KEY]: {
            langqu_corridor: { stage: "resolved", resolutionId, resolutionDay: 14 },
          },
        },
        角色: { 巴桑: { 好感度: 55 }, 陈狐飞: { 好感度: 55 } },
      },
    });

    const brokerNews = scanWorldNewsReasons(mkHubState("o_player_broker"));
    const basangBroker = brokerNews.find((c) => c.npcName === "巴桑");
    expect(basangBroker).toBeTruthy();
    expect(basangBroker.facts.outcome).toBe("brokered");
    expect(basangBroker.giftItem.name).toBe("康巴土烧");

    const tusiNews = scanWorldNewsReasons(mkHubState("o_tusi_enforce"));
    const basangTusi = tusiNews.find((c) => c.npcName === "巴桑");
    expect(basangTusi).toBeTruthy();
    expect(basangTusi.facts.outcome).toBe("tusi");
    expect(basangTusi.facts.summary).toContain("绝交信");
  });
});
