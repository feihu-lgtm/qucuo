import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { CATALOG } from "./catalog.js";
import { ADVENTURER_POOL } from "../adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../adventurers/adventurersIP.js";
import { FORM_BY_ID, ITEM_FORMS, ITEM_FORM_ASSIGN, guessFormFromName, itemFormOf, tierBandOf } from "./itemForms.js";

describe("物品形制", () => {
  it("形制 id 不重复，大类与档位数合法", () => {
    expect(new Set(ITEM_FORMS.map((f) => f.id)).size).toBe(ITEM_FORMS.length);
    for (const f of ITEM_FORMS) {
      expect(["weapon", "armor", "accessory", "misc", "food", "ingredient", "recipe"], f.id).toContain(f.cat);
      expect([0, 1, 2, 3, 6], f.id).toContain(f.size);
    }
  });

  it("catalog 全部条目与 OC 的 stealables 都有合法形制标注", () => {
    const names = [
      ...CATALOG.map((e) => e.name),
      ...[...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY].flatMap((oc) => [
        ...(oc.stealables?.equipment || []), ...(oc.stealables?.sundries || []),
      ].map((e) => e.name)),
    ];
    const missing = names.filter((n) => !FORM_BY_ID[ITEM_FORM_ASSIGN[n]]);
    expect(missing, "跑 node scripts/art/labelItemForms.mjs，分不出的在 scripts/art/itemFormOverrides.json 补").toEqual([]);
  });

  it("标注表与脚本输出一致（改了规则或覆盖表要重跑脚本）", () => {
    expect(() => execFileSync("node", ["scripts/art/labelItemForms.mjs", "--check"], { stdio: "pipe" })).not.toThrow();
  });

  it("取形制：实例字段优先，其次标注表，最后只看名字保守猜测", () => {
    expect(itemFormOf({ name: "雪山当归", form: "misc.pill" })).toBe("misc.pill");
    expect(itemFormOf({ name: "雪山当归", form: "不存在的形制" })).toBe("misc.herb");
    expect(itemFormOf("梅朵的马鞭")).toBe("accessory.horse_gear");
    expect(itemFormOf({ name: "寒鸦断水刀", category: "weapon" })).toBe("weapon.saber");
    expect(itemFormOf({ name: "秋水", category: "weapon" })).toBeNull();
  });

  it("名字猜测只认名字、跨大类先行规则压过大类", () => {
    expect(guessFormFromName("冥斧随身符", "weapon")).toBe("accessory.charm");
    expect(guessFormFromName("青稞烧刀子", "weapon")).toBe("misc.wine");
    expect(guessFormFromName("老猎户的不知名物件", "misc")).toBeNull();
    expect(guessFormFromName("某某配方", "misc")).toBe("recipe");
  });

  it("品阶映射到凡精珍三档", () => {
    expect(["白", "绿", "蓝", "紫", "橙", "红"].map(tierBandOf)).toEqual(["凡", "凡", "精", "精", "珍", "珍"]);
    expect(tierBandOf(undefined)).toBe("凡");
  });
});
