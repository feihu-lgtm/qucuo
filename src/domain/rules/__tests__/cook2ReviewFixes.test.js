// #844 Review 六条回归锁：锅具售点覆盖 / 熟食不入袋 / 混龄分格 / 重开不重发 / 具名名录价 / 服食判定
import { describe, it, expect } from "vitest";
import { COOKWARE, cookwareFoundFlag } from "../economy/cooking.js";
import { pouchZoneOf, pouchView } from "../economy/pouch.js";
import * as npcShopMod from "../npc/npcShop.js";
import { applyMapBattleResult, ensureDungeonWorld, startMapRun } from "../dungeon/mapRun.js";
import { materializeFacts } from "../effects/materializeFacts.js";
import { parseRewardCode } from "../livingWorld/roadEvents.js";
import { consumableOfItem } from "../../data/items/catalogOps.js";

const cookwareShopKind = npcShopMod.cookwareShopKind;

async function loadResidents() {
  const residents = {};
  for (const file of ["打箭炉", "雪山派", "鱼定村", "黑风寨", "玉泉寨", "雅江", "后山平台", "锦官城", "天都镇", "焚风渡", "大草甸", "广汉", "丹霞城", "喇嘛庙", "鱼定土司", "蜀南唐堡"]) {
    try {
      const mod = await import(`../../../content/residentGroup/${file}.js`);
      residents[file] = mod.default?.residentGroup?.[file] || [];
    } catch { residents[file] = []; }
  }
  return residents;
}

describe("Review-F1 每口 sellAt 登记的锅都有真实据点 NPC 能卖", () => {
  it("遍历锅具谱逐条校验", async () => {
    const residents = await loadResidents();
    const failures = [];
    for (const pot of COOKWARE) {
      for (const s of pot.sellAt || []) {
        const sellers = (residents[s.district] || []).filter((n) => cookwareShopKind(n) === s.shop);
        if (!sellers.length) failures.push(`${pot.name} @ ${s.district}/${s.shop} 无卖家`);
      }
    }
    expect(failures).toEqual([]);
  });
  it("郭三被认作铁铺", async () => {
    const residents = await loadResidents();
    const guo = (residents["打箭炉"] || []).find((n) => n.name === "炉城铁匠郭三");
    expect(guo && cookwareShopKind(guo)).toBe("铁铺");
  });
  it("沈既白被认作杂货", async () => {
    const residents = await loadResidents();
    const shen = (residents["雪山派"] || []).find((n) => n.name?.includes("沈"));
    expect(shen && cookwareShopKind(shen)).toBe("杂货");
  });
  it("樊枯/簪娘仍为铁铺、赫连铸不误判（铸字正则回归锁）", async () => {
    const residents = await loadResidents();
    const fk = (residents["广汉"] || []).find((n) => n.name === "樊枯");
    const zn = (residents["锦官城"] || []).find((n) => n.name === "簪娘");
    const he = (residents["天都镇"] || []).find((n) => n.name === "赫连铸");
    expect(fk && cookwareShopKind(fk)).toBe("铁铺");
    expect(zn && cookwareShopKind(zn)).toBe("铁铺");
    expect(he ? cookwareShopKind(he) : null).not.toBe("铁铺");
  });
});

describe("Review-F2 服食判定用统一解析器", () => {
  it("熊山松茸（开局箱物件无内联 effect）可食", () => {
    expect(consumableOfItem({ name: "熊山松茸", category: "misc" })).toBeTruthy();
  });
});

describe("Review-F3 熟食不入食材袋", () => {
  it("青稞饼（食品+主食）被食材袋拒收", () => {
    expect(pouchZoneOf({ name: "青稞饼", category: "misc", tags: ["食品", "主食"], consumable: { hpRestore: 0.08 } })).toBeNull();
  });
  it("生料与具名食材照收", () => {
    expect(pouchZoneOf({ name: "熊山松茸", category: "misc", tags: ["食材", "菜"] })).toBe("菜");
  });
  it("名录里同带食品+食材双标的可直食生料全数进袋（蜂蜜回归锁）", async () => {
    const { CATALOG_INDEX } = await import("../../data/items/catalog.js");
    const dual = Object.values(CATALOG_INDEX).filter((e) => e.tags?.includes("食品") && e.tags?.includes("食材"));
    expect(dual.length).toBeGreaterThan(0); // 名录确有此类（大草甸野蜂蜜等），防空遍历假绿
    const rejects = dual.filter((e) => pouchZoneOf({ name: e.name, category: e.category || "misc", tags: [...e.tags] }) == null).map((e) => e.name);
    expect(rejects).toEqual([]);
    expect(pouchZoneOf({ name: "大草甸野蜂蜜", category: "misc", tags: ["食品", "食材"] })).not.toBeNull();
  });
});

describe("Review-F4 混龄份数分格不共用倒计时", () => {
  const fish = (born) => ({ name: "狼曲冷水鱼", category: "misc", quality: "白", tags: ["食材", "鱼"], bornDay: born });
  it("同品不同龄两格分叠（两种入袋顺序）", () => {
    for (const inv of [[fish(1), fish(4)], [fish(4), fish(1)]]) {
      const view = pouchView(inv, 5);
      const cells = view.cells.filter((c) => c.name === "狼曲冷水鱼");
      expect(cells.length).toBe(2);
      expect(new Set(cells.map((c) => c.freshness.daysLeft)).size).toBe(2);
    }
  });
});

describe("Review-F5 地宫重开首领唯一锅不重发", () => {
  const pot = COOKWARE.find((c) => c.ground || c.dungeon) || COOKWARE[0];
  const makeRun = (flags) => {
    const w = ensureDungeonWorld("白塔地宫", null, { time: 0 });
    const rs = startMapRun("白塔地宫", w.seed, { world: w, char: { hp: [100, 100], money: 50 }, flags });
    return {
      ...rs,
      status: "combat",
      current: w.map.exitRooms[1],
      activeBattle: { npc: { id: "e2", name: "撬锁摸经贼" }, roomName: w.map.exitRooms[1], reward: {} },
    };
  };
  it("发现旗已立则 guaranteedLoot 不再入账", () => {
    const next = applyMapBattleResult(makeRun([cookwareFoundFlag(pot.id)]), { outcome: "win", loot: { guaranteedLoot: [pot.name] }, playerHp: [88, 100] });
    const names = (next.loot?.items || []).map((i) => (typeof i === "string" ? i : i?.name));
    expect(names.includes(pot.name)).toBe(false);
  });
  it("无旗首杀照发", () => {
    const next = applyMapBattleResult(makeRun([]), { outcome: "win", loot: { guaranteedLoot: [pot.name] }, playerHp: [88, 100] });
    const names = (next.loot?.items || []).map((i) => (typeof i === "string" ? i : i?.name));
    expect(names.includes(pot.name)).toBe(true);
  });
});

describe("Review-F6 具名名录物带价落地", () => {
  it("named 奖励码解析、materializeFacts 落地 sellPrice>0", () => {
    const pot = COOKWARE[0];
    const fact = parseRewardCode(`named:${pot.name}`, { luck: "中", rng: () => 0.5 });
    expect(fact.op).toBe("GRANT_ITEM");
    const state = { inv: [], logs: [], silver: 0 };
    const out = materializeFacts(state, [{ ...fact, id: "t1", turn: 1 }], {});
    const landed = (out.changes?.inv || out.inv || []).find((x) => x && x.name === pot.name);
    expect(landed).toBeTruthy();
    expect(landed.sellPrice).toBeGreaterThan(0);
  });
});
