// 兵器专图入库：9 件老红品神兵与装备 + 十八铁匠铺 108 把六阶兵器，逐项登记 ITEM_NAME_ART、
// 键名与名录物品名逐字一致、文件存在且为 414×414 webp、零孤儿
import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { ITEM_NAME_ART } from "./artManifest.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import smithyWeapons from "../../../content/item/smithy-2.js";

const OLD9 = ["霜天月", "地藏", "不动明王杵", "虎啸", "涅槃引", "官铸镇仓槊", "官铸镇边重铠", "犀牛皮重甲", "御赐銮铃"];
const W108 = Object.values(CATALOG_INDEX).filter((e) => e.artRoute).map((e) => e.name);
const ALL = [...OLD9, ...W108];

describe("117 件兵器神兵专图", () => {
  it("名单恰为 9 件老红品 + 108 把铁匠铺兵器（含 smithy-2 全部新兵器）", () => {
    expect(W108).toHaveLength(108);
    for (const n of Object.keys(smithyWeapons.item)) expect(W108, n).toContain(n);
    expect(new Set(ALL).size).toBe(117);
    for (const n of OLD9) expect(CATALOG_INDEX[n]?.quality, n).toBe("红");
  });

  it("逐项登记、键名与名录物品名逐字一致、文件存在且为 414×414 webp", async () => {
    for (const n of ALL) {
      expect(CATALOG_INDEX[n], `名录无此物：${n}`).toBeTruthy();
      expect(ITEM_NAME_ART[n], `未登记：${n}`).toBe(n);
      const file = `public/art/item/${n}.webp`;
      expect(existsSync(file), file).toBe(true);
      const meta = await sharp(file).metadata();
      expect([meta.format, meta.width, meta.height], n).toEqual(["webp", 414, 414]);
    }
  }, 60000);

  it("本批登记零孤儿：映射表里与这 117 件同组的键都对应名录真实物品，且文件名与键一一对应", () => {
    const batch = Object.entries(ITEM_NAME_ART).filter(([k]) => ALL.includes(k));
    expect(batch).toHaveLength(117);
    for (const [k, file] of batch) expect(file, k).toBe(k);
  });
});
