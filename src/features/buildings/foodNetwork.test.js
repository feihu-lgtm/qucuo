// COOK-9a features：收徒/带徒/盘店/收锅/收账探闸与落账 + 跨日结算世界规则（零 AI、按日幂等、银两不为负、物品守恒）。
import { describe, expect, it } from "vitest";
import {
  probeRecruit, settleRecruit, probeTrain, settleTrain, probeOpenShop, settleOpenShop,
  settleReclaimPot, probeReclaimPot, probeCollect, settleCollect, settleFoodNetwork, foodNetworkRule,
} from "./foodNetwork.js";
import { readFoodNetwork, SHOP_SITE_BY_KEY, APPRENTICE_CAP } from "../../domain/rules/kitchen/foodNetwork.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";

const DAY = 24;
const LAOSUN = { id: "resident_laosun", name: "老孙" };
const grad = (npcId, name) => ({ npcId, name, 厨艺: 70, 掌柜: 60, 胆气: 30, trainedDay: null, copied: [] });
const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const base = (extra = {}) => ({
  time: 10 * DAY + 8,
  room: { name: "鱼定村", npcs: [LAOSUN] },
  innerRoomName: "老孙饭馆",
  char: { name: "主角", money: 300, special: {} },
  inv: [{ name: "熊山陶炖罐" }, { name: "熊山陶炖罐" }, { name: "黑风寨腌菜坛" }],
  flags: [],
  varTree: { 角色: { 老孙: { 好感度: 40 } }, 世界: { 食业: { apprentices: { resident_laosun: grad("resident_laosun", "老孙") }, shops: {} } } },
  ...extra,
});
const openPayload = { managerId: "resident_laosun", pots: ["熊山陶炖罐", "黑风寨腌菜坛"], dishes: ["牦牛骨汤", "冷锅鱼", "烤乳扇"] };
const opened = () => apply(base(), settleOpenShop(base(), openPayload));

describe("COOK-9a 收徒", () => {
  const fresh = (favor = 40, npcs = [LAOSUN]) => base({
    room: { name: "鱼定村", npcs }, varTree: { 角色: { 老孙: { 好感度: favor } }, 世界: {} },
  });
  it("真实名册人物、同房、好感≥40 才收；耗 1 时辰，三维按种子写进 ai:false 账", () => {
    const s = fresh();
    const next = apply(s, settleRecruit(s, LAOSUN.id));
    expect(next.time).toBe(s.time + 1);
    expect(readFoodNetwork(next.varTree).apprentices[LAOSUN.id]).toMatchObject({ npcId: LAOSUN.id, name: "老孙" });
    expect(next.char).toEqual(s.char);
    expect(isProtectedMvuPath("世界.食业.apprentices.resident_laosun.厨艺")).toBe(true);
    expect(isProtectedMvuPath("世界.食业.shops.yuding.till")).toBe(true);
  });
  it("好感 39 / 不在场 / 名册无此人 / 已满 6 名 全拒，零状态", () => {
    expect(probeRecruit(fresh(39), LAOSUN.id).pass).toBe(false);
    expect(probeRecruit(fresh(40, []), LAOSUN.id).pass).toBe(false);
    expect(probeRecruit(fresh(), "npc_not_real").pass).toBe(false);
    const full = fresh();
    full.varTree.世界.食业 = { apprentices: Object.fromEntries(Array.from({ length: APPRENTICE_CAP }, (_, i) => [`x${i}`, grad(`x${i}`, `x${i}`)])), shops: {} };
    expect(probeRecruit(full, LAOSUN.id).pass).toBe(false);
    expect(settleRecruit(full, LAOSUN.id).changes).toEqual({});
  });
  it("同据点异内房（老孙在老孙饭馆、主角在铁匠铺）拒收，零状态", () => {
    const s = fresh(80, [LAOSUN]);
    s.innerRoomName = "铁匠铺";
    expect(probeRecruit(s, LAOSUN.id).pass).toBe(false);
    expect(settleRecruit(s, LAOSUN.id).changes).toEqual({});
  });
  it("已入队同伴 / 生死簿已死或垂死之人不收，零状态", () => {
    const comp = { ...fresh(80), companionState: { imported_老孙: { unlocked: true, data: { name: "老孙" } } } };
    expect(probeRecruit(comp, LAOSUN.id).pass).toBe(false);
    expect(settleRecruit(comp, LAOSUN.id).changes).toEqual({});
    for (const status of ["dead", "dying"]) {
      const s = fresh(80);
      s.varTree.世界 = { 生死: { 老孙: { status } } };
      expect(probeRecruit(s, LAOSUN.id).pass).toBe(false);
      expect(settleRecruit(s, LAOSUN.id).changes).toEqual({});
    }
    const back = fresh(80);
    back.varTree.世界 = { 生死: { 老孙: { status: "dead", fakeDead: true, returnedAt: 5 } } };
    expect(probeRecruit(back, LAOSUN.id).pass).toBe(true);
  });
});

describe("COOK-9a 带徒", () => {
  const learner = (extra = {}) => base({
    varTree: { 角色: {}, 世界: { 食业: { apprentices: { [LAOSUN.id]: { ...grad(LAOSUN.id, "老孙"), 厨艺: 58, 掌柜: 49 } }, shops: {} },
      灶艺: { dishes: [{ seq: 1, district: "鱼定村", time: 10 * DAY + 2 }], privateRecipes: [{ name: "雪夜豆花", techniqueId: "蒸", fingerprint: "蒸|-|豆腐" }] } } },
    ...extra,
  });
  it("观摩须主角今日亲手出过菜；每徒每日一次", () => {
    const s = learner();
    const next = apply(s, settleTrain(s, LAOSUN.id, "观摩"));
    expect(readFoodNetwork(next.varTree).apprentices[LAOSUN.id]).toMatchObject({ 厨艺: 61, 掌柜: 50 });
    expect(probeTrain(next, LAOSUN.id, "观摩").pass).toBe(false);
    expect(probeTrain(learner({ time: 11 * DAY }), LAOSUN.id, "观摩").pass).toBe(false);
  });
  it("同据点异内房带徒拒，零状态", () => {
    const s = learner({ innerRoomName: "铁匠铺" });
    expect(probeTrain(s, LAOSUN.id, "观摩").pass).toBe(false);
    expect(settleTrain(s, LAOSUN.id, "观摩").changes).toEqual({});
    expect(settleTrain(s, LAOSUN.id, "抄本", "雪夜豆花").changes).toEqual({});
  });
  it("抄本只读私房谱：谱里没有的菜拒；同菜不重复抄", () => {
    const s = learner();
    expect(probeTrain(s, LAOSUN.id, "抄本", "不存在").pass).toBe(false);
    const next = apply(s, settleTrain(s, LAOSUN.id, "抄本", "雪夜豆花"));
    expect(next.varTree.世界.灶艺).toEqual(s.varTree.世界.灶艺);
    expect(probeTrain({ ...next, time: next.time + DAY }, LAOSUN.id, "抄本", "雪夜豆花").pass).toBe(false);
  });
});

describe("COOK-9a 盘店", () => {
  it("本金真扣、闲置锅真从背包移出；银两不足拒零状态", () => {
    const s = base();
    const next = opened();
    expect(next.char.money).toBe(0);
    expect(next.inv.map((i) => i.name)).toEqual(["熊山陶炖罐"]);
    const shop = readFoodNetwork(next.varTree).shops.yuding;
    expect(shop.pots.map((i) => i.name)).toEqual(["熊山陶炖罐", "黑风寨腌菜坛"]);
    expect(shop.lastSettledDay).toBe(10);
    const poor = base({ char: { ...s.char, money: SHOP_SITE_BY_KEY.yuding.capital - 1 } });
    expect(settleOpenShop(poor, openPayload).changes).toEqual({});
  });
  it("掌柜须出师徒弟；锅 1–2 口且是包里真锅，默认旧铁锅不外借；主打 3 道不同且须菜谱/私房谱", () => {
    const s = base();
    const unGrad = base({ varTree: { 角色: {}, 世界: { 食业: { apprentices: { [LAOSUN.id]: { ...grad(LAOSUN.id, "老孙"), 厨艺: 59 } }, shops: {} } } } });
    expect(probeOpenShop(unGrad, openPayload).pass).toBe(false);
    expect(probeOpenShop(s, { ...openPayload, pots: [] }).pass).toBe(false);
    expect(probeOpenShop(s, { ...openPayload, pots: ["熊山陶炖罐", "熊山陶炖罐", "黑风寨腌菜坛"] }).pass).toBe(false);
    expect(probeOpenShop(s, { ...openPayload, pots: ["溪边旧铁锅"] }).pass).toBe(false);
    expect(probeOpenShop({ ...s, inv: [] }, openPayload).pass).toBe(false);
    expect(probeOpenShop(s, { ...openPayload, dishes: ["牦牛骨汤", "牦牛骨汤", "冷锅鱼"] }).pass).toBe(false);
    expect(probeOpenShop(s, { ...openPayload, dishes: ["牦牛骨汤", "冷锅鱼", "胡编的菜"] }).pass).toBe(false);
  });
  it("不在真实饭馆房间、已有分号、满 4 家、香客斋堂上荤菜 全拒", () => {
    expect(probeOpenShop(base({ innerRoomName: "歇马居" }), openPayload).pass).toBe(false);
    expect(probeOpenShop(opened(), openPayload).pass).toBe(false);
    const four = base();
    four.varTree.世界.食业.shops = Object.fromEntries(["jinguan", "tiandu", "dajianlu", "yajiang"].map((k) => [k, { siteKey: k, managerId: `m${k}` }]));
    expect(probeOpenShop(four, openPayload).pass).toBe(false);
    const lama = base({ room: { name: "喇嘛庙", npcs: [] }, innerRoomName: "素斋", char: { name: "主角", money: 999, special: {} } });
    expect(probeOpenShop(lama, openPayload).pass).toBe(false);
    expect(probeOpenShop(lama, { ...openPayload, dishes: ["烤乳扇", "烧饵块", "香煎石屏豆腐"] }).pass).toBe(true);
  });
});

describe("COOK-9a 收锅守恒", () => {
  it("收回真回背包，背包+分号件数守恒；至少留一口", () => {
    const s = opened();
    const count = (st) => st.inv.length + readFoodNetwork(st.varTree).shops.yuding.pots.length;
    const next = apply(s, settleReclaimPot(s, "黑风寨腌菜坛"));
    expect(next.inv.map((i) => i.name)).toEqual(["熊山陶炖罐", "黑风寨腌菜坛"]);
    expect(count(next)).toBe(count(s));
    expect(count(next)).toBe(base().inv.length);
    expect(probeReclaimPot(next, "熊山陶炖罐").pass).toBe(false);
    expect(probeReclaimPot(next, "黑风寨腌菜坛").pass).toBe(false);
  });
});

describe("COOK-9a 收账", () => {
  const withTill = (till, extra = {}) => {
    const s = opened();
    s.varTree.世界.食业.shops.yuding = { ...s.varTree.世界.食业.shops.yuding, till };
    return { ...s, ...extra };
  };
  it("本人在该分号才入 char.money，同日只收一次", () => {
    const s = withTill(50);
    const next = apply(s, settleCollect(s));
    expect(next.char.money).toBe(s.char.money + 50);
    expect(readFoodNetwork(next.varTree).shops.yuding).toMatchObject({ till: 0, lastCollectDay: 10 });
    const refill = { ...next, varTree: { ...next.varTree, 世界: { ...next.varTree.世界, 食业: { ...readFoodNetwork(next.varTree), shops: { yuding: { ...readFoodNetwork(next.varTree).shops.yuding, till: 30 } } } } } };
    expect(probeCollect(refill).pass).toBe(false);
    expect(probeCollect({ ...refill, time: refill.time + DAY }).pass).toBe(true);
  });
  it("不在分号房间 / 账房为空 拒，零状态", () => {
    expect(settleCollect(withTill(50, { innerRoomName: "歇马居" })).changes).toEqual({});
    expect(settleCollect(withTill(0)).changes).toEqual({});
  });
});

describe("COOK-9a 跨日结算世界规则", () => {
  it("只写食业账、不碰银两；同日重跑零变化", () => {
    const s = { ...opened(), time: 16 * DAY + 3 };
    const out = settleFoodNetwork(s);
    expect(Object.keys(out.changes)).toEqual(["varTree"]);
    const next = apply(s, out);
    const shop = readFoodNetwork(next.varTree).shops.yuding;
    expect(shop.lastSettledDay).toBe(15);
    expect(shop.till).toBeGreaterThan(0);
    expect(foodNetworkRule.run(next)).toBeNull();
    expect(next.char).toEqual(s.char);
  });
  it("断供：所在势力交恶，当日只扣租，账房不负、欠租累积并在 3 日后求援", () => {
    const s = { ...opened(), time: 14 * DAY };
    s.varTree.世界.势力声誉 = { 鱼定村: -60 };
    const shop = readFoodNetwork(apply(s, settleFoodNetwork(s)).varTree).shops.yuding;
    expect(shop).toMatchObject({ till: 0, arrears: 3 * SHOP_SITE_BY_KEY.yuding.rent, arrearsDays: 3, needsHelp: true });
  });
  it("旧档无食业账：规则不落账", () => {
    expect(settleFoodNetwork(base({ varTree: {} }))).toBeNull();
  });
});
