import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRngState, setRngState, setSeed } from "../../../utils/rng.js";
import { createWorldRules } from "../../../engine/worldRules.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { getScheduledNpcs } from "../../data/npc/npcPool.js";
import { travelByCarriage } from "../../../features/buildings/logic.js";
import { timeAdvanceRule } from "../time/rules.js";
import { residentNpcRule } from "./rules.js";
import { hydrateRoomNpcs } from "./cacheRef.js";
import { buildInitialGameState } from "../../../engine/newGame.js";

const importedRegistry = {
  getImportedForDistrict: () => [],
  getImportedResidentNames: () => [],
};

let previousRngState;

beforeEach(() => {
  previousRngState = getRngState();
});

afterEach(() => {
  setRngState(previousRngState);
});

const makeState = () => ({
  char: { special: { 气运: 5 } },
  companionState: {},
  flags: [],
  importedVer: 0,
  questProgress: {},
  room: { name: "鱼定村", npcs: [] },
  time: 6,
});

function getResidents() {
  const state = makeState();
  const result = residentNpcRule.run(state, { importedRegistry });
  return result.changes.room(state.room).npcs;
}

describe("resident NPC world rule", () => {
  it("escort target that is a resident still shows up when an old save cached him elsewhere", () => {
    setSeed(42);
    const state = {
      ...makeState(),
      room: { name: "天都镇", npcs: [] },
      questProgress: { eq_lizhang_tiandu: { active: true } },
    };
    const roomMapRef = { current: { 锦官城: { npcs: [{ name: "李掌柜" }] } } };
    const result = residentNpcRule.run(state, { importedRegistry, roomMap: roomMapRef.current });
    const names = result.changes.room(state.room).npcs.map((npc) => npc.name);
    expect(names.filter((n) => n === "李掌柜")).toHaveLength(1);
  });

  it("relocated resident leaves her old district cache behind", () => {
    setSeed(42);
    const roomMapRef = { current: { 锦官城: { npcs: [{ name: "唐老太" }] } } };
    const tangbao = { ...makeState(), room: { name: "蜀南唐堡", npcs: [] } };
    const atTangbao = residentNpcRule.run(tangbao, { importedRegistry, roomMap: roomMapRef.current });
    expect(atTangbao.changes.room(tangbao.room).npcs.map((npc) => npc.name)).toContain("唐老太");

    const jinguan = { ...makeState(), room: { name: "锦官城", npcs: [{ name: "唐老太" }] } };
    const atJinguan = residentNpcRule.run(jinguan, { importedRegistry, roomMap: {} });
    expect(atJinguan.changes.room(jinguan.room).npcs.map((npc) => npc.name)).not.toContain("唐老太");

    const imported = { ...makeState(), room: { name: "锦官城", npcs: [{ name: "唐老太", imported: true }] } };
    const keep = residentNpcRule.run(imported, { importedRegistry, roomMap: {} });
    expect(keep.changes.room(imported.room).npcs.map((npc) => npc.name)).toContain("唐老太");
  });

  it("injects scheduled and fixed residents with combat data", () => {
    setSeed(42);
    const residents = getResidents();
    const fixedNames = new Set(getResidentNpcs("鱼定村").map((npc) => npc.name));

    expect(residents.some((npc) => fixedNames.has(npc.name))).toBe(true);
    expect(residents.every((npc) => npc.moveset && npc.carriedItems && npc.combatStats)).toBe(true);
  });

  it("produces the same seeded roster and inner-room assignments", () => {
    setSeed(42);
    const first = getResidents().map(({ name, innerRoom }) => [name, innerRoom]);
    setSeed(42);
    const second = getResidents().map(({ name, innerRoom }) => [name, innerRoom]);

    expect(second).toEqual(first);
  });

  it("does not rerun injection when only room.npcs identity changes", () => {
    const state = makeState();
    const rule = { ...residentNpcRule, run: vi.fn(residentNpcRule.run) };
    const runner = createWorldRules([rule], {
      getState: () => state,
      ctx: { importedRegistry },
      applyResult: (result) => {
        state.room = result.changes.room(state.room);
      },
    });

    runner.check();
    state.room = { ...state.room, npcs: [...state.room.npcs] };
    runner.check();

    expect(rule.run).toHaveBeenCalledTimes(1);
  });

  it("reuses hydrated residents without consuming RNG on a later dependency change", () => {
    setSeed(42);
    const state = makeState();
    const first = residentNpcRule.run(state, { importedRegistry });
    state.room = first.changes.room(state.room);
    const checkpoint = getRngState();

    residentNpcRule.run({
      ...state,
      flags: [...state.flags],
      questProgress: { ...state.questProgress },
    }, { importedRegistry });

    expect(getRngState()).toBe(checkpoint);
  });

  it("does not reinject a resident after a pursuit moves them to another cached room", () => {
    setSeed(42);
    const homeState = makeState();
    const homeResult = residentNpcRule.run(homeState, { importedRegistry });
    const homeNpcs = homeResult.changes.room(homeState.room).npcs;
    const residentName = getResidentNpcs("鱼定村")[0].name;
    const roomMapRef = { current: { 鱼定村: { items: [], npcs: homeNpcs } } };
    const awayState = {
      ...makeState(),
      time: 31,
      room: { name: "玉泉寨", items: [], npcs: [] },
      varTree: { 角色: { [residentName]: { 生气状态: { active: true, turnsLeft: 1 } } } },
    };
    const pursuit = timeAdvanceRule.run(awayState, {
      firstRun: false,
      previousDeps: [30, awayState.room.npcs],
      roomMap: roomMapRef.current,
    });
    const homeAgain = {
      ...makeState(),
      room: { ...homeState.room, items: pursuit.roomMap.鱼定村.items, npcs: pursuit.roomMap.鱼定村.npcs },
    };
    const reentry = residentNpcRule.run(homeAgain, {
      importedRegistry,
      roomMap: pursuit.roomMap,
    });
    const homeAfterReentry = reentry.changes.room(homeAgain.room).npcs;
    const cachedOccurrences = Object.values(pursuit.roomMap)
      .flatMap((room) => room.npcs || [])
      .filter((npc) => npc.name === residentName);

    expect(homeAfterReentry.some((npc) => npc.name === residentName)).toBe(false);
    expect(cachedOccurrences).toHaveLength(1);
  });

  it("reinjects residents after carriage arrival despite the district's own cache", () => {
    setSeed(42);
    const visitedState = makeState();
    const visitedNpcs = residentNpcRule.run(visitedState, { importedRegistry })
      .changes.room(visitedState.room).npcs;
    const arrivalTime = 11;
    const scheduledNames = new Set(getScheduledNpcs("鱼定村", arrivalTime).map((npc) => npc.name));
    const residentName = getResidentNpcs("鱼定村").find((npc) => !scheduledNames.has(npc.name)).name;
    const carriage = travelByCarriage({
      ...makeState(),
      time: 6,
      room: { name: "玉泉寨", items: [], npcs: [] },
      mapData: { 鱼定村: {} },
      char: { money: 100, special: { 气运: 5 } },
    }, "鱼定村", 5);
    const arrivalState = {
      ...makeState(),
      time: carriage.changes.time,
      room: carriage.changes.room,
    };
    const result = residentNpcRule.run(arrivalState, {
      importedRegistry,
      roomMap: { 鱼定村: { items: [], npcs: visitedNpcs } },
    });

    expect(carriage.changes.room.npcs).toEqual([]);
    expect(visitedNpcs.some((npc) => npc.name === residentName)).toBe(true);
    expect(result.changes.room(arrivalState.room).npcs.some((npc) => npc.name === residentName)).toBe(true);
  });

  it("depends on imported registry revision, quest progress, and flags", () => {
    const deps = residentNpcRule.deps(makeState());
    // WO-23C4：过滤所读状态进 deps——companionState/宿敌谱变化必须触发重算
    // 游走册（OC 位置真源）亦在 deps 末位
    // WO-25H 活世界六个账本键进 deps 末段（编队册/据点局势/tension/势力战力/势力声誉/人物动态）；DUAL-1 起旗号只走 state.flags
    // P2-8：欢喜擂连胜账；X4：副本占用锁与副本运行态进 deps
    expect(deps).toEqual(["鱼定村", 0, {}, [], 0, {}, undefined, undefined, undefined, undefined, null, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("W-ROAM Review 修：子夜换名单不清驻足锁未过期者", () => {
  it("锁期内的昨日过路人子夜后仍在；锁过期才被清", () => {
    // day0 的过路人（randomPasser=0），time 进到第二天（24+6=30，dayIdx=1）
    const stale = { name: "昨过客", randomPasser: 0, innerRoom: "村口" };
    const state = {
      char: { special: { 气运: 5 } }, companionState: {}, flags: [], importedVer: 0,
      questProgress: {}, room: { name: "鱼定村", npcs: [stale] }, time: 30,
      varTree: { 世界: { 驻足锁: { 昨过客: 35 } } },
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    expect(npcs.some((n) => n.name === "昨过客")).toBe(true);
    // 锁过期（31<=time…驻足锁 35>30 存，34 时 35>34 仍存；测过期态 40>=35）
    const state2 = { ...state, time: 40 };
    const out2 = residentNpcRule.run(state2, { importedRegistry });
    const npcs2 = out2.changes.room(state2.room).npcs;
    expect(npcs2.some((n) => n.name === "昨过客")).toBe(false);
  });

  it("Review 三轮：不在当前时辰样本的游走池客重建时离场，锁未过期保留", () => {
    // 不在池子里的化名池客永不入样本——重建即清；驻足锁未过期者保留
    const stale = { name: "过气池客", isPoolNpc: true, innerRoom: "村口" };
    const locked = { name: "锁中池客", isPoolNpc: true, innerRoom: "村口" };
    const state = {
      char: { special: { 气运: 5 } }, companionState: {}, flags: [], importedVer: 0,
      questProgress: {}, room: { name: "鱼定村", npcs: [stale, locked] }, time: 10,
      varTree: { 世界: { 驻足锁: { 锁中池客: 20 } } },
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    expect(npcs.some((n) => n.name === "过气池客")).toBe(false);
    expect(npcs.some((n) => n.name === "锁中池客")).toBe(true);
  });

  it("Review 四轮：带偷卖痕迹的池客不按样本轮替清——防重复扒窃", () => {
    const looted = { name: "被扒池客", isPoolNpc: true, innerRoom: "村口", carriedItems: [{ name: "银簪", stolen: true }] };
    const state = {
      char: { special: { 气运: 5 } }, companionState: {}, flags: [], importedVer: 0,
      questProgress: {}, room: { name: "鱼定村", npcs: [looted] }, time: 10,
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    expect(npcs.some((n) => n.name === "被扒池客")).toBe(true);
  });

  it("名册时代反转：锁期内冒险者名册除名也保留——位置唯一持久无双身，锁过期才清", () => {
    // 大肥鱼跑路案前：冒险者按日换防，旧 copy 保留会与新驻地当日新身撞双身，故锁不保。
    // 名册时代位置唯一持久，双身风险消除，驻足锁对冒险者一视同仁（用户铁律：
    // 在场的人不许凭空蒸发）。名册除名（已不在本据点）+ 锁未过期 → 仍保留。
    const stale = { name: "昨冒险", adventurerDay: 0, innerRoom: "村口" };
    const state = {
      char: { special: { 气运: 5 } }, companionState: {}, flags: [], importedVer: 0,
      questProgress: {}, room: { name: "鱼定村", npcs: [stale] }, time: 30,
      varTree: { 世界: { 驻足锁: { 昨冒险: 99 } } },
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    expect(npcs.some((n) => n.name === "昨冒险")).toBe(true);
    // 锁过期（time 100 > 99）→ 下一次重建离场
    const state2 = { ...state, time: 100 };
    const out2 = residentNpcRule.run(state2, { importedRegistry });
    const npcs2 = out2.changes.room(state2.room).npcs;
    expect(npcs2.some((n) => n.name === "昨冒险")).toBe(false);
  });
});

describe("名册 Review 修：OC 本尊不受认识排斥 + 随身物快照防重复扒窃", () => {
  const wanderBook = (entries) => ({ 世界: { 游走册: entries } });

  it("玩家认识名册 OC 后她仍按册刷出——本尊唯一身不适用撞名回避", () => {
    // 史燕（IP 池无固定落脚步点）册子在鱼定村；玩家已认识她（进 已认识人物）
    const state = {
      ...makeState(),
      varTree: {
        ...wanderBook({ 史燕: { at: "鱼定村", inner: null, since: 0 } }),
        世界: {
          游走册: { 史燕: { at: "鱼定村", inner: null, since: 0 } },
          已认识人物: ["史燕"],
        },
      },
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    expect(npcs.some((n) => n.name === "史燕"), "认识后仍须刷出").toBe(true);
  });

  it("挪动后新据点重建副本按册上快照补回随身物——已偷物不重置", () => {
    const stolen = [{ name: "银簪子", stolen: true, slot: "equipment" }];
    const state = {
      ...makeState(),
      varTree: wanderBook({ 史燕: { at: "鱼定村", inner: null, since: 0, carrySnapshot: stolen } }),
    };
    const out = residentNpcRule.run(state, { importedRegistry });
    const npcs = out.changes.room(state.room).npcs;
    const her = npcs.find((n) => n.name === "史燕");
    expect(her, "册上在册须刷出").toBeTruthy();
    expect(her.carriedItems.some((e) => e?.name === "银簪子" && e?.stolen)).toBe(true);
  });
});

describe("P2-8 初五擂台注入", () => {
  const tiandu = (time) => ({
    char: { special: { 气运: 5 } },
    companionState: {}, flags: [], importedVer: 0, questProgress: {},
    room: { name: "天都镇", npcs: [] }, time, varTree: {},
  });

  it("初五当天三名打擂者注入天都镇、落座天都香行", () => {
    const result = residentNpcRule.run(tiandu(24 * 4), { importedRegistry });
    expect(result).toBeTruthy();
    const npcs = result.changes.room({ name: "天都镇", npcs: [] }).npcs;
    const arena = npcs.filter((n) => n.arenaBout);
    expect(arena.map((n) => n.arenaBout).sort()).toEqual(["s1", "s2", "s3"]);
    expect(arena.every((n) => n.innerRoom === "天都香行")).toBe(true);
    expect(arena.every((n) => n.spar === true && n.hostile === false)).toBe(true);
  });

  it("非初五零注入；已胜过的不再上台", () => {
    const off = residentNpcRule.run(tiandu(24 * 3), { importedRegistry });
    const offNpcs = off ? off.changes.room({ name: "天都镇", npcs: [] }).npcs : [];
    expect(offNpcs.filter((n) => n.arenaBout)).toEqual([]);
    // 连胜账有 s1：名册剩 s2/s3
    const state = tiandu(24 * 4);
    state.varTree = { 世界: { 欢喜擂: { m1: { wins: ["s1"] } } } };
    const result = residentNpcRule.run(state, { importedRegistry });
    const npcs = result.changes.room({ name: "天都镇", npcs: [] }).npcs;
    expect(npcs.filter((n) => n.arenaBout).map((n) => n.arenaBout).sort()).toEqual(["s2", "s3"]);
  });

  it("隔日重建时昨日擂台副本被清走", () => {
    const state = tiandu(24 * 5);
    state.room.npcs = [{ name: "初五擂·愣头侠客", arenaBout: "s1", spar: true }];
    const result = residentNpcRule.run(state, { importedRegistry });
    if (result) {
      const npcs = result.changes.room(state.room).npcs;
      expect(npcs.some((n) => n.arenaBout)).toBe(false);
    }
  });
});

describe("新开局首回合 TDZ 回归", () => {
  it("首轮写回经 hydrateRoomNpcs 补全 homeResident 后，二轮重建不触发游走册绑定 TDZ", () => {
    const initial = buildInitialGameState(null, 1);
    const state = { ...initial, importedVer: 0, roomCache: {} };
    const first = residentNpcRule.run(state, { importedRegistry });
    const room = hydrateRoomNpcs(first.changes.room(state.room));
    expect(room.npcs.some((n) => n.homeResident)).toBe(true);
    const next = { ...state, room };
    expect(() => residentNpcRule.run(next, { importedRegistry })).not.toThrow();
  });
});
