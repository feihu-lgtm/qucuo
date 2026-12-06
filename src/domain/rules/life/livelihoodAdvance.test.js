import { describe, expect, it } from "vitest";
import {
  foldDishesIntoLivelihood, foldRecognition, promoteChain, livelihoodAdvanceRule, MASTER_KITCHEN_ROOMS,
} from "./livelihoodAdvance.js";
import { readLivelihood, PROMOTION_REQS } from "./livelihood.js";
import { MASTER_CHEFS, APPRENTICE_FAVOR_MIN } from "../kitchen/culinaryArts.js";
import { INNER_MAP } from "../map/innerMap.js";

const baseLife = (over = {}) => ({ stage: "学徒", helped: 0, dishes: 0, dishScoreTotal: 0, masterApproval: false, contestWin: false, ...over });

describe("livelihoodAdvance 营生晋升接线", () => {
  it("五处拜师灶房间真实存在（innerMap 核验）", () => {
    for (const [district, rooms] of Object.entries(MASTER_KITCHEN_ROOMS)) {
      for (const room of rooms) expect(INNER_MAP[district]?.rooms?.[room], `${district}·${room}`).toBeTruthy();
    }
    // 与五灶名录同据点覆盖
    expect(Object.keys(MASTER_KITCHEN_ROOMS).sort()).toEqual(["天都镇", "锦官城", "雅江", "鱼定村"].sort());
    // 大娘家无 KITCHEN 灶间不虚指（Review 0003）
    expect(MASTER_KITCHEN_ROOMS["鱼定村"]).toEqual(["老孙饭馆·灶房"]);
  });

  it("学徒在师傅灶房出菜记帮厨席，非师傅灶记独立出菜", () => {
    const { ledger, renownGain } = foldDishesIntoLivelihood(baseLife(), [
      { seq: 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 50 },
      { seq: 2, district: "锦官城", inner: "醉仙楼·后厨", score: 70 },
      { seq: 3, district: "锦官城", inner: "大车店·灶房", score: 80 },
    ]);
    expect(ledger.helped).toBe(2);
    expect(ledger.dishes).toBe(1);
    expect(ledger.dishScoreTotal).toBe(80);
    expect(ledger.lastDishSeq).toBe(3);
    expect(renownGain).toBe(2); // 醉仙楼·后厨是拜师灶（70 那道记席不出名），仅 80 独立菜出 2 分
  });

  it("幂等：同批流水折两次第二次零增量（seq 闸）", () => {
    const dishes = [{ seq: 1, district: "雅江", inner: "青衣楼·灶房", score: 60 }];
    const once = foldDishesIntoLivelihood(baseLife(), dishes).ledger;
    const twice = foldDishesIntoLivelihood(once, dishes);
    expect(twice.ledger.helped).toBe(1);
    expect(twice.ledger.lastDishSeq).toBe(1);
    expect(twice.renownGain).toBe(0);
  });

  it("晋阶后师傅灶房的菜也算独立出菜（帮厨席是学徒的课）", () => {
    const { ledger } = foldDishesIntoLivelihood(baseLife({ stage: "帮厨" }), [
      { seq: 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 65 },
    ]);
    expect(ledger.helped).toBe(0);
    expect(ledger.dishes).toBe(1);
  });

  it("名厨认可：实名师傅好感达线置位；斗厨胜利：duel_/rduel_ 完成置位；幂等", () => {
    const master = MASTER_CHEFS.find((m) => m.master).master;
    const low = foldRecognition(baseLife(), { favorOf: () => 0, questProgress: {} });
    expect(low.ledger.masterApproval).toBe(false);
    expect(low.newWins).toEqual([]);
    const high = foldRecognition(baseLife(), { favorOf: (n) => (n === master ? APPRENTICE_FAVOR_MIN : 0), questProgress: {} });
    expect(high.ledger.masterApproval).toBe(true);
    const won = foldRecognition(baseLife(), { favorOf: () => 0, questProgress: { rduel_chuan1: { status: "completed" } } });
    expect(won.ledger.contestWin).toBe(true);
    expect(won.newWins).toEqual(["rduel_chuan1"]);
    expect(won.ledger.renownDuels).toEqual(["rduel_chuan1"]);
    // 幂等：已置位不因事实消失回落；已出名的场不再出新
    const again = foldRecognition({ ...high.ledger }, { favorOf: () => 0, questProgress: {} });
    expect(again.ledger.masterApproval).toBe(true);
    const refold = foldRecognition(won.ledger, { favorOf: () => 0, questProgress: { rduel_chuan1: { status: "completed" } } });
    expect(refold.newWins).toEqual([]);
  });

  it("promoteChain 逐级连升：学徒→帮厨需席次+刀法，帮厨→掌勺需道数+均分", () => {
    const ready = baseLife({ helped: PROMOTION_REQS.helpedSessions, dishes: 30, dishScoreTotal: 30 * 61 });
    const { ledger, promotions } = promoteChain(ready, { arts: { 刀法: 25 }, renown: 0 });
    expect(promotions.map((p) => p.to)).toEqual(["帮厨", "掌勺"]);
    expect(ledger.stage).toBe("掌勺");
  });

  it("条件不够原地不动（不虚构晋升）", () => {
    const { ledger, promotions } = promoteChain(baseLife(), { arts: {}, renown: 0 });
    expect(promotions).toEqual([]);
    expect(ledger.stage).toBe("学徒");
  });

  it("世界规则：出菜+认可折叠落账，晋升日志为纯事实行；幂等零写入", () => {
    const master = MASTER_CHEFS.find((m) => m.master).master;
    const state = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 2, dishes: [
            { seq: 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 55 },
            { seq: 2, district: "锦官城", inner: "大车店·灶房", score: 75 },
          ] },
          人生: { 营生: baseLife(), 名号: { 厨名: 0 } },
        },
        角色: { [master]: { 好感度: APPRENTICE_FAVOR_MIN } },
      },
      questProgress: { duel_lao_sun: { status: "completed" } },
    };
    const out = livelihoodAdvanceRule.run(state);
    expect(out).toBeTruthy();
    const next = out.changes.varTree(state.varTree);
    const ledger = next.世界.人生.营生;
    expect(ledger.helped).toBe(1);
    expect(ledger.dishes).toBe(1);
    expect(ledger.masterApproval).toBe(true);
    expect(ledger.contestWin).toBe(true);
    expect(ledger.lastDishSeq).toBe(2);
    // 幂等：同状态复跑返 null
    expect(livelihoodAdvanceRule.run({ ...state, varTree: next })).toBeNull();
  });

  it("晋升到帮厨全链路：20 席+刀法过线→stage 写入+日志", () => {
    const dishes = Array.from({ length: 20 }, (_, i) => ({ seq: i + 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 50 }));
    const state = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 20, dishes, arts: { 刀法: 25 } },
          人生: { 营生: baseLife(), 名号: {} },
        },
      },
      questProgress: {},
    };
    const out = livelihoodAdvanceRule.run(state);
    const next = out.changes.varTree(state.varTree);
    expect(next.世界.人生.营生.stage).toBe("帮厨");
    expect(out.logs[0].text).toContain("学徒→帮厨");
    expect(out.logs[0].t).toBe("sys");
  });

  it("旧档无营生/灶艺字段不炸（零迁移）", () => {
    expect(livelihoodAdvanceRule.run({ varTree: {}, questProgress: {} })).toBeNull();
    expect(() => readLivelihood(undefined)).not.toThrow();
  });

  it("旧档基线：dishes>0 无 lastDishSeq（venue 时代已计）首跑不回折不翻倍", () => {
    // venue 时代旧档：10 道已直写计数，灶艺流水 seq 已到 10——首跑只许推进基线，不得加一道
    const state = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 10, dishes: Array.from({ length: 10 }, (_, i) => ({ seq: i + 1, district: "锦官城", inner: "大车店·灶房", score: 60 })) },
          人生: { 营生: baseLife({ stage: "帮厨", dishes: 10, dishScoreTotal: 600 }), 名号: {} },
        },
      },
      questProgress: {},
    };
    const out = livelihoodAdvanceRule.run(state);
    // 基线推进会写账（lastDishSeq 落账），但计数器一个都不许动
    if (out) {
      const next = out.changes.varTree(state.varTree);
      expect(next.世界.人生.营生.dishes).toBe(10);
      expect(next.世界.人生.营生.dishScoreTotal).toBe(600);
      expect(next.世界.人生.营生.helped).toBe(0);
      expect(next.世界.人生.营生.lastDishSeq).toBe(10);
    }
    // 新做一道（seq 11）才恰 +1——单一事实源，不双计
    const hot = {
      ...state,
      varTree: {
        ...state.varTree,
        世界: { ...state.varTree.世界 ? {} : {}, ...state.varTree.世界 },
      },
    };
    hot.varTree = {
      世界: {
        灶艺: { dishSeq: 11, dishes: [{ seq: 11, district: "锦官城", inner: "大车店·灶房", score: 70 }] },
        人生: { 营生: { ...baseLife({ stage: "帮厨", dishes: 10, dishScoreTotal: 600 }), lastDishSeq: 10 }, 名号: {} },
      },
    };
    hot.questProgress = {};
    const out2 = livelihoodAdvanceRule.run(hot);
    const next2 = out2.changes.varTree(hot.varTree);
    expect(next2.世界.人生.营生.dishes).toBe(11);
    expect(next2.世界.人生.营生.dishScoreTotal).toBe(670);
    expect(next2.世界.人生.营生.helped).toBe(0);
  });

  it("venue 时代学徒师傅灶旧菜不双记：基线后新菜仅 helped +1 不同时 dishes +1", () => {
    const state = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 6, dishes: [{ seq: 6, district: "鱼定村", inner: "老孙饭馆·灶房", score: 50 }] },
          人生: { 营生: { ...baseLife({ dishes: 5, dishScoreTotal: 250 }), lastDishSeq: 5 }, 名号: {} },
        },
      },
      questProgress: {},
    };
    const out = livelihoodAdvanceRule.run(state);
    const next = out.changes.varTree(state.varTree);
    expect(next.世界.人生.营生.helped).toBe(1);
    expect(next.世界.人生.营生.dishes).toBe(5); // 不动
  });

  it("厨名事实链：高分独立菜+斗厨胜场出名，主厨厨名 650 晋升宗师（Review 0002）", () => {
    const state = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 2, dishes: [
            { seq: 1, district: "锦官城", inner: "大车店·灶房", score: 85 },
            { seq: 2, district: "锦官城", inner: "大车店·灶房", score: 96 },
          ] },
          人生: { 营生: baseLife({ stage: "主厨", masterApproval: true }), 名号: { 厨名: 620 } },
        },
      },
      questProgress: { duel_lao_sun: { status: "completed" }, rduel_yue5: { status: "completed" } },
    };
    const out = livelihoodAdvanceRule.run(state);
    const next = out.changes.varTree(state.varTree);
    // 85→2 + 96→3 + 两场×15 = 35；620+35=655 过 650 线 → 宗师
    expect(next.世界.人生.名号.厨名).toBe(655);
    expect(next.世界.人生.营生.stage).toBe("宗师");
    expect(out.logs.some((l) => l.text.includes("厨名+35"))).toBe(true);
    // 幂等：复跑零变化（厨名不重复出名）
    expect(livelihoodAdvanceRule.run({ ...state, varTree: next })).toBeNull();
  });

  it("旧档基线持久化：无变更也落账一次，此后新菜正常计数（Review 0001）", () => {
    // venue 时代旧档：dishes=5 无 lastDishSeq，灶艺流水 seq 已到 8
    const old = {
      varTree: {
        世界: {
          灶艺: { dishSeq: 8, dishes: [{ seq: 8, district: "锦官城", inner: "大车店·灶房", score: 70 }] },
          人生: { 营生: baseLife({ dishes: 5, dishScoreTotal: 300 }) },
        },
      },
      questProgress: {},
    };
    const first = livelihoodAdvanceRule.run(old);
    expect(first).toBeTruthy(); // 基线必须落账
    const vt1 = first.changes.varTree(old.varTree);
    expect(vt1.世界.人生.营生.lastDishSeq).toBe(8);
    expect(vt1.世界.人生.营生.dishes).toBe(5); // 不回折不翻倍
    expect(livelihoodAdvanceRule.run({ ...old, varTree: vt1 })).toBeNull(); // 稳定幂等
    // 此后新做一道菜：seq 9 过基线 → 正常 +1，不被新基线吞掉
    const vt2 = JSON.parse(JSON.stringify(vt1));
    vt2.世界.灶艺.dishSeq = 9;
    vt2.世界.灶艺.dishes.push({ seq: 9, district: "锦官城", inner: "大车店·灶房", score: 70 });
    const out2 = livelihoodAdvanceRule.run({ ...old, varTree: vt2 });
    expect(out2).toBeTruthy();
    expect(out2.changes.varTree(vt2).世界.人生.营生.dishes).toBe(6);
  });

  it("deps 为函数且三源（dishSeq/questProgress/角色）", () => {
    expect(typeof livelihoodAdvanceRule.deps).toBe("function");
    const deps = livelihoodAdvanceRule.deps({ varTree: { 世界: { 灶艺: { dishSeq: 5 } } }, questProgress: {} });
    expect(deps).toHaveLength(3);
    expect(deps[0]).toBe(5);
  });
});
