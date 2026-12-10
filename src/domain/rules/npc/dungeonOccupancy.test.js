import { describe, expect, it } from "vitest";
import {
  occupancyOf,
  isOccupiedInDungeon,
  isInDungeonSession,
  checkInDungeonNpcs,
  releaseDungeonOccupancy,
  pickLocalWandererNames,
} from "./dungeonOccupancy.js";
import { WANDERING_OCS, ocWanderRule } from "./ocWander.js";
import { residentNpcRule } from "./rules.js";
import { maybeStartCrime, streetCrimeRule } from "../livingWorld/streetCrime.js";
import { factionAmbushRule, factionRoomAmbushRule, pickAmbusher } from "../map/ambush.js";
import { tomeAmbushRule } from "../lore/tomeAmbush.js";
import { pactWatchRule, scanPactBreaches } from "../../../features/pigeon/pactWatch.js";
import { rendezvousRule } from "../../../features/pigeon/rendezvous.js";

const mockImportedRegistry = {
  getImportedForDistrict: () => [],
  getImportedResidentNames: () => [],
};

describe("X4 副本人物隔离 · 占用锁与外层静默", () => {
  it("occupancyOf 返回 { [name]: { dungeonId, since } }，同时聚合显式占用锁与活跃地宫探险者", () => {
    const vt = checkInDungeonNpcs({}, "白塔地宫", ["鱼丽"], { since: 48, district: "锦官城" });
    const state = {
      time: 50,
      varTree: vt,
      dungeonShell: { id: "dacaodian_duanan_post", name: "断鞍古驿", mode: "map" },
      dungeonRun: {
        active: {
          districtKey: "断鞍古驿",
          enteredAt: 49,
          adventurers: [
            { name: "燕绾烟", alive: true, recruited: false },
            { name: "已死之人", alive: false, recruited: false },
            { name: "已入队者", alive: true, recruited: true },
          ],
        },
      },
    };
    const occ = occupancyOf(state);
    expect(occ).toEqual({
      鱼丽: { dungeonId: "白塔地宫", since: 48 },
      燕绾烟: { dungeonId: "断鞍古驿", since: 49 },
    });
    expect(isOccupiedInDungeon(state, "鱼丽")).toBe(true);
    expect(isOccupiedInDungeon(state, "已死之人")).toBe(false);
    expect(isOccupiedInDungeon(state, "已入队者")).toBe(false);
  });

  it("pickLocalWandererNames 挑出正好在本据点且未被占用的游走侠客", () => {
    const advA = WANDERING_OCS[0];
    const advB = WANDERING_OCS[1];
    const advC = WANDERING_OCS[2];
    const registry = {
      [advA.name]: { at: "大草甸", inner: null, since: 10 },
      [advB.name]: { at: "大草甸", inner: null, since: 10 },
      [advC.name]: { at: "雅江", inner: null, since: 10 },
    };
    const occupied = { [advB.name]: { dungeonId: "白塔地宫", since: 10 } };
    const locals = pickLocalWandererNames(registry, "大草甸", { occupied });
    expect(locals).toEqual([advA.name]);
  });

  it("签入期间外层名单里看不到该人物（不留分身），离场释放锁后原地恢复", () => {
    const adv = WANDERING_OCS[0];
    const district = "锦官城";
    const baseVarTree = {
      世界: {
        游走册: { [adv.name]: { at: district, inner: null, since: 12 } },
      },
    };
    const baseState = {
      time: 24,
      room: { name: district, npcs: [] },
      flags: [],
      questProgress: {},
      companionState: {},
      char: { special: { 气运: 5 } },
      varTree: baseVarTree,
    };

    // 签入前：外层可见
    const before = residentNpcRule.run(baseState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const npcsBefore = before.changes.room(baseState.room).npcs;
    expect(npcsBefore.some((n) => n.name === adv.name)).toBe(true);

    // 签入副本后：哪怕原本已在 room.npcs 且带驻足锁，外层也立刻清走不出分身
    const lockedVarTree = checkInDungeonNpcs(
      { ...baseVarTree, 世界: { ...baseVarTree.世界, 驻足锁: { [adv.name]: 999 } } },
      "白塔地宫",
      [adv.name],
      { since: 24, district },
    );
    const lockedState = {
      ...baseState,
      room: { name: district, npcs: npcsBefore },
      varTree: lockedVarTree,
    };
    const during = residentNpcRule.run(lockedState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const npcsDuring = during.changes.room(lockedState.room).npcs;
    expect(npcsDuring.some((n) => n.name === adv.name)).toBe(false);

    // 离场释放锁后：游走册原位不动，外层名单原地恢复
    const releasedVarTree = releaseDungeonOccupancy(lockedVarTree, "白塔地宫");
    expect(releasedVarTree.世界.游走册[adv.name].at).toBe(district);
    const afterState = {
      ...baseState,
      room: { name: district, npcs: npcsDuring },
      varTree: releasedVarTree,
    };
    const after = residentNpcRule.run(afterState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const npcsAfter = after.changes.room(afterState.room).npcs;
    expect(npcsAfter.some((n) => n.name === adv.name)).toBe(true);
  });

  it("签入期间 ocWanderRule 暂停该人物游走，释放锁后保留原位", () => {
    const adv = WANDERING_OCS[0];
    const startDistrict = "雅江";
    let varTree = checkInDungeonNpcs(
      { 世界: { 游走册: { [adv.name]: { at: startDistrict, inner: null, since: 1 } } } },
      "沉沙古坞",
      [adv.name],
      { since: 1, district: startDistrict },
    );
    // 连续推进 80 个时辰（玩家不在雅江），被占用者绝不挪窝
    for (let t = 2; t <= 81; t++) {
      const res = ocWanderRule.run(
        { time: t, room: { name: "天都镇", npcs: [] }, varTree, companionState: {} },
        { previousDeps: [t - 1], companionState: {}, roomMap: {} },
      );
      if (res?.changes?.varTree) varTree = res.changes.varTree(varTree);
    }
    expect(varTree.世界.游走册[adv.name].at).toBe(startDistrict);
    const released = releaseDungeonOccupancy(varTree, "沉沙古坞");
    expect(occupancyOf({ varTree: released })[adv.name]).toBeUndefined();
    expect(released.世界.游走册[adv.name].at).toBe(startDistrict);
  });

  it("身处副本会话内时静默外层的市井恶行、野外/房间伏击、怀璧截杀与赴约/契约结算", () => {
    const inDungeonState = {
      time: 100,
      room: { name: "黑风寨", npcs: [] },
      innerRoomName: "广汉·破庙前院·粥棚与竹坪",
      flags: [],
      inv: [{ name: "三江天烹录·蜀卷" }],
      dungeonShell: { id: "white_pagoda_crypt", name: "白塔地宫", mode: "map" },
      dungeonRun: { active: { districtKey: "白塔地宫", status: "exploring" }, worlds: {} },
      varTree: {
        世界: {
          势力声誉: { 黑风寨: -80, 丐帮三星分舵: -80 },
          契约: {
            某侠客: {
              p1: { promise: "送信", bindTurn: 10, deadlineHours: 12, settled: false },
            },
          },
          约会: [
            { id: "r1", npcName: "鱼丽", district: "锦官城", arriveAt: 50, leaveAt: 74, status: "pending", answer: "accept" },
          ],
        },
      },
    };
    expect(isInDungeonSession(inDungeonState)).toBe(true);
    expect(maybeStartCrime(inDungeonState)).toBeNull();
    expect(streetCrimeRule.run(inDungeonState, { firstRun: false })).toBeNull();
    expect(pickAmbusher(inDungeonState, () => 0)).toBeNull();
    expect(factionAmbushRule.run(inDungeonState, { firstRun: false })).toBeNull();
    expect(factionRoomAmbushRule.run(inDungeonState, { firstRun: false })).toBeNull();
    expect(tomeAmbushRule.run(inDungeonState, { firstRun: false })).toBeNull();
    expect(scanPactBreaches(inDungeonState)).toBeNull();
    expect(pactWatchRule.run(inDungeonState, { firstRun: false })).toBeNull();
    expect(rendezvousRule.run(inDungeonState, { firstRun: false })).toBeNull();

    // 离场后恢复正常触发（只看 dungeonShell 是否接管，不看存档槽）
    const outerState = { ...inDungeonState, dungeonShell: null, dungeonRun: { active: null, worlds: {} } };
    expect(isInDungeonSession(outerState)).toBe(false);
    expect(pickAmbusher(outerState, () => 0)).not.toBeNull();
    expect(scanPactBreaches(outerState)).not.toBeNull();
  });

  it("回归 #994-3：读档带着未续探的 dungeonRun.active 但在外层行走（dungeonShell 为 null）时，不静默外层规则也不锁休眠名单", () => {
    const loadedSaveOuterState = {
      time: 100,
      room: { name: "黑风寨", npcs: [] },
      innerRoomName: "广汉·破庙前院·粥棚与竹坪",
      flags: [],
      inv: [{ name: "三江天烹录·蜀卷" }],
      dungeonShell: null,
      dungeonRun: {
        active: {
          districtKey: "白塔地宫",
          status: "exploring",
          enteredAt: 90,
          adventurers: [{ name: "燕绾烟", alive: true, recruited: false }],
        },
        worlds: {},
      },
      varTree: {
        世界: {
          势力声誉: { 黑风寨: -80, 丐帮三星分舵: -80 },
          契约: {
            某侠客: {
              p1: { promise: "送信", bindTurn: 10, deadlineHours: 12, settled: false },
            },
          },
        },
      },
    };
    expect(isInDungeonSession(loadedSaveOuterState)).toBe(false);
    expect(occupancyOf(loadedSaveOuterState)).toEqual({});
    expect(isOccupiedInDungeon(loadedSaveOuterState, "燕绾烟")).toBe(false);
    expect(pickAmbusher(loadedSaveOuterState, () => 0)).not.toBeNull();
    expect(scanPactBreaches(loadedSaveOuterState)).not.toBeNull();
  });

  it("回归 #994-1：常驻人物随身物被扒后签入副本再离场，外层记录完整保留 stolen 标记不重生新货", () => {
    const district = "锦官城";
    const baseState = {
      time: 24,
      room: { name: district, npcs: [] },
      flags: [],
      questProgress: {},
      companionState: {},
      char: { special: { 气运: 5 } },
      varTree: { 世界: {} },
    };

    // 1. 进入锦官城生成常驻 景天
    const init = residentNpcRule.run(baseState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const room0 = init.changes.room(baseState.room);
    const jingtian0 = room0.npcs.find((n) => n.name === "景天");
    expect(jingtian0).toBeTruthy();
    const abacus0 = (jingtian0.carriedItems || []).find((i) => i.name === "缺齿黄杨算盘");
    expect(abacus0).toBeTruthy();

    // 2. 标记 缺齿黄杨算盘 为已扒（stolen: true）
    const roomStolen = {
      ...room0,
      npcs: room0.npcs.map((n) => (n.name !== "景天" ? n : {
        ...n,
        carriedItems: n.carriedItems.map((i) => (i.name === "缺齿黄杨算盘" ? { ...i, stolen: true } : i)),
      })),
    };

    // 3. 签入 锦官鬼市（通过 live dungeonShell + active run 占用 景天）
    const inDungeonState = {
      ...baseState,
      room: roomStolen,
      dungeonShell: { id: "jingguan_ghost_market", name: "锦官鬼市", mode: "map" },
      dungeonRun: {
        active: {
          districtKey: "锦官鬼市",
          enteredAt: 24,
          adventurers: [{ name: "景天", alive: true, recruited: false }],
        },
        worlds: {},
      },
    };
    const during = residentNpcRule.run(inDungeonState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const roomDuring = during.changes.room(inDungeonState.room);
    expect(roomDuring.npcs.some((n) => n.name === "景天")).toBe(false);
    expect(roomDuring.parkedDungeonNpcs?.景天).toBeTruthy();

    // 4. 离场释放占用（dungeonShell 归 null）→ 景天回归且 缺齿黄杨算盘 仍为 stolen: true
    const afterState = {
      ...baseState,
      room: roomDuring,
      dungeonShell: null,
      dungeonRun: { active: null, worlds: {} },
    };
    const after = residentNpcRule.run(afterState, { importedRegistry: mockImportedRegistry, roomMap: {} });
    const roomAfter = after.changes.room(afterState.room);
    const jingtianAfter = roomAfter.npcs.find((n) => n.name === "景天");
    expect(jingtianAfter).toBeTruthy();
    const abacusAfter = (jingtianAfter.carriedItems || []).find((i) => i.name === "缺齿黄杨算盘");
    expect(abacusAfter?.stolen).toBe(true);
    expect(roomAfter.parkedDungeonNpcs).toBeUndefined();
  });
});
