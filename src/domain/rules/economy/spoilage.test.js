// COOK-8 行为回归：单件新鲜覆盖/沤肥地点闸+翻倍/黑暗料理辅助/大阵仗四线/米酒配甜/银簪只升不降
import { describe, it, expect } from "vitest";
import { freshnessOf, shelfDaysOf } from "./pouch.js";
import {
  compostSpoiled, rollGardenHarvest, consumeCompostPatch, compostLedgerOf,
  atCreeksideHome, isDeliberateDarkCook, MUTATION_BASE_CHANCE, MUTATION_COMPOST_MULTIPLIER,
} from "./spoilage.js";
import { pinTierForGrand, awardYuweiStars, readYuweiStars, GRAND_LINES } from "../kitchen/chefRoster.js";
import { grandSweetWineApplies, yuweiGrandVerdict, yuweiGrandStarChanges } from "../kitchen/yuweiPin.js";
import { TREASURE_BY_ID, rollTreasure } from "./cookAlchemy.js";
import { seededRand } from "../../../utils/seededRandom.js";

const item = (name, zone, extra = {}) => ({ name, category: "misc", tags: ["食材", zone], ...extra });

describe("①单件新鲜覆盖：奶酥 5 灵果 7，分区默认不破", () => {
  it("高原奶酥母版 shelfDays=5、秘境灵果=7（设计稿口径）", () => {
    expect(TREASURE_BY_ID.highland_butter.shelfDays).toBe(5);
    expect(TREASURE_BY_ID.mystic_fruit.shelfDays).toBe(7);
  });
  it("shelfDaysOf 物件自带 shelfDays 压分区默认；无覆盖回落分区", () => {
    const butter = item("高原奶酥★3", "其他", { shelfDays: 5, bornDay: 0 });
    expect(shelfDaysOf(butter)).toBe(5);
    expect(freshnessOf(butter, 4).state).toBe("新鲜"); // 第 4 天仍新鲜（5 天架）
    expect(freshnessOf(butter, 5).state).toBe("不新鲜"); // 第 5 天转档
    expect(freshnessOf(butter, 10).state).toBe("馊了"); // 两架馊
    const fruit = item("秘境灵果★2", "菜", { shelfDays: 7, bornDay: 0 });
    expect(freshnessOf(fruit, 6).state).toBe("新鲜");
    expect(freshnessOf(fruit, 7).state).toBe("不新鲜");
    // 无覆盖：菜分区 4 天照原口径
    const greens = item("熊山松茸", "菜", { bornDay: 0 });
    expect(shelfDaysOf(greens)).toBe(4);
    // 肉 3 鱼 2 不破
    expect(shelfDaysOf(item("牦牛腱子肉", "肉", { bornDay: 0 }))).toBe(3);
    expect(shelfDaysOf(item("狼曲冷水鱼", "鱼", { bornDay: 0 }))).toBe(2);
  });
  it("rollTreasure 把母版 shelfDays 带上物件（奶酥 5/灵果 7 随物走）", () => {
    const rng = seededRand(1, "t");
    expect(rollTreasure("highland_butter", rng).shelfDays).toBe(5);
    expect(rollTreasure("mystic_fruit", seededRand(2, "t")).shelfDays).toBe(7);
  });
  it("旧档无 bornDay 默认新鲜；调料/基底/曲不坏", () => {
    expect(freshnessOf(item("秘境灵果★1", "菜", { shelfDays: 7 }), 99).state).toBe("新鲜");
    expect(freshnessOf(item("熊山花椒", "调料", { bornDay: 0 }), 99).state).toBe("不坏");
  });
});

describe("②沤肥：地点闸+账幂+异变翻倍", () => {
  const spoiled = () => item("熊山松茸", "菜", { bornDay: 0 }); // 菜 4 天架，day 9 已馊
  const homeState = (over = {}) => ({
    room: { name: "溪边小屋" }, inv: [spoiled()], time: 9 * 24, varTree: { 世界: {} }, ...over,
  });
  it("人在溪边小屋馊料沤肥：出背包+账 +1；不到场/没馊零状态", () => {
    expect(atCreeksideHome("溪边小屋")).toBe(true);
    const st = homeState();
    const res = compostSpoiled(st, 0);
    expect(res).toBeTruthy();
    expect(res.changes.inv(st.inv).length).toBe(0);
    const vt = res.changes.varTree(st.varTree);
    expect(compostLedgerOf(vt).batches).toBe(1);
    // 不到场拒
    expect(compostSpoiled({ ...st, room: { name: "天都镇" } }, 0)).toBeNull();
    // 没馊拒（day 1 新鲜）
    expect(compostSpoiled({ ...st, time: 1 * 24 }, 0)).toBeNull();
    // 无效索引拒
    expect(compostSpoiled(st, 5)).toBeNull();
  });
  it("异变概率：无账 base、有账翻倍且消费一茬；再收获回落 base", () => {
    const bare = { 世界: {} };
    const fed = { 世界: { 堆肥: { batches: 2, lastDay: 3 } } };
    const rBare = rollGardenHarvest(bare, () => 0.5);
    expect(rBare.chance).toBeCloseTo(MUTATION_BASE_CHANCE);
    expect(rBare.compostConsumed).toBe(false);
    const rFed = rollGardenHarvest(fed, () => 0.5);
    expect(rFed.chance).toBeCloseTo(MUTATION_BASE_CHANCE * MUTATION_COMPOST_MULTIPLIER);
    expect(rFed.compostConsumed).toBe(true);
    // 概率差实证：rng 序列下命中数有账 > 无账（同种子多轮统计）
    const count = (vt, n) => {
      let hits = 0;
      for (let i = 0; i < n; i++) {
        const rng = seededRand(i, "harv");
        if (rollGardenHarvest(vt, rng).star) hits += 1;
      }
      return hits;
    };
    expect(count(fed, 200)).toBeGreaterThan(count(bare, 200));
    // 消费账：batches 2→1
    const vt2 = consumeCompostPatch()(fed);
    expect(compostLedgerOf(vt2).batches).toBe(1);
  });
  it("馊料下锅即 deliberate dark（事实辅助不拦玩家）", () => {
    expect(isDeliberateDarkCook([item("熊山松茸", "菜", { bornDay: 0 })], 9)).toBe(true);
    expect(isDeliberateDarkCook([item("熊山松茸", "菜", { bornDay: 8 })], 9)).toBe(false);
    expect(isDeliberateDarkCook([], 9)).toBe(false);
  });
});

describe("Review 0001/0002/0003 回归", () => {
  it("0001：内层移动后 room 停据点、innerRoomName 灶房/菜园子仍算在家可沤肥", () => {
    const spoiledItm = item("熊山松茸", "菜", { bornDay: 0 });
    // 玩家在菜园子：room.name=鱼定村、innerRoomName=菜园子
    const st = { room: { name: "鱼定村" }, innerRoomName: "菜园子", inv: [spoiledItm], time: 9 * 24, varTree: { 世界: {} } };
    expect(atCreeksideHome("鱼定村", "菜园子")).toBe(true);
    expect(compostSpoiled(st, 0)).toBeTruthy();
    // 别家灶房（据点非鱼定村）不算在家
    expect(atCreeksideHome("打箭炉", "灶房")).toBe(false);
    expect(compostSpoiled({ ...st, room: { name: "打箭炉" }, innerRoomName: "灶房" }, 0)).toBeNull();
  });
  it("0002：recognitionOptions 含沤肥物品清单（识别器可选中馊料）", async () => {
    const { recognitionOptions, ACTION_KINDS } = await import("../intent/actionKinds.js");
    const st = {
      inv: [item("熊山松茸", "菜", { bornDay: 0 }), item("熊山花椒", "调料", { bornDay: 0 })],
      time: 9 * 24, room: { name: "溪边小屋" },
    };
    const opts = recognitionOptions(st);
    expect(opts.items[ACTION_KINDS.COMPOST]).toContain("熊山松茸");
    expect(opts.items[ACTION_KINDS.COMPOST]).not.toContain("熊山花椒");
  });
  it("0003：唐无味（试毒执事）culinary.weirdoDarkLover 事实在册——知音不误判投毒", async () => {
    const { resolveNpcById } = await import("../npc/resolveNpcById.js");
    await import("../content/loadDefaultContent.js");
    const npc = resolveNpcById("resident_tang_wuwei");
    expect(npc).toBeTruthy();
    expect(npc.culinary?.weirdoDarkLover).toBe(true);
    const { darkGiftOutcome } = await import("./cookAlchemy.js");
    expect(darkGiftOutcome(npc, { rng: () => 0.5 }).kind).toBe("知音");
  });
});

describe("修①文字意图派发：沤肥经封闭集 COMPOST 真落地（非 UI 通道）", () => {
  it("stepEffect COMPOST 找馊料沤肥成功；没馊 err 零状态", async () => {
    const { stepEffect } = await import("../../../features/intent/logic.js");
    const { ACTION_KINDS } = await import("../intent/actionKinds.js");
    const spoiledItm = item("熊山松茸", "菜", { bornDay: 0 });
    const st = { room: { name: "溪边小屋" }, inv: [spoiledItm], time: 9 * 24, varTree: { 世界: {} }, flags: [] };
    const res = stepEffect(st, { kind: ACTION_KINDS.COMPOST, item: "熊山松茸" });
    expect(res?.changes?.inv).toBeTruthy();
    expect(res.changes.inv(st.inv).length).toBe(0);
    expect(compostLedgerOf(res.changes.varTree(st.varTree)).batches).toBe(1);
    // 不在小屋拒
    const away = stepEffect({ ...st, room: { name: "天都镇" } }, { kind: ACTION_KINDS.COMPOST, item: "熊山松茸" });
    expect(away.changes).toBeUndefined();
    expect(away.logs[0].t).toBe("err");
  });
  it("slotOptions COMPOST 候选只列馊料", async () => {
    const { slotOptions, ACTION_KINDS } = await import("../intent/actionKinds.js");
    const st = {
      inv: [item("熊山松茸", "菜", { bornDay: 0 }), item("熊山花椒", "调料", { bornDay: 0 })],
      time: 9 * 24, room: { name: "溪边小屋" },
    };
    const opts = slotOptions(st, ACTION_KINDS.COMPOST, "item");
    expect(opts).toContain("熊山松茸");
    expect(opts).not.toContain("熊山花椒"); // 调料不坏不进候选
  });
});

describe("修④一致性：背包判馊⇔沤肥判馊同一日历", () => {
  it("freshnessOf 与 compostSpoiled 同用 dayOfTime——边界日两端判定一致", async () => {
    const { dayOfTime } = await import("./pouch.js");
    // 菜 4 天架：bornDay d0，第 8 天恰转「馊了」——用 calendarOf 真实日序构造 state.time
    const born = 0;
    const itm = item("熊山松茸", "菜", { bornDay: born });
    // 找一个 time 使 dayOfTime(time)=8（馊边界）
    let t = 0;
    for (let cand = 0; cand < 24 * 40; cand += 1) { if (dayOfTime(cand) === 8) { t = cand; break; } }
    const st = { room: { name: "溪边小屋" }, inv: [itm], time: t, varTree: { 世界: {} } };
    expect(freshnessOf(itm, dayOfTime(t)).state).toBe("馊了"); // 背包侧判馊
    expect(compostSpoiled(st, 0)).toBeTruthy(); // 沤肥侧同判——不一致会 null
    // 前一天：两端一致不馊
    let t2 = 0;
    for (let cand = 0; cand < 24 * 40; cand += 1) { if (dayOfTime(cand) === 7) { t2 = cand; break; } }
    expect(freshnessOf(itm, dayOfTime(t2)).state).not.toBe("馊了");
    expect(compostSpoiled({ ...st, time: t2 }, 0)).toBeNull();
  });
});

describe("修⑤米酒 tags 优先、名字兜底", () => {
  it("tags 含米酒即算（无名也可）；无 tag 按名字白名单兜底；皆非不算", () => {
    expect(grandSweetWineApplies({ drinkItems: [{ name: "无名佳酿", tags: ["米酒", "酒"] }], snackTasteTags: ["甜"] })).toBe(true);
    expect(grandSweetWineApplies({ drinkNames: ["青稞酒"], snackTasteTags: ["甜"] })).toBe(true); // 兜底不破
    expect(grandSweetWineApplies({ drinkItems: [{ name: "烧刀子", tags: ["酒"] }], snackTasteTags: ["甜"] })).toBe(false);
  });
});

describe("修⑥双链实证：馊料下锅→黑暗料理成品→暗器可掷/知音可送（全真实函数）", () => {
  it("judgeFreestyleCook 馊料过半→tier 黑暗料理+deliberateDark true", async () => {
    const { judgeFreestyleCook } = await import("./cookAlchemy.js");
    const spoiled1 = item("熊山松茸", "菜", { bornDay: 0 });
    const spoiled2 = item("狼曲冷水鱼", "鱼", { bornDay: 0 });
    const verdict = judgeFreestyleCook({
      special: { 根骨: 5, 悟性: 5 }, ledger: null, techniqueId: "炖",
      cookware: null, items: [spoiled1, spoiled2], day: 99,
    });
    expect(verdict.tier).toBe("黑暗料理");
    expect(verdict.deliberateDark).toBe(true);
    expect(verdict.reasons).toContain("馊料过半");
    // 新鲜料对照：deliberateDark false 且不一定黑暗
    const fresh = judgeFreestyleCook({
      special: { 根骨: 5, 悟性: 5 }, ledger: null, techniqueId: "炖",
      cookware: null, items: [item("熊山松茸", "菜", { bornDay: 98 })], day: 99,
    });
    expect(fresh.deliberateDark).toBe(false);
  });
  it("成品 darkDish 印记→battleItemKind=throw 且 darkDishPayload 真出四槽结构", async () => {
    const { battleItemKind } = await import("../combat/battleItems.js");
    const { darkDishPayload } = await import("./cookAlchemy.js");
    const dish = { name: "无名黑暗料理", category: "food", darkDish: true, toxic: 50, tags: ["食品", "菜肴"] };
    expect(battleItemKind(dish)).toBe("throw"); // 暗器可掷（COOK-5 通道）
    const payload = darkDishPayload({ toxicLoad: 50, nausea: 70, rng: () => 0.1 });
    expect(payload.hits.length).toBeGreaterThan(0); // 真命中状态槽
    expect(payload.hits.every((h) => ["淬毒", "气乱", "昏厥点", "麻穴"].includes(h.status))).toBe(true);
  });
  it("成品 darkDish 印记→exchange darkGiftHook 知音真送（好感实涨）", async () => {
    const { darkGiftHook } = await import("./cookAlchemy.js");
    const dish = { name: "无名黑暗料理", category: "food", darkDish: true, tags: ["食品", "菜肴"] };
    const npc = { name: "怪客", culinary: { weirdoDarkLover: true } };
    const res = darkGiftHook({ state: { varTree: {} }, npc, item: dish, nextInv: [], rng: () => 0.5 });
    expect(res).toBeTruthy();
    expect(res.logs[0].text).toContain("知音");
    const vt = res.changes.varTree({ 世界: {}, 角色: {} });
    expect(vt.角色.怪客.好感度).toBeGreaterThanOrEqual(15); // 知音 +15~25 实涨
  });
});

describe("venue 断点补：馊料黑暗料理盛出打包入包，烂菜照吃不误", () => {
  const mk = (inv) => ({
    inv, skills: [], flags: [], day: 2, time: { totalHours: 48 },
    char: { money: 100, moveset: [], special: { 体魄: 5 }, hp: [50, 100] },
    varTree: { 世界: {} },
  });
  const args = { dish: { name: null }, materials: ["熊山松茸"], techniqueId: "炖", cookwareId: "jiutieguo", buildingName: "灶房" };
  it("馊料主用：成品 darkDish 入包不吃（hp 不变）；低分烂菜仍照原口径吃", async () => {
    const { cookMeal } = await import("../../../features/buildings/venue.js");
    // 馊料两件过半——bornDay 0 距 day 早已馊透
    const spoiledInv = [
      { name: "熊山松茸", category: "misc", tags: ["食材", "菜"], bornDay: -100 },
      { name: "狼曲冷水鱼", category: "misc", tags: ["食材", "鱼"], bornDay: -100 },
    ];
    const r = cookMeal(mk(spoiledInv), { ...args, materials: ["熊山松茸", "狼曲冷水鱼"] });
    expect(r.changes?.char).toBeUndefined(); // 没吃——不回血
    const packed = typeof r.changes.inv === "function" ? r.changes.inv(spoiledInv) : r.changes.inv;
    const dark = packed.find((it) => it?.darkDish === true);
    expect(dark, "成品须带 darkDish 印记入包").toBeTruthy();
    expect(dark.tags).toContain("菜肴");
    // 对照：新鲜好料正常菜照吃回血（既有行为不破）
    const freshInv = [{ name: "牦牛腱子肉", category: "misc", tags: ["食材", "肉"] }];
    const r2 = cookMeal(mk(freshInv), { ...args, materials: ["牦牛腱子肉"] });
    expect(r2.changes?.char?.hp?.[0]).toBeGreaterThan(50);
  });
});

describe("③黑暗料理管线：馊料主用触发黑暗料理判（既有管线锁死）", () => {
  it("cookAlchemy 判词含馊料主用→黑暗料理（管线已通，本测试锁死不断裂）", async () => {
    const src = await import("./cookAlchemy.js");
    // 域五实战管线存在：darkGiftOutcome 知音/常人两路
    expect(typeof src.darkGiftOutcome).toBe("function");
    const weirdo = src.darkGiftOutcome({ culinary: { weirdoDarkLover: true }, name: "怪客" }, () => 0.5);
    expect(weirdo.kind).toBe("知音");
    const normal = src.darkGiftOutcome({ name: "常人" }, () => 0.5);
    expect(normal.kind).not.toBe("知音");
  });
});

describe("④大阵仗四线定星：各 25%/75-85-95 边界/只升不降/米酒配甜", () => {
  it("四线各 25%：单线抬分只拉动四分之一；缺线不判", () => {
    const base = { 主菜: 80, 汤: 80, 小吃: 80, 酒水: 80 }; // 均 80→tier1(≥75)
    expect(pinTierForGrand(base)).toBe(1);
    // 小吃 80→100：均分 85→tier2（四分之一效应：+20/4=+5）
    expect(pinTierForGrand({ ...base, 小吃: 100 })).toBe(2);
    // 缺汤线不判（不许总分凑）
    expect(pinTierForGrand({ 主菜: 100, 小吃: 100, 酒水: 100 })).toBe(0);
    expect(pinTierForGrand(null)).toBe(0);
    expect(GRAND_LINES).toEqual(["主菜", "汤", "小吃", "酒水"]);
  });
  it("75/85/95 边界钉死", () => {
    const at = (v) => pinTierForGrand({ 主菜: v, 汤: v, 小吃: v, 酒水: v });
    expect(at(74)).toBe(0);
    expect(at(75)).toBe(1);
    expect(at(84)).toBe(1);
    expect(at(85)).toBe(2);
    expect(at(94)).toBe(2);
    expect(at(95)).toBe(3);
  });
  it("米酒配甜事实成立小吃 +10 真消费；无米酒/无甜味型不加", () => {
    expect(grandSweetWineApplies({ drinkNames: ["青稞酒"], snackTasteTags: ["甜"] })).toBe(true);
    expect(grandSweetWineApplies({ drinkNames: ["米酒"], snackTasteTags: ["蜜甜"] })).toBe(true);
    expect(grandSweetWineApplies({ drinkNames: ["烧刀子"], snackTasteTags: ["甜"] })).toBe(false);
    expect(grandSweetWineApplies({ drinkNames: ["青稞酒"], snackTasteTags: ["麻辣"] })).toBe(false);
    // 判级实证：小吃 70+三线 90，无加成均 85 tier2 边界下；加成后小吃 80，均 87.5 仍 tier2——
    // 用边界案例：三线 85 小吃 67.5 不可（非整数），改测 exact: 四线皆 81 → 均 81 tier1；小吃 +10 → 均 83.5 tier1；
    // 真边界：三线 87 小吃 71 → 均 (87*3+71)/4=83 tier1；+10 → (261+81)/4=85.5 tier2 跨界
    const lines = { 主菜: 87, 汤: 87, 小吃: 71, 酒水: 87 };
    expect(pinTierForGrand(lines)).toBe(1);
    expect(pinTierForGrand(lines, { riceWineSweetBonus: 10 })).toBe(2); // 配甜真加分跨界
    const v = yuweiGrandVerdict(lines, { drinkNames: ["米酒"], snackTasteTags: ["甜"] });
    expect(v.tier).toBe(2);
    expect(v.bonusApplied).toBe(10);
  });
  it("银簪 tier 只升不降：高 tier 后低分不降级", () => {
    const vt0 = { 世界: { 灶艺: {} } };
    const after3 = awardYuweiStars(vt0, { tier: 3, avg: 96, day: 1 });
    expect(after3.tier).toBe(3);
    const afterLow = awardYuweiStars({ 世界: { 灶艺: { 余味星: after3 } } }, { tier: 1, avg: 76, day: 2 });
    expect(afterLow.tier).toBe(3); // 只升不降
    expect(readYuweiStars({ 世界: { 灶艺: { 余味星: afterLow } } }).pinned.length).toBe(2);
  });
  it("yuweiGrandStarChanges 落账进灶艺.余味星，幂等字段齐全", () => {
    const st = { time: 0, varTree: { 世界: {} } };
    const lines = { 主菜: 90, 汤: 88, 小吃: 86, 酒水: 92 };
    const res = yuweiGrandStarChanges(st, lines, {});
    expect(res).toBeTruthy();
    const vt = res.changes.varTree(st.varTree);
    const stars = readYuweiStars({ 世界: vt.世界 });
    expect(stars.tier).toBe(2); // 均 89 → tier2
    // 四线不齐零状态
    expect(yuweiGrandStarChanges(st, { 主菜: 99 }, {})).toBeNull();
  });
});
