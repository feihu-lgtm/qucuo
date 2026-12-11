// COOK-1 锅具谱验收：每口锅至少一条「真能拿到手」的通路有单测——按产地上架、地上捡（全图一次）、
// 铁铺定制、灶房自带（地宫首领必掉的测试在地宫插件里：src/plugins/dungeon/data/cookwareDrops.test.js）；人情赠礼归 COOK-6，不算在这里。
import { describe, expect, it } from "vitest";
import { COOKWARE, COOKWARE_BY_ID, cookwareFoundFlag } from "./cooking.js";
import { cookwareFoundFlags, cookwareFoundRule } from "./cookwareFound.js";
import { cookwareShopKind, cookwareStockAt, npcDailyStock } from "../npc/npcShop.js";
import { GROUND_ITEMS_INNER } from "../map/groundItems.js";
import { innerGroundItemsRule } from "../map/rules.js";
import { getInnerRoomNames } from "../map/innerMap.js";
import { ROAD_EVENTS } from "../../data/roadEvents/index.js";
import { parseRewardCode } from "../livingWorld/roadEvents.js";
import { commissionCookware, cookwareCommissionOptions, COOKWARE_MATERIAL } from "../../../features/crafting/logic.js";

const smith = { id: "t_smith", name: "测试铁匠", title: "铁匠", levelCap: 2 };
const peddler = { id: "t_peddler", name: "测试货郎", title: "货郎", levelCap: 2 };

describe("通路一：铁铺、货郎按产地上架", () => {
  it("身份分铺型：铁匠是铁铺，货郎掌柜是杂货", () => {
    expect(cookwareShopKind(smith)).toBe("铁铺");
    expect(cookwareShopKind(peddler)).toBe("杂货");
    expect(cookwareShopKind({ name: "路人" })).toBeNull();
  });

  it("每口登记了 sellAt 的锅，都在对应据点对应铺型的今日货里", () => {
    for (const pot of COOKWARE.filter((c) => c.sellAt)) {
      for (const at of pot.sellAt) {
        const npc = at.shop === "铁铺" ? smith : peddler;
        const stock = npcDailyStock(npc, { district: at.district, day: 3 });
        expect(stock.map((s) => s.name), `${pot.name}@${at.district}`).toContain(pot.name);
      }
    }
  });

  it("产地锁死：雅江货郎卖蒸笼，鱼定村货郎不卖", () => {
    expect(cookwareStockAt("雅江", "杂货").map((c) => c.id)).toContain("zhenglong");
    expect(cookwareStockAt("鱼定村", "杂货").map((c) => c.id)).not.toContain("zhenglong");
  });
});

describe("通路二：地上捡，全图只掉一次", () => {
  const groundPots = COOKWARE.filter((c) => c.ground);

  it("登记的房间真实存在，且已并进地上物表", () => {
    for (const pot of groundPots) {
      const [district, inner] = pot.ground.split("·");
      expect(getInnerRoomNames(district), pot.ground).toContain(inner);
      expect(GROUND_ITEMS_INNER[pot.ground].some((s) => s.name === pot.name && s.onceFlag === cookwareFoundFlag(pot.id))).toBe(true);
    }
  });

  it("进房即刷出（有门槛的先集够锅）；立了已得旗就不再刷", () => {
    const enough = COOKWARE.slice(0, 12).map((c) => cookwareFoundFlag(c.id)).filter((f) => !groundPots.some((p) => cookwareFoundFlag(p.id) === f));
    for (const pot of groundPots) {
      const [district, inner] = pot.ground.split("·");
      const state = { inv: [], flags: pot.groundGate ? enough : [], innerRoomName: inner, room: { name: district, items: [] } };
      const res = innerGroundItemsRule.run(state);
      expect(res.changes.room(state.room).items.map((i) => i.name)).toContain(pot.name);
      const after = innerGroundItemsRule.run({ ...state, flags: [...state.flags, cookwareFoundFlag(pot.id)] });
      const names = after ? after.changes.room(state.room).items.map((i) => i.name) : [];
      expect(names).not.toContain(pot.name);
    }
  });

  it("红品金银错鼎要先集够九口锅才在地上现身", () => {
    const pot = COOKWARE_BY_ID.jinyincuoding;
    expect(pot.groundGate).toBe(9);
    const [district, inner] = pot.ground.split("·");
    const base = { inv: [], innerRoomName: inner, room: { name: district, items: [] } };
    const few = COOKWARE.slice(1, 9).map((c) => cookwareFoundFlag(c.id));
    const many = COOKWARE.slice(1, 10).map((c) => cookwareFoundFlag(c.id));
    const namesOf = (res) => (res ? res.changes.room(base.room).items.map((i) => i.name) : []);
    expect(namesOf(innerGroundItemsRule.run({ ...base, flags: few }))).not.toContain(pot.name);
    expect(namesOf(innerGroundItemsRule.run({ ...base, flags: many }))).toContain(pot.name);
  });

  it("锅一进背包就立已得旗；灶房自带的旧铁锅不立", () => {
    expect(cookwareFoundFlags([{ name: "贡措海鱼釜" }, { name: "溪边旧铁锅" }], [])).toEqual([cookwareFoundFlag("yufu")]);
    const res = cookwareFoundRule.run({ inv: [{ name: "玉泉寨石板" }], flags: ["x"] });
    expect(res.changes.flags).toEqual(["x", cookwareFoundFlag("shiban")]);
    expect(cookwareFoundRule.run({ inv: [{ name: "玉泉寨石板" }], flags: [cookwareFoundFlag("shiban")] })).toBeNull();
  });
});

describe("通路五：路遇掉锅", () => {
  // 只取锅具谱掉锅事件：named 食材/奇珍的路遇（KITCHEN-3 探秘）不在此闸——按名录中确为炊具的条目过滤
  const cookwareNames = new Set(COOKWARE.map((c) => c.name));
  const potEvents = ROAD_EVENTS.filter((e) =>
    [e.win, e.alt].join("|").split("|").some((c) => c.startsWith("named:") && cookwareNames.has(c.slice(6))));

  it("铜吊壶、馕坑、蒸笼、腌菜坛各有一件只遇一次的路遇；锅到手后不再出", () => {
    const got = new Set();
    for (const e of potEvents) {
      expect(e.once, e.id).toBe(true);
      const names = [e.win, e.alt].join("|").split("|").filter((c) => c.startsWith("named:")).map((c) => c.slice(6));
      for (const n of names) got.add(n);
      const pot = COOKWARE.find((c) => names.includes(c.name));
      const flag = cookwareFoundFlag(pot.id);
      expect(JSON.stringify(e.when)).toContain(flag);
    }
    expect([...got].sort()).toEqual(["焚风渡馕坑", "竹编蒸笼（三层）", "铜吊壶", "黑风寨腌菜坛"].sort());
  });

  it("named 码落成带物名、名录数值与标签的入袋事实", () => {
    const fact = parseRewardCode("named:铜吊壶");
    expect(fact).toMatchObject({ op: "GRANT_ITEM", itemName: "铜吊壶", category: "misc", quality: "绿" });
    expect(fact.warrant).toBeUndefined();
    expect(fact.tags).toContain("炊具");
    expect(() => parseRewardCode("named:不存在的锅")).toThrow();
  });
});

describe("通路四：铁铺拿熟铁料定制", () => {
  const base = { room: { name: "鱼定村" }, char: { money: 500 }, inv: [{ name: COOKWARE_MATERIAL }] };

  it("鱼定村能打熟铁炒锅，天都镇能打平底煎铛", () => {
    expect(cookwareCommissionOptions("鱼定村").map((o) => o.id)).toEqual(["chaoguo"]);
    expect(cookwareCommissionOptions("天都镇").map((o) => o.id)).toEqual(["jiancheng"]);
    expect(cookwareCommissionOptions("雅江")).toEqual([]);
  });

  it("扣一块熟铁料与工钱，当场交货", () => {
    const opt = cookwareCommissionOptions("鱼定村")[0];
    const res = commissionCookware(base, "chaoguo");
    expect(res.changes.char.money).toBe(500 - opt.cost);
    expect(res.changes.inv.map((i) => i.name)).toEqual(["孟记熟铁炒锅"]);
  });

  it("没料、没钱、走错铺子都不交货", () => {
    expect(commissionCookware({ ...base, inv: [] }, "chaoguo").changes).toBeUndefined();
    expect(commissionCookware({ ...base, char: { money: 0 } }, "chaoguo").changes).toBeUndefined();
    expect(commissionCookware({ ...base, room: { name: "雅江" } }, "chaoguo").changes).toBeUndefined();
  });
});

describe("验收：每口锅至少一条可落地的获取通路", () => {
  it("灶房自带 / 上架 / 地上捡 / 地宫 / 定制 / 路遇 至少占一条", () => {
    for (const pot of COOKWARE) {
      const viaRoad = ROAD_EVENTS.some((e) => [e.win, e.alt].join("|").split("|").includes(`named:${pot.name}`));
      const paths = [pot.default, pot.sellAt?.length, pot.ground, pot.dungeon, pot.commission, pot.questReward, viaRoad].filter(Boolean);
      expect(paths.length, pot.name).toBeGreaterThan(0);
    }
    expect(COOKWARE_BY_ID.jiutieguo.default).toBe(true);
  });
});
