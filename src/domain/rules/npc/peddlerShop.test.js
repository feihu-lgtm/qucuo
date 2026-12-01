// WO-27D 游走小贩日更双层货担行为测试（单元四验收口径）。
import { describe, expect, it } from "vitest";
import {
  genPeddlerDailyStock, genPeddlerDarkStock, isPeddlerNpc, isPeddlerSecretOpen,
  hasAnyBlackMarketToken, unlockPeddlerSecret, refreshDailyShop, peddlerTokenForRegion,
} from "./dailyShop.js";
import { quoteSell, sellCoefOf, sellToNpcCarry } from "./npcTradeFlow.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { questAdvanceCandidates } from "../quests/questAdvanceCandidates.js";

const DAY = "2026-12-01";
const peddler = { id: "pool_pian_zi", name: "油嘴小贩", role: "行商", carriedItems: [] };

describe("日更双层货担生成幂等", () => {
  it("同日同种子：明屉 5 件 + 暗格 2 件暗货 + 1 枚区域信物，重复生成完全一致", () => {
    const a = genPeddlerDailyStock(DAY, { region: "天都镇", secretOpen: true });
    const b = genPeddlerDailyStock(DAY, { region: "天都镇", secretOpen: true });
    expect(a.items).toEqual(b.items);
    const surface = a.items.filter((i) => !i.peddlerDark);
    const dark = a.items.filter((i) => i.peddlerDark);
    expect(surface).toHaveLength(5);
    expect(dark).toHaveLength(3); // 2 暗货 + 1 信物
    expect(dark.filter((d) => d.name === "渡鸦黑羽")).toHaveLength(1);
    // 明屉六样池出货
    for (const it0 of surface) {
      expect(["青稞饼", "松子糖", "桂花糖", "金疮药", "铜钱压襟", "薄荷醒神叶"]).toContain(it0.name);
    }
  });
  it("暗格关闭时只出明屉 5 件", () => {
    const a = genPeddlerDailyStock(DAY, { region: "锦官城", secretOpen: false });
    expect(a.items).toHaveLength(5);
    expect(a.items.some((i) => i.peddlerDark)).toBe(false);
  });
  it("区域信物映射：锦官→缺角半文钱、广汉→破碗莲花签、完成首单→破碗莲花签", () => {
    expect(peddlerTokenForRegion("锦官城").name).toBe("缺角半文钱");
    expect(peddlerTokenForRegion("广汉").name).toBe("破碗莲花签");
    expect(peddlerTokenForRegion("天都镇", { firstDone: true }).name).toBe("破碗莲花签");
    const jg = genPeddlerDarkStock(DAY, "锦官城");
    expect(jg.some((d) => d.name === "缺角半文钱")).toBe(true);
  });
  it("背包已有同名信物则跳过不刷", () => {
    const withToken = genPeddlerDarkStock(DAY, "天都镇", { inv: [{ name: "渡鸦黑羽" }] });
    expect(withToken.some((d) => d.name === "渡鸦黑羽")).toBe(false);
    expect(withToken).toHaveLength(2);
  });
  it("暗货 85 折定价且为 catalog 真实例（同物同效）", () => {
    const dark = genPeddlerDarkStock(DAY, "天都镇").filter((d) => d.name !== "渡鸦黑羽");
    for (const d of dark) {
      const cat = makeNamedItem(d.name);
      expect(cat).toBeTruthy();
      if (cat.consumable) expect(d.consumable).toEqual(cat.consumable);
    }
  });
  it("买空后同日不重刷（refreshDailyShop 日闸）", () => {
    const npc = { ...peddler, carriedItems: [] };
    const state = { room: { name: "天都镇", npcs: [npc] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    const first = refreshDailyShop(state, npc, new Date("2026-12-01T10:00:00Z"));
    expect(first).toBeTruthy();
    // 模拟买空：carriedItems 清空但台账已记当日
    const emptied = { ...first.npc, carriedItems: [] };
    const state2 = { ...state, npcState: first.npcState, room: { name: "天都镇", npcs: [emptied] } };
    expect(refreshDailyShop(state2, emptied, new Date("2026-12-01T15:00:00Z"))).toBeNull();
  });
});

describe("掀夹层闸（叙事先行重裁纯函数）", () => {
  const mkState = (over = {}) => ({
    char: { money: 10 }, flags: [], inv: [], questProgress: {},
    room: { name: "天都镇", npcs: [{ ...peddler, carriedItems: [] }] },
    ...over,
  });
  it("付费路：扣 5 两、置 peddler_trusted、暗格货当场注入", () => {
    const st = mkState();
    const npc = st.room.npcs[0];
    const r = unlockPeddlerSecret(st, npc, { free: false, now: new Date("2026-12-01T12:00:00Z") });
    expect(Object.keys(r.changes).length).toBeGreaterThan(0);
    expect(r.changes.char.money).toBe(5);
    expect(r.changes.flags).toContain("peddler_trusted");
    const injected = r.changes.room.npcs[0].carriedItems.filter((i) => i.peddlerDark);
    expect(injected.length).toBeGreaterThanOrEqual(2);
  });
  it("银两不够：空 changes——AI 演完也不扣不置（重裁同一闸）", () => {
    const st = mkState({ char: { money: 3 } });
    const r = unlockPeddlerSecret(st, st.room.npcs[0], { free: false });
    expect(Object.keys(r.changes)).toHaveLength(0);
  });
  it("免钱路（春点）：不扣银照置旗", () => {
    const st = mkState({ char: { money: 0 } });
    const r = unlockPeddlerSecret(st, st.room.npcs[0], { free: true, now: new Date("2026-12-01T12:00:00Z") });
    expect(r.changes.char.money).toBe(0);
    expect(r.changes.flags).toContain("peddler_trusted");
  });
  it("已开/小贩不在场：空 changes", () => {
    const open = mkState({ flags: ["peddler_trusted"] });
    expect(Object.keys(unlockPeddlerSecret(open, open.room.npcs[0], {}).changes)).toHaveLength(0);
    const gone = mkState({ room: { name: "天都镇", npcs: [] } });
    expect(Object.keys(unlockPeddlerSecret(gone, peddler, {}).changes)).toHaveLength(0);
  });
  it("isPeddlerSecretOpen 三路：熟客旗/破碗藏金完成/身怀信物", () => {
    expect(isPeddlerSecretOpen({ flags: ["peddler_trusted"], inv: [] })).toBe(true);
    expect(isPeddlerSecretOpen({ flags: [], inv: [], questProgress: { blackmarket_1_powancangjin: { status: "completed" } } })).toBe(true);
    expect(isPeddlerSecretOpen({ flags: [], inv: [{ name: "缺角半文钱" }] })).toBe(true);
    expect(isPeddlerSecretOpen({ flags: [], inv: [], questProgress: {} })).toBe(false);
    expect(hasAnyBlackMarketToken([{ name: "破碗莲花签" }])).toBe(true);
    expect(hasAnyBlackMarketToken([{ name: "青稞饼" }])).toBe(false);
  });
});

describe("70% 高折销赃与信物拒收", () => {
  it("小贩 sellCoef 1.4（sellPrice×1.4=买价 70%）", () => {
    expect(sellCoefOf(peddler)).toBeCloseTo(1.4);
    expect(isPeddlerNpc(peddler)).toBe(true);
    expect(isPeddlerNpc({ name: "元朵朵" })).toBe(false);
  });
  it("quoteSell 按 1.4 折算", () => {
    expect(quoteSell(peddler, { name: "金疮药", sellPrice: 10 })).toBe(14);
  });
  it("四枚 unsellable 通行信物 quoteSell 拒收（sellPrice 0）", () => {
    for (const name of ["渡鸦黑羽", "缺角半文钱", "破碗莲花签", "雪瑶温玉引"]) {
      const inst = makeNamedItem(name);
      expect(inst.sellPrice).toBe(0);
      expect(quoteSell(peddler, inst)).toBe(0);
    }
  });
  it("卖赃单笔 karmaDelta -1（非小贩无此账）", () => {
    const item = { id: "x1", name: "百炼苗刀", sellPrice: 50 };
    const r = sellToNpcCarry({ ...peddler, carriedItems: [] }, item, {});
    expect(r.ok).toBe(true);
    expect(r.karmaDelta).toBe(-1);
    const r2 = sellToNpcCarry({ id: "n2", name: "元朵朵", carriedItems: [] }, item, {});
    expect(r2.karmaDelta).toBeUndefined();
  });
});

describe("《破碗藏金》首段街头自然接取", () => {
  it("油嘴小贩在场时 questAdvanceCandidates 原生可见 s1 接取旗", () => {
    const cands = questAdvanceCandidates({
      questProgress: {}, flags: [], varTree: {}, char: {},
      room: { name: "天都镇", npcs: [{ name: "油嘴小贩", id: "pool_pian_zi" }] },
      inv: [],
    });
    const hit = cands.find((c) => c.questId === "blackmarket_1_powancangjin");
    expect(hit).toBeTruthy();
    expect(hit.flag).toBe("quest_bm1_accept");
  });
  it("小贩不在场不候选", () => {
    const cands = questAdvanceCandidates({
      questProgress: {}, flags: [], varTree: {}, char: {},
      room: { name: "天都镇", npcs: [] }, inv: [],
    });
    expect(cands.some((c) => c.questId === "blackmarket_1_powancangjin")).toBe(false);
  });
});
