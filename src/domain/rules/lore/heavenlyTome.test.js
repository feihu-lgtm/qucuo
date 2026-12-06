// L1-a 行为级回归：唯一归属不变量（含读档 round-trip）、非法 cause 拒写、
// 全图卷册恒 3、卷册不入掉落/商店/礼物池
import { describe, expect, it } from "vitest";
import {
  INITIAL_HOLDERS, SCROLL_IDS, SCROLL_ITEM_NAMES, TOME_CAUSES,
  tomeLedgerOf, transferScroll, validateTomeInvariant,
} from "./heavenlyTome.js";

const ledger0 = () => tomeLedgerOf({ 世界: {} });
const vt = (ledger) => ({ 世界: { 天烹录: ledger } });
const scrollItem = (scrollId) => ({ name: SCROLL_ITEM_NAMES[scrollId], scrollId });

describe("账本初始化与读档兼容", () => {
  it("新档/旧档无账本时按初始归属补种不炸档", () => {
    const l = tomeLedgerOf({ 世界: {} });
    expect(l.shu.holderId).toBe(INITIAL_HOLDERS.shu.holderId);
    expect(l.zang.holderKind).toBe("npc");
    expect(tomeLedgerOf({})).toBeTruthy();
    expect(tomeLedgerOf(null)).toBeTruthy();
  });
  it("读档 round-trip：序列化再读回账本逐字节一致、不变量通过", () => {
    const l = ledger0();
    const restored = JSON.parse(JSON.stringify({ 世界: { 天烹录: l } }));
    expect(tomeLedgerOf(restored)).toEqual(l);
    expect(validateTomeInvariant(restored, [])).toEqual([]);
  });
  it("初始归属三卷齐全且都是真实 NPC id 形态", () => {
    for (const s of SCROLL_IDS) {
      expect(INITIAL_HOLDERS[s].holderId).toMatch(/^resident_/);
    }
  });
});

describe("transferScroll 转手规则", () => {
  it("合法 cause 五件套全通，归属易主", () => {
    for (const cause of TOME_CAUSES) {
      const next = transferScroll(ledger0(), "shu", { to: { holderKind: "player", holderId: "player" }, cause, from: INITIAL_HOLDERS.shu });
      expect(next).not.toBeNull();
      expect(next.shu.holderKind).toBe("player");
    }
  });
  it("非法 cause/未知卷/空手转账拒写", () => {
    expect(transferScroll(ledger0(), "shu", { to: { holderKind: "player", holderId: "player" }, cause: "AI赠予" })).toBeNull();
    expect(transferScroll(ledger0(), "qi", { to: { holderKind: "player", holderId: "player" }, cause: "击败" })).toBeNull();
    expect(transferScroll(ledger0(), "shu", { to: { holderKind: "player", holderId: "player" }, cause: "击败", from: { holderKind: "npc", holderId: "resident_fake" } })).toBeNull();
    expect(transferScroll(ledger0(), "shu", { to: { holderKind: "spirit", holderId: "x" }, cause: "赠与" })).toBeNull();
  });
  it("转手后不变量：玩家持卷=背包实物一致", () => {
    const next = transferScroll(ledger0(), "zang", { to: { holderKind: "player", holderId: "player" }, cause: "击败", from: INITIAL_HOLDERS.zang });
    expect(validateTomeInvariant(vt(next), [scrollItem("zang")])).toEqual([]);
    // 账本记玩家但背包无实物→违规
    expect(validateTomeInvariant(vt(next), []).length).toBeGreaterThan(0);
    // 背包有实物但账本非玩家→违规
    expect(validateTomeInvariant(vt(ledger0()), [scrollItem("shu")]).length).toBeGreaterThan(0);
  });
});

describe("不变量硬锁", () => {
  it("全图卷册实物恒 3：借阅抄录不产生第二件（重复实物即违规）", () => {
    const next = transferScroll(ledger0(), "shu", { to: { holderKind: "player", holderId: "player" }, cause: "赠与", from: INITIAL_HOLDERS.shu });
    const dup = [scrollItem("shu"), scrollItem("shu")]; // 抄录若复制出第二件
    expect(validateTomeInvariant(vt(next), dup).some((v) => v.includes("重复"))).toBe(true);
  });
  it("账本缺卷/未知键/非法持有者类型全被抓", () => {
    const bad = { shu: { holderKind: "npc", holderId: "x" } };
    expect(validateTomeInvariant(vt(bad), []).length).toBeGreaterThan(0);
    const bad2 = { ...ledger0(), shu: { holderKind: "ghost", holderId: "x" } };
    expect(validateTomeInvariant(vt(bad2), []).some((v) => v.includes("非法"))).toBe(true);
  });
});

describe("卷册名录红线", () => {
  it("三卷入册且带三锁：不进随机掉落/商店/礼物池", async () => {
    const { getContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    for (const s of SCROLL_IDS) {
      const item = getContent("item", SCROLL_ITEM_NAMES[s]);
      expect(item, `${s}卷入册`).toBeTruthy();
      expect(item.scrollId).toBe(s);
      expect(item.noRandomDrop).toBe(true);
      expect(item.noShop).toBe(true);
      expect(item.noGift).toBe(true);
      expect(item.uniqueArtifact).toBe(true);
    }
  });
  it("全图卷册物件恒 3：名录恰三件 scrollId 物", async () => {
    const { allContent } = await import("../content/registry.js");
    await import("../content/loadDefaultContent.js");
    const all = allContent("item").filter((it) => it.scrollId);
    expect(all.length).toBe(3);
  });
});

describe("世界规则补种接线", () => {
  it("账本缺失时 rule 产出补种 changes，补种后返回 null", async () => {
    const { tomeLedgerRule } = await import("./heavenlyTome.js");
    const r = tomeLedgerRule.run({ varTree: { 世界: {} } });
    expect(r).toBeTruthy();
    const prev = { 世界: {} };
    const next = r.changes.varTree(prev);
    expect(next.世界.天烹录.shu.holderId).toBe(INITIAL_HOLDERS.shu.holderId);
    expect(tomeLedgerRule.run({ varTree: next })).toBeNull();
    // 账本已存在零改动零覆写
    expect(tomeLedgerRule.run({ varTree: { 世界: { 天烹录: ledger0() } } })).toBeNull();
  });
});
