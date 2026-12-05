import { describe, expect, it } from "vitest";
import { MARKET_FAIR_CONFIG } from "../../../plugins/dungeon/data/marketFair.js";
import { genDungeonMap } from "./genMap.js";
import { startMapRun, applyMapBattleResult, syncDungeonWorld, hydrateGridRoomEvent } from "./mapRun.js";
import { BEAT_ACTIONS, settleBeatAction } from "./actionRouter.js";
import { DUNGEON_DISTRICTS_ALL } from "../../../plugins/dungeon/data/districts.js";

const mkRun = (seed = "u4b") => {
  const rs = startMapRun("村口大集", seed);
  return rs;
};

describe("U4 大集引擎行为", () => {
  it("safeMode：战败退回上一房、气血≥半、loot 不动、状态 exploring", () => {
    let rs = mkRun("safemode");
    rs = { ...rs, status: "combat", current: "x", prevRoom: null, hp: [10, 100], loot: { money: 50, items: ["青稞饼"] },
      activeBattle: { npc: { name: "醉汉" }, roomName: "x", reward: {} } };
    rs.map = rs.map || genDungeonMap("safemode", MARKET_FAIR_CONFIG);
    const out = applyMapBattleResult(rs, { outcome: "lose", playerHp: 0 });
    expect(out.status).toBe("exploring");
    expect(out.hp[0]).toBeGreaterThanOrEqual(50);
    expect(out.loot.money).toBe(50);
    expect(out.loot.items).toContain("青稞饼");
  });

  it("safeMode 不影响大本：蜀王府战败仍 defeated", () => {
    let rs = startMapRun("蜀王府地宫", "bigben");
    rs = { ...rs, status: "combat", hp: [10, 100], loot: { money: 50, items: [] },
      activeBattle: { npc: { name: "x" }, roomName: "x", reward: {} } };
    const out = applyMapBattleResult(rs, { outcome: "lose", playerHp: 0 });
    expect(out.status).toBe("defeated");
  });

  it("珍珠终章：擂台胜后置 marketChampion 不收束，首领房出喂食闸", () => {
    let rs = mkRun("finale");
    const bossRoomName = Object.entries(rs.map.rooms).find(([, r]) => r.roomKind === "boss")?.[0];
    rs = { ...rs, status: "combat", hp: [80, 100], current: bossRoomName,
      activeBattle: { npc: { name: "铁臂王三" }, isBoss: true, roomName: bossRoomName, reward: { money: 40, exp: 8, pot: 8 } } };
    const out = applyMapBattleResult(rs, { outcome: "win", playerHp: 80 });
    expect(out.marketChampion).toBe(true);
    expect(out.bossDefeated).toBeFalsy();
    expect(out.status).toBe("exploring");
    // 回首领房：热闹度不足只有「先去集上转转」
    const hyd = hydrateGridRoomEvent({ ...out, current: bossRoomName }, bossRoomName, out.map.rooms[bossRoomName], MARKET_FAIR_CONFIG);
    expect(hyd.options[0].leaveBossRoom).toBe(true);
    // 热闹度≥3且有吃食 → 喂食选项
    const rich = { ...out, envTags: { buzz: { level: 3 } }, loot: { ...out.loot, items: [...(out.loot?.items || []), "青稞饼"] } };
    const hyd2 = hydrateGridRoomEvent({ ...rich, current: bossRoomName }, bossRoomName, rich.map.rooms[bossRoomName], MARKET_FAIR_CONFIG);
    expect(hyd2.options[0].beatAction).toBe("pearlFeed");
  });

  it("pearlFeed 闸：热闹度不足/无吃食拒落账；满足后喂食胜利收束且好感+6", () => {
    let rs = mkRun("feed");
    rs = { ...rs, marketChampion: true, envTags: { buzz: { level: 2 } }, loot: { money: 0, items: ["青稞饼"] } };
    const gate = BEAT_ACTIONS.pearlFeed.gate(rs, { food: "青稞饼" }, { config: MARKET_FAIR_CONFIG });
    expect(gate.refuse).toBeTruthy();
    // 热闹度达标
    rs = { ...rs, envTags: { buzz: { level: 3 } } };
    const gate2 = BEAT_ACTIONS.pearlFeed.gate(rs, { food: "青稞饼" }, { config: MARKET_FAIR_CONFIG });
    expect(gate2.refuse).toBeUndefined();
    const res = settleBeatAction(rs, { kind: "pearlFeed", option: { food: "青稞饼" } }, { narratedText: "珍珠就着你的手大嚼。" });
    expect(res.applied).toBe(true);
    expect(res.runState.favorDeltas.resident_pearl).toBe(6);
    expect(res.runState.pearlFed).toBe(true);
    expect(res.runState.status).toBe("victory");
    expect(res.runState.usedItems || []).not.toContain("青稞饼"); // loot 路径：不进 usedItems 防误扣背包同名食
    expect((res.runState.loot.items || []).includes("青稞饼")).toBe(false);
    // 背包路径：playerInv 是 run 内快照，必须记 usedItems 结算时才真扣
    let rsB = mkRun("feedB");
    rsB = { ...rsB, marketChampion: true, envTags: { buzz: { level: 3 } }, loot: { money: 0, items: [] }, playerInv: ["青稞饼"] };
    const resB = settleBeatAction(rsB, { kind: "pearlFeed", option: { food: "青稞饼" } }, { narratedText: "珍珠大嚼。" });
    expect(resB.applied).toBe(true);
    expect(resB.runState.usedItems).toContain("青稞饼");
    expect((resB.runState.playerInv || []).includes("青稞饼")).toBe(false);
    // 空正文拒落账
    const res2 = settleBeatAction(rs, { kind: "pearlFeed", option: { food: "青稞饼" } }, { narratedText: "" });
    expect(res2.applied).toBe(false);
  });

  it("stallBuy 闸：钱不够拒、成交扣钱入囊热闹度+1、空正文零落账", () => {
    let rs = mkRun("stall");
    const region = MARKET_FAIR_CONFIG.specialtyStalls[0].region;
    const item = MARKET_FAIR_CONFIG.specialtyStalls[0].items[0];
    rs = { ...rs, loot: { money: 0, items: [] }, playerInv: [] };
    // 没钱
    const g0 = BEAT_ACTIONS.stallBuy.gate(rs, { region, itemName: item.name, price: item.price }, { config: MARKET_FAIR_CONFIG });
    expect(g0.refuse).toBeTruthy();
    // 有钱
    rs = { ...rs, loot: { money: 100, items: [] } };
    const g1 = BEAT_ACTIONS.stallBuy.gate(rs, { region, itemName: item.name, price: item.price }, { config: MARKET_FAIR_CONFIG });
    expect(g1.refuse).toBeUndefined();
    const res = settleBeatAction(rs, { kind: "stallBuy", option: { region, itemName: item.name, price: item.price } }, { narratedText: "成交。" });
    expect(res.applied).toBe(true);
    expect(res.runState.envTags.buzz.level).toBe(1);
    expect(res.runState.loot.items.some((x) => (typeof x === "string" ? x : x?.name) === item.name)).toBe(true);
  });

  it("stallBuy 伪造 price 不生效——按册价扣钱；货不在册拒落账", () => {
    let rs = mkRun("forge");
    const region = MARKET_FAIR_CONFIG.specialtyStalls[0].region;
    const item = MARKET_FAIR_CONFIG.specialtyStalls[0].items[0];
    rs = { ...rs, loot: { money: 100, items: [] }, playerInv: [] };
    const moneyBefore = rs.loot.money;
    // 伪造 price:1——settle 仍按册价 item.price 扣
    const res = settleBeatAction(rs, { kind: "stallBuy", option: { region, itemName: item.name, price: 1 } }, { narratedText: "成交。" });
    expect(res.applied).toBe(true);
    expect(moneyBefore - res.runState.loot.money).toBe(item.price);
    // 货不在册——settle 原样返回（零落账）
    const res2 = settleBeatAction(rs, { kind: "stallBuy", option: { region, itemName: "不存在的货", price: 1 } }, { narratedText: "成交。" });
    expect(res2.runState).toBe(rs);
  });

  it("wifeTreat 闸与落账：按 npcId 记好感、热闹度+1、重复房拒", () => {
    let rs = mkRun("wife");
    rs = { ...rs, loot: { money: 100, items: [] } };
    const w = MARKET_FAIR_CONFIG.wifeEncounters[0];
    const res = settleBeatAction(rs, { kind: "wifeTreat", option: { npcId: w.npcId, npcName: "x" } }, { narratedText: "叙事。" });
    expect(res.applied).toBe(true);
    expect(res.runState.favorDeltas[w.npcId]).toBe(4);
    expect(res.runState.envTags.buzz.level).toBe(1);
  });

  it("syncDungeonWorld：大集 bossDefeated 恒 false、次日新集", () => {
    const rs = { ...mkRun("world"), districtKey: "村口大集", bossDefeated: true, unlockedExits: [], openedChests: [], clearedRooms: [] };
    const w = syncDungeonWorld({}, rs, { time: 0 });
    expect(w.bossDefeated).toBe(false);
    expect(w.expiresAtDay).toBe(w.bossClearedDay === null ? w.expiresAtDay : w.expiresAtDay); // 占位防呆
    expect(w.expiresAtDay).toBe(2); // time 0 → 当日为 day1，次日新集 = 2
  });
});

describe("U4 热闹度只按行为涨", () => {
  it("仅进房/移动不涨热闹度——envTags 引用不变", async () => {
    const { genDungeonMap } = await import("./genMap.js");
    const { startMapRun, moveRoom } = await import("./mapRun.js");
    const { MARKET_FAIR_CONFIG } = await import("../../../plugins/dungeon/data/marketFair.js");
    const world = { seed: 4242, map: genDungeonMap("u4-buzz-test", MARKET_FAIR_CONFIG) };
    const rs = startMapRun("村口大集", 4242, { world, char: { hp: [100, 100], money: 300 } });
    const before = rs.envTags;
    // 找一条可走出口移动一次
    const cur = rs.map.rooms[rs.current];
    const dir = Object.keys(cur.exits || {})[0];
    if (dir) {
      const rs2 = moveRoom(rs, dir).runState;
      expect(rs2.envTags?.buzz?.level ?? 0).toBe(before?.buzz?.level ?? 0);
    } else {
      expect(before?.buzz?.level ?? 0).toBe(0);
    }
  });
});

describe("U4 金蛋共享闸与好感结算", () => {
  it("金蛋当日已领则拒——集市与村口共用 eggAlreadyClaimed 同一条闸", async () => {
    const { gateGoldenEgg } = await import("../../../features/npc/goldenEgg.js");
    const { eggAlreadyClaimed } = await import("../../../domain/rules/npc/goldenEgg.js");
    const duoduo = { name: "元朵朵" };
    const state = { npcState: {}, time: 6, char: { special: { 气运: 5 } }, varTree: {} };
    // 第一次在「村口」领奖成功
    const first = gateGoldenEgg(state, duoduo);
    expect(first.pass).toBe(true);
    // 把签到落进 npcState（模拟 changes 应用）
    const { eggGameDay, GOLDEN_EGG_STATE_KEY } = await import("../../../domain/rules/npc/goldenEgg.js");
    const npcState2 = { ...state.npcState, [GOLDEN_EGG_STATE_KEY]: { lastDay: eggGameDay(state.time) } };
    expect(eggAlreadyClaimed(npcState2, state.time)).toBe(true);
    // 第二次在「大集」（同一 npcState/时间轴）被拒——共享闸生效
    const second = gateGoldenEgg({ ...state, npcState: npcState2 }, duoduo);
    expect(second.pass).toBe(false);
    expect(second.alreadyClaimed).toBe(true);
  });

  it("settleMapRun 把 favorDeltas 写进 varTree 角色好感度；空 favorDeltas 不动 varTree 引用", async () => {
    const { settleMapRun } = await import("../../../features/dungeon/logic.js");
    const baseVarTree = { 角色: { 梅朵: { 好感度: 10 } }, 世界: {} };
    const state = {
      varTree: baseVarTree, inv: [], flags: [], time: 6, char: { hp: [100, 100] },
      npcState: {}, room: { name: "鱼定村" }, innerRoomName: "村口",
    };
    const runVictory = {
      status: "victory", outcome: "victory", districtKey: "村口大集",
      loot: { money: 10, exp: 2, pot: 1, items: [] }, log: [],
      favorDeltas: { resident_meiduo: 3 },
      bossDefeated: true,
    };
    const res = settleMapRun(state, runVictory);
    const nextTree = typeof res.changes?.varTree === "function" ? res.changes.varTree(state.varTree) : res.changes?.varTree;
    expect(nextTree?.角色?.梅朵?.好感度).toBe(13);
    // 空 favorDeltas：好感结算不写 varTree（梅朵保持 10 或根本无 varTree 变更）
    const runNoFavor = { ...runVictory, favorDeltas: {} };
    const res2 = settleMapRun(state, runNoFavor);
    const tree2 = typeof res2.changes?.varTree === "function" ? res2.changes.varTree(state.varTree) : res2.changes?.varTree;
    expect(tree2?.角色?.梅朵?.好感度 ?? 10).toBe(10);
    expect(res2.logs.some((l) => l.text.includes("好感"))).toBe(false);
  });
});

describe("U4 Review 回归——legacy 不崩/重水合喂食闸/存档键不丢", () => {
  it("legacy createDungeonRun 空池不崩（grid 宫通用）", async () => {
    const { createDungeonRun } = await import("./engine.js");
    const r = createDungeonRun("yuding_market_fair", { char: { hp: [100, 100] } });
    expect(r).toBeTruthy();
    expect(Array.isArray(r.choices)).toBe(true);
  });

  it("擂台胜后回首领房重水合出喂食闸（resolved 战斗事件不留存）", async () => {
    const { genDungeonMap } = await import("./genMap.js");
    const { startMapRun, moveRoom, hydrateGridRoomEvent } = await import("./mapRun.js");
    const world = { seed: 7, map: genDungeonMap("u4-pearl-rehyd", MARKET_FAIR_CONFIG) };
    let rs = startMapRun("村口大集", 7, { world, char: { hp: [100, 100], money: 300 } });
    // 模拟：首领房战斗已 resolved，擂台胜置 marketChampion
    const bossRoom = Object.keys(rs.map.rooms).find((k) => rs.map.rooms[k].roomKind === "boss");
    rs = {
      ...rs,
      marketChampion: true,
      envTags: { buzz: { level: 3 } },
      loot: { money: 0, items: ["青稞饼"] },
      map: {
        ...rs.map,
        rooms: { ...rs.map.rooms, [bossRoom]: { ...rs.map.rooms[bossRoom], roomEvent: { kind: "boss", resolved: true, options: [] } } },
      },
    };
    // 走两步移动触发重水合路径：直接调 hydrateGridRoomEvent 验证闸仍在
    const ev = hydrateGridRoomEvent(rs, bossRoom, rs.map.rooms[bossRoom], MARKET_FAIR_CONFIG);
    expect(ev.options.some((o) => o.beatAction === "pearlFeed")).toBe(true);
    // moveRoom 进首领房：pearlPending 重水合覆盖 resolved 事件
    const neighbor = Object.entries(rs.map.rooms).find(([, r]) => (r.exits || {}) && Object.values(r.exits || {}).includes(bossRoom));
    if (neighbor) {
      rs = { ...rs, current: neighbor[0], status: "exploring" };
      const dir = Object.entries(neighbor[1].exits).find(([, t]) => t === bossRoom)?.[0];
      const rs2 = moveRoom(rs, dir).runState;
      const evNow = rs2.map.rooms[bossRoom].roomEvent;
      expect(evNow?.resolved).toBe(false);
      expect(evNow?.options?.some((o) => o.beatAction === "pearlFeed" || o.leaveBossRoom)).toBe(true);
    }
  });

  it("deserializeMapRun 保留 marketChampion/pearlFed/favorDeltas", async () => {
    const { deserializeMapRun } = await import("./mapRun.js");
    const data = {
      districtKey: "村口大集", seed: 1,
      map: { anchor: "a", rooms: { a: { desc: "x", exits: {} } } },
      current: "a", marketChampion: true, pearlFed: true,
      favorDeltas: { resident_pearl: 6 }, hp: [80, 100],
    };
    const rs = deserializeMapRun(data);
    expect(rs.marketChampion).toBe(true);
    expect(rs.pearlFed).toBe(true);
    expect(rs.favorDeltas.resident_pearl).toBe(6);
  });

  it("金蛋迟到回包的热闹度只砸原 run——退集/换宫/重进作废（Review 修）", async () => {
    const { buzzBumpIfSameRun } = await import("./mapRun.js");
    const mkRun = (runId) => ({ runId, map: { gridSize: 3 }, envTags: { buzz: { level: 1 } } });
    const claim = mkRun("r1");
    // 同 run：+1
    const bumped = buzzBumpIfSameRun(claim, mkRun("r1"));
    expect(bumped.envTags.buzz.level).toBe(2);
    // 换宫/重进（runId 变了）：null 不动账
    expect(buzzBumpIfSameRun(claim, mkRun("r2"))).toBeNull();
    // 无 run（已退集）：null
    expect(buzzBumpIfSameRun(claim, null)).toBeNull();
    // claimRun 无 runId（异常档）：null
    expect(buzzBumpIfSameRun({ map: { gridSize: 3 } }, mkRun("r1"))).toBeNull();
  });
});
