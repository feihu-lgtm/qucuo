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
  });

  it("学徒在师傅灶房出菜记帮厨席，非师傅灶记独立出菜", () => {
    const ledger = foldDishesIntoLivelihood(baseLife(), [
      { seq: 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 50 },
      { seq: 2, district: "锦官城", inner: "醉仙楼·后厨", score: 70 },
      { seq: 3, district: "锦官城", inner: "大车店·灶房", score: 80 },
    ]);
    expect(ledger.helped).toBe(2);
    expect(ledger.dishes).toBe(1);
    expect(ledger.dishScoreTotal).toBe(80);
    expect(ledger.lastDishSeq).toBe(3);
  });

  it("幂等：同批流水折两次第二次零增量（seq 闸）", () => {
    const dishes = [{ seq: 1, district: "雅江", inner: "青衣楼·灶房", score: 60 }];
    const once = foldDishesIntoLivelihood(baseLife(), dishes);
    const twice = foldDishesIntoLivelihood(once, dishes);
    expect(twice.helped).toBe(1);
    expect(twice.lastDishSeq).toBe(1);
  });

  it("晋阶后师傅灶房的菜也算独立出菜（帮厨席是学徒的课）", () => {
    const ledger = foldDishesIntoLivelihood(baseLife({ stage: "帮厨" }), [
      { seq: 1, district: "鱼定村", inner: "老孙饭馆·灶房", score: 65 },
    ]);
    expect(ledger.helped).toBe(0);
    expect(ledger.dishes).toBe(1);
  });

  it("名厨认可：实名师傅好感达线置位；斗厨胜利：duel_/rduel_ 完成置位；幂等", () => {
    const master = MASTER_CHEFS.find((m) => m.master).master;
    const low = foldRecognition(baseLife(), { favorOf: () => 0, questProgress: {} });
    expect(low.masterApproval).toBe(false);
    const high = foldRecognition(baseLife(), { favorOf: (n) => (n === master ? APPRENTICE_FAVOR_MIN : 0), questProgress: {} });
    expect(high.masterApproval).toBe(true);
    const won = foldRecognition(baseLife(), { favorOf: () => 0, questProgress: { rduel_chuan1: { status: "completed" } } });
    expect(won.contestWin).toBe(true);
    // 幂等：已置位不因事实消失回落
    const again = foldRecognition({ ...high }, { favorOf: () => 0, questProgress: {} });
    expect(again.masterApproval).toBe(true);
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

  it("deps 为函数且三源（dishSeq/questProgress/角色）", () => {
    expect(typeof livelihoodAdvanceRule.deps).toBe("function");
    const deps = livelihoodAdvanceRule.deps({ varTree: { 世界: { 灶艺: { dishSeq: 5 } } }, questProgress: {} });
    expect(deps).toHaveLength(3);
    expect(deps[0]).toBe(5);
  });
});
