// LORE-1c 跨界换物行为级回归：真实 NPC/名录物/物物守恒/银两不动/复刷拒
import { describe, it, expect } from "vitest";
import {
  SWAP_OFFERS, gateCrossSwap, adjudicateCrossSwap, swappableWeaponOf, swapLedgerOf,
} from "./crossSwap.js";

const weapon = (over = {}) => ({ name: "紫电", category: "weapon", quality: "紫", ...over });
const baseState = (over = {}) => ({
  inv: [], varTree: { 世界: {} }, char: { money: 100 }, time: 48, ...over,
});

describe("名册真实性：NPC 与酬物全须名录已有", () => {
  it("SWAP_OFFERS 每名 NPC resolveNpcById 命中、give 物件在名录", async () => {
    await import("../content/loadDefaultContent.js");
    const { resolveNpcById, resolveNpcIdByName } = await import("../npc/resolveNpcById.js");
    const { CATALOG } = await import("../../data/items/catalog.js");
    for (const offer of SWAP_OFFERS) {
      const id = resolveNpcIdByName(offer.npcName);
      expect(id, offer.npcName).toBeTruthy();
      expect(resolveNpcById(id), offer.npcName).toBeTruthy();
      expect(CATALOG.some((e) => e.name === offer.give), offer.give).toBe(true);
    }
  });
});

describe("换物判门与原子结算", () => {
  it("身怀紫品神兵→pass 且结算物物守恒：神兵出包酬物入包、银两分文不动", () => {
    const npc = { name: "孟三娘" };
    const w = weapon();
    const st = baseState({ inv: [w, { name: "青稞酒", category: "misc" }] });
    const gate = gateCrossSwap(st, npc);
    expect(gate.pass).toBe(true);
    const r = adjudicateCrossSwap(st, npc);
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.some((it) => it.name === "紫电")).toBe(false);
    expect(nextInv.some((it) => it.name === "孟记熟铁炒锅")).toBe(true);
    expect(nextInv.some((it) => it.name === "青稞酒")).toBe(true); // 他物不动
    expect(nextInv.length).toBe(st.inv.length); // 一出一进守恒
    expect(r.changes.char).toBeUndefined(); // 银两不动（char 不写上）
    const next = r.changes.varTree(st.varTree);
    expect(swapLedgerOf({ varTree: next })["孟三娘"].gave).toBe("紫电");
  });
  it("无名录神兵（品阶不够/无兵器/兵器已装备）→拒零状态", () => {
    const npc = { name: "孟三娘" };
    expect(gateCrossSwap(baseState({ inv: [weapon({ quality: "蓝" })] }), npc).pass).toBe(false);
    expect(gateCrossSwap(baseState(), npc).pass).toBe(false);
    expect(gateCrossSwap(baseState({ inv: [weapon({ equipped: true })] }), npc).pass).toBe(false);
    expect(adjudicateTomeSwapBlocked(baseState(), npc).changes).toBeUndefined();
    function adjudicateTomeSwapBlocked(st, n) { return adjudicateCrossSwap(st, n); }
  });
  it("非名册 NPC→拒；已换过→幂等拒", () => {
    expect(gateCrossSwap(baseState({ inv: [weapon()] }), { name: "老孙" }).pass).toBe(false);
    const done = baseState({ inv: [weapon()], varTree: { 世界: { 跨界换物: { 孟三娘: { gave: "x", got: "y", day: 1 } } } } });
    expect(gateCrossSwap(done, { name: "孟三娘" }).pass).toBe(false);
  });
  it("红品门槛：谢竹溪只要红兵，紫品拒", () => {
    const npc = { name: "谢竹溪" };
    expect(gateCrossSwap(baseState({ inv: [weapon()] }), npc).pass).toBe(false);
    expect(gateCrossSwap(baseState({ inv: [weapon({ quality: "红", name: "霜天月" })] }), npc).pass).toBe(true);
  });
  it("swappableWeaponOf 单元：装备中的不押", () => {
    expect(swappableWeaponOf([weapon({ equipped: true })], ["紫"])).toBeNull();
    expect(swappableWeaponOf([weapon()], ["紫"])?.name).toBe("紫电");
  });
  it("MVU/AI 写换物账本被拒", async () => {
    const { applyMvuCommands, initialVarTree } = await import("../prompt/mvu.js");
    const { applied } = applyMvuCommands(initialVarTree(), [
      { op: "set", path: "世界.跨界换物.孟三娘", value: { gave: "x" } },
    ]);
    expect(applied.length).toBe(0);
  });
});
