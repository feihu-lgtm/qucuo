// LORE-1c 怀璧其罪行为级回归：确定性触发/名册真实/守恒转手/事件录/零状态
import { describe, it, expect } from "vitest";
import {
  TOME_HUNTER_SQUADS, playerScrollsHeld, pickTomeAmbusher, tomeAmbushSeed,
  settleTomeDefeat, TOME_AMBUSH_CHANCE,
} from "./tomeAmbush.js";
import { SCROLL_ITEM_NAMES, tomeLedgerOf, validateTomeInvariant } from "./heavenlyTome.js";

const scrollItem = (sid) => ({ name: SCROLL_ITEM_NAMES[sid], scrollId: sid, category: "misc" });
const holding = (sids, over = {}) => ({
  inv: sids.map(scrollItem),
  varTree: { 世界: { 天烹录: Object.fromEntries(sids.map((s) => [s, { holderKind: "player", holderId: "player" }])) } },
  char: { money: 100 }, time: 72, room: { name: "打箭炉" }, flags: [], ...over,
});

describe("名册真实性：patron 全为名册真实 NPC", () => {
  it("SWAT 名册 patron resolveNpcById 命中、waves 每波两人（2v2 车轮）", async () => {
    await import("../content/loadDefaultContent.js");
    const { resolveNpcById } = await import("../npc/resolveNpcById.js");
    for (const squad of TOME_HUNTER_SQUADS) {
      expect(resolveNpcById(squad.patronId), squad.patronName).toBeTruthy();
      expect(squad.waves.length).toBeGreaterThanOrEqual(2); // 多波
      for (const wave of squad.waves) expect(wave.length).toBe(2); // 2v2
    }
  });
});

describe("触发判定", () => {
  it("不持卷→永不触发；持卷事实+日数定种子——同事实同结果、不同卷数不同概率", () => {
    expect(pickTomeAmbusher(holding([]))).toBeNull();
    expect(tomeAmbushSeed(holding(["shu"]))).not.toBe(tomeAmbushSeed(holding(["zang"])));
    expect(TOME_AMBUSH_CHANCE[3]).toBeGreaterThan(TOME_AMBUSH_CHANCE[1]);
    // 确定性：同一状态多次判定结果一致
    const st = holding(["shu", "zang"]);
    const r1 = pickTomeAmbusher(st);
    const r2 = pickTomeAmbusher(holding(["shu", "zang"]));
    expect(!!r1).toBe(!!r2);
    if (r1) expect(r1.npc.name).toBe(r2.npc.name);
  });
  it("命中时 NPC 携带 tomeGauntlet 波次元数据与 patron 事实", () => {
    // 扫 40 个连续日，至少一日命中（0.25 概率下几乎必然）
    let hit = null;
    for (let t = 0; t < 40 * 24 && !hit; t += 24) hit = pickTomeAmbusher(holding(["shu", "zang", "dian"], { time: t }));
    expect(hit).toBeTruthy();
    expect(hit.npc.tomeGauntlet.patronId).toBeTruthy();
    expect(hit.npc.tomeGauntlet.waves.length).toBeGreaterThanOrEqual(2);
    expect(hit.npc.tomeGauntlet.waves[0].length).toBe(2);
    expect(hit.npc.moveset?.length).toBeGreaterThan(0); // ensureNpcCombatData 补战力
  });
});

describe("败北夺卷守恒", () => {
  const defeated = (sids) => {
    const st = holding(sids);
    const npc = { name: "黑风寨夺卷刀客", tomeGauntlet: { patronId: "resident_basang", patronName: "巴桑", squadKey: "heifeng" } };
    return { st, r: settleTomeDefeat(st, npc), npc };
  };
  it("败北→第一卷经 transferScroll 击败转手：背包出包、账本易主、事件录入账、银两不动", async () => {
    await import("../content/loadDefaultContent.js");
    const { st, r } = defeated(["shu", "zang"]);
    expect(r).toBeTruthy();
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.some((it) => it.scrollId === "shu")).toBe(false); // 实物出包
    expect(nextInv.some((it) => it.scrollId === "zang")).toBe(true); // 其余不动
    expect(nextInv.length).toBe(st.inv.length - 1); // 严格守恒
    const nextTree = r.changes.varTree(st.varTree);
    expect(nextTree.世界.天烹录.shu.holderId).toBe("resident_basang"); // 账本易主
    expect(nextTree.世界.天烹录.zang.holderId).toBe("player"); // 余卷不动
    expect(nextTree.世界.事件录.some((e) => e.kind === "怀璧其罪" && e.scroll === "shu")).toBe(true);
    expect(r.changes.char).toBeUndefined(); // 银两不动
    // 唯一归属不变量仍成立
    const violations = validateTomeInvariant({ 世界: { 天烹录: tomeLedgerOf(nextTree) } }, nextInv);
    expect(violations).toEqual([]);
  });
  it("非夺卷队/无卷/patron 非真实 NPC→零状态", async () => {
    await import("../content/loadDefaultContent.js");
    expect(settleTomeDefeat(holding(["shu"]), { name: "路人" })).toBeNull();
    expect(settleTomeDefeat(holding([]), { tomeGauntlet: { patronId: "resident_basang" } })).toBeNull();
    expect(settleTomeDefeat(holding(["shu"]), { tomeGauntlet: { patronId: "npc_fake_x" } })).toBeNull();
  });
  it("账实不符（账本非玩家持有）→拒写零状态", async () => {
    await import("../content/loadDefaultContent.js");
    const st = holding(["shu"]);
    st.varTree.世界.天烹录.shu = { holderKind: "npc", holderId: "resident_su_su" };
    const r = settleTomeDefeat(st, { tomeGauntlet: { patronId: "resident_basang" } });
    expect(r).toBeNull();
  });
});

describe("settleDuel 接线：夺卷队击败玩家走败北结算", () => {
  it("outcome=lose 且 npc.tomeGauntlet→卷册转手入账；普通败北不动卷", async () => {
    await import("../content/loadDefaultContent.js");
    const { settleNpcDuel } = await import("../../../features/npc/settleDuel.js");
    const mkNpc = (extra = {}) => ({ name: "黑风寨夺卷刀客", faction: "黑风寨", ...extra });
    const st = holding(["shu"]);
    const hunter = mkNpc({ tomeGauntlet: { patronId: "resident_basang", patronName: "巴桑", squadKey: "heifeng" } });
    const r1 = settleNpcDuel(st, hunter, { outcome: "lose" });
    expect(typeof r1.changes?.inv).toBe("function");
    const nextInv = r1.changes.inv(st.inv);
    expect(nextInv.some((it) => it.scrollId === "shu")).toBe(false);
    const nextTree = r1.changes.varTree(st.varTree);
    expect(nextTree.世界.天烹录.shu.holderId).toBe("resident_basang");
    // 普通 NPC 败北：卷不动
    const r2 = settleNpcDuel(st, mkNpc(), { outcome: "lose" });
    if (typeof r2.changes?.inv === "function") {
      expect(r2.changes.inv(st.inv).some((it) => it.scrollId === "shu")).toBe(true);
    }
    if (typeof r2.changes?.varTree === "function") {
      expect(r2.changes.varTree(st.varTree).世界?.天烹录?.shu?.holderId).toBe("player");
    }
  });
});
