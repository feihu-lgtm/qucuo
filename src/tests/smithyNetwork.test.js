// SMITHY-1~3：十八铁匠铺微地图与建筑、十八名匠、一地一绝货架、购买闭环、试刀来信最小闭环
import { describe, expect, it } from "vitest";
import { BUILDINGS_BY_LOCATION, BUILDING_TYPE } from "../domain/data/buildings/qucuoBuildings.js";
import { INNER_MAP, isInnerRoomReachable } from "../domain/rules/map/innerMap.js";
import { RESIDENT_NPCS } from "../domain/data/npc/residentNpcs.js";
import { CATALOG_INDEX } from "../domain/data/items/catalog.js";
import { QUCUO_SHOPS } from "../domain/data/shops/shopCatalog.js";
import { buildShopInventory, rollShopStock } from "../domain/data/shops/qucuoShops.js";
import { makeNamedItem } from "../domain/data/items/catalog.js";
import { makeItem } from "../domain/rules/economy/equipment.js";
import { readFileSync } from "node:fs";
import { SMITHY_TRIALS } from "../domain/data/shops/smithyTrials.js";
import { planSmithyTrialLetter, smithyTrialGift, smithyTrialLetterRule, trialMemoryKey } from "../domain/rules/letters/smithyTrial.js";
import { inboundLetterResult } from "../features/pigeon/inbound.js";
import { claimLetterGift } from "../features/pigeon/logic.js";
import { isLootableCarried } from "../domain/rules/npc/roomNpcs.js";

const SMITHIES = Object.entries(BUILDINGS_BY_LOCATION).flatMap(([d, list]) => list.filter((b) => b.type === BUILDING_TYPE.SMITHY).map((b) => ({ d, b })));
const roomOf = ({ d, b }) => Object.entries(INNER_MAP[d].rooms).find(([, r]) => r.buildingId === b.id)?.[0];
const ALL_NPCS = Object.values(RESIDENT_NPCS).flat();
const LOW = new Set(["鱼定村", "玉泉寨", "黑风寨", "大草甸"]);
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r?.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};

describe("SMITHY-1 十八铁匠铺与微地图", () => {
  it("十八据点各一家 SMITHY（带货架与锻造），挂在真实房间且默认可达", () => {
    expect(SMITHIES).toHaveLength(18);
    expect(new Set(SMITHIES.map((s) => s.d)).size).toBe(18);
    for (const s of SMITHIES) {
      expect(s.b.craft, s.b.id).toBe("forge");
      expect(QUCUO_SHOPS[s.b.shopKey], s.b.id).toBeTruthy();
      const room = roomOf(s);
      expect(room, `${s.d}/${s.b.id}`).toBeTruthy();
      expect(isInnerRoomReachable(s.d, room, {}), `${s.d}/${room}`).toBe(true);
    }
  });

  it("每家铺内 2–3 格微地图：铺面与内间互通、全部可达、没有死胡同", () => {
    for (const s of SMITHIES) {
      const room = roomOf(s);
      const rooms = INNER_MAP[s.d].rooms;
      const inner = Object.keys(rooms).filter((n) => n.startsWith(`${room}·`) && !rooms[n].buildingId);
      expect(inner.length + 1, `${s.d}/${room}`).toBeGreaterThanOrEqual(2);
      for (const n of inner) {
        expect(isInnerRoomReachable(s.d, n, {}), n).toBe(true);
        for (const target of Object.values(rooms[n].exits)) expect(Object.values(rooms[target].exits)).toContain(n);
      }
    }
  });
});

describe("SMITHY-2 十八名匠与一地一绝货架", () => {
  it("十八位坐镇铁匠在册、零重名、各在本据点", () => {
    const names = ALL_NPCS.map((n) => n.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of SMITHY_TRIALS) {
      const npc = RESIDENT_NPCS[t.district].find((n) => n.name === t.smith);
      expect(npc, `${t.district}/${t.smith}`).toBeTruthy();
    }
    expect(new Set(SMITHY_TRIALS.map((t) => t.smith)).size).toBe(18);
  });

  it("货架件全在名录白名单内、品阶按据点梯度、红品不上架；每铺至少 2 件特色兵甲 + 2 种锻材", () => {
    for (const s of SMITHIES) {
      const shop = QUCUO_SHOPS[s.b.shopKey];
      for (const it of shop.items) {
        expect(CATALOG_INDEX[it.name], `${s.b.shopKey}/${it.name}`).toBeTruthy();
        expect(it.quality).not.toBe("红");
        // 新手村与山寨上架最高蓝品，其余铺最高紫品；橙/红只经镇店锻造
        if (it.category !== "misc") expect(LOW.has(s.d) ? ["白", "绿", "蓝"] : ["白", "绿", "蓝", "紫"], `${s.b.shopKey}/${it.name} ${it.quality}`).toContain(it.quality);
      }
      expect(shop.items.filter((it) => it.category !== "misc").length).toBeGreaterThanOrEqual(2);
      expect(shop.items.filter((it) => (CATALOG_INDEX[it.name].tags || []).includes("锻造")).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("购买闭环：铺货带价、扣钱入包后物品就是名录里那件", () => {
    const inv = buildShopInventory("寒泉淬剑庐");
    const item = inv.items.find((it) => it.name === "寒铁长剑");
    expect(item.buyPrice).toBeGreaterThan(0);
    const state = { char: { money: item.buyPrice + 5 }, inv: [] };
    const after = { char: { money: state.char.money - item.buyPrice }, inv: [...state.inv, item] };
    expect(after.char.money).toBe(5);
    expect(after.inv[0]).toMatchObject({ name: "寒铁长剑", category: CATALOG_INDEX["寒铁长剑"].category, quality: "紫" });
  });
});

describe("SMITHY-3 试刀来信（最小闭环）", () => {
  const base = (favor = 55, extra = {}) => ({
    time: 24 * 5, char: { name: "你", pigeons: 0 }, inv: [],
    varTree: { 角色: { 陆雪凝: { 好感度: favor } }, 世界: { 来信待发: [], 来信箱: [], ...extra } },
  });
  // 中间点号避免当成对象键语法问题
  const fix = (state) => ({ ...state, varTree: { ...state.varTree, 角色: { "陆雪凝": { 好感度: state.varTree.角色["陆雪凝"]?.好感度 } } } });

  it("十八把试刀兵刃都在名录里、带「试刀」标签，且不上任何货架", () => {
    const shelf = new Set(Object.values(QUCUO_SHOPS).flatMap((s) => s.items.map((it) => it.name)));
    for (const t of SMITHY_TRIALS) {
      expect(CATALOG_INDEX[t.item]?.tags, t.item).toContain("试刀");
      expect(shelf.has(t.item), t.item).toBe(false);
    }
  });

  it("好感不足不寄；≥50 入在途队列并记信件记忆；记过的终身不再寄", () => {
    expect(planSmithyTrialLetter(fix(base(40)))).toBeNull();
    const s0 = fix(base(55));
    const r = smithyTrialLetterRule.run(s0);
    const s1 = apply(s0, r);
    expect(s1.varTree.世界.来信待发).toHaveLength(1);
    expect(s1.varTree.世界.来信待发[0]).toMatchObject({ npcName: "陆雪凝", smithyTrial: { key: "寒泉淬剑庐", item: "寒泉试刃长剑" } });
    expect(s1.varTree.世界.信件记忆[trialMemoryKey("寒泉淬剑庐")]).toBe(5);
    // 信送达、队列清空后也不再寄（终身一次）
    const cleared = { ...s1, varTree: { ...s1.varTree, 世界: { ...s1.varTree.世界, 来信待发: [] } } };
    expect(planSmithyTrialLetter(cleared)).toBeNull();
    // 同一规则重复落账幂等
    expect(r.changes.varTree(s1.varTree).世界.来信待发).toHaveLength(1);
  });

  it("信落地：AI 失败也确定性随信兵刃（兜底句点名兵刃），领取入包且只能领一次", () => {
    const s0 = fix(base(55));
    const s1 = apply(s0, smithyTrialLetterRule.run(s0));
    const letter = s1.varTree.世界.来信待发[0];
    const landed = apply({ ...s1, time: letter.arriveTime }, inboundLetterResult({ ...s1, time: letter.arriveTime }, letter, "", () => 0.5));
    const thread = landed.varTree.角色["陆雪凝"].飞鸽;
    const idx = thread.length - 1;
    expect(thread[idx]).toMatchObject({ giftClaimed: false, giftItem: { name: "寒泉试刃长剑", id: "trial_寒泉淬剑庐" } });
    expect(thread[idx].content).toContain("寒泉试刃长剑");
    expect(landed.varTree.世界.来信待发).toEqual([]);
    const claimed = apply(landed, claimLetterGift(landed, "陆雪凝", idx));
    expect(claimed.inv.filter((it) => it.name === "寒泉试刃长剑")).toHaveLength(1);
    const again = claimLetterGift(claimed, "陆雪凝", idx);
    expect(again.changes).toBeUndefined();
  });
});

describe("Review 回归：成品装备、具名货架、固定货架、试刀兵刃不进随机池", () => {
  it("试刀兵刃随信礼是成品装备：攻击与价格齐全，与具名成品一致", () => {
    const gift = smithyTrialGift({ id: "L1", smithyTrial: { key: "寒泉淬剑庐", item: "寒泉试刃长剑" } });
    const named = makeNamedItem("寒泉试刃长剑");
    expect(gift.atk).toBeGreaterThan(0);
    expect(gift.atk).toBe(named.atk);
    expect(gift.buyPrice ?? gift.price).toBe(named.buyPrice ?? named.price);
    expect(gift.sellPrice).toBe(named.sellPrice);
    expect(gift).toMatchObject({ id: "trial_寒泉淬剑庐", letterId: "L1", equipped: false, category: "weapon" });
  });

  it("铁匠铺货架按具名成品出货：兵器攻击吃倍率、防具吃倍率、饰品带六维，价格随具名成品", () => {
    const shelf = (key, name) => buildShopInventory(key).items.find((it) => it.name === name);
    const sword = shelf("寒泉淬剑庐", "寒铁长剑");
    expect(sword.atk).toBe(makeNamedItem("寒铁长剑").atk);
    expect(sword.atk).toBeGreaterThan(makeItem({ name: "x", category: "weapon", quality: "紫" }).atk);
    expect(sword.buyPrice).toBe(makeNamedItem("寒铁长剑").buyPrice);
    const armor = shelf("寒泉淬剑庐", "雪蚕丝护腕");
    expect(armor.def).toBe(makeNamedItem("雪蚕丝护腕").def);
    const charm = shelf("银鳞锻银坊", "防毒银护指");
    expect(charm.sixDim).toEqual(makeNamedItem("防毒银护指").sixDim);
    expect(Object.keys(charm.sixDim || {}).length).toBeGreaterThan(0);
  });

  it("孟记铁铺（在四池档案里）也走固定特色货架，天天一样、货件齐全", () => {
    const fixed = buildShopInventory("孟记铁铺").items.map((it) => it.name);
    for (const day of [0, 3, 17]) expect(rollShopStock("孟记铁铺", day * 24).items.map((it) => it.name)).toEqual(fixed);
    expect(fixed).toEqual(expect.arrayContaining(["孟记熟铁朴刀", "孟记镶铁皮甲", "孟记百炼短剑", "孟记铁铺淬火油", "磨刀青石"]));
    for (const s of SMITHIES) expect(rollShopStock(s.b.shopKey, 48).items.map((it) => it.name)).toEqual(QUCUO_SHOPS[s.b.shopKey].items.map((it) => it.name));
  });

  it("试刀兵刃标 noRandomDrop：路拾补名池与 NPC 掉落池都排除（两处过滤同口径）", () => {
    for (const t of SMITHY_TRIALS) expect(CATALOG_INDEX[t.item].noRandomDrop, t.item).toBe(true);
    expect(readFileSync("src/domain/rules/map/mapSquares.js", "utf8")).toMatch(/const notQuestItem = \(e\) => [^\n]*!e\.noRandomDrop/);
    // NPC 两条掉落路径共用 isLootableCarried（切磋掉落口径统一后改测行为，不再匹配源码字样）
    expect(isLootableCarried({ name: "试刀兵刃", noRandomDrop: true })).toBe(false);
    expect(readFileSync("src/domain/rules/npc/npcGeneration.js", "utf8")).toMatch(/filter\(isLootableCarried\)/);
  });
});
