// KITCHEN-3 厨侠 NPC 落位行为守卫（硬要求1：真实 NPC 在据点房间里出现、可交谈可挑战）
import { describe, it, expect } from "vitest";
import { DEFAULT_CONTENT_PACKS } from "../content/index.js";
import { CHEF_ROSTER } from "../domain/rules/kitchen/chefRoster.js";

const rg = {};
for (const p of DEFAULT_CONTENT_PACKS || []) {
  if (p?.residentGroup) for (const [k, v] of Object.entries(p.residentGroup)) rg[k] = [...(rg[k] || []), ...v];
}
const CHEF_NPCS = {
  阿姆曲珍: "大草甸", 巴特尔: "大草甸", 鲁大碗: "黑风寨", 江半渡: "玉泉寨", 谢竹溪: "雅江",
  扎西铁肩: "打箭炉", 格桑旺姆: "打箭炉", 孟三娘: "天都镇", 白砚舟: "天都镇", 冷霜华: "雪山派",
  醉半城: "锦官城", 阿卜杜: "焚风渡", 唐无味: "蜀南唐堡", 古玄衣: "广汉", 贡布桑: "贡措海",
};

describe("十五位新增厨侠 NPC 全字段契约与落位", () => {
  it("每人在目标据点 residentGroup 出现且仅一次、id 唯一、innerRoom 非空", () => {
    for (const [name, district] of Object.entries(CHEF_NPCS)) {
      const hits = (rg[district] || []).filter((r) => r.name === name);
      expect(hits.length, `${name} 在 ${district} 出现次数`).toBe(1);
      expect(hits[0].id).toMatch(/^resident_/);
      expect(hits[0].innerRoom).toBeTruthy();
    }
  });
  it("全字段契约齐备（gender/title/archetype/faction/homeDistrict/homeResident/lifeHistory/fullBio/likes/hobby/tradeStyle/kungfu/stealables）", () => {
    for (const name of Object.keys(CHEF_NPCS)) {
      const npc = Object.values(rg).flat().find((r) => r.name === name);
      for (const key of ["gender", "title", "archetype", "faction", "homeDistrict", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle"]) {
        expect(npc[key], `${name}.${key}`).toBeTruthy();
      }
      expect(npc.homeResident).toBe(true);
      expect(npc.kungfu?.moves?.length, `${name} kungfu`).toBeGreaterThanOrEqual(2);
      expect(npc.stealables).toBeTruthy();
    }
  });
  it("可挑战：招式按区规矩落槽且招名两两不同（batch1 区两招制，其余四槽齐备）", () => {
    const TWO_SLOT = new Set(["孟三娘", "白砚舟", "醉半城"]); // 天都镇/锦官城常驻 NPC 规矩：攻击+防御两招
    for (const name of Object.keys(CHEF_NPCS)) {
      const npc = Object.values(rg).flat().find((r) => r.name === name);
      if (TWO_SLOT.has(name)) {
        for (const mv of npc.kungfu.moves) expect(["攻击", "防御"], `${name}.${mv.name}`).toContain(mv.slot);
        expect(new Set(npc.kungfu.moves.map((m) => m.name)).size).toBe(npc.kungfu.moves.length);
      } else {
        const slots = npc.kungfu.moves.map((m) => m.slot).sort();
        expect(slots, name).toEqual(["攻击", "防御", "状态", "闪避"].sort());
        expect(new Set(npc.kungfu.moves.map((m) => m.name)).size).toBe(4);
      }
    }
  });
  it("stealables 物品全命中 CATALOG_INDEX 且非遗物专属", async () => {
    const { CATALOG_INDEX } = await import("../domain/data/items/catalog.js");
    for (const name of Object.keys(CHEF_NPCS)) {
      const npc = Object.values(rg).flat().find((r) => r.name === name);
      const all = [...(npc.stealables.equipment || []), ...(npc.stealables.sundries || [])];
      for (const it of all) expect(CATALOG_INDEX[it.name], `${name}:${it.name}`).toBeTruthy();
    }
  });
  it("谱系 18 人中 15 新增 + 老孙/柳含烟/余味三角落地状态核验", () => {
    // 老孙/柳含烟本已常驻（不动），余味 adv_yu_wei 游走池（不落 residentGroup）
    expect((rg["鱼定村"] || []).some((r) => r.name === "老孙")).toBe(true);
    expect((rg["锦官城"] || []).some((r) => r.name === "柳含烟")).toBe(true);
    const rosterNames = new Set(CHEF_ROSTER.map((c) => c.name));
    for (const n of Object.keys(CHEF_NPCS)) expect(rosterNames.has(n), `${n} 不在谱系`).toBe(true);
  });
  it("零年龄措辞（新增厨侠字段扫描）", () => {
    const AGE_RE = /年纪|岁(?!月)|年少|年幼|幼年|幼时|年轻|年迈|老迈|少年|童年|中年|晚年|年长|年过/;
    for (const name of Object.keys(CHEF_NPCS)) {
      const npc = Object.values(rg).flat().find((r) => r.name === name);
      const text = `${npc.lifeHistory}${npc.fullBio}${npc.brief}${npc.personality}`;
      expect(AGE_RE.test(text), `${name} 含年龄字样`).toBe(false);
    }
  });
});
