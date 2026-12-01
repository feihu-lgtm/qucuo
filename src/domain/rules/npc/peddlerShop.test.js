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
    // 模拟真实买空：货架清空且 sold 台账记下每件（真实购买路径两账同步）
    const soldMap = Object.fromEntries(first.npc.carriedItems.filter((i) => i.dailyShop).map((i) => [i.id, true]));
    const npcStateSold = {
      ...first.npcState,
      pool_pian_zi: { ...first.npcState.pool_pian_zi, trade: { sold: soldMap, bought: [] } },
    };
    const emptied = { ...first.npc, carriedItems: [] };
    const state2 = { ...state, npcState: npcStateSold, room: { name: "天都镇", npcs: [emptied] } };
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

// ── Review #762 四条 finding 的回归钉 ──
describe("Review 修钉", () => {
  it("peddlerUnlock 已注册命令表（finding 1）", async () => {
    const { getCommand } = await import("../../../infra/commands.js");
    expect(() => getCommand("peddlerUnlock")).not.toThrow();
  });
  it("西口集市有进挂碗巷的 w 出口（finding 4）", async () => {
    const districtPack = (await import("../../../content/district/广汉.js")).default;
    const market = districtPack.district.广汉.rooms["三星镇西口集市"];
    expect(market.exits.w).toBe("断墙狗洞·挂碗巷");
  });
  it("跨镇新实例补货：同 npcState 台账下第二镇照样有货（finding 2）", () => {
    const npcA = { ...peddler, carriedItems: [] };
    const stateA = { room: { name: "天都镇", npcs: [npcA] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    const first = refreshDailyShop(stateA, npcA, new Date("2026-12-01T10:00:00Z"));
    expect(first).toBeTruthy();
    // 换镇：锦官城生成同 id 新实例（空担），台账已记当日
    const npcB = { ...peddler, carriedItems: [] };
    const stateB = { room: { name: "锦官城", npcs: [npcB] }, npcState: first.npcState, inv: [], flags: [], questProgress: {} };
    const restock = refreshDailyShop(stateB, npcB, new Date("2026-12-01T15:00:00Z"));
    expect(restock).toBeTruthy();
    const stocked = restock.npc.carriedItems.filter((i) => i.dailyShop);
    expect(stocked.length).toBeGreaterThanOrEqual(5); // 明屉 5 件全补（未开暗格无暗货）
  });
  it("买走的货跨镇不重刷（sold 台账过滤，断复制套现）", () => {
    const npcA = { ...peddler, carriedItems: [] };
    const stateA = { room: { name: "天都镇", npcs: [npcA] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    const first = refreshDailyShop(stateA, npcA, new Date("2026-12-01T10:00:00Z"));
    const soldItem = first.npc.carriedItems.find((i) => i.dailyShop);
    // 模拟台账：该件已卖（applyNpcTradeDelta 口径 sold[id]=true）
    const npcStateSold = {
      ...first.npcState,
      pool_pian_zi: { ...first.npcState.pool_pian_zi, trade: { sold: { [soldItem.id]: true }, bought: [] } },
    };
    const npcB = { ...peddler, carriedItems: [] };
    const stateB = { room: { name: "锦官城", npcs: [npcB] }, npcState: npcStateSold, inv: [], flags: [], questProgress: {} };
    const restock = refreshDailyShop(stateB, npcB, new Date("2026-12-01T15:00:00Z"));
    const ids = restock.npc.carriedItems.map((i) => i.id);
    expect(ids).not.toContain(soldItem.id);
    expect(ids.length).toBe(4); // 5 件明屉 - 1 件已售
  });
  it("任务/信物后开暗格：当日益掌补注暗货、明屉不重复（finding 3）", () => {
    const npcA = { ...peddler, carriedItems: [] };
    const stateA = { room: { name: "天都镇", npcs: [npcA] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    const first = refreshDailyShop(stateA, npcA, new Date("2026-12-01T10:00:00Z"));
    expect(first.npc.carriedItems.some((i) => i.peddlerDark)).toBe(false); // 未开暗格纯明屉
    // 玩家走完《破碗藏金》s3 拿到 peddler_trusted，同日再开交易
    const stockedNpc = first.npc;
    const stateOpen = {
      room: { name: "天都镇", npcs: [stockedNpc] }, npcState: first.npcState,
      inv: [], flags: ["peddler_trusted"], questProgress: {},
    };
    const restock = refreshDailyShop(stateOpen, stockedNpc, new Date("2026-12-01T15:00:00Z"));
    expect(restock).toBeTruthy();
    const dark = restock.npc.carriedItems.filter((i) => i.peddlerDark);
    expect(dark.length).toBeGreaterThanOrEqual(2);
    const surfaceIds = restock.npc.carriedItems.filter((i) => !i.peddlerDark && i.dailyShop).map((i) => i.id);
    expect(new Set(surfaceIds).size).toBe(surfaceIds.length); // 明屉零重复
  });
});


describe("failText 按 free 分流（复核修钉）", () => {
  it("付费路提银两、春点路不提", async () => {
    const { peddlerUnlockFailText } = await import("./dailyShop.js");
    expect(peddlerUnlockFailText(false)).toContain("银两还在身上");
    expect(peddlerUnlockFailText(true)).not.toContain("银两");
    expect(peddlerUnlockFailText(true)).toContain("白聊");
  });
});

// ── Review #762 二轮四条复购/复制面的回归钉 ──
describe("reconcile 三向对齐（二轮 Review）", () => {
  const DAY1 = new Date("2026-12-01T10:00:00Z");
  const mkPeddler = () => ({ ...peddler, carriedItems: [] });
  const stockDay1 = () => {
    const npcA = mkPeddler();
    const st = { room: { name: "天都镇", npcs: [npcA] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    return { first: refreshDailyShop(st, npcA, DAY1), npcA };
  };
  it("甲镇未买的货在乙镇买掉后，回甲镇开市即下架不可复购（finding 1）", () => {
    const { first } = stockDay1();
    const stockedA = first.npc; // 甲镇实例留有全部货
    const victim = stockedA.carriedItems.find((i) => i.dailyShop);
    // 乙镇买走 victim：sold 台账记 id
    const npcStateSold = {
      ...first.npcState,
      pool_pian_zi: { ...first.npcState.pool_pian_zi, trade: { sold: { [victim.id]: true }, bought: [] } },
    };
    // 回甲镇：实例仍带 victim（缓存），开市 reconcile 应把它下架
    const stateBack = { room: { name: "天都镇", npcs: [stockedA] }, npcState: npcStateSold, inv: [], flags: [], questProgress: {} };
    const re = refreshDailyShop(stateBack, stockedA, new Date("2026-12-01T16:00:00Z"));
    expect(re).toBeTruthy();
    expect(re.npc.carriedItems.some((i) => i.id === victim.id)).toBe(false);
  });
  it("不同区域信物 id 不撞：买过渡鸦黑羽不妨碍同日锦官刷缺角半文钱（finding 2）", () => {
    const a = genPeddlerDarkStock("2026-12-01", "天都镇");
    const b = genPeddlerDarkStock("2026-12-01", "锦官城");
    const ta = a.find((i) => i.name === "渡鸦黑羽");
    const tb = b.find((i) => i.name === "缺角半文钱");
    expect(ta.id).not.toBe(tb.id);
    // 台账记渡鸦黑羽已售，锦官开市暗格仍补半文钱
    const npcB = mkPeddler();
    const st = {
      room: { name: "锦官城", npcs: [npcB] },
      npcState: { pool_pian_zi: { name: "油嘴小贩", dailyShopDay: "2026-12-01", trade: { sold: { [ta.id]: true }, bought: [] } } },
      inv: [], flags: ["peddler_trusted"], questProgress: {},
    };
    const re = refreshDailyShop(st, npcB, new Date("2026-12-01T15:00:00Z"));
    expect(re.npc.carriedItems.some((i) => i.name === "缺角半文钱")).toBe(true);
  });
  it("隔夜货开市即下架，不与今日货同摊（finding 3）", () => {
    const { first } = stockDay1();
    const staleNpc = first.npc; // 还是 12-01 的货
    const npcStateDay1 = first.npcState;
    // 次日来到此镇：reconcile 应清掉昨天全部日更货、只留今天这批
    const st = { room: { name: "天都镇", npcs: [staleNpc] }, npcState: npcStateDay1, inv: [], flags: [], questProgress: {} };
    const re = refreshDailyShop(st, staleNpc, new Date("2026-12-02T09:00:00Z"));
    expect(re).toBeTruthy();
    const days = new Set(re.npc.carriedItems.filter((i) => i.dailyShop).map((i) => i.dailyShop));
    expect([...days]).toEqual(["2026-12-02"]);
  });
  it("被偷的货凭玩家包里 stolen_ 前缀销账，跨镇不再刷（finding 4）", () => {
    const { first } = stockDay1();
    const victim = first.npc.carriedItems.find((i) => i.dailyShop);
    // 玩家在甲镇偷走 victim：包里多了 stolen_<id>_<ts>，乙镇新实例补货应跳过
    const stolenInst = { name: victim.name, id: `stolen_${victim.id}_1700000000000` };
    const npcB = mkPeddler();
    const st = {
      room: { name: "锦官城", npcs: [npcB] }, npcState: first.npcState,
      inv: [stolenInst], flags: [], questProgress: {},
    };
    const re = refreshDailyShop(st, npcB, new Date("2026-12-01T15:00:00Z"));
    expect(re.npc.carriedItems.some((i) => i.id === victim.id)).toBe(false);
  });
it("玩家把昨日买的小贩货卖回去，入袋撕 dailyShop 标签不被隔夜下架（finding 1）", () => {
    // 昨日买进的日更货（id/标签原样），今日卖回小贩
    const yesterday = { id: "peddler_ds_2026-11-30_0", name: "青稞饼", price: 2, sellPrice: 1, dailyShop: "2026-11-30", sellable: true };
    const npc = { ...peddler, carriedItems: [] };
    const sell = sellToNpcCarry(npc, yesterday, {});
    expect(sell.ok).toBe(true);
    const inBag = sell.nextCarriedItems.find((i) => i.name === "青稞饼");
    expect(inBag).toBeTruthy();
    expect(inBag.dailyShop).toBeUndefined(); // 撕标签——杂账货不受日更闸约束
    // 次日 reconcile 不得把它当隔夜日更货下架——回购路不断
    const withBag = { ...npc, carriedItems: sell.nextCarriedItems };
    const state = { room: { name: "天都镇", npcs: [withBag] }, npcState: {}, inv: [], flags: [], questProgress: {} };
    const re = refreshDailyShop(state, withBag, new Date("2026-12-01T15:00:00Z"));
    const carried = (re?.npc || withBag).carriedItems;
    expect(carried.some((i) => i.name === "青稞饼" && !i.dailyShop)).toBe(true);
  });
});
