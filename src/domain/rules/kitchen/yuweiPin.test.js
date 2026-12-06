// 余味驻留+簪星两翼行为级回归（调度两轮退回修③④复核口径）
import { describe, it, expect } from "vitest";
import { yuweiPinChanges, yuweiStarChanges, yuweiStarDishes, YUWEI_COOK_SPOTS, YUWEI_COOK_STAGES } from "./yuweiPin.js";
import { pinTierForScores } from "./chefRoster.js";
import questPack from "../../../content/quest/yuwei-1.js";

const baseState = (over = {}) => ({
  flags: [],
  time: 100,
  varTree: { 世界: {} },
  questProgress: {},
  ...over,
});
const activeProg = (over = {}) => ({ yuwei_1_pingjian: { status: "active", ...over } });

describe("questYuweiPinRule 任务期驻留", () => {
  it("未接任务（无 progress）零变化", () => {
    expect(yuweiPinChanges(baseState())).toBeNull();
  });
  it("任务 active：游走册钉锦官城·醉仙楼+固定锁值+哨兵", () => {
    const c = yuweiPinChanges(baseState({ questProgress: activeProg() }));
    expect(c).toBeTruthy();
    const next = c.varTree({ 世界: {} });
    expect(next.世界.游走册.余味).toMatchObject({ at: "锦官城", inner: "醉仙楼" });
    expect(next.世界.驻足锁.余味).toBe(99999999);
    expect(next.世界.余味驻留).toBe(true);
  });
  it("钉入时驱逐其他据点缓存里的可见副本（Review 0002：防影身留原地）", () => {
    const c = yuweiPinChanges(baseState({ questProgress: activeProg() }));
    expect(c.roomMap).toBeTruthy();
    const cache = {
      雅江: { npcs: [{ name: "余味" }, { name: "旁人" }] },
      锦官城: { npcs: [{ name: "余味" }] },
      天都镇: { npcs: [{ name: "路人" }] },
    };
    const out = c.roomMap(cache);
    expect(out.雅江.npcs.map((n) => n.name)).toEqual(["旁人"]);
    expect(out.锦官城.npcs.map((n) => n.name)).toEqual(["余味"]); // 目标据点不动
    expect(out.天都镇.npcs.map((n) => n.name)).toEqual(["路人"]);
  });
  it("时间推进不再重复写：已钉状态下 time 变化返回 null", () => {
    const pinned = {
      flags: [],
      time: 999,
      questProgress: activeProg(),
      varTree: { 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 99999999 }, 余味驻留: true } },
    };
    expect(yuweiPinChanges(pinned)).toBeNull();
    expect(yuweiPinChanges({ ...pinned, time: 55555 })).toBeNull();
  });
  it("任务 completed：只拆自己上的锁，哨兵清除，旁人锁不动", () => {
    const c = yuweiPinChanges(baseState({
      questProgress: { yuwei_1_pingjian: { status: "completed" } },
      varTree: { 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 99999999, 旁人: 200 }, 余味驻留: true } },
    }));
    expect(c).toBeTruthy();
    const next = c.varTree({ 世界: { 游走册: { 余味: { at: "锦官城", inner: "醉仙楼" } }, 驻足锁: { 余味: 99999999, 旁人: 200 }, 余味驻留: true } });
    expect(next.世界.驻足锁.余味).toBeUndefined();
    expect(next.世界.驻足锁.旁人).toBe(200);
    expect(next.世界.余味驻留).toBeUndefined();
  });
  it("任务 failed/abandoned（放弃）：同口径解钉", () => {
    for (const status of ["failed", "abandoned"]) {
      const c = yuweiPinChanges(baseState({
        questProgress: { yuwei_1_pingjian: { status } },
        varTree: { 世界: { 驻足锁: { 余味: 99999999 }, 余味驻留: true } },
      }));
      expect(c, status).toBeTruthy();
    }
  });
  it("非本规则上的锁不拆（无哨兵零变化）", () => {
    expect(yuweiPinChanges(baseState({
      questProgress: { yuwei_1_pingjian: { status: "completed" } },
      varTree: { 世界: { 驻足锁: { 余味: 500 } } },
    }))).toBeNull();
  });
});

describe("yuweiStarRule 簪星落账（三段事实口径）", () => {
  const hits = {
    s2_dajiange: { seq: 5, score: 96, district: "打箭炉", inner: "大锅庄总号·灶房" },
    s2b_fengfeng: { seq: 6, score: 92, district: "焚风渡", inner: "烈火铜锅肆·灶房" },
    s3_pin: { seq: 7, score: 90, district: "锦官城", inner: "醉仙楼·后厨" },
  };
  const starState = (cookHits, over = {}) => baseState({
    flags: ["quest_yuwei1_pin"],
    questProgress: { yuwei_1_pingjian: { status: "completed", cookHits } },
    ...over,
  });
  it("未落旗零变化", () => {
    expect(yuweiStarChanges(baseState({ questProgress: { yuwei_1_pingjian: { status: "completed", cookHits: hits } } }))).toBeNull();
  });
  it("每段恰做一道上品（96/92/90 均值≈92.7）→ 2 星落账", () => {
    const c = yuweiStarChanges(starState(hits));
    expect(c).toBeTruthy();
    const next = c.changes.varTree({ 世界: { 灶艺: {} } });
    const star = next.世界.灶艺.余味星;
    expect(star.tier).toBe(2);
    expect(star.pinned).toHaveLength(1);
    expect(star.pinned[0].avg).toBe(93);
  });
  it("三颗低分（76 均值）→ 1 星；75 以下不簪", () => {
    const low = Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, { ...v, score: 76 }]));
    const c = yuweiStarChanges(starState(low));
    expect(c.changes.varTree({ 世界: { 灶艺: {} } }).世界.灶艺.余味星.tier).toBe(1);
    const zero = Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, { ...v, score: 60 }]));
    expect(yuweiStarChanges(starState(zero))).toBeNull();
  });
  it("段前旧菜不算：cookHits 为空即不簪（不管 dishes 里有什么）", () => {
    const st = starState({}, { varTree: { 世界: { 灶艺: { dishes: [{ seq: 1, score: 99, district: "打箭炉", inner: "大锅庄总号·灶房" }] } } } });
    expect(yuweiStarChanges(st)).toBeNull();
  });
  it("FIFO 挤出不影响：dishes 被 20 道别的菜挤满，事实快照仍在→照簪", () => {
    const filler = Array.from({ length: 20 }, (_, i) => ({ seq: 100 + i, score: 10, district: "雅江", inner: "青衣楼" }));
    const st = starState(hits, { varTree: { 世界: { 灶艺: { dishes: filler } } } });
    const c = yuweiStarChanges(st);
    expect(c).toBeTruthy();
    expect(c.changes.varTree({ 世界: { 灶艺: { dishes: filler } } }).世界.灶艺.余味星.tier).toBe(2);
  });
  it("缺一段事实不簪", () => {
    const partial = { ...hits };
    delete partial.s3_pin;
    expect(yuweiStarChanges(starState(partial))).toBeNull();
  });
  it("已簪过幂等（pinned 非空不再簪）", () => {
    const st = starState(hits, { varTree: { 世界: { 灶艺: { 余味星: { tier: 2, pinned: [{ day: 1, avg: 93, tier: 2 }] } } } } });
    expect(yuweiStarChanges(st)).toBeNull();
  });
  it("只升不降：旧账 3 星遇低分判档仍保 3 星", () => {
    const low = Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, { ...v, score: 76 }]));
    const c = yuweiStarChanges(starState(low));
    const next = c.changes.varTree({ 世界: { 灶艺: { 余味星: { tier: 3, pinned: [] } } } });
    expect(next.世界.灶艺.余味星.tier).toBe(3);
  });
  it("logs 为纯事实行（不含叙事描写措辞）", () => {
    const c = yuweiStarChanges(starState(hits));
    const text = c.logs[0].text;
    expect(text).toContain("余味星账");
    expect(text).not.toContain("鬓边");
    expect(text).not.toContain("取下");
  });
});

describe("pinTierForScores 三段口径", () => {
  it("三颗/四颗同函数判档；空数组与非有限值不判", () => {
    expect(pinTierForScores([96, 92, 90])).toBe(2);
    expect(pinTierForScores([96, 96, 96, 96])).toBe(3);
    expect(pinTierForScores([])).toBe(0);
    expect(pinTierForScores([96, NaN, 90])).toBe(0);
    expect(pinTierForScores([80, 80, 80])).toBe(1);
    expect(pinTierForScores([74, 74, 74])).toBe(0);
  });
});

describe("灶位表与任务 requiresCook 同源锁", () => {
  it("YUWEI_COOK_SPOTS/YUWEI_COOK_STAGES 与 yuwei-1 三段 requiresCook 一一对应", () => {
    const stages = questPack.quest.yuwei_1_pingjian.stages.filter((s) => s.requiresCook);
    expect(stages.map((s) => s.id).sort()).toEqual([...YUWEI_COOK_STAGES].sort());
    for (const s of stages) {
      expect(YUWEI_COOK_SPOTS.some((spot) => spot.district === s.requiresCook.district && spot.inner === s.requiresCook.inner), `${s.id} 灶位`).toBe(true);
    }
  });
});
describe("Review 三修回归", () => {
  it("①questYuweiPinRule 顶层返回 roomMap（不塞 changes——applyResult 才收）", async () => {
    const { questYuweiPinRule } = await import("./yuweiPin.js");
    const out = questYuweiPinRule.run(baseState({ questProgress: activeProg() }));
    expect(out.changes).toBeTruthy();
    expect(out.changes.roomMap).toBeUndefined();
    expect(out.roomMap).toBeTypeOf("function");
  });
});
