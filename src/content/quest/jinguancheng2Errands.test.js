// jinguancheng-2 改制验收（同 guanErrands 口径）。
import { describe, expect, it } from "vitest";
import quests from "./jinguancheng-2.js";
import { questPlaceProblem } from "../../domain/rules/quests/questPlace.js";

const all = Object.values(quests.quest);

describe("锦官城支线跑腿改制", () => {
  it("标题不含内部编号", () => {
    for (const q of all) {
      expect(q.title).not.toMatch(/^官支\d/);
      expect(q.title).not.toContain("·");
    }
  });

  it("collect 地点真实存在", () => {
    for (const q of all) {
      for (const stage of q.stages || []) {
        const entries = stage.collect ? (Array.isArray(stage.collect) ? stage.collect : [stage.collect]) : [];
        for (const c of entries) {
          expect(questPlaceProblem(c.at), `${q.id}/${stage.id} ${c.at}`).toBeNull();
        }
      }
    }
  });

  it("查案线：货单/副册/药水瓶实证链齐备，复命 deliver 指对收件人", () => {
    const zhi2 = all.find((x) => x.id === "jinguancheng_zhi2_tianduanxian");
    expect(zhi2.stages[1].collect?.item).toBe("暗运精铁货单");
    expect(zhi2.stages[2].deliver?.item).toBe("暗运精铁货单");
    expect(zhi2.stages[2].deliver?.to).toBe("裴九江");
    expect(zhi2.stages[2].choices?.length).toBe(2); // 隐去/皆报二选一保留
    const zhi3 = all.find((x) => x.id === "jinguancheng_zhi3_hongmotuming");
    expect(zhi3.stages[1].collect?.item).toBe("田界复原副册");
    expect(zhi3.stages[3].deliver?.to).toBe("沈归尘");
  });

  it("completionFlag 未动", () => {
    const zhi2 = all.find((x) => x.id === "jinguancheng_zhi2_tianduanxian");
    expect(zhi2.stages[2].completionFlag).toEqual(["quest_jgzhi2_hide", "quest_jgzhi2_both"]);
  });
it("证物护身：任务 deliver 证物不得当礼物吞掉，误失后回采集点可补回", async () => {
    const { giftNpc } = await import("../../features/npc/exchange.js");
    const { pendingGroundItems } = await import("../../domain/rules/quests/collect.js");
    const { getCurrentStage } = await import("../../domain/rules/quests/questEngine.js");
    const { QUCUO_QUESTS } = await import("../../domain/data/quests/qucuoQuests.js");
    // 玩家在 s3_report（index 2），包里有货单——送礼给裴九江不得吞掉证物
    const state = {
      questProgress: { jinguancheng_zhi2_tianduanxian: { status: "active", currentStageIndex: 2, stageIndex: 2 } },
      inv: [{ name: "暗运精铁货单" }],
      flags: [], varTree: {},
    };
    const res = giftNpc(state, { name: "裴九江" }, "暗运精铁货单");
    expect((res.logs || []).some((l) => l.text.includes("还要用的东西") || l.text.includes("没有送出"))).toBe(true);
    // 旧存档 stranded：包里没有货单、当前段是 deliver 段——采集点应补撒货单
    const bare = { ...state, inv: [] };
    const spawned = pendingGroundItems("天都镇", {
      questProgress: bare.questProgress, quests: QUCUO_QUESTS, getCurrentStage,
      inv: [], roomItems: [], flags: [], varTree: {},
    });
    expect(spawned.some((it) => it.name === "暗运精铁货单")).toBe(true);
  });

it("deliver 段补撒证物后 judgeCollect 不崩、品质描述来自原 collect 条目（Review 崩溃回归）", async () => {
    const { judgeCollect } = await import("../../features/map/encounter.js");
    // 玩家在 zhi2 s3_report（deliver 段、stage.collect 为空），货单已补撒在天都镇地上
    const questProgress = { jinguancheng_zhi2_tianduanxian: { status: "active", currentStageIndex: 2, stageIndex: 2 } };
    const room = { name: "天都镇", items: [{ name: "暗运精铁货单", id: "collect_暗运精铁货单" }] };
    const res = judgeCollect({
      isTalk: false, cmd: "捡起暗运精铁货单", room, innerRoomName: undefined,
      questProgress, inv: [],
    });
    expect(res).not.toBeNull();
    expect(res.gained?.name).toBe("暗运精铁货单");
    expect(res.gained?.quality).toBeTruthy(); // 来自原 collect 条目的 quality，不是 undefined 崩出来
  });

it("补撒证物零价不收——卖出刷银闭环断根（Review 实证）", async () => {
    const { judgeCollect } = await import("../../features/map/encounter.js");
    const { sellToNpcCarry, quoteSell } = await import("../../domain/rules/npc/npcTradeFlow.js");
    const questProgress = { jinguancheng_zhi2_tianduanxian: { status: "active", currentStageIndex: 2, stageIndex: 2 } };
    const room = { name: "天都镇", items: [{ name: "暗运精铁货单", id: "collect_暗运精铁货单" }] };
    const res = judgeCollect({
      isTalk: false, cmd: "捡起暗运精铁货单", room, innerRoomName: undefined,
      questProgress, inv: [],
    });
    expect(res.gained.sellPrice).toBe(0);
    // 卖出路拒收：报价为 0、结算不成交
    const npc = { name: "天都香行掌柜", id: "npc_x", carriedItems: [] };
    expect(quoteSell(npc, res.gained)).toBe(0);
    expect(sellToNpcCarry(npc, res.gained).ok).toBe(false);
  });

it("零价三态行为钉死：跨任务要件/非自动推进段采品零价、纯 collect 留存物保值", async () => {
    const { judgeCollect } = await import("../../features/map/encounter.js");
    const { quoteSell } = await import("../../domain/rules/npc/npcTradeFlow.js");
    const npc = { name: "收货掌柜", id: "npc_t", carriedItems: [] };
    const pick = (questId, stageIndex, item, district) => judgeCollect({
      isTalk: false, cmd: `捡起${item}`, innerRoomName: undefined,
      room: { name: district, items: [{ name: item, id: `collect_${item}` }] },
      questProgress: { [questId]: { status: "active", currentStageIndex: stageIndex, stageIndex } },
      inv: [],
    });

    // ① 银锁片——甲任务（妹妹的消息 s2）采、乙任务（上山）交付：跨任务要件，零价
    const clasp = pick("heifengzhai_2_meimeidexiaoxi", 1, "半块银锁片", "玉泉寨");
    expect(clasp, "银锁片应采到").not.toBeNull();
    expect(clasp.gained.sellPrice).toBe(0);
    expect(clasp.gained.price).toBe(0);
    // 端到端：零价物报价为 0、卖出被拒
    expect(quoteSell(npc, clasp.gained)).toBe(0);

    // ② 拜帖——采集段带 choices 不自动推进：零价断刷银闭环
    const card = pick("jinguancheng_guan1_xinren", 4, "冒名者的拜帖", "锦官城");
    expect(card, "拜帖应采到").not.toBeNull();
    expect(card.gained.sellPrice).toBe(0);

    // ③ 守宫砂——纯 collect 自动推进、无后续要件：保值不被误伤
    const sand = pick("lanjie_line", 3, "守宫砂", "白塔");
    expect(sand, "守宫砂应采到").not.toBeNull();
    expect(sand.gained.sellPrice).toBeGreaterThan(0);
  });
});
