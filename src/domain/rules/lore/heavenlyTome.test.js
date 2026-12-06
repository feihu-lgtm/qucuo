// L1-a 行为级回归：唯一归属不变量（含读档 round-trip）、转手规则、全图卷册恒 3、三锁行为级
import { describe, expect, it } from "vitest";
import {
  INITIAL_HOLDERS, SCROLL_IDS, SCROLL_ITEM_NAMES, TOME_CAUSES,
  tomeLedgerOf, transferScroll, validateTomeInvariant,
} from "./heavenlyTome.js";

const ledger0 = () => tomeLedgerOf({ 世界: {} });
const vt = (ledger) => ({ 世界: { 天烹录: ledger } });
const scrollItem = (scrollId) => ({ name: SCROLL_ITEM_NAMES[scrollId], scrollId });
const asPlayer = { holderKind: "player", holderId: "player" };

describe("账本初始化与读档兼容", () => {
  it("新档/旧档无账本时按初始归属补种不炸档", () => {
    const l = tomeLedgerOf({ 世界: {} });
    expect(l.shu.holderId).toBe(INITIAL_HOLDERS.shu.holderId);
    expect(tomeLedgerOf({})).toBeTruthy();
    expect(tomeLedgerOf(null)).toBeTruthy();
  });
  it("残卷账本合并补种：已有归属不丢、缺卷补齐（Review 回归）", () => {
    const partial = { 世界: { 天烹录: { shu: { holderKind: "player", holderId: "player" } } } };
    const l = tomeLedgerOf(partial);
    expect(l.shu.holderKind).toBe("player"); // 已有归属保留
    expect(l.zang.holderId).toBe(INITIAL_HOLDERS.zang.holderId); // 缺卷补齐
  });
  it("读档 round-trip 逐字节一致、不变量通过", () => {
    const l = ledger0();
    const restored = JSON.parse(JSON.stringify({ 世界: { 天烹录: l } }));
    expect(tomeLedgerOf(restored)).toEqual(l);
    expect(validateTomeInvariant(restored, [])).toEqual([]);
  });
  it("初始归属三卷在名册可解析为真实 NPC", async () => {
    const { resolveNpcById } = await import("../npc/resolveNpcById.js");
    for (const s of SCROLL_IDS) expect(resolveNpcById(INITIAL_HOLDERS[s].holderId), s).toBeTruthy();
  });
});

describe("transferScroll 转手规则", () => {
  it("四件真实转手全通", () => {
    for (const cause of ["换物", "击败", "赠与", "偷窃"]) {
      const r = transferScroll(ledger0(), "shu", { to: asPlayer, cause, from: INITIAL_HOLDERS.shu });
      expect(r?.transferred, cause).toBe(true);
      expect(r.ledger.shu.holderKind).toBe("player");
    }
  });
  it("借阅抄录账本 no-op 不转手（归属不变）", () => {
    const r = transferScroll(ledger0(), "shu", { to: asPlayer, cause: "借阅抄录", from: INITIAL_HOLDERS.shu });
    expect(r?.transferred).toBe(false);
    expect(r.ledger.shu.holderId).toBe(INITIAL_HOLDERS.shu.holderId); // 归属不变
  });
  it("非法 cause/未知卷拒写", () => {
    expect(transferScroll(ledger0(), "shu", { to: asPlayer, cause: "AI赠予", from: INITIAL_HOLDERS.shu })).toBeNull();
    expect(transferScroll(ledger0(), "qi", { to: asPlayer, cause: "击败", from: INITIAL_HOLDERS.shu })).toBeNull();
    expect(transferScroll(ledger0(), "shu", { to: asPlayer, cause: "借阅归还", from: INITIAL_HOLDERS.shu })).toBeNull();
  });
  it("from 必填且须账实相符——缺省/错主全拒写（隔空夺卷反例锁）", () => {
    expect(transferScroll(ledger0(), "shu", { to: asPlayer, cause: "击败" })).toBeNull(); // from 缺省
    expect(transferScroll(ledger0(), "shu", { to: asPlayer, cause: "击败", from: { holderKind: "npc", holderId: "resident_fake" } })).toBeNull();
    expect(transferScroll(ledger0(), "shu", { to: asPlayer, cause: "赠与", from: asPlayer })).toBeNull(); // 玩家根本不持有
  });
  it("to 与当前持有者相同拒写；to 非真实 NPC 拒写", () => {
    expect(transferScroll(ledger0(), "shu", { to: INITIAL_HOLDERS.shu, cause: "赠与", from: INITIAL_HOLDERS.shu })).toBeNull();
    expect(transferScroll(ledger0(), "shu", { to: { holderKind: "npc", holderId: "resident_nonexist" }, cause: "击败", from: INITIAL_HOLDERS.shu })).toBeNull();
    // 真实 NPC 可收
    const r = transferScroll(ledger0(), "shu", { to: { holderKind: "npc", holderId: "resident_wupopo" }, cause: "赠与", from: INITIAL_HOLDERS.shu });
    expect(r?.transferred).toBe(true);
  });
  it("转手后账实一致；账有包无/包有账无均被抓", () => {
    const r = transferScroll(ledger0(), "zang", { to: asPlayer, cause: "击败", from: INITIAL_HOLDERS.zang });
    expect(validateTomeInvariant(vt(r.ledger), [scrollItem("zang")])).toEqual([]);
    expect(validateTomeInvariant(vt(r.ledger), []).length).toBeGreaterThan(0);
    expect(validateTomeInvariant(vt(ledger0()), [scrollItem("shu")]).length).toBeGreaterThan(0);
  });
});

describe("不变量硬锁", () => {
  it("抄录重复实物即违规（全图恒 3）", () => {
    const dup = [scrollItem("shu"), scrollItem("shu")];
    expect(validateTomeInvariant(vt(ledger0()), dup).some((v) => v.includes("重复"))).toBe(true);
  });
  it("缺卷/未知键/非法类型全被抓", () => {
    expect(validateTomeInvariant(vt({ shu: { holderKind: "npc", holderId: "x" } }), []).length).toBeGreaterThan(0);
    const bad2 = { ...ledger0(), shu: { holderKind: "ghost", holderId: "x" } };
    expect(validateTomeInvariant(vt(bad2), []).some((v) => v.includes("非法"))).toBe(true);
  });
});

describe("世界规则补种接线", () => {
  it("缺失/残缺账本均补种，完整账本 null 零覆写", async () => {
    const { tomeLedgerRule } = await import("./heavenlyTome.js");
    const r = tomeLedgerRule.run({ varTree: { 世界: {} } });
    expect(r).toBeTruthy();
    const next = r.changes.varTree({ 世界: {} });
    expect(next.世界.天烹录.shu.holderId).toBe(INITIAL_HOLDERS.shu.holderId);
    // 残缺也补（Review 回归：读档残卷不再丢主）
    const r2 = tomeLedgerRule.run({ varTree: { 世界: { 天烹录: { shu: { holderKind: "player", holderId: "player" } } } } });
    expect(r2).toBeTruthy();
    expect(tomeLedgerRule.run({ varTree: next })).toBeNull();
    expect(tomeLedgerRule.run({ varTree: { 世界: { 天烹录: ledger0() } } })).toBeNull();
  });
});

describe("三锁行为级：实跑生产生成路径三卷永不出现", () => {
  it("名录结构：scrollId 物恰 3 件且带三锁、不入 CATALOG 公共池", async () => {
    const { allContent, getContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    const all = allContent("item").filter((it) => it.scrollId);
    expect(all.length).toBe(3);
    for (const it of all) {
      expect(it.noRandomDrop).toBe(true);
      expect(it.noShop).toBe(true);
      expect(it.noGift).toBe(true);
    }
    const { CATALOG } = await import("../../data/items/catalog.js");
    expect(CATALOG.filter((e) => e.scrollId).length).toBe(0); // 公共池结构性不含
  });
  it("商店货架全据点扫描：实体跑 rollShopStock/buildShopInventory 多种子永不出卷", async () => {
    const { QUCUO_SHOPS, rollShopStock, buildShopInventory } = await import("../../data/shops/qucuoShops.js");
    const names = Object.values(SCROLL_ITEM_NAMES);
    let scanned = 0;
    for (const key of Object.keys(QUCUO_SHOPS)) {
      const collectNames = (v, acc) => {
        if (typeof v === "string") acc.push(v);
        else if (Array.isArray(v)) v.forEach((e) => collectNames(e, acc));
        else if (v && typeof v === "object") {
          if (typeof v.name === "string") acc.push(v.name);
          for (const val of Object.values(v)) collectNames(val, acc);
        }
      };
      for (const day of [0, 3, 17, 42]) {
        const got = [];
        collectNames(rollShopStock(key, day), got);
        for (const nm of got) { expect(names.includes(nm)).toBe(false); scanned += 1; }
      }
      const got2 = [];
      collectNames(buildShopInventory(key), got2);
      for (const nm of got2) { expect(names.includes(nm)).toBe(false); scanned += 1; }
    }
    expect(scanned).toBeGreaterThan(50); // 确认真扫到了货架
  });
  it("战斗掉落：NPC 未随身带卷时多 seed 掉落永不含卷", async () => {
    const { rollBattleLoot } = await import("../npc/npcGeneration.js");
    const { setSeed } = await import("../../../utils/rng.js");
    const names = Object.values(SCROLL_ITEM_NAMES);
    for (let seed = 1; seed <= 20; seed++) {
      setSeed(seed);
      const loot = rollBattleLoot({ id: "n1", name: "过客", carriedItems: [{ name: "青稞酒" }, { name: "金疮药" }] });
      const flat = [loot?.droppedItem, ...(loot?.guaranteedLoot || [])].filter(Boolean);
      expect(flat.some((it) => names.includes(it?.name))).toBe(false);
    }
  });
});
