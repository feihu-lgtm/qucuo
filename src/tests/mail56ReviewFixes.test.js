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
import { COOKWARE, RECIPES, recipeForScrollItem } from "../domain/rules/economy/cooking.js";
import { CRIME_TYPES, closeCrime } from "../domain/rules/livingWorld/streetCrime.js";
import { HUB_LEDGER_KEY } from "../domain/rules/livingWorld/corridorHub.js";
import { scanDailyBondReasons } from "../domain/rules/letters/dailyBond.js";
import { runRendezvous } from "../features/pigeon/rendezvous.js";
import { isInnerRoomReachable } from "../domain/rules/map/innerMap.js";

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
    expect(s2.inv.some((it) => it.name === "虎骨酒" && it.consumable?.hpRestore > 0)).toBe(true);
    expect(s2.varTree.世界.试酿口碑.余味).toBe("评：醇");

    // 挑战书应战：落 urgent 行程进 世界.约会
    const s3 = apply(s2, resolveLetterAction(s2, "无名剑客", 0, "accept_duel"));
    expect(s3.varTree.世界.约会.some((d) => d.kind === "urgent" && d.npcName === "无名剑客" && d.district === "锦官城" && d.inner === "城西破庙")).toBe(true);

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

describe("PR #965 Round 2 Devin Review 6 项（3🔴 + 3🟡）回归", () => {
  it("R2-🔴#1：匿名挑战书落真可达据点「锦官城·城西破庙」且接入真实挑战者「来访武者」，赴约可遇敌不取消", () => {
    expect(isInnerRoomReachable("锦官城", "城西破庙", [])).toBe(true);
    const s0 = {
      time: 10 * 24 + 8,
      room: { name: "锦官城", npcs: [] },
      innerRoomName: "城西破庙",
      char: { name: "主角", pigeons: 0 },
      flags: [],
      varTree: { 世界: { 已认识人物: [], 威望: 50 }, 角色: {} },
    };
    const chal = scanDailyBondReasons(s0).find((c) => c.facts.menuKind === "anonymous_challenge");
    expect(chal.npcName).toBe("来访武者");
    expect(chal.itinerary).toMatchObject({ district: "锦官城", inner: "城西破庙", requireAccept: true });

    // 投递时不提前立约
    const landed = apply(s0, applyInboundLetter(s0, {
      id: "L_chal", letterId: "L_chal", npcName: chal.npcName, arriveTime: s0.time,
      channel: "daily_bond", reason: "menu", actions: chal.actions, itinerary: chal.itinerary,
    }, chal.facts.summary, { note: false }));
    expect(landed.varTree.世界.约会 || []).toHaveLength(0);

    // 玩家点「应战记入行程」→ 写入正式行程 → 到点 runRendezvous 真把「来访武者」摆进城西破庙
    const accepted = apply(landed, resolveLetterAction(landed, "来访武者", 0, "accept_duel"));
    const rdv = accepted.varTree.世界.约会[0];
    expect(rdv).toMatchObject({ npcName: "来访武者", district: "锦官城", inner: "城西破庙", status: "pending" });

    const atTime = { ...accepted, time: rdv.arriveAt };
    const ran = runRendezvous(atTime, { roomMap: {} });
    expect(ran).toBeTruthy();
    const afterMeet = apply(atTime, ran);
    expect(afterMeet.room.npcs.some((n) => n.name === "来访武者" && n.pursuitInnerRoom === "城西破庙")).toBe(true);
    expect(afterMeet.varTree.世界.约会[0].status).toBe("met");
  });

  it("R2-🔴#2：食谱研读信带 recipeForScrollItem 认可卷轴，点击 study_recipe 真解锁菜谱；仅武学研读加潜能", () => {
    const s0 = {
      time: 240, room: { name: "鱼定村", npcs: [] }, char: { name: "主角", pigeons: 0 }, pot: 10,
      varTree: { 世界: { 已认识人物: ["余味", "呼延雪"] }, 角色: { 余味: { 好感度: 85, 信任度: 80 }, 呼延雪: { 好感度: 85, 信任度: 80 } } },
    };
    const offers = scanDailyBondReasons(s0).filter((c) => c.facts.menuKind === "secret_manual");
    const recipeOffer = offers.find((o) => o.npcName === "余味");
    expect(recipeOffer.actions[0].id).toBe("study_recipe");
    expect(recipeForScrollItem(recipeOffer.giftItem)?.name).toBe("水煮牦牛肉");

    const landed = apply(s0, applyInboundLetter(s0, {
      id: "L_rec", letterId: "L_rec", npcName: "余味", arriveTime: 240,
      channel: "daily_bond", reason: "menu", recipeName: recipeOffer.recipeName, actions: recipeOffer.actions,
    }, recipeOffer.facts.summary, { giftItem: recipeOffer.giftItem, skipFavorLedger: true, note: false }));
    const studied = apply(landed, resolveLetterAction(landed, "余味", 0, "study_recipe"));
    expect(studied.varTree.世界.灶艺.unlockedRecipes).toContain("水煮牦牛肉");
    expect(studied.pot).toBe(10); // 食谱研读不乱加武学潜能
  });

  it("R2-🔴#3：夜约信投递时不自动开约（未点不扣好感），点今夜赴约才建约，过期点则标过期", () => {
    const s0 = {
      time: 240, room: { name: "鱼定村", npcs: [] }, char: { name: "主角", pigeons: 0 },
      varTree: { 世界: { 已认识人物: ["笑敖"] }, 角色: { 笑敖: { 好感度: 85 } } },
    };
    const intimate = scanDailyBondReasons(s0).find((c) => c.facts.menuKind === "intimate_night_date");
    expect(intimate.itinerary.requireAccept).toBe(true);

    // 投递后 世界.约会 仍为空
    const landed = apply(s0, applyInboundLetter(s0, {
      id: "L_night", letterId: "L_night", npcName: "笑敖", arriveTime: 240,
      channel: "rendezvous", reason: "date_confirm", actions: intimate.actions, itinerary: intimate.itinerary,
    }, intimate.facts.summary, { note: false }));
    expect(landed.varTree.世界.约会 || []).toHaveLength(0);

    // 超时后点击 → 标 expired，不落死约
    const late = { ...landed, time: intimate.itinerary.endAt + 5 };
    const expired = apply(late, resolveLetterAction(late, "笑敖", 0, "accept_night_date"));
    expect(expired.varTree.世界.约会 || []).toHaveLength(0);
    expect(threadOf(expired.varTree, "笑敖")[0].actionDone).toBe("expired");

    // 期内点击 → 正式写入 世界.约会
    const accepted = apply(landed, resolveLetterAction(landed, "笑敖", 0, "accept_night_date"));
    expect(accepted.varTree.世界.约会.some((d) => d.npcName === "笑敖" && d.kind === "date" && d.replied)).toBe(true);
  });

  it("R2-🟡#4：试药评语发放真实可用丹药（雪山当归丸），试酒评语发放真实可用药酒（虎骨酒），不再发空券", () => {
    const s0 = {
      time: 240, room: { name: "鱼定村", npcs: [] }, char: { name: "主角", pigeons: 0 }, inv: [],
      varTree: {
        世界: { 已认识人物: ["龙汐月"] },
        角色: {
          龙汐月: {
            好感度: 60,
            飞鸽: [{
              dir: "recv", turn: 240, letterId: "L_med", content: "试配五灵解毒散", tastingKind: "medicine",
              actions: [{ id: "rate_mellow", label: "评：醇" }],
            }],
          },
        },
      },
    };
    const s1 = apply(s0, resolveLetterAction(s0, "龙汐月", 0, "rate_mellow"));
    const med = s1.inv.find((it) => it.name === "雪山当归丸");
    expect(med).toBeTruthy();
    expect(med.consumable?.hpRestore).toBeGreaterThan(0);
    expect(s1.varTree.世界.试药口碑.龙汐月).toBe("评：醇");
  });

  it("R2-🟡#5：欠租 1 日不提前急报、同批次欠租不按日重复报，复用 helpLettered 与 7 日冷却；开张贺信独立", () => {
    const mkShopState = (day, shop) => ({
      time: day * 24 + 8,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角" },
      varTree: {
        世界: {
          已认识人物: ["元朵朵", "苏唐"],
          食业: { shops: { jinguan: shop }, apprentices: {} },
        },
        角色: { 元朵朵: { 好感度: 65 }, 苏唐: { 好感度: 70 } },
      },
    });
    // 欠租 1 日不报急报
    expect(scanWorldNewsReasons(mkShopState(20, { siteKey: "jinguan", openedDay: 1, arrearsDays: 1, needsHelp: false })).filter((c) => c.facts.eventType === "food_network_crisis")).toHaveLength(0);
    // 欠租 3 日且未报过 → 触发一次，key 按批次 ep17 而非当日 d20
    const alerts = scanWorldNewsReasons(mkShopState(20, { siteKey: "jinguan", openedDay: 1, arrearsDays: 3, needsHelp: true, helpLettered: false })).filter((c) => c.facts.eventType === "food_network_crisis");
    expect(alerts).toHaveLength(1);
    expect(alerts[0].reasonKey).toBe("world_event:branch_crisis:jinguan:ep17:苏唐");
    // 已报过 helpLettered: true 或 7 日冷却内 → 不重复发
    expect(scanWorldNewsReasons(mkShopState(21, { siteKey: "jinguan", openedDay: 1, arrearsDays: 4, needsHelp: true, helpLettered: true })).filter((c) => c.facts.eventType === "food_network_crisis")).toHaveLength(0);
    expect(scanWorldNewsReasons(mkShopState(22, { siteKey: "jinguan", openedDay: 1, arrearsDays: 5, needsHelp: true, helpLettered: false, lastLetterDay: 18 })).filter((c) => c.facts.eventType === "food_network_crisis")).toHaveLength(0);
  });

  it("R2-🟡#6：市井恶行旁观来信保留真实战果（挣脱/打退绝不编造成吃大亏）", () => {
    const mkCrimeState = (text) => ({
      time: 10 * 24 + 8,
      room: { name: "鱼定村", npcs: [] },
      char: { name: "主角" },
      varTree: {
        世界: {
          已认识人物: ["老孙"],
          市井恶行: { grudges: [{ a: "地痞甲", b: "阿婆", crimeId: "c_out" }] },
          事件录: [{ id: "c_out", day: 10, turn: 10 * 24 + 8, kind: "市井恶行", district: "天都镇", text }],
        },
        角色: { 老孙: { 好感度: 60 } },
      },
    });
    const escaped = scanWorldNewsReasons(mkCrimeState("天都镇：你袖手旁观。阿婆趁地痞甲不备挣脱跑了；地痞甲与阿婆结了仇"))[0];
    expect(escaped.facts.crimeResult).toBe("escaped");
    expect(escaped.facts.summary).toContain("挣脱跑了");
    expect(escaped.facts.summary).not.toContain("吃了大亏");

    const repelled = scanWorldNewsReasons(mkCrimeState("天都镇：你袖手旁观。地痞甲与阿婆当场交手，阿婆拼死打退了地痞甲；地痞甲与阿婆结了仇"))[0];
    expect(repelled.facts.crimeResult).toBe("repelled");
    expect(repelled.facts.summary).toContain("拼死打退");
    expect(repelled.facts.summary).not.toContain("吃了大亏");
  });
});
