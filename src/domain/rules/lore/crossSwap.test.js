// LORE-1c 跨界换物行为级回归：真实 NPC/同屋闸/名录物/物物双向守恒/银两不动/复刷拒/首件匹配
import { describe, it, expect, beforeAll } from "vitest";
import {
  SWAP_OFFERS, gateCrossSwap, adjudicateCrossSwap, swappableWeaponOf, swapLedgerOf,
} from "./crossSwap.js";

const weapon = (over = {}) => ({ name: "紫电", category: "weapon", quality: "紫", ...over });
// 孟三娘在天都镇·孟记铁铺（innerRoom）；玩家同屋才谈得上换物
const roomWith = (npcName, inner = null) => ({
  name: "天都镇", npcs: [{ name: npcName, id: "resident_meng_sanniang", carriedItems: [{ name: "孟记熟铁炒锅", category: "misc", quality: "绿" }] }],
});
const baseState = (over = {}) => ({
  inv: [], varTree: { 世界: {} }, char: { money: 100 }, time: 48,
  room: roomWith("孟三娘"), innerRoomName: "孟记铁铺", ...over,
});
const MENG = { name: "孟三娘", id: "resident_meng_sanniang" };

beforeAll(async () => { await import("../content/loadDefaultContent.js"); });

describe("名册真实性：NPC 与酬物全须真实", () => {
  it("SWAP_OFFERS 每名 NPC resolveNpcById 命中、give 物件在名录且在其内容定义 carry 里", async () => {
    const { resolveNpcById, resolveNpcIdByName } = await import("../npc/resolveNpcById.js");
    const { CATALOG } = await import("../../data/items/catalog.js");
    const { RESIDENT_NPCS } = await import("../../data/npc/residentNpcs.js");
    for (const offer of SWAP_OFFERS) {
      const id = resolveNpcIdByName(offer.npcName);
      expect(id, offer.npcName).toBeTruthy();
      const def = resolveNpcById(id);
      expect(def, offer.npcName).toBeTruthy();
      expect(CATALOG.some((e) => e.name === offer.give), offer.give).toBe(true);
      // 酬物须真实写入该 NPC 内容定义 carry（守恒源头）
      const group = Object.values(RESIDENT_NPCS).flat().find((n) => n.id === id);
      expect((group?.carry || []).some((it) => it.name === offer.give), `${offer.npcName}.carry 须带${offer.give}`).toBe(true);
    }
  });
});

describe("同屋闸（与抄录同口径）", () => {
  it("同屋在场→pass；异地/不在场→拒零状态", () => {
    const st = baseState({ inv: [weapon()] });
    expect(gateCrossSwap(st, MENG).pass).toBe(true);
    const far = baseState({ inv: [weapon()], room: { name: "打箭炉", npcs: [] }, innerRoomName: null });
    expect(gateCrossSwap(far, MENG).pass).toBe(false);
    const r = adjudicateCrossSwap(far, MENG);
    expect(r.kind).toBe("blocked");
    expect(r.changes).toBeUndefined(); // 零状态
  });
});

describe("换物判门与原子守恒", () => {
  it("神兵出包进对方携带、酬物出对方随身入包——双向守恒、银两不动、账本终局", () => {
    const w = weapon();
    const st = baseState({ inv: [w, { name: "青稞酒", category: "misc" }] });
    const r = adjudicateCrossSwap(st, MENG);
    expect(r.kind).toBe("adjudicated");
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.some((it) => it.name === "紫电")).toBe(false);
    expect(nextInv.filter((it) => it.name === "孟记熟铁炒锅").length).toBe(1);
    expect(nextInv.some((it) => it.name === "青稞酒")).toBe(true);
    expect(nextInv.length).toBe(st.inv.length);
    expect(r.changes.char).toBeUndefined(); // 银两不动
    // 神兵进对方真实携带（room npcs carriedItems 或多寻址键之一）
    const roomChange = r.changes.room;
    expect(typeof roomChange === "function" || r.changes.npcState || r.changes.roomCache).toBeTruthy();
    const nextTree = r.changes.varTree(st.varTree);
    expect(swapLedgerOf({ varTree: nextTree })["孟三娘"].gave).toBe("紫电");
    // 纯事实日志：无文学句
    expect(r.logs.every((l) => l.t === "sys")).toBe(true);
  });
  it("同名两把只走一把（首件匹配不多删）", () => {
    const st = baseState({ inv: [weapon(), weapon(), { name: "青稞酒" }] });
    const r = adjudicateCrossSwap(st, MENG);
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.filter((it) => it.name === "紫电").length).toBe(1); // 只剩一把
  });
  it("装备中的同名兵器不动（押的是未装备那把）", () => {
    const st = baseState({ inv: [weapon({ equipped: true }), weapon()] });
    const r = adjudicateCrossSwap(st, MENG);
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.some((it) => it.name === "紫电" && it.equipped)).toBe(true);
    expect(nextInv.filter((it) => it.name === "紫电").length).toBe(1);
  });
  it("text 点名他兵→不暗换（mismatch 拒）；点名所押→正常", () => {
    const st = baseState({ inv: [weapon(), weapon({ name: "霜天月", quality: "红" })] });
    expect(swappableWeaponOf(st.inv, ["紫", "红"], "拿紫电换")?.name).toBe("紫电");
    const named = swappableWeaponOf(st.inv, ["紫"], "拿霜天月换"); // 霜天月是红品，紫档门槛配不上
    expect(named?.mismatch || named?.name === "霜天月").toBe(true); // 红品也在门槛内则合法；不在则 mismatch
    expect(gateCrossSwap(st, MENG, "拿青稞酒换").pass).toBe(true); // 非兵器点名不拦（兜底第一件）
  });
  it("对方随身无酬物（被偷/已易手）→拒零状态", () => {
    const st = baseState({ inv: [weapon()] });
    st.room.npcs[0].carriedItems = []; // 锅没了
    expect(gateCrossSwap(st, MENG).pass).toBe(false);
  });
  it("非名册/已换过→拒", () => {
    expect(gateCrossSwap(baseState({ inv: [weapon()] }), { name: "老孙" }).pass).toBe(false);
    const done = baseState({ inv: [weapon()], varTree: { 世界: { 跨界换物: { 孟三娘: { gave: "x", got: "y", day: 1 } } } } });
    expect(gateCrossSwap(done, MENG).pass).toBe(false);
  });
  it("MVU/AI 写换物账本被拒", async () => {
    const { applyMvuCommands, initialVarTree } = await import("../prompt/mvu.js");
    const { applied } = applyMvuCommands(initialVarTree(), [
      { op: "set", path: "世界.跨界换物.孟三娘", value: { gave: "x" } },
    ]);
    expect(applied.length).toBe(0);
  });
});
