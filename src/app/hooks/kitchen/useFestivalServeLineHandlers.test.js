// 起灶统一 W3-1（QZ-7.1）盛事掌勺上席独立 hook 与厨房处理器总装回归测试。
import { describe, it, expect } from "vitest";
import { festivalServeResult } from "./useFestivalServeLineHandlers.js";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";

const makeState = () => ({
  time: 48,
  room: { name: "鱼定村" },
  inv: [{ name: "青稞酒", tags: ["酒水"], quality: "白" }],
  char: { money: 20 },
  varTree: {
    世界: {
      驻灶: {
        atStove: true,
        service: "open",
        queue: [],
        dishStore: [
          { seq: 1, name: "清汤白菜", materials: ["白菜"], techniqueId: "炖", flavorId: "qingdan", base: 80, portions: 1 },
        ],
        wishes: {},
        roundLog: [],
      },
      盛事: {
        shou_yuding_1: {
          status: "running",
          cast: { kind: "shou", district: "鱼定村", protagonist: "老孙", guests: ["卓玛"] },
          meters: { 礼数: 65, 寿气: 50 },
          banquet: { round: 0, mark: 0, history: [] },
        },
      },
    },
    角色: {
      老孙: { 好感度: 40 },
      卓玛: { 好感度: 30 },
    },
  },
});

describe("useFestivalServeLineHandlers 盛事掌勺处理器", () => {
  it("festivalServeResult 经统一去处校验后落账并消耗菜库与酒水", () => {
    const st = makeState();
    const out = festivalServeResult(st, [{ seq: 1, wine: "青稞酒" }], { ceremonyId: "shou_yuding_1" });
    expect(out.round).toBe(1);
    expect(out.ceremonyId).toBe("shou_yuding_1");
    expect(out.critiques).toHaveLength(2);

    const nextVt = out.changes.varTree(st.varTree);
    expect(readStove(nextVt).dishStore).toHaveLength(0);
    expect(nextVt.世界.盛事.shou_yuding_1.banquet.round).toBe(1);
    expect(out.changes.inv(st.inv)).toHaveLength(0);
  });

  it("选菜校验未通过时直接拒绝且零状态变化", () => {
    const st = makeState();
    const out = festivalServeResult(st, [{ seq: 99 }]);
    expect(out.changes).toEqual({});
    expect(out.logs[0]?.t).toBe("err");
    expect(out.served).toEqual([]);
  });

  it("handleFestivalServe 键名与现有厨房处理器合并无冲突", () => {
    const merged = mergeKitchenLineHandlers(
      { handleCook: () => {} },
      { handleServeDishes: () => {} },
      { handleSnackPrepare: () => {} },
      { handleWorkshopStart: () => {} },
      { handleFestivalServe: () => {} },
    );
    expect(typeof merged.handleFestivalServe).toBe("function");
  });
});
