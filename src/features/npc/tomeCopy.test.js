// L1-b 借阅抄录真实行动行为级回归
import { describe, it, expect } from "vitest";
import { copyTomeFromNpc, scrollHeldByNpc, TOME_COPY_COST } from "./tomeCopy.js";
import { INITIAL_HOLDERS, tomeLedgerOf } from "../../domain/rules/lore/heavenlyTome.js";
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";

const holderNpc = (scroll) => {
  const id = INITIAL_HOLDERS[scroll].holderId;
  const npc = resolveNpcById(id);
  return { id, name: npc?.name || INITIAL_HOLDERS[scroll].name };
};
const baseState = (over = {}) => ({
  inv: [], varTree: { 世界: {} }, char: { money: 100, moveset: [] }, time: { totalHours: 48 }, day: 2, ...over,
});

describe("借阅抄录：真实行动、真实代价、归属不动", () => {
  it("持卷 NPC 在场→抄录成功：扣钱、落抄录事实、账本归属不变、背包无第二件卷册", () => {
    const npc = holderNpc("shu");
    const st = baseState();
    const r = copyTomeFromNpc(st, npc);
    expect(r.kind).toBe("copied");
    expect(r.changes.char.money).toBe(100 - TOME_COPY_COST);
    const next = r.changes.varTree(st.varTree);
    expect(next.世界.天烹录抄录.shu).toEqual({ from: npc.name, day: expect.any(Number) });
    // 归属不动：账本还是原 holder
    expect(tomeLedgerOf(next).shu.holderId).toBe(npc.id);
    // 不产生物件：inv 无变化
    expect(r.changes.inv).toBeUndefined();
  });
  it("非持卷 NPC→拒绝且零状态", () => {
    const npc = { id: "resident_wupopo", name: "巫婆婆" }; // 滇卷 holder，抄蜀卷没门
    const r = copyTomeFromNpc(baseState(), { ...npc });
    // 巫婆婆持滇卷——对她抄录应当成（抄的是滇卷）；换完全无卷者
    const nobody = resolveNpcById("resident_su_su") ? { id: "x", name: "路人甲" } : null;
    const r2 = copyTomeFromNpc(baseState(), { id: "nobody", name: "不存在的人" });
    expect(r2.kind).toBe("blocked");
    expect(r2.changes).toBeUndefined();
  });
  it("钱不够→blocked 零状态变化", () => {
    const npc = holderNpc("zang");
    const r = copyTomeFromNpc(baseState({ char: { money: 3 } }), npc);
    expect(r.kind).toBe("blocked");
    expect(r.changes).toBeUndefined();
  });
  it("已抄录过→幂等拒绝不重复扣钱", () => {
    const npc = holderNpc("shu");
    const st = baseState({ varTree: { 世界: { 天烹录抄录: { shu: { from: npc.name, day: 1 } } } } });
    const r = copyTomeFromNpc(st, npc);
    expect(r.kind).toBe("blocked");
    expect(r.changes).toBeUndefined();
  });
  it("卷已在玩家背包→无须抄录", () => {
    const npc = holderNpc("dian");
    const st = baseState({ inv: [{ name: "《天烹录·滇卷》", scrollId: "dian" }] });
    const r = copyTomeFromNpc(st, npc);
    expect(r.kind).toBe("blocked");
  });
  it("scrollHeldByNpc 只认账本实名 npc 持卷", () => {
    const npc = holderNpc("shu");
    expect(scrollHeldByNpc(baseState(), npc)).toBe("shu");
    expect(scrollHeldByNpc(baseState(), { name: "不存在" })).toBeNull();
  });
});
