// 任务跑腿化行为级测试（欢喜教/喇嘛庙/三星派/五仙教/玉泉寨/线二）。
// 用户铁律：没到地方/东西没到手点 ❢ 不推进不发奖；办成并回到发布人处才推进；
// collect+deliver/choices 同段捡到物不自动推进、分支不被自动吞；标题不含内部编号。
import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { forceAdvanceQuest } from "../../features/quest/logic.js";
import { alreadySatisfiedCollectRule } from "../../domain/rules/quests/rules.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { questAdvanceBlocker } from "../../domain/rules/quests/legworkGate.js";

const q = (id) => QUCUO_QUESTS.find((entry) => entry.id === id);

describe("标题去内部编号", () => {
  const mine = QUCUO_QUESTS.filter((entry) =>
    /^(huanxijiao|lamamiao|sanxingpai|wuxianjiao|yuquanzhai|xian2)/.test(entry.id));
  it("我的六宗任务全部在册", () => {
    expect(mine.length).toBeGreaterThan(20);
  });
  it("标题不带寺N/星N/蛊N/泉N/药N/塔N/斋N/星支N/蛊支N/任务N类内部编号", () => {
    for (const entry of mine) {
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/^(寺|星|蛊|泉|药|塔|斋)\d+·/);
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/^(星支|蛊支)\d+·/);
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/·任务[一二三四五六七八九十]·/);
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/^欢喜教·任务/);
    }
  });
});

describe("香中异（欢喜教·非 localOnly）collect+deliver+choices 同段复命闸", () => {
  const quest = q("huanxijiao_1_xiangzhongyi");
  const mkState = (inv, npcs) => ({
    questProgress: { huanxijiao_1_xiangzhongyi: { status: "active", currentStageIndex: 1 } },
    inv,
    flags: [],
    char: {},
    room: { name: "天都镇", npcs },
    innerRoomName: null,
    varTree: {},
  });

  it("采集点捡到药渣——规则不自动推进、不吞分支", () => {
    const state = mkState([{ name: "香行药渣" }], [{ name: "李掌柜" }]);
    expect(alreadySatisfiedCollectRule.run(state, {})).toBeNull();
  });

  it("空手点 ❢——不推进", () => {
    const state = mkState([], [{ name: "李掌柜" }]);
    const result = forceAdvanceQuest(state, quest, "quest_huanxijiao1_quiet");
    expect(result.changes).toEqual({});
  });

  it("有药渣但发布人李掌柜不在场——不推进", () => {
    const state = mkState([{ name: "香行药渣" }], []);
    const result = forceAdvanceQuest(state, quest, "quest_huanxijiao1_quiet");
    expect(result.changes).toEqual({});
  });

  it("带药渣回李掌柜跟前——推进、置旗、keep 证物不扣", () => {
    const state = mkState([{ name: "香行药渣" }], [{ name: "李掌柜" }]);
    const result = forceAdvanceQuest(state, quest, "quest_huanxijiao1_quiet");
    expect(result.changes).not.toEqual({});
    const nextFlags = typeof result.changes.flags === "function" ? result.changes.flags(state.flags) : result.changes.flags;
    expect(nextFlags).toContain("quest_huanxijiao1_quiet");
    // keep:true——证物看完还回，背包不扣
    const nextInv = typeof result.changes.inv === "function" ? result.changes.inv(state.inv) : state.inv;
    expect(nextInv.some((i) => (i.name || i) === "香行药渣")).toBe(true);
  });
});

describe("香火暗影（喇嘛庙·localOnly）requiresItems 证据链", () => {
  const quest = q("lamamiao_1_xianghuoanying");
  const mkState = (inv) => ({
    questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 1 } },
    inv,
    flags: [],
    char: {},
    room: { name: "喇嘛庙", npcs: [{ name: "洛桑", id: "resident_luosang" }] },
    innerRoomName: "大殿",
    varTree: {},
  });

  it("没在车队起出霉米与密条——大殿禀报阶段不展开", () => {
    expect(getLocalQuestStage(quest, mkState([]))).toBeNull();
    expect(getLocalQuestStage(quest, mkState([{ name: "霉米样本" }]))).toBeNull();
  });

  it("两证在身——禀报阶段展开", () => {
    const stage = getLocalQuestStage(quest, mkState([{ name: "霉米样本" }, { name: "陆福生密条" }]));
    expect(stage?.id).toBe("report");
  });
});

describe("赤炉缺炭/太阳神鸟残片等三星派实物链静态校验", () => {
  it("焊合阶段三片齐聚才展开", () => {
    const quest = q("sanxingpai_side_3_shenniaocanye");
    const weld = quest.stages.find((s) => s.id === "weld");
    expect(weld.requiresItems).toEqual(["神鸟金箔残片·其一", "神鸟金箔残片·其二", "神鸟金箔残片·其三"]);
  });

  it("星4 问心复命须持井底金叶", () => {
    const quest = q("sanxingpai_4_sanshinianjiushi");
    const verdict = quest.stages.find((s) => s.id === "verdict");
    expect(verdict.requiresItems).toContain("归墟井底金叶");
  });
});

describe("玉泉寨商队账（非 localOnly）deliver 复命闸", () => {
  const quest = q("yuquanzhai_2_liruoyoudeshangduizhang");
  const s2 = quest.stages.find((s) => s.id === "s2_return");
  it("复命段声明向李若由交付追回的货银", () => {
    expect(s2.deliver).toEqual({ item: "追回的商队货银", to: "李若由" });
  });

  it("空手点 ❢——不推进", () => {
    const state = {
      questProgress: { yuquanzhai_2_liruoyoudeshangduizhang: { status: "active", currentStageIndex: 1 } },
      inv: [],
      flags: [],
      char: { factionRep: { 玉泉寨: 10 } },
      factionRep: { 玉泉寨: 10 },
      room: { name: "玉泉寨", npcs: [{ name: "李若由" }] },
      innerRoomName: null,
      varTree: {},
    };
    const result = forceAdvanceQuest(state, quest, "quest_yuquanzhai2_done");
    expect(result.changes).toEqual({});
  });
});

describe("首段 collect 不死锁（未接任务采集物也落地）", () => {
  it("采买香料未接下——天下商行地上真有 parcel 可采", async () => {
    const { pendingGroundItems } = await import("../../domain/rules/quests/collect.js");
    const { getCurrentStage } = await import("../../domain/rules/quests/questEngine.js");
    const spawned = pendingGroundItems("锦官城", {
      questProgress: { huanxijiao_2_biwuzhaoxian: { status: "completed" } },
      quests: QUCUO_QUESTS, getCurrentStage, inv: [], roomItems: [],
      flags: [], varTree: { 世界: { 势力声誉: { 欢喜教: 20 } } },
    });
    expect(spawned.some((i) => i.name === "采买的香料")).toBe(true);
  });

  it("localOnly 任务无 progress 不刷 collect（无 collect 语义）", async () => {
    const { pendingGroundItems } = await import("../../domain/rules/quests/collect.js");
    const { getCurrentStage } = await import("../../domain/rules/quests/questEngine.js");
    const localOnlyWithCollect = QUCUO_QUESTS.filter((entry) => entry.localOnly && entry.stages?.[0]?.collect);
    expect(localOnlyWithCollect).toEqual([]);
  });
});

describe("旧存档证据链迁移（backfillQuestEvidence）", () => {
  it("旧档截完车没拿到证物——读档补发霉米样本与密条", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const snap = {
      questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 1 } },
      inv: [],
      flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    const names = out.inv.map((i) => i.name);
    expect(names).toContain("霉米样本");
    expect(names).toContain("陆福生密条");
    // 幂等：再迁一次不重复
    const twice = migrateLegacySnapshot(out);
    expect(twice.inv.filter((i) => i.name === "霉米样本")).toHaveLength(1);
  });

  it("证物已在背包——不重复补", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const snap = {
      questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 1 } },
      inv: [{ name: "霉米样本" }, { name: "陆福生密条" }],
      flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    expect(out.inv).toHaveLength(2);
  });
});

describe("太阳神鸟私卖锁主线", () => {
  it("卖出神鸟后星4 不再开门", async () => {
    const { isQuestGateOpen } = await import("../../domain/rules/quests/questEngine.js");
    const quest = q("sanxingpai_4_sanshinianjiushi");
    expect(quest.blockedByFlags).toContain("sanxing_shenniao_sold");
    const progress = { sanxingpai_3_tongyinxuanji: { status: "completed" } };
    expect(isQuestGateOpen(quest, progress, ["sanxing_shenniao_sold"], null)).toBe(false);
  });
});

describe("采集物防刷钱与迁移真物", () => {
  it("要件期内卖出路闸拒售——卖店再刷的套现闭环不存在（并集：闸门为主）", async () => {
    // 与 main 的卖出路闸门并集：active 任务当前及以后段要件由 questPropNeededByProgress
    // 拒售拒当——采买香料 dive 任务 active 时，香料在要件期内卖不掉
    const { questPropNeededByProgress } = await import("../../domain/rules/quests/legworkGate.js");
    const progress = { huanxijiao_dive_1_caimaixiangliao: { status: "active", currentStageIndex: 0 } };
    expect(questPropNeededByProgress(progress, "采买的香料")).toBeTruthy();
    // 未接任务（无进度）同样拒售——否则未接先采、卖了地上再刷，循环套现（Review 六轮实证）
    expect(questPropNeededByProgress({}, "采买的香料")).toBeTruthy();
    // 任务完结（completed 进度）后不再是要件——闸门放行
    expect(questPropNeededByProgress({ huanxijiao_dive_1_caimaixiangliao: { status: "completed" } }, "采买的香料")).toBeNull();
  });

  it("迁移补的 fromCatalog 证物是图鉴真物——白塔护法铜牌带 accessory 类别", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const snap = {
      questProgress: { lamamiao_5_zhongmingsanshinian: { status: "active", currentStageIndex: 2 } },
      inv: [],
      flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    const badge = out.inv.find((i) => i.name === "白塔护法铜牌");
    expect(badge).toBeTruthy();
    expect(badge.category).toBe("accessory");
    expect(badge.fromCatalog).toBeFalsy();
  });
});

describe("同源闸 questAdvanceBlocker（与 ❢ 面板/分支按钮同一道闸）", () => {
  const quest = q("huanxijiao_1_xiangzhongyi");
  const stage = quest.stages[1];
  const mkState = (inv, npcs) => ({
    questProgress: { huanxijiao_1_xiangzhongyi: { status: "active", currentStageIndex: 1 } },
    inv,
    flags: [],
    char: {},
    room: { name: "天都镇", npcs },
    innerRoomName: null,
    varTree: {},
  });

  it("空手点分支——闸拦下，两个分支旗都不过", () => {
    const state = mkState([], [{ name: "李掌柜" }]);
    for (const flag of ["quest_huanxijiao1_quiet", "quest_huanxijiao1_extort"]) {
      expect(questAdvanceBlocker(state, quest, stage, flag), flag).not.toBeNull();
    }
  });

  it("有药渣但收件人不在场——闸拦下", () => {
    const state = mkState([{ name: "香行药渣" }], []);
    expect(questAdvanceBlocker(state, quest, stage, "quest_huanxijiao1_quiet")).not.toBeNull();
  });

  it("带药渣回李掌柜跟前——闸放行", () => {
    const state = mkState([{ name: "香行药渣" }], [{ name: "李掌柜" }]);
    expect(questAdvanceBlocker(state, quest, stage, "quest_huanxijiao1_quiet")).toBeNull();
    expect(questAdvanceBlocker(state, quest, stage, "quest_huanxijiao1_extort")).toBeNull();
  });

  it("不属于本阶段的旗——闸拦下", () => {
    const state = mkState([{ name: "香行药渣" }], [{ name: "李掌柜" }]);
    expect(questAdvanceBlocker(state, quest, stage, "quest_totally_unrelated")).not.toBeNull();
  });

  it("采齐药渣不自动吞分支——alreadySatisfiedCollectRule 对 choices 同段保持沉默", () => {
    const state = mkState([{ name: "香行药渣" }], [{ name: "李掌柜" }]);
    expect(alreadySatisfiedCollectRule.run(state, {})).toBeNull();
  });
});

describe("补证戳随存档落盘（典当套现循环死刑）", () => {
  it("真实存/读档链路：旧档补发→典当移出→序列化→再读档——不再补发且戳还在", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const { buildSnapshot } = await import("../../infra/saves.js");
    const { GAME_KEYS } = await import("../../store/gameStore.js");

    // 戳必须挂在 GAME_KEYS 上——snapshotFromStore 按它挑字段，不在里头等于没接线
    expect(GAME_KEYS).toContain("questEvidenceBackfilled");

    // ① 旧档：寺1 进行到禀报段，包里两证全无（update 前截完车就走人的档）
    const legacy = {
      questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 1 } },
      inv: [], flags: [],
    };
    const once = migrateLegacySnapshot(legacy);
    expect(once.inv.some((i) => i.name === "霉米样本")).toBe(true);
    expect(once.questEvidenceBackfilled).toBe(true);

    // ② 玩家把两证典当/变卖（押在包外）：背包清空
    const pawned = { ...once, inv: [] };

    // ③ 序列化存档走真实白名单 buildSnapshot + JSON 往返
    const saved = buildSnapshot({
      preset: { id: "test", name: "测试" },
      room: { name: "喇嘛庙" }, char: {}, dao: {}, skills: [], inv: pawned.inv,
      log: [], convo: [], exp: 0, pot: 0, flags: pawned.flags, mapData: {}, time: 0,
      narrator: {}, varTree: {}, questProgress: pawned.questProgress,
      questEvidenceBackfilled: pawned.questEvidenceBackfilled,
    });
    const roundTripped = JSON.parse(JSON.stringify(saved));
    expect(roundTripped.questEvidenceBackfilled).toBe(true);

    // ④ 再读档——迁移见到戳直接放行，证物不再重铸
    const twice = migrateLegacySnapshot(roundTripped);
    expect(twice.inv.filter((i) => i.name === "霉米样本")).toHaveLength(0);
    expect(twice.questEvidenceBackfilled).toBe(true);
  });

  it("零补发/无进度的档同样落戳——迁移后卖证物也不开循环门", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    // 档里没有任何任务进度：迁移一无所获，但戳必须在
    const empty = migrateLegacySnapshot({ inv: [], flags: [] });
    expect(empty.questEvidenceBackfilled).toBe(true);
    // 进行中但当前段不需要证物：同样落戳
    const mid = migrateLegacySnapshot({
      questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 0 } },
      inv: [], flags: [],
    });
    expect(mid.questEvidenceBackfilled).toBe(true);
  });
});

describe("Review 四轮返修钉死", () => {
  it("神鸟旧档在讨饭段——焊合（未来段）要的一残片也补得来", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    // 旧档：玉器轩那段在旧版本不发残片，玩家已走到讨饭段，包里空空
    const snap = {
      questProgress: { sanxingpai_side_3_shenniaocanye: { status: "active", currentStageIndex: 1 } },
      inv: [], flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    const names = out.inv.map((i) => i.name);
    // 其一是已完成段（玉器轩）发的、焊合（未来段）要的——必须补；
    // 其二其三由当前讨饭段正常发放，不在补发之列
    expect(names).toContain("神鸟金箔残片·其一");
    expect(names).not.toContain("神鸟金箔残片·其二");
    expect(names).not.toContain("神鸟金箔残片·其三");
  });

  it("神鸟旧档已站到赤炉窟——三片全补，焊合直接能开", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const snap = {
      questProgress: { sanxingpai_side_3_shenniaocanye: { status: "active", currentStageIndex: 2 } },
      inv: [], flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    for (const n of ["神鸟金箔残片·其一", "神鸟金箔残片·其二", "神鸟金箔残片·其三"]) {
      expect(out.inv.some((i) => i.name === n), n).toBe(true);
    }
  });

  it("开局读档链 buildInitialGameState 还原补证戳——下一次存档不会把它洗丢", async () => {
    const { buildInitialGameState } = await import("../../engine/newGame.js");
    const state = buildInitialGameState({
      snap: {
        inv: [], log: [], convo: [], flags: [], questProgress: {},
        questEvidenceBackfilled: true, time: 6,
      },
    }, 1);
    expect(state.questEvidenceBackfilled).toBe(true);
    // 新局/无戳老档兜底 false
    const fresh = buildInitialGameState(null, 1);
    expect(fresh.questEvidenceBackfilled).toBe(false);
  });
});

describe("Review 五轮返修钉死", () => {

  it("证物典当在押——不补第二份（赎一份+补一份的双持漏洞闸死）", async () => {
    const { migrateLegacySnapshot } = await import("../../domain/rules/npc/legacyContent.js");
    const snap = {
      questProgress: { lamamiao_1_xianghuoanying: { status: "active", currentStageIndex: 1 } },
      inv: [],
      // 霉米样本押在当铺：不在背包，但随时可赎——世上仍有此物
      pledgedItems: [{ item: { name: "霉米样本" }, pledgeValue: 5 }],
      flags: [],
    };
    const out = migrateLegacySnapshot(snap);
    const names = out.inv.map((i) => i.name);
    expect(names).not.toContain("霉米样本");
    // 密条没当也没卖——照旧补
    expect(names).toContain("陆福生密条");
  });
});

describe("Review 七轮返修钉死", () => {
  it("未接任务的非首段要件不误伤——地宫正当得来的守宫砂可卖（Review 七轮实证）", async () => {
    const { questPropNeededByProgress } = await import("../../domain/rules/quests/legworkGate.js");
    // 守宫砂是 lanjie_line 第四段才要的——未接时不撒、无循环，正当战利品放行
    expect(questPropNeededByProgress({}, "守宫砂")).toBeNull();
    // 首段 collect 要件照旧拒售（采卖再刷循环闸）
    expect(questPropNeededByProgress({}, "采买的香料")).toBeTruthy();
  });
});
