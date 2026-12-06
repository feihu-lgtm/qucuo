// COOK-2 食材袋验收：食材自动归袋；旧存档不迁移也能读；新鲜度按游戏日衰减；40 份容量与扩容。
import { describe, expect, it } from "vitest";
import {
  POUCH_ZONES, freshnessOf, isPouchItem, pouchCapacity, pouchFreshnessRule, pouchView, pouchZoneOf, shelfDaysOf,
} from "./pouch.js";
import { POUCH_ZONE_BY_NAME } from "../../data/items/ingredients.js";
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { ITEM_DISTRIBUTION } from "../../data/items/distribution.js";
import { npcDailyStock } from "../npc/npcShop.js";

const item = (name) => makeNamedItem(name) || { name };

describe("移植的食材调料", () => {
  it("65 条（西蜀 66 条去掉归锅具谱的蒸馏器）全进名录，分区都在七区内", () => {
    const names = Object.keys(POUCH_ZONE_BY_NAME);
    expect(names).toHaveLength(65);
    for (const n of names) {
      expect(CATALOG_INDEX[n], n).toBeTruthy();
      expect(POUCH_ZONES).toContain(POUCH_ZONE_BY_NAME[n]);
    }
  });
  it("新登记的 58 条都进了分布表，调料上粮食铺与香料铺", () => {
    const fresh = Object.keys(POUCH_ZONE_BY_NAME).filter((n) => !["熊山花椒", "贡措海盐", "熊山松茸", "狼曲冷水鱼", "雪山雪鸡肉", "牦牛奶酪", "熊猫笋"].includes(n));
    expect(fresh).toHaveLength(58);
    for (const n of fresh) {
      expect(ITEM_DISTRIBUTION[n], n).toBeTruthy();
      if (POUCH_ZONE_BY_NAME[n] === "调料") expect(ITEM_DISTRIBUTION[n].shopTypes).toContain("香料");
    }
  });
});

describe("自动归袋", () => {
  it("食材、调料、曲、基底、★ 奇珍进袋；鱼从肉里分出", () => {
    expect(pouchZoneOf(item("牦牛腱子肉"))).toBe("肉");
    expect(pouchZoneOf(item("青衣江团鱼"))).toBe("鱼");
    expect(pouchZoneOf(item("锦官豆瓣酱"))).toBe("调料");
    expect(pouchZoneOf(item("大曲"))).toBe("基底与曲");
    expect(pouchZoneOf({ name: "狼王冻霜脊肉★", tags: ["肉"] })).toBe("肉");
    expect(pouchZoneOf({ name: "古怪的东西★" })).toBe("其他");
  });
  it("成品、酒、药、遗物与兵刃留在普通包袱", () => {
    expect(isPouchItem({ name: "陈皮", tags: ["食材", "遗物"] })).toBe(false);
    expect(isPouchItem({ name: "百花酿", tags: ["食品", "酒", "好感"] })).toBe(false);
    expect(isPouchItem({ name: "青锋剑", category: "weapon" })).toBe(false);
    expect(isPouchItem("一串钥匙")).toBe(false);
  });
  it("旧存档的老物件（无分区标签、无 bornDay、甚至是字符串）照读不崩", () => {
    expect(pouchZoneOf("熊山花椒")).toBe("调料");
    const v = pouchView(["熊山花椒", { name: "牦牛腱子肉" }, "青锋剑"], 10);
    expect(v.used).toBe(2);
    expect(v.restIndices).toEqual([2]);
    expect(v.cells.find((c) => c.name === "牦牛腱子肉").freshness.state).toBe("新鲜");
  });
});

describe("容量与扩容", () => {
  it("随身 40 份，背篓 +20、马帮驮袋 +40", () => {
    expect(pouchCapacity([])).toBe(40);
    expect(pouchCapacity([{ name: "背篓" }])).toBe(60);
    expect(pouchCapacity([{ name: "背篓" }, { name: "马帮驮袋" }])).toBe(100);
  });
  it("满了新料留在包袱并计数提示；背篓自己不占袋", () => {
    const inv = Array.from({ length: 43 }, () => ({ name: "雅江嫩豆腐", tags: ["食材", "菜"] }));
    const v = pouchView(inv, 0);
    expect(v.used).toBe(40);
    expect(v.overflow).toBe(3);
    expect(v.restIndices).toEqual([40, 41, 42]);
    expect(isPouchItem({ name: "背篓", tags: ["行囊", "扩容"] })).toBe(false);
  });
  it("同名同品阶同新鲜度叠一格；快坏的排最前", () => {
    const inv = [
      { name: "雅江菜籽油", tags: ["调味品", "调料"], quality: "白" },
      { name: "雅江菜籽油", tags: ["调味品", "调料"], quality: "白" },
      { name: "青衣江团鱼", tags: ["食材", "鱼"], quality: "绿", bornDay: 0 },
    ];
    const v = pouchView(inv, 1);
    expect(v.cells[0].name).toBe("青衣江团鱼");
    expect(v.cells.find((c) => c.name === "雅江菜籽油").count).toBe(2);
    expect(v.spoilingCount).toBe(1);
  });
  it("背篓只在鱼定村货郎那里上架", () => {
    const peddler = { id: "p", name: "测试货郎", title: "货郎", levelCap: 2 };
    expect(npcDailyStock(peddler, { district: "鱼定村", day: 1 }).map((s) => s.name)).toContain("背篓");
    expect(npcDailyStock(peddler, { district: "雅江", day: 1 }).map((s) => s.name)).not.toContain("背篓");
  });
});

describe("新鲜度按游戏日衰减", () => {
  it("肉 3 天、鱼 2 天、鲜菜 4 天变不新鲜，再过同样天数馊了", () => {
    const cases = [["牦牛腱子肉", 3], ["青衣江团鱼", 2], ["雅江嫩豆腐", 4]];
    for (const [name, shelf] of cases) {
      const it = { ...item(name), bornDay: 10 };
      expect(shelfDaysOf(it)).toBe(shelf);
      expect(freshnessOf(it, 10 + shelf - 1)).toEqual({ state: "新鲜", daysLeft: 1 });
      expect(freshnessOf(it, 10 + shelf).state).toBe("不新鲜");
      expect(freshnessOf(it, 10 + shelf * 2 - 1).state).toBe("不新鲜");
      expect(freshnessOf(it, 10 + shelf * 2).state).toBe("馊了");
    }
  });
  it("调料、干货、曲、基底、腌卤过的不坏", () => {
    for (const n of ["熊山花椒", "锦官城干笋", "宣威火腿", "大曲", "蜀南大米"]) expect(freshnessOf({ ...item(n), bornDay: 0 }, 999).state).toBe("不坏");
    expect(freshnessOf({ name: "腌牦牛肉", tags: ["食材", "肉", "腌卤"], bornDay: 0 }, 999).state).toBe("不坏");
  });
  it("会坏的料首见即盖 bornDay（旧档不迁移），已有戳的不动", () => {
    const state = { time: 24 * 7 + 3, inv: [{ name: "牦牛腱子肉" }, { name: "熊山花椒" }, { name: "青衣江团鱼", bornDay: 2 }] };
    const res = pouchFreshnessRule.run(state);
    const next = res.changes.inv(state.inv);
    expect(next[0].bornDay).toBe(7);
    expect(next[1].bornDay).toBeUndefined();
    expect(next[2].bornDay).toBe(2);
    expect(pouchFreshnessRule.run({ ...state, inv: next })).toBeNull();
  });
});
