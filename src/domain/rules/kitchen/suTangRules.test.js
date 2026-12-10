// 起灶统一 · 轨道 E 单测：小吃库 snackStore 掷骰定数、旧 busySnack 删除锁、
// 苏唐全包两路（代劳备餐 / 指挥练外功）、黄历 40 天留存口径、点将明日落账。
import { describe, expect, it } from "vitest";
import { unlockSuTang } from "../companion/companionAnimals.js";
import * as suTangKitchen from "../companion/suTangKitchen.js";
import { ALMANAC_DAYS, ROUND_GUESTS, readAlmanac, readStove } from "./qizaoLedger.js";
import { suTangLedgerView } from "../../../store/kitchen/suTangView.js";
import {
  EXTERNAL_CULINARY_ARTS,
  SNACK_DICE_MAX,
  SNACK_DICE_MIN,
  SNACK_STORE_ITEM_CAP,
  SU_TANG_FULL_SERVICE_DISH_SCORE,
  SU_TANG_FULL_SERVICE_HOURS,
  SU_TANG_FULL_SERVICE_ROUTES,
  SU_TANG_TRAIN_FAVOR_BONUS,
  SU_TANG_TRAIN_FAVOR_THRESHOLD,
  SU_TANG_TRAIN_GAIN,
  SU_TANG_TRAIN_HOURS,
  addSnackToStore,
  almanacSummary,
  isKnownSnack,
  normalizeAlmanacPage,
  prepareSuTangSnack,
  pruneAlmanacPages,
  recordAlmanacPage,
  resolveFullServicePrep,
  resolveFullServiceTrain,
  resolveSuTangFullService,
  rollSnackYield,
  snackStoreTotal,
  suTangFullServiceGate,
  takeSnackFromStore,
  updateSuTangDraft,
  writeSnackStore,
} from "./suTangRules.js";

const suTangInTeam = () => unlockSuTang({}, { now: 100 });
const suTangStationed = () => {
  const cs = suTangInTeam();
  return { ...cs, suTang: { ...cs.suTang, stationed: { roomName: "鱼定村" } } };
};

describe("旧 busySnack 逻辑已彻底删除", () => {
  it("suTangKitchen 不再导出任何 busySnack* 函数", () => {
    const exported = Object.keys(suTangKitchen);
    expect(exported.filter((k) => /busySnack/i.test(k))).toEqual([]);
    expect(suTangKitchen.SU_TANG_SNACKS).toHaveLength(4);
  });
});

describe("小吃库 snackStore 掷骰定数规则", () => {
  it("rollSnackYield 严格落在 [1, 4]，同种子可复现，注入 rng 精确控制点数", () => {
    expect(rollSnackYield({ rng: () => 0 })).toEqual({ roll: SNACK_DICE_MIN, count: SNACK_DICE_MIN });
    expect(rollSnackYield({ rng: () => 0.25 })).toEqual({ roll: 2, count: 2 });
    expect(rollSnackYield({ rng: () => 0.5 })).toEqual({ roll: 3, count: 3 });
    expect(rollSnackYield({ rng: () => 0.999 })).toEqual({ roll: SNACK_DICE_MAX, count: SNACK_DICE_MAX });

    const a = rollSnackYield({ day: 5, snackName: "醪糟红糖羹", seq: 2 });
    const b = rollSnackYield({ day: 5, snackName: "醪糟红糖羹", seq: 2 });
    expect(a).toEqual(b);
    expect(a.roll).toBeGreaterThanOrEqual(SNACK_DICE_MIN);
    expect(a.roll).toBeLessThanOrEqual(SNACK_DICE_MAX);
  });

  it("addSnackToStore / takeSnackFromStore / snackStoreTotal 守恒与上限截断", () => {
    expect(isKnownSnack("醪糟红糖羹")).toBe(true);
    expect(isKnownSnack("不存在的小吃")).toBe(false);

    let store = addSnackToStore({}, "醪糟红糖羹", 3);
    store = addSnackToStore(store, "冰粉", 4);
    expect(snackStoreTotal(store)).toBe(7);

    // 超出单样上限 12 截断
    store = addSnackToStore(store, "醪糟红糖羹", 50);
    expect(store["醪糟红糖羹"]).toBe(SNACK_STORE_ITEM_CAP);

    // 取出不足时拒收、原样不动
    const lack = takeSnackFromStore(store, "冰粉", 5);
    expect(lack.ok).toBe(false);
    expect(lack.reason).toBe("insufficient_snack");
    expect(lack.snackStore["冰粉"]).toBe(4);

    // 刚好取完时删键（与 readStove 契约一致）
    const exact = takeSnackFromStore(store, "冰粉", 4);
    expect(exact.ok).toBe(true);
    expect(exact.remaining).toBe(0);
    expect("冰粉" in exact.snackStore).toBe(false);
  });

  it("prepareSuTangSnack：在队可掷骰入库、仅写 世界.驻灶.snackStore 不碰其他轨道字段", () => {
    const state = {
      time: 24 * 3 + 10,
      companionState: suTangInTeam(),
      varTree: {
        世界: {
          驻灶: {
            atStove: true,
            service: "open",
            dishStore: [{ seq: 1, name: "回锅肉", portions: 2 }],
            snackStore: { 醪糟红糖羹: 2 },
            wishes: { 老孙: "热炖驱寒" },
          },
        },
      },
    };
    const res = prepareSuTangSnack(state, { snackName: "醪糟红糖羹", rng: () => 0.75 });
    expect(res.ok).toBe(true);
    expect(res.rolled).toBe(4);
    expect(res.added).toBe(4);
    expect(res.total).toBe(6);

    const nextVt = res.writeVarTree(state.varTree);
    // 门面可读到最新 snackStore
    expect(suTangLedgerView({ ...state, varTree: nextVt }).snacks).toEqual({ 醪糟红糖羹: 6 });
    // 其他轨道字段纹丝不动
    expect(nextVt.世界.驻灶.atStove).toBe(true);
    expect(nextVt.世界.驻灶.service).toBe("open");
    expect(nextVt.世界.驻灶.dishStore).toEqual(state.varTree.世界.驻灶.dishStore);
    expect(nextVt.世界.驻灶.wishes).toEqual(state.varTree.世界.驻灶.wishes);
  });

  it("prepareSuTangSnack：未入队 / 留守 / 未知小吃 / 已满上限 均拒收零状态变化", () => {
    expect(prepareSuTangSnack({ companionState: {} }, { snackName: "冰粉" })).toEqual({ ok: false, reason: "sutang_unavailable" });
    expect(prepareSuTangSnack({ companionState: suTangStationed() }, { snackName: "冰粉" })).toEqual({ ok: false, reason: "sutang_unavailable" });
    expect(prepareSuTangSnack({ companionState: suTangInTeam() }, { snackName: "胡编小吃" })).toEqual({ ok: false, reason: "unknown_snack" });

    const fullState = {
      companionState: suTangInTeam(),
      varTree: { 世界: { 驻灶: { snackStore: { 冰粉: SNACK_STORE_ITEM_CAP } } } },
    };
    const fullRes = prepareSuTangSnack(fullState, { snackName: "冰粉", rng: () => 0.5 });
    expect(fullRes.ok).toBe(false);
    expect(fullRes.reason).toBe("snack_store_full");
  });

  it("prepareSuTangSnack：未传 snackName 时按种子确定性选一款名录小吃", () => {
    const state = { time: 48, companionState: suTangInTeam(), varTree: {} };
    const r1 = prepareSuTangSnack(state, { seq: 1 });
    const r2 = prepareSuTangSnack(state, { seq: 1 });
    expect(r1.ok).toBe(true);
    expect(r1.snack.name).toBe(r2.snack.name);
    expect(r1.rolled).toBe(r2.rolled);
    expect(isKnownSnack(r1.snack.name)).toBe(true);
  });

  it("writeSnackStore 过滤坏值并钳制上限", () => {
    const vt = writeSnackStore({}, { 冰粉: 99, 坏小吃: 3, 油茶: -2 });
    expect(readStove(vt).snackStore).toEqual({ 冰粉: SNACK_STORE_ITEM_CAP });
  });
});

describe("苏唐全包两路纯规则（prep 代劳备餐 / train 指挥练外功）", () => {
  const mkState = ({ favor = 50, inv = [], arts = {}, companionState = suTangInTeam() } = {}) => ({
    companionState,
    inv,
    varTree: {
      角色: { 苏唐: { 好感度: favor } },
      世界: { 灶艺: { arts, unlockedRecipes: [] } },
    },
  });

  it("总闸：未入队/留守拒绝、好感 39 拒绝、好感 40 放行；非法路名拒绝", () => {
    expect(SU_TANG_FULL_SERVICE_ROUTES).toEqual(["prep", "train"]);
    expect(suTangFullServiceGate(mkState({ companionState: {} }))).toEqual({ ok: false, reason: "sutang_unavailable" });
    expect(suTangFullServiceGate(mkState({ companionState: suTangStationed() }))).toEqual({ ok: false, reason: "sutang_unavailable" });
    expect(suTangFullServiceGate(mkState({ favor: 39 }))).toMatchObject({ ok: false, reason: "favor_too_low", required: 40, favor: 39 });
    expect(suTangFullServiceGate(mkState({ favor: 40 }))).toEqual({ ok: true, favor: 40 });
    expect(resolveSuTangFullService(mkState({ favor: 60 }), { route: "other" })).toEqual({ ok: false, reason: "unknown_route" });
  });

  it("路一 prep（代劳备餐）：有够料配方即配菜扣料、标 by: 苏唐；缺料拒收零变化", () => {
    const empty = resolveFullServicePrep(mkState({ inv: [] }));
    expect(empty).toEqual({ ok: false, reason: "insufficient_materials" });

    // 牦牛骨汤需要 牦牛腱子肉 + 贡措海盐；清炒熊猫笋需要 熊猫笋 + 雅江菜籽油
    const st = mkState({
      inv: ["牦牛腱子肉", "贡措海盐", "熊猫笋", "雅江菜籽油", "火折子"],
    });
    const res = resolveSuTangFullService(st, { route: "prep", maxDishes: 2 });
    expect(res.ok).toBe(true);
    expect(res.route).toBe("prep");
    expect(res.dishes.length).toBeGreaterThanOrEqual(1);
    expect(res.dishes.length).toBeLessThanOrEqual(2);
    expect(res.dishes.every((d) => d.by === "苏唐" && d.base === SU_TANG_FULL_SERVICE_DISH_SCORE && d.portions === 1)).toBe(true);
    expect(res.hours).toBe(SU_TANG_FULL_SERVICE_HOURS);
    // 非食材保留，消耗的食材已从 nextInv 扣除
    expect(res.nextInv).toContain("火折子");
    expect(res.nextInv.length).toBe(st.inv.length - res.consumedMaterials.length);
  });

  it("路一 prep strict=true 跳过荤腥配方", () => {
    // 只给纯荤菜材料 牦牛腱子肉 + 贡措海盐 → 严格全素口径应配不出菜
    const st = mkState({ inv: ["牦牛腱子肉", "贡措海盐"] });
    const res = resolveFullServicePrep(st, { strict: true });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("insufficient_materials");
  });

  it("路二 train（指挥师兄练外功）：涵盖十路外艺、拒收内功、自动选最弱一艺", () => {
    expect(EXTERNAL_CULINARY_ARTS).toHaveLength(10);
    expect(EXTERNAL_CULINARY_ARTS).not.toContain("内功");

    // 拒收内功与未知艺
    expect(resolveFullServiceTrain(mkState(), { artKey: "内功" })).toEqual({ ok: false, reason: "invalid_external_art" });
    expect(resolveFullServiceTrain(mkState(), { artKey: "御剑术" })).toEqual({ ok: false, reason: "invalid_external_art" });

    // 未指定时自动挑最弱一路外功
    const arts = Object.fromEntries(EXTERNAL_CULINARY_ARTS.map((k) => [k, 30]));
    arts["枪法"] = 18;
    const res = resolveSuTangFullService(mkState({ favor: 50, arts }), { route: "train" });
    expect(res.ok).toBe(true);
    expect(res.route).toBe("train");
    expect(res.artKey).toBe("枪法");
    expect(res.before).toBe(18);
    expect(res.after).toBe(18 + SU_TANG_TRAIN_GAIN);
    expect(res.gain).toBe(SU_TANG_TRAIN_GAIN);
    expect(res.hours).toBe(SU_TANG_TRAIN_HOURS);
    // 18 → 21 跨过 20 整档，触发反哺
    expect(res.feedthrough).toEqual([{ target: "arts", key: "枪法", amount: 5, tiersCrossed: 1 }]);
  });

  it("路二 train：好感 ≥ 80 额外加点、满 100 封顶并拒绝再练", () => {
    const highFavor = resolveFullServiceTrain(
      mkState({ favor: SU_TANG_TRAIN_FAVOR_THRESHOLD, arts: { 刀法: 40 } }),
      { artKey: "刀法" },
    );
    expect(highFavor.ok).toBe(true);
    expect(highFavor.gain).toBe(SU_TANG_TRAIN_GAIN + SU_TANG_TRAIN_FAVOR_BONUS);

    const capped = resolveFullServiceTrain(mkState({ arts: { 刀法: 99 } }), { artKey: "刀法" });
    expect(capped.ok).toBe(true);
    expect(capped.after).toBe(100);
    expect(capped.gain).toBe(1);

    const maxed = resolveFullServiceTrain(mkState({ arts: { 刀法: 100 } }), { artKey: "刀法" });
    expect(maxed).toEqual({ ok: false, reason: "art_maxed", artKey: "刀法", before: 100 });
  });
});

describe("黄历（世界.黄历）40 天留存口径", () => {
  it("normalizeAlmanacPage 拒收非法日序、规范化心情与全包字段", () => {
    expect(normalizeAlmanacPage(null)).toBeNull();
    expect(normalizeAlmanacPage({ day: -1 })).toBeNull();
    expect(normalizeAlmanacPage({ day: 5, mood: "狂喜", fullService: "bogus", served: -3 })).toEqual({
      day: 5,
      venueId: null,
      served: 0,
      revenue: 0,
      dishes: [],
      snacksUsed: 0,
      fullService: null,
      mood: "开心",
      note: null,
    });
  });

  it("连续写入 50 天只保留最近 40 天（day 10..49），且与 readAlmanac / suTangLedgerView 同口径", () => {
    let vt = { 世界: { 驻灶: { atStove: false } } };
    for (let day = 0; day < 50; day++) {
      vt = recordAlmanacPage(vt, {
        day,
        venueId: "kitchen_xibian",
        served: 2,
        revenue: 16,
        dishes: [`菜${day}`],
        snacksUsed: 1,
        mood: "开心",
      });
    }
    const pages = readAlmanac(vt).pages;
    expect(pages).toHaveLength(ALMANAC_DAYS);
    expect(pages[0].day).toBe(10);
    expect(pages[pages.length - 1].day).toBe(49);
    expect(suTangLedgerView({ varTree: vt }).almanac).toEqual(pages);
    expect(vt.世界.驻灶.atStove).toBe(false);
  });

  it("稀疏跨天：超过 40 天窗口的陈页被裁剪，只留最近 40 天窗口", () => {
    const pruned = pruneAlmanacPages([{ day: 1, served: 1 }, { day: 20, served: 2 }, { day: 60, served: 3 }]);
    // 窗口 [60 - 40 + 1, 60] = [21, 60] → day 1 与 day 20 均已超 40 天窗口
    expect(pruned.map((p) => p.day)).toEqual([60]);

    const boundary = pruneAlmanacPages([{ day: 21, served: 1 }, { day: 60, served: 3 }]);
    expect(boundary.map((p) => p.day)).toEqual([21, 60]);
  });

  it("同日重复收功合并为一天一页并累加统计", () => {
    let vt = {};
    vt = recordAlmanacPage(vt, { day: 7, venueId: "kitchen_xibian", served: 1, revenue: 8, dishes: ["回锅肉"], snacksUsed: 1, mood: "开心" });
    vt = recordAlmanacPage(vt, { day: 7, served: 2, revenue: 12, dishes: ["回锅肉", "牦牛骨汤"], snacksUsed: 2, fullService: "prep", mood: "得意" });
    const pages = readAlmanac(vt).pages;
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject({
      day: 7,
      venueId: "kitchen_xibian",
      served: 3,
      revenue: 20,
      dishes: ["回锅肉", "牦牛骨汤"],
      snacksUsed: 3,
      fullService: "prep",
      mood: "得意",
    });
    expect(almanacSummary(pages)).toEqual({
      days: 1,
      totalServed: 3,
      totalRevenue: 20,
      totalSnacksUsed: 3,
      latestDay: 7,
    });
  });

  it("非法入参零状态变化", () => {
    const vt = { 世界: { 黄历: { pages: [{ day: 3, served: 1 }] } } };
    expect(recordAlmanacPage(vt, { day: NaN })).toBe(vt);
  });
});

describe("点将明日（世界.驻灶.draft）苏唐线辅助", () => {
  it("去重、截断至 ROUND_GUESTS（3 位）、只写 draft 与 draftDay 不碰其他字段", () => {
    const vt = { 世界: { 驻灶: { atStove: true, snackStore: { 冰粉: 2 } } } };
    const next = updateSuTangDraft(vt, { names: ["老孙", "钱小菱", "老孙", "崔大葱", "余味"], day: 4 });
    expect(readStove(next).draft).toEqual(["老孙", "钱小菱", "崔大葱"]);
    expect(readStove(next).draft).toHaveLength(ROUND_GUESTS);
    expect(readStove(next).draftDay).toBe(4);
    expect(next.世界.驻灶.atStove).toBe(true);
    expect(next.世界.驻灶.snackStore).toEqual({ 冰粉: 2 });
  });
});
