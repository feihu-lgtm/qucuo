// LORE-1c 怀璧其罪行为级回归：确定性触发/按日限频/野外限定/名册真实/2v2编队/波次推进/守恒转手
import { describe, it, expect, beforeAll } from "vitest";
import {
  TOME_HUNTER_SQUADS, playerScrollsHeld, pickTomeAmbusher, tomeAmbushSeed, isWildRoom,
  settleTomeDefeat, advanceTomeAmbush, TOME_AMBUSH_CHANCE,
} from "./tomeAmbush.js";
import { SCROLL_ITEM_NAMES, tomeLedgerOf, validateTomeInvariant } from "./heavenlyTome.js";

const scrollItem = (sid) => ({ name: SCROLL_ITEM_NAMES[sid], scrollId: sid, category: "misc" });
// 大草甸=草原+官道（野外）；天都镇=城镇+官道（不截）
const holding = (sids, over = {}) => ({
  inv: sids.map(scrollItem),
  varTree: { 世界: { 天烹录: Object.fromEntries(sids.map((s) => [s, { holderKind: "player", holderId: "player" }])) } },
  char: { money: 100 }, time: 72, room: { name: "大草甸" }, flags: [], ...over,
});

beforeAll(async () => { await import("../content/loadDefaultContent.js"); });

describe("名册真实性与 2v2 编队事实", () => {
  it("patron resolveNpcById 命中；每队 ≥2 波、每波 lead+follower 两人", async () => {
    const { resolveNpcById } = await import("../npc/resolveNpcById.js");
    for (const squad of TOME_HUNTER_SQUADS) {
      expect(resolveNpcById(squad.patronId), squad.patronName).toBeTruthy();
      expect(squad.waves.length).toBeGreaterThanOrEqual(2);
      for (const wave of squad.waves) {
        expect(wave.lead?.name).toBeTruthy();
        expect(wave.follower?.name).toBeTruthy(); // follower 走 foeFollowerUnits→TeamDuel 真 2v2
      }
    }
  });
  it("命中 NPC 携带 follower——duelLineup 既有通道据此开团战（真 2v2 非空转）", async () => {
    const { duelLineup } = await import("../companion/companion.js");
    let hit = null;
    for (let t = 0; t < 40 * 24 && !hit; t += 24) hit = pickTomeAmbusher(holding(["shu", "zang", "dian"], { time: t }));
    expect(hit).toBeTruthy();
    expect(hit.npc.follower?.name).toBeTruthy();
    const lineup = duelLineup({}, hit.npc);
    expect(lineup.team).toBe(true); // 团战确开
    expect(lineup.enemies.length).toBe(2); // 敌方真两人
  });
});

describe("触发判定：确定性/野外限定/按日限频", () => {
  it("不持卷/城镇内房→永不触发；野外持卷才判", () => {
    expect(pickTomeAmbusher(holding([]))).toBeNull();
    const town = holding(["shu", "zang", "dian"], { room: { name: "天都镇" } });
    for (let t = 0; t < 30 * 24; t += 24) {
      expect(pickTomeAmbusher({ ...town, time: t })).toBeNull(); // 城镇扫 30 天零触发
    }
    expect(isWildRoom("大草甸")).toBe(true);
    expect(isWildRoom("天都镇")).toBe(false);
    expect(isWildRoom("锦官城")).toBe(false);
  });
  it("同事实同日同结果（种子=持卷+日数），概率随卷数递增", () => {
    expect(tomeAmbushSeed(holding(["shu"]))).not.toBe(tomeAmbushSeed(holding(["zang"])));
    expect(TOME_AMBUSH_CHANCE[3]).toBeGreaterThan(TOME_AMBUSH_CHANCE[1]);
    const st = holding(["shu", "zang"]);
    const r1 = pickTomeAmbusher(st);
    const r2 = pickTomeAmbusher(holding(["shu", "zang"]));
    expect(!!r1).toBe(!!r2);
  });
  it("按日限频：命中落账后同日连换 5 个野外房至多 1 次新触发", () => {
    // 找一个命中日
    let hitDay = null;
    for (let t = 0; t < 60 * 24 && hitDay == null; t += 24) {
      if (pickTomeAmbusher(holding(["shu", "zang", "dian"], { time: t }))) hitDay = t;
    }
    expect(hitDay).not.toBeNull();
    // 落账（模拟 tomeAmbushRule 的 changes 写入）
    const st0 = holding(["shu", "zang", "dian"], { time: hitDay });
    st0.varTree.世界.怀璧账 = { day: Math.floor(hitDay / 24), squadKey: "heifeng", waveIndex: 0, resolved: false };
    // 连换 5 房：要么同一波续打（continued，不算新触发），要么 null——绝不出现第二次新触发
    const wilds = ["大草甸", "鱼定村", "玉泉寨", "黑风寨", "贡措海"];
    let newTriggers = 0, continuations = 0;
    for (const room of wilds) {
      const hit = pickTomeAmbusher({ ...st0, room: { name: room } });
      if (hit?.continued) continuations += 1;
      else if (hit) newTriggers += 1;
    }
    expect(newTriggers).toBe(0);
    expect(continuations).toBeGreaterThan(0); // 未结案同波续打合理
  });
  it("续打链路：本波胜→waveIndex 进位→下波 chance1  deterministic 续打；波尽 resolved 不再来", () => {
    const day = 3;
    const st = holding(["shu"], { time: day * 24 });
    st.varTree.世界.怀璧账 = { day, squadKey: "heifeng", waveIndex: 1, resolved: false };
    const cont = pickTomeAmbusher(st);
    expect(cont?.continued).toBe(true);
    expect(cont.waveIndex).toBe(1);
    expect(cont.npc.name).toBe("黑风寨老刀口"); // 第 2 波领队
    // 波尽
    st.varTree.世界.怀璧账 = { day, squadKey: "heifeng", waveIndex: 2, resolved: true };
    expect(pickTomeAmbusher(st)).toBeNull();
  });
});

describe("波次推进 advanceTomeAmbush", () => {
  it("第 1 波胜→waveIndex 1 未结案；第 2 波胜→resolved 结案", () => {
    const st = holding(["shu"]);
    st.varTree.世界.怀璧账 = { day: 3, squadKey: "heifeng", waveIndex: 0, resolved: false };
    const npc1 = { tomeGauntlet: { squadKey: "heifeng", waveIndex: 0, patronId: "resident_basang", patronName: "巴桑" } };
    const adv1 = advanceTomeAmbush(st, npc1);
    expect(adv1.changes.varTree(st.varTree).世界.怀璧账.waveIndex).toBe(1);
    expect(adv1.changes.varTree(st.varTree).世界.怀璧账.resolved).toBe(false);
    const npc2 = { tomeGauntlet: { squadKey: "heifeng", waveIndex: 1, patronId: "resident_basang", patronName: "巴桑" } };
    const adv2 = advanceTomeAmbush(st, npc2);
    expect(adv2.changes.varTree(st.varTree).世界.怀璧账.resolved).toBe(true);
    expect(advanceTomeAmbush(st, { name: "路人" })).toBeNull(); // 非夺卷队零状态
  });
});

describe("败北夺卷守恒", () => {
  const defeated = (sids) => {
    const st = holding(sids);
    const npc = { name: "黑风寨夺卷刀客", tomeGauntlet: { patronId: "resident_basang", patronName: "巴桑", squadKey: "heifeng", waveIndex: 0 } };
    return { st, r: settleTomeDefeat(st, npc), npc };
  };
  it("败北→第一卷经 transferScroll 击败转手：背包出包、账本易主、事件录、怀璧账结案、银两不动", () => {
    const { st, r } = defeated(["shu", "zang"]);
    expect(r).toBeTruthy();
    const nextInv = r.changes.inv(st.inv);
    expect(nextInv.some((it) => it.scrollId === "shu")).toBe(false);
    expect(nextInv.some((it) => it.scrollId === "zang")).toBe(true);
    expect(nextInv.length).toBe(st.inv.length - 1);
    const nextTree = r.changes.varTree(st.varTree);
    expect(nextTree.世界.天烹录.shu.holderId).toBe("resident_basang");
    expect(nextTree.世界.天烹录.zang.holderId).toBe("player");
    expect(nextTree.世界.事件录.some((e) => e.kind === "怀璧其罪" && e.scroll === "shu")).toBe(true);
    expect(nextTree.世界.怀璧账.resolved).toBe(true);
    expect(r.changes.char).toBeUndefined();
    // 纯事实日志：sys 行只含卷名/归属事实，narrationPrompt 才带文学句
    expect(r.logs.every((l) => l.t === "sys")).toBe(true);
    expect(r.logs[0].text).toContain("易主");
    expect(r.narrationPrompt).toContain("怀璧其罪");
    const violations = validateTomeInvariant({ 世界: { 天烹录: tomeLedgerOf(nextTree) } }, nextInv);
    expect(violations).toEqual([]);
  });
  it("非夺卷队/无卷/patron 非真实→零状态", () => {
    expect(settleTomeDefeat(holding(["shu"]), { name: "路人" })).toBeNull();
    expect(settleTomeDefeat(holding([]), { tomeGauntlet: { patronId: "resident_basang" } })).toBeNull();
    expect(settleTomeDefeat(holding(["shu"]), { tomeGauntlet: { patronId: "npc_fake_x" } })).toBeNull();
  });
});

describe("settleNpcDuel 接线：胜进位/败夺卷/普通不动", () => {
  it("outcome=win+win 两波→怀璧账 resolved；lose→卷易主；普通 NPC 零卷账", async () => {
    const { settleNpcDuel } = await import("../../../features/npc/settleDuel.js");
    const st = holding(["shu"]);
    st.varTree.世界.怀璧账 = { day: 3, squadKey: "heifeng", waveIndex: 0, resolved: false };
    const wave1 = { name: "黑风寨夺卷刀客", faction: "黑风寨", tomeGauntlet: { squadKey: "heifeng", waveIndex: 0, patronId: "resident_basang", patronName: "巴桑" } };
    const r1 = settleNpcDuel(st, wave1, { outcome: "win" });
    const tree1 = typeof r1.changes?.varTree === "function" ? r1.changes.varTree(st.varTree) : st.varTree;
    expect(tree1.世界.怀璧账.waveIndex).toBe(1);
    expect(tree1.世界.怀璧账.resolved).toBe(false);
    // 败北：卷易主+结案
    const r2 = settleNpcDuel(st, wave1, { outcome: "lose" });
    const tree2 = r2.changes.varTree(st.varTree);
    expect(tree2.世界.天烹录.shu.holderId).toBe("resident_basang");
    expect(tree2.世界.怀璧账.resolved).toBe(true);
    // 普通 NPC 胜败都不动卷账
    const plain = { name: "过路豪客", faction: "黑风寨" };
    const r3 = settleNpcDuel(st, plain, { outcome: "lose" });
    if (typeof r3.changes?.varTree === "function") {
      expect(r3.changes.varTree(st.varTree).世界?.天烹录?.shu?.holderId).toBe("player");
    }
  });
});

describe("持卷人实物补种 tomeHolderCarryRule + 偷窃转卷链路", () => {
  it("持有 NPC 在场无卷→补入随身；已有→幂等 null", async () => {
    const { tomeHolderCarryRule } = await import("./heavenlyTome.js");
    const st = {
      room: { name: "锦官城", npcs: [{ name: "苏酥", id: "resident_su_su", carriedItems: [] }] },
      varTree: { 世界: {} }, time: 0,
    };
    const hit = tomeHolderCarryRule.run(st);
    expect(hit?.changes).toBeTruthy(); // 苏酥持蜀卷→补实物
    const stocked = {
      room: { name: "锦官城", npcs: [{ name: "苏酥", id: "resident_su_su", carriedItems: [{ name: SCROLL_ITEM_NAMES.shu, scrollId: "shu" }] }] },
      varTree: { 世界: {} }, time: 0,
    };
    expect(tomeHolderCarryRule.run(stocked)).toBeNull(); // 幂等
  });
});

describe("偷窃转卷链路（Review：正常游玩须能得卷）", () => {
  it("从持卷 NPC 偷得卷册实物→账本 transferScroll(cause=偷窃) 易主玩家", async () => {
    const { stealFromNpc } = await import("../../../features/npc/learn.js");
    const sid = "shu";
    const itemName = SCROLL_ITEM_NAMES[sid];
    // 苏酥持蜀卷（账本+随身实物），玩家身法拉满确保判定成功
    const npc = {
      name: "苏酥", id: "resident_su_su",
      carriedItems: [{ name: itemName, scrollId: sid, category: "misc", quality: "红", id: "scroll_shu_1" }],
    };
    const st = {
      inv: [], skills: [], char: { special: { 身法: 99 }, money: 0 },
      varTree: { 世界: { 天烹录: { shu: { holderKind: "npc", holderId: "resident_su_su" } }, 角色: {} } },
      room: { name: "锦官城", npcs: [npc] }, time: 0,
    };
    // 扫种直到 outcome=item 且偷到卷（pickStealOutcome 随机招式/物品——苏酥无 signature 招则必 item）
    let hit = null;
    for (let i = 0; i < 30 && !hit; i += 1) {
      const r = stealFromNpc(st, npc, { now: 1000 + i });
      if (r.kind === "item" && r.changes?.varTree) hit = r;
    }
    expect(hit, "30 次内至少一次偷到卷并入账").toBeTruthy();
    const nextTree = hit.changes.varTree(st.varTree);
    expect(nextTree.世界.天烹录.shu.holderId).toBe("player");
    expect(nextTree.世界.天烹录.shu.holderKind).toBe("player");
    // 实物同步入包
    const nextInv = hit.changes.inv(st.inv);
    expect(nextInv.some((it) => it.name === itemName)).toBe(true);
  });
});

describe("Review 二轮守恒补锁", () => {
  it("补种实物带 catalog 三锁——随身货架拒售不出价（防买入旁路复制）", async () => {
    const { quoteBuy, buildCarryShelf } = await import("../npc/npcTradeFlow.js");
    const q = quoteBuy({ name: SCROLL_ITEM_NAMES.shu, category: "misc", slot: "bag", scrollId: "shu", noShop: true, uniqueArtifact: true }, 0);
    expect(q.price).toBeNull();
    expect(q.mode).toBe("notForSale");
    const shelf = buildCarryShelf({ name: "苏酥", carriedItems: [{ name: SCROLL_ITEM_NAMES.shu, slot: "bag", scrollId: "shu", noShop: true, uniqueArtifact: true }] }, 0);
    const flat = [...shelf.equipment, ...shelf.bag, ...shelf.mount];
    expect(flat.find((e) => e.name === SCROLL_ITEM_NAMES.shu)?.notForSale).toBe(true);
  });
  it("holderRule 不计 stolen 条目为在场——被偷后补种新实物（可再夺回）", async () => {
    const { tomeHolderCarryRule } = await import("./heavenlyTome.js");
    const st = {
      room: { name: "锦官城", npcs: [{ name: "苏酥", id: "resident_su_su", carriedItems: [{ name: SCROLL_ITEM_NAMES.shu, scrollId: "shu", stolen: true }] }] },
      varTree: { 世界: {} }, time: 0,
    };
    expect(tomeHolderCarryRule.run(st)?.changes).toBeTruthy(); // stolen 不算有→补种
  });
  it("deliverItemChanges 包装正确解包——换物后对方携带真有神兵", async () => {
    const { adjudicateCrossSwap } = await import("./crossSwap.js");
    const st = {
      inv: [{ name: "紫电", category: "weapon", quality: "紫" }],
      varTree: { 世界: {} }, char: { money: 100 }, time: 48,
      room: { name: "天都镇", npcs: [{ name: "孟三娘", id: "resident_meng_sanniang", carriedItems: [{ name: "孟记熟铁炒锅", category: "misc", quality: "绿" }] }] },
      innerRoomName: "孟记铁铺",
    };
    const r = adjudicateCrossSwap(st, { name: "孟三娘", id: "resident_meng_sanniang" });
    expect(r.kind).toBe("adjudicated");
    // room changes 生效后对方 carriedItems 含神兵、酬物标 dropped
    if (typeof r.changes.room === "function") {
      const nextRoom = r.changes.room(st.room);
      const meng = nextRoom.npcs.find((n) => n.name === "孟三娘");
      expect((meng.carriedItems || []).some((it) => it.name === "紫电" && !it.dropped)).toBe(true);
      expect((meng.carriedItems || []).some((it) => it.name === "孟记熟铁炒锅" && it.dropped)).toBe(true);
    }
    // 不应出现 changes/where 垃圾键（0001 回归）
    expect(r.changes.changes).toBeUndefined();
    expect(r.changes.where).toBeUndefined();
  });
  it("gateCrossSwap 不计 stolen 酬物——锅被偷后如实拒", async () => {
    const { gateCrossSwap } = await import("./crossSwap.js");
    const st = {
      inv: [{ name: "紫电", category: "weapon", quality: "紫" }],
      varTree: { 世界: {} }, time: 48,
      room: { name: "天都镇", npcs: [{ name: "孟三娘", id: "resident_meng_sanniang", carriedItems: [{ name: "孟记熟铁炒锅", stolen: true }] }] },
      innerRoomName: "孟记铁铺",
    };
    expect(gateCrossSwap(st, { name: "孟三娘", id: "resident_meng_sanniang" }).pass).toBe(false);
  });
  it("偷窃重建件保留 scrollId——canStudyTome 认账", async () => {
    const { canStudyTome } = await import("./tomeArts.js");
    const stolen = { name: SCROLL_ITEM_NAMES.shu, scrollId: "shu", category: "misc" };
    expect(canStudyTome({ inv: [stolen], varTree: { 世界: {} } }, "shu")).toBe(true);
    // 无 scrollId 的同名物按名匹配仍认（playerScrollsHeld/canStudyTome 双口径），但 consistency 锁 scrollId 随物
    expect(stolen.scrollId).toBe("shu");
  });
});

describe("Review 三轮：掉落/卖出旁路封死", () => {
  it("rollBattleLoot 不掉三锁卷册——持卷 NPC 被打败百次卷册零掉落", async () => {
    const { rollBattleLoot } = await import("../npc/npcGeneration.js");
    const npc = {
      id: "resident_su_su", name: "苏酥",
      carriedItems: [
        { name: SCROLL_ITEM_NAMES.shu, scrollId: "shu", noRandomDrop: true, uniqueArtifact: true, slot: "bag" },
        { name: "青稞酒", category: "misc", slot: "bag" },
      ],
    };
    for (let i = 0; i < 100; i += 1) {
      const loot = rollBattleLoot(npc);
      expect(loot?.droppedItem?.name ?? null).not.toBe(SCROLL_ITEM_NAMES.shu);
    }
  });
  it("sellToNpcCarry 拒收卷册——卖断旁路不存在", async () => {
    const { sellToNpcCarry } = await import("../npc/npcTradeFlow.js");
    const r = sellToNpcCarry({ name: "货商", carriedItems: [] }, { name: SCROLL_ITEM_NAMES.shu, scrollId: "shu", sellPrice: 999 });
    expect(r.ok).toBe(false);
    // 普通物照收（回归：不误伤正常卖出）
    const ok = sellToNpcCarry({ name: "货商", carriedItems: [] }, { name: "青稞酒", sellPrice: 10 });
    expect(ok.ok).toBe(true);
  });
});
