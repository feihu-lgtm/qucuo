import { describe, it, expect } from "vitest";
import { buildItemFactLines, buildItemMenuFacts } from "./itemInspectFact.js";
import { makeNamedItem } from "../../data/items/catalog.js";

describe("itemInspectFact — 查看物品先给确定性字段", () => {
  it("武器实例输出品阶/类别/攻击/耐久/市价、六维加成、特效与铭文", () => {
    const weapon = {
      name: "霜牙",
      category: "weapon",
      quality: "紫",
      atk: 46,
      durability: 35,
      buyPrice: 200,
      sellPrice: 100,
      equipped: true,
      sixDim: { 身法: 2, 气运: 1 },
      effect: { forceFirst: true, ignoreDefenseRatio: 0.3 },
      inscription: "雪落寒江刃不折",
    };
    const lines = buildItemFactLines(weapon.name, weapon);
    expect(lines[0]).toContain("【干将莫邪·六档之四·武器】");
    expect(lines[0]).toContain("攻击 +46");
    expect(lines[0]).toContain("耐久 35");
    expect(lines[0]).toContain("已披挂");
    expect(lines[0]).toContain("市价 买200两/卖100两");
    expect(lines.some((l) => l.startsWith("六维加成：") && l.includes("身法+2") && l.includes("气运+1"))).toBe(true);
    expect(lines.some((l) => l.startsWith("特效：") && l.includes("必先手") && l.includes("破防"))).toBe(true);
    expect(lines.some((l) => l === "铭文：雪落寒江刃不折")).toBe(true);
  });

  it("护甲与消耗品输出防御力与服用效果", () => {
    const armor = {
      name: "玄铁软甲",
      category: "armor",
      quality: "蓝",
      def: 22,
      durability: 30,
      effect: { immuneControl: true },
    };
    const armorLines = buildItemFactLines(armor.name, armor);
    expect(armorLines[0]).toContain("【纫兰为佩·六档之三·护甲】");
    expect(armorLines[0]).toContain("防御 +22");
    expect(armorLines.some((l) => l.startsWith("特效：") && l.includes("免控"))).toBe(true);

    const pill = {
      name: "雪莲丹",
      category: "medicine",
      quality: "蓝",
      consumable: { hpRestore: 0.35, energyRestore: 3, sixDimTemp: { 体魄: 2 }, buffDuration: 24 },
    };
    const pillLines = buildItemFactLines(pill.name, pill);
    expect(pillLines[0]).toContain("【上药为君·六档之三·丹药】");
    expect(pillLines.some((l) => l.startsWith("服用效果：") && l.includes("回血 35%") && l.includes("战斗回气 +3") && l.includes("临时体魄+2（24时辰）"))).toBe(true);
  });

  it("纯字符串具名物品也能从百物录补全确定字段", () => {
    const real = makeNamedItem("雪山松纹剑");
    expect(real).toBeTruthy();
    const lines = buildItemFactLines("雪山松纹剑", null);
    expect(lines[0]).toContain("武器");
    expect(lines[0]).toContain(`攻击 +${real.atk}`);
  });

  it("noCatalog 盾新铸物不会误吃同名图鉴词条", () => {
    const forged = {
      name: "雪山松纹剑",
      category: "weapon",
      quality: "白",
      atk: 7,
      noCatalog: true,
    };
    const lines = buildItemFactLines(forged.name, forged);
    expect(lines[0]).toContain("【铅刀一割·六档之一·武器】");
    expect(lines[0]).toContain("攻击 +7");
    expect(lines.some((l) => l.startsWith("特效："))).toBe(false);
  });

  it("ItemActionMenu 简明字段行覆盖攻防、特效与服用效果", () => {
    const rows = buildItemMenuFacts({
      name: "寒鸦刃",
      category: "weapon",
      quality: "紫",
      atk: 40,
      durability: 25,
      sellPrice: 90,
      effect: { ignoreDefense: true },
      sixDim: { 身法: 1 },
    });
    expect(rows[0]).toContain("攻击 +40");
    expect(rows[0]).toContain("卖价 90两");
    expect(rows[1]).toContain("无视防御");
    expect(rows[1]).toContain("身法+1");
  });
});
