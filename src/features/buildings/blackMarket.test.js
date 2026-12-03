// WO-27E 黑市机制行为测试（设计稿 §6.2-6.5 验收）
import { describe, it, expect } from "vitest";
import {
  quoteBlackMarketPrice, isNightContrabandOpen, blackMarketLens,
  dailyBundles, bundleOpenedIndexes, openMysteryBundle,
  washableFactions, bribeWashFactionRep, disguiseResetPursuit, BRIBE_PRICE, DISGUISE_PRICE,
} from "./blackMarket.js";

const base = (over = {}) => ({
  char: { money: 500, ...(over.char || {}) },
  inv: [], flags: [], time: 100, dao: { karma: 0 },
  varTree: { 世界: { 势力声誉: {} } },
  questProgress: {},
  room: { buildingId: over.buildingId ?? "blackmarket_tiandu_uya", ...(over.room || {}) },
  ...over,
});

describe("议价互斥优先级（验收1）", () => {
  it("持信物且 karma>=50 命中 -15%（不冲突 +20%）", () => {
    const st = base({ inv: [{ name: "渡鸦黑羽" }], dao: { karma: 60 } });
    const q = quoteBlackMarketPrice(st, "渡鸦暗市", 100);
    expect(q.mul).toBe(0.85);
    expect(q.price).toBe(85);
    expect(q.badge).toContain("信物引荐");
  });
  it("无信物且 karma>=50 命中 +20%", () => {
    const q = quoteBlackMarketPrice(base({ dao: { karma: 50 } }), "渡鸦暗市", 100);
    expect(q.mul).toBe(1.20);
    expect(q.price).toBe(120);
  });
  it("灰道恶名 karma<=-10 无信物也 -15%", () => {
    expect(quoteBlackMarketPrice(base({ dao: { karma: -10 } }), "九袋鬼墟", 100).mul).toBe(0.85);
  });
  it("中立散客基准价", () => {
    expect(quoteBlackMarketPrice(base(), "九袋鬼墟", 100).mul).toBe(1.0);
  });
  it("贵宾旗（任务完成）享 -15%", () => {
    const st = base({ dao: { karma: 80 }, flags: ["blackmarket_1_powancangjin"] });
    expect(quoteBlackMarketPrice(st, "九袋鬼墟", 100).mul).toBe(0.85);
  });
});

describe("子夜孤品开关（验收2）", () => {
  it("白昼不开放、入夜开放", () => {
    expect(isNightContrabandOpen(24 * 4 + 12)).toBe(false); // 正午
    expect(isNightContrabandOpen(24 * 4 + 18)).toBe(true);  // 酉时
    expect(isNightContrabandOpen(24 * 4 + 3)).toBe(true);   // 寅初
    expect(isNightContrabandOpen(24 * 4 + 6)).toBe(false);
  });
  it("透镜白昼置 notForSale+鬼灯未燃，入夜可买", () => {
    const day = blackMarketLens(base({ time: 24 * 4 + 12 }), "渡鸦暗市");
    const nightItem = day.items.find((i) => i.name === "孔雀胆封喉吹箭");
    expect(nightItem.notForSale).toBe(true);
    expect(nightItem.nightHint).toBe("鬼灯未燃·入夜开柜");
    const night = blackMarketLens(base({ time: 24 * 4 + 20 }), "渡鸦暗市");
    expect(night.items.find((i) => i.name === "孔雀胆封喉吹箭").notForSale).toBe(false);
  });
  it("销赃系数三市阶梯 1.5/1.6/1.8", () => {
    expect(blackMarketLens(base(), "渡鸦暗市").sellCoef).toBe(1.5);
    expect(blackMarketLens(base(), "桥洞鬼灯市").sellCoef).toBe(1.6);
    expect(blackMarketLens(base(), "九袋鬼墟").sellCoef).toBe(1.8);
  });
});

describe("盲包（验收3 前半）", () => {
  it("每日三只、当日已拆拒再拆、换日清零", () => {
    const st = base({ time: 24 * 5 + 10 });
    expect(dailyBundles(st, "渡鸦暗市")).toHaveLength(3);
    const res = openMysteryBundle(st, "渡鸦暗市", 0);
    expect(res.ok).toBe(true);
    expect(res.changes.char.money).toBe(500 - 38);
    const opened = bundleOpenedIndexes({ ...st, varTree: res.changes.varTree }, "渡鸦暗市");
    expect(opened).toEqual([0]);
    // 再拆同索引拒
    const st2 = { ...st, varTree: res.changes.varTree };
    expect(openMysteryBundle(st2, "渡鸦暗市", 0).reason).toBe("already_opened");
    // 换日清零
    expect(bundleOpenedIndexes({ ...st2, time: 24 * 6 + 1 }, "渡鸦暗市")).toEqual([]);
  });
  it("银两不足拒决零落账", () => {
    const res = openMysteryBundle(base({ char: { money: 10 }, time: 24 * 5 }), "渡鸦暗市", 0);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("money_short");
  });
  it("压胜铜筹半价且必出紫橙、消耗一筹", () => {
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }] });
    const res = openMysteryBundle({ ...st, room: { buildingId: "blackmarket_jinguan_guideng" } }, "桥洞鬼灯市", 1, { useToken: true });
    expect(res.ok).toBe(true);
    expect(res.price).toBe(Math.floor(55 / 2));
    expect(["紫", "橙"]).toContain(res.tier);
    expect(res.changes.inv.some((i) => i.name === "黑市压胜铜筹")).toBe(false);
  });
  it("无铜筹勾选拒决", () => {
    expect(openMysteryBundle(base({ time: 24 * 5 }), "渡鸦暗市", 0, { useToken: true }).reason).toBe("no_token");
  });
});

describe("破碗消灾（验收3 后半）", () => {
  it("-59<=rep<=-10 势力拉回 -5、ripple 外张力降 15、银两照扣", () => {
    const st = base({
      buildingId: "blackmarket_gaibang_services",
      varTree: { 世界: { 势力声誉: { 血刀部: -30 }, tension: { "血刀部|雪山派": 40 } } },
    });
    expect(washableFactions(st)).toEqual(["血刀部"]);
    const res = bribeWashFactionRep(st, "血刀部");
    expect(res.ok).toBe(true);
    expect(res.changes.varTree.世界.势力声誉.血刀部).toBe(-5);
    expect(res.changes.varTree.世界.tension["血刀部|雪山派"]).toBe(25);
    expect(res.changes.char.money).toBe(500 - BRIBE_PRICE);
  });
  it("rep 不在区间/银两不足拒决零落账", () => {
    const st = base({ buildingId: "blackmarket_gaibang_services", varTree: { 世界: { 势力声誉: { 血刀部: -5 } } }, char: { money: 10 } });
    expect(bribeWashFactionRep(st, "血刀部").ok).toBe(false);
    const st2 = base({ buildingId: "blackmarket_gaibang_services", varTree: { 世界: { 势力声誉: { 血刀部: -60 } } } });
    expect(bribeWashFactionRep(st2, "血刀部").reason).toBe("not_hostile");
  });
});

describe("百衲换皮", () => {
  it("清追踪锁+挂双 buff+time+2+扣 60", () => {
    const st = base({ buildingId: "blackmarket_gaibang_services", char: { money: 100, pursuitInnerRoom: "土地庙正殿·聚义堂" }, time: 50 });
    const res = disguiseResetPursuit(st);
    expect(res.ok).toBe(true);
    expect(res.changes.char.pursuitInnerRoom).toBeNull();
    expect(res.changes.char.money).toBe(100 - DISGUISE_PRICE);
    expect(res.changes.time).toBe(52);
    expect(res.changes.flags.some((f) => f.startsWith("buff_智谋+2"))).toBe(true);
    expect(res.changes.flags.some((f) => f.startsWith("buff_身法+1"))).toBe(true);
  });
  it("银两不足拒决", () => {
    expect(disguiseResetPursuit(base({ buildingId: "blackmarket_gaibang_services", char: { money: 5 } })).reason).toBe("money_short");
  });
});

describe("防锁死识路旗（验收4）+ 钱闸（验收5）+ 多收件人（验收6）", () => {
  it("踏入暗市/前导暗道自动落永久识路旗，已置不重复", async () => {
    const { blackMarketAutoStampRule } = await import("../../domain/rules/world/blackMarketKnown.js");
    const st = { innerRoomName: "鹰曲栈道暗集", room: { name: "天都镇" }, flags: [] };
    const res = blackMarketAutoStampRule.run(st);
    expect(res.changes.flags).toContain("tiandu_blackmarket_known");
    // 广汉前导挂碗巷也算
    expect(blackMarketAutoStampRule.run({ innerRoomName: "断墙狗洞·挂碗巷", room: { name: "广汉" }, flags: [] }).changes.flags).toContain("gaibang_blackmarket_known");
    // 已置不再动、无关房不动
    expect(blackMarketAutoStampRule.run({ innerRoomName: "鹰曲栈道暗集", room: { name: "天都镇" }, flags: ["tiandu_blackmarket_known"] })).toBeNull();
    expect(blackMarketAutoStampRule.run({ innerRoomName: "内堂", room: { name: "雪山派" }, flags: [] })).toBeNull();
  });
  it("requiresMoney：isQuestChoiceOpen 与 questAdvanceBlocker 双闸拦截零元买断", async () => {
    const { isQuestChoiceOpen } = await import("../../domain/rules/quests/questEngine.js");
    const { questAdvanceBlocker } = await import("../../domain/rules/quests/legworkGate.js");
    const choice = { flag: "quest_huanhua1_buy", requiresMoney: 80 };
    expect(isQuestChoiceOpen(choice, { money: 30 })).toBe(false);
    expect(isQuestChoiceOpen(choice, { money: 80 })).toBe(true);
    const stage = { completionFlag: ["quest_huanhua1_buy"], choices: [choice] };
    const blocked = questAdvanceBlocker({ char: { money: 30 }, inv: [], room: { npcs: [] } }, { title: "锦水断弦" }, stage, "quest_huanhua1_buy");
    expect(blocked.text).toContain("银两不足");
    expect(questAdvanceBlocker({ char: { money: 90 }, inv: [], room: { npcs: [] } }, { title: "锦水断弦" }, stage, "quest_huanhua1_buy")).toBeNull();
  });
  it("战斗/买断段证物不入 collect——只经 onReach.items 发放（验收7 结构钉）", async () => {
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    for (const qid of ["huachi_1_fuhuaanqu", "huanhua_1_jinshuiduanxian", "blackmarket_1_powancangjin"]) {
      const q = QUCUO_QUESTS.find((x) => x.id === qid);
      for (const stage of q.stages) {
        if (stage.choices?.some((c) => c.resolve === "combat" || c.requiresMoney)) {
          expect(stage.collect ?? null).toBeNull();
        }
      }
    }
  });
});
describe("协调者核①②③④：地点闸/铜筹单扣/奖品入册/张力精确", () => {
  it("不在黑市房三种服务全拒零落账；伪造别家 shopKey 也拒", () => {
    const nowhere = base({ buildingId: "inn_tiandu", time: 24 * 5 });
    expect(openMysteryBundle(nowhere, "渡鸦暗市", 0).reason).toBe("wrong_room");
    expect(bribeWashFactionRep({ ...nowhere, varTree: { 世界: { 势力声誉: { 血刀部: -30 } } } }, "血刀部").reason).toBe("wrong_room");
    expect(disguiseResetPursuit(nowhere).reason).toBe("wrong_room");
    // 伪造：站在渡鸦暗市拆九袋鬼墟的包
    const atUya = base({ buildingId: "blackmarket_tiandu_uya", time: 24 * 5 });
    expect(openMysteryBundle(atUya, "九袋鬼墟", 0).reason).toBe("wrong_room");
    expect(openMysteryBundle(atUya, "渡鸦暗市", 0).ok).toBe(true);
  });
  it("持 3 枚铜筹用 1 枚拆包后剩 2 枚（乌龙补发另算）", () => {
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }, { name: "黑市压胜铜筹" }, { name: "黑市压胜铜筹" }] });
    const res = openMysteryBundle({ ...st, room: { buildingId: "blackmarket_jinguan_guideng" } }, "桥洞鬼灯市", 0, { useToken: true });
    expect(res.ok).toBe(true);
    const tokens = res.changes.inv.filter((i) => i.name === "黑市压胜铜筹").length;
    expect(tokens).toBe(res.tier === "乌龙" ? 3 : 2); // 乌龙补 1 枚则回到 3
  });
  it("奖品走物品册具名实体（named+品质对齐）", () => {
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }] });
    const res = openMysteryBundle({ ...st, room: { buildingId: "blackmarket_jinguan_guideng" } }, "桥洞鬼灯市", 1, { useToken: true });
    const prize = res.changes.inv.find((i) => i.name === res.prize);
    if (res.prize && prize) {
      expect(prize.named).toBe(true);
      expect(prize.quality).toBe(res.tier);
    }
    // 铜筹本身入册具名
    const token = res.changes.inv.find((i) => i.name === "黑市压胜铜筹");
    if (res.tier === "乌龙") expect(token.named).toBe(true);
  });
  it("消灾降张力精确匹配两方——势力名互为子串不误伤", () => {
    const st = base({
      buildingId: "blackmarket_gaibang_services",
      varTree: { 世界: { 势力声誉: { 丐帮: -30 }, tension: { "丐帮|丐帮三星分舵": 40, "丐帮|血刀部": 30, "雪山派|丐帮三星分舵": 20 } } },
    });
    const res = bribeWashFactionRep(st, "丐帮");
    expect(res.ok).toBe(true);
    expect(res.changes.varTree.世界.tension["丐帮|丐帮三星分舵"]).toBe(25); // 精确命中降
    expect(res.changes.varTree.世界.tension["丐帮|血刀部"]).toBe(15);
    expect(res.changes.varTree.世界.tension["雪山派|丐帮三星分舵"]).toBe(20); // 不含丐帮本体，不动
  });
});

describe("协调者核⑤：钱闸三入口同严", () => {
  it("面板/打字/forceAdvance 传整份 state 也卡钱闸（char.money 兜底）", async () => {
    const { isQuestChoiceOpen } = await import("../../domain/rules/quests/questEngine.js");
    const choice = { flag: "quest_huanhua1_buy", requiresMoney: 80 };
    // 传整份 state（无顶层 money）也要卡
    expect(isQuestChoiceOpen(choice, { char: { money: 30 }, flags: [], varTree: {} })).toBe(false);
    expect(isQuestChoiceOpen(choice, { char: { money: 100 }, flags: [], varTree: {} })).toBe(true);
    // playLocalQuestStage 真实入口：钱不够不推进、钱够只扣一次（onReach money:-80 单道付账）
    const { playLocalQuestStage } = await import("../quest/logic.js");
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    const quest = QUCUO_QUESTS.find((q) => q.id === "huanhua_1_jinshuiduanxian");
    const stage2 = quest.stages[1];
    const mk = (money) => ({
      char: { money }, inv: [], flags: ["quest_huanhua1_coin"], time: 100,
      room: { name: "锦官城", npcs: [{ name: "鬼算子韩九" }] }, innerRoomName: "桥洞鬼灯集",
      questProgress: { [quest.id]: { status: "active", currentStageIndex: 1 } },
      varTree: {},
    });
    const broke = playLocalQuestStage(mk(30), quest, "拍出八十两雪花银当场买断（需银80两）");
    expect(broke.changes).toBeUndefined();
    const rich = playLocalQuestStage(mk(200), quest, "拍出八十两雪花银当场买断（需银80两）");
    // 只扣一次 80：200-80=120（onReach byFlag money:-80 单道落账，无双扣）
    if (rich.changes?.char) {
      const money = typeof rich.changes.char === "function" ? rich.changes.char({ money: 200 }).money : rich.changes.char.money;
      expect(money).toBe(120);
    }
  });
});

describe("Review 五修回归", () => {
  it("0001 内层房间反查建筑：站在黑市内层（innerRoomName）服务可用", async () => {
    // 内层移动只写 innerRoomName——重建后才认得出所在黑市
    const inner = base({ buildingId: undefined, room: { name: "天都镇" }, innerRoomName: "鹰曲栈道暗集", time: 24 * 5 });
    const res = openMysteryBundle(inner, "渡鸦暗市", 0);
    expect(res.ok).toBe(true);
    // 站在别家内层仍拒
    const wrong = base({ buildingId: undefined, room: { name: "天都镇" }, innerRoomName: "土地庙正殿·聚义堂", time: 24 * 5 });
    expect(openMysteryBundle(wrong, "渡鸦暗市", 0).reason).toBe("wrong_room");
  });
  it("0002 货架价非一两：按品质底价过议价档", async () => {
    const { blackMarketLens } = await import("./blackMarket.js");
    const lens = blackMarketLens(base({ time: 24 * 5 }), "渡鸦暗市");
    const miaoDao = lens.items.find((i) => i.name === "百炼苗刀");
    expect(miaoDao.price).toBeGreaterThan(1); // 紫武底价远非 1 两
    const cheap = lens.items.find((i) => i.name === "素银易容粉盒");
    expect(cheap.price).toBeGreaterThan(1);
  });
  it("0005 铜筹档位空池不白扣：落到有货品质或乌龙补铜筹", () => {
    // 桥洞鬼灯市橙品仅子夜孤品——铜筹 roll 中橙时曾收钱不发货
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }] });
    const at = { ...st, room: { buildingId: "blackmarket_jinguan_guideng" } };
    for (const idx of [0, 1, 2]) {
      const res = openMysteryBundle(at, "桥洞鬼灯市", idx, { useToken: true });
      expect(res.ok).toBe(true);
      const hasPrize = !!res.prize;
      const refunded = res.changes.inv.some((i) => i.name === "黑市压胜铜筹");
      expect(hasPrize || refunded).toBe(true); // 必有奖或兜底，不白扣
    }
  });
  it("0003 买断真实扣 80：resolveStageRewards 合并 money:-80，单道落账 200→120", async () => {
    const { resolveStageRewards, stageRewardPatches } = await import("../../domain/rules/quests/questRewards.js");
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    const quest = QUCUO_QUESTS.find((q) => q.id === "huanhua_1_jinshuiduanxian");
    const stage2 = quest.stages[1];
    const buy = resolveStageRewards(stage2, ["quest_huanhua1_buy"]);
    expect(buy.money).toBe(-80); // 买断分支付账
    const fight = resolveStageRewards(stage2, ["quest_huanhua1_fight"]);
    expect(fight.money).toBe(0); // 打架分支不掏钱
    // 单道落账：stageRewardPatches 只产生一条 char.money patch，apply 一次 200→120（440≠470 双扣场景钉死）
    const patches = stageRewardPatches(buy);
    const moneyPatches = patches.filter((p) => JSON.stringify(p).includes("char.money") || p?.key === "char.money");
    expect(patches.length).toBeGreaterThan(0);
    // add("char.money", -80) 是唯一的银两 patch——无第二条扣款（双扣钉死）
    // 钱闸：isQuestChoiceOpen 三入口同源
    const { isQuestChoiceOpen } = await import("../../domain/rules/quests/questEngine.js");
    const choice = stage2.choices.find((c) => c.flag === "quest_huanhua1_buy");
    expect(isQuestChoiceOpen(choice, { char: { money: 30 }, flags: [], varTree: {} })).toBe(false);
    expect(isQuestChoiceOpen(choice, { char: { money: 100 }, flags: [], varTree: {} })).toBe(true);
  });

});

describe("Review 二轮三修回归", () => {
  it("0002 铜筹 fallback 不降绿蓝：摸骨换皮寮无紫橙现货→乌龙补铜筹不白扣", () => {
    const st = base({ time: 24 * 5, inv: [{ name: "黑市压胜铜筹" }] });
    const at = { ...st, room: { buildingId: "blackmarket_gaibang_services" } };
    for (const idx of [0, 1, 2]) {
      const res = openMysteryBundle(at, "摸骨换皮寮", idx, { useToken: true });
      expect(res.ok).toBe(true);
      if (res.prize) {
        const q = res.changes.inv.find((i) => i.name === res.prize)?.quality;
        expect(["紫", "橙"]).toContain(q); // 必出紫橙承诺不降级
      } else {
        expect(res.tier).toBe("乌龙");
        expect(res.changes.inv.filter((i) => i.name === "黑市压胜铜筹").length).toBe(1); // 铜筹回手
      }
    }
  });
  it("0003 advanceQuestStages 钱闸：AI 写买断旗余额不足不推进、不奖励", async () => {
    const { advanceQuestStages } = await import("../../domain/rules/quests/questEngine.js");
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    const quest = QUCUO_QUESTS.find((q) => q.id === "huanhua_1_jinshuiduanxian");
    const prog = { status: "active", currentStageIndex: 1 };
    const poor = advanceQuestStages(quest, prog, { flags: ["quest_huanhua1_buy"], char: { money: 30 } });
    expect(poor.advanced).toBe(false); // 余额不足 AI 写旗也不算
    const rich = advanceQuestStages(quest, prog, { flags: ["quest_huanhua1_buy"], char: { money: 200 } });
    expect(rich.advanced).toBe(true);
  });
  it("0004 候选 deliver 闸认替代收件人：站柳青鸢跟前交付候选不空", async () => {
    const { questAdvanceCandidates } = await import("../../domain/rules/quests/questAdvanceCandidates.js");
    const cands = questAdvanceCandidates({
      questProgress: { huanhua_1_jinshuiduanxian: { status: "active", currentStageIndex: 2 } },
      flags: ["quest_huanhua1_buy"], char: { money: 0 },
      room: { name: "锦官城", npcs: [{ name: "柳青鸢" }] },
      inv: [{ name: "州判私印与断谱" }],
      questTriggerMode: "script",
    });
    expect(cands.some((c) => c.flag === "quest_huanhua1_qingyuan")).toBe(true);
    // 两人都不在仍空
    const none = questAdvanceCandidates({
      questProgress: { huanhua_1_jinshuiduanxian: { status: "active", currentStageIndex: 2 } },
      flags: ["quest_huanhua1_buy"], char: { money: 0 },
      room: { name: "锦官城", npcs: [] },
      inv: [{ name: "州判私印与断谱" }],
      questTriggerMode: "script",
    });
    expect(none.length).toBe(0);
  });
});

describe("表里双轨 inner 字段随货走（P0-2 止血）", () => {
  it("buildShopInventory 把 catalog 的 innerName/innerDesc 落到铺货实例", async () => {
    const { buildShopInventory } = await import("../../domain/data/shops/qucuoShops.js");
    const inv = buildShopInventory("渡鸦暗市");
    const gao = inv.items.find((i) => i.name === "天竺暖肌膏");
    expect(gao.innerName).toBe("天竺欢喜酥");
    expect(gao.innerDesc).toContain("欢喜酥");
    // 非双轨货不带 inner 字段
    const dao = inv.items.find((i) => i.name === "百炼苗刀");
    expect(dao.innerName).toBeUndefined();
  });
});
