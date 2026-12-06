import { describe, expect, it } from "vitest";
import {
  advanceCeremonyClock, applyCeremonyMeter, ceremonyMap, completeRite, enterCeremony,
  isCeremonyBossLive, isCeremonyRoomOpen, METER_STEP_CAP, moveCeremony, RUSH_PENALTY, startCeremony, validateCeremonyLayout,
} from "./ceremony.js";
import { validateCeremonyConfig, validateGridDungeonConfig } from "../../../plugins/dungeon/data/universalSchema.js";
import {
  ceremonyClockResult, ceremonyMeterResult, ceremonyRiteResult, ceremonyStartResult, readCeremony,
} from "../../../features/dungeon/logic.js";

const seed = (kind, desc) => ({ kind, desc, check: null, dc: 0, outcome: "" });
const CFG = Object.freeze({
  kind: "ceremony", id: "test_wedding", displayName: "测试喜事", outerDistrict: "鱼定村",
  anchor: "主家大门", bossRoom: "正堂", envTag: "feast", gridSize: 13, baseTier: 1, bossStage: "bai",
  prefixPool: ["东", "西", "南", "北", "前", "后"], suffixPool: ["廊", "院", "厢", "棚", "坪", "巷"],
  descPool: ["{name}一", "{name}二", "{name}三"],
  exitsPool: ["甲", "乙", "丙", "丁", "戊", "己"].map((n) => ({ name: `${n}门`, type: "free" })),
  puzzles: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
  enemies: ["闹席恶客", "讨债者", "寻仇者", "抢账箱暗流", "劫会贼匪"].map((name) => ({ name })),
  floors: [
    { id: "ying", label: "迎亲", hours: 2, rites: ["拦门酒"], rooms: ["迎亲路"] },
    { id: "bai", label: "拜堂", hours: 2, rites: ["高堂礼", "敬茶"] },
    { id: "xi", label: "开席", hours: 3, rites: [], rooms: ["偏院夜会"] },
  ],
  meters: [{ key: "场面", max: 100, start: 50 }, { key: "礼数", max: 100, start: 60 }],
  entrances: { participant: "主家大门", artisan: "灶棚", organizer: "礼账台" },
  entrancePools: {
    participant: [seed("meet", "随礼")], artisan: [seed("event", "头菜起锅")], organizer: [seed("event", "唱礼单")],
  },
  eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"].map((k) => seed(k, k)),
});

describe("FEAST-1 盛事地图与布局校验", () => {
  it("配置校验通过，且同 seed 地图逐字节一致、布局零错误", () => {
    expect(validateCeremonyConfig(CFG)).toEqual([]);
    const a = ceremonyMap("s1", CFG);
    expect(JSON.stringify(ceremonyMap("s1", CFG))).toBe(JSON.stringify(a));
    expect(validateCeremonyLayout(CFG, a)).toEqual([]);
    expect(a.entrances).toEqual({ participant: "主家大门", artisan: "灶棚", organizer: "礼账台" });
    expect(a.rooms.迎亲路.stageId).toBe("ying");
    for (let i = 0; i < 40; i++) expect(validateCeremonyLayout(CFG, ceremonyMap(`s${i}`, CFG)), `s${i}`).toEqual([]);
  });

  it("限时房落位不下时按派生 seed 确定性重排，不抛错（s560 回归 + 千种子扫）", () => {
    expect(validateCeremonyLayout(CFG, ceremonyMap("s560", CFG))).toEqual([]);
    expect(JSON.stringify(ceremonyMap("s560", CFG))).toBe(JSON.stringify(ceremonyMap("s560", CFG)));
    for (let i = 0; i < 1000; i++) expect(() => ceremonyMap(`s${i}`, CFG), `s${i}`).not.toThrow();
  });

  it("校验器拒非法配置：缺礼数、入口撞名、阶段时辰越界、专属房撞名、含 nsfw", () => {
    const bad = (patch) => validateCeremonyConfig({ ...CFG, ...patch });
    expect(bad({ meters: [{ key: "场面", max: 100, start: 50 }, { key: "人气", max: 100, start: 0 }] }).join()).toMatch("必含「礼数」");
    expect(bad({ meters: [{ key: "场面", max: 100, start: 120 }, CFG.meters[1]] }).join()).toMatch("越界");
    expect(bad({ entrances: { ...CFG.entrances, organizer: "灶棚" } }).join()).toMatch("三入口");
    expect(bad({ entrances: { ...CFG.entrances, participant: "侧门" } }).join()).toMatch("anchor");
    expect(bad({ floors: [{ ...CFG.floors[0], hours: 0 }, CFG.floors[1]] }).join()).toMatch("整时辰");
    expect(bad({ floors: [{ ...CFG.floors[0], rooms: ["东廊"] }, CFG.floors[1]] }).join()).toMatch("冲突");
    expect(bad({ floors: [CFG.floors[0]] }).join()).toMatch("2–8");
    expect(bad({ bossStage: "nope" }).join()).toMatch("bossStage");
    expect(bad({ eventSeeds: [...CFG.eventSeeds, seed("nsfw", "x")] }).join()).toMatch("nsfw");
    expect(bad({ entrancePools: { ...CFG.entrancePools, artisan: [] } }).join()).toMatch("artisan");
    expect(bad({ gridSize: 15 }).join()).toMatch("13");
    expect(validateGridDungeonConfig(CFG).length).toBeGreaterThan(0);
  });

  it("布局校验拒越界、同格、单向/非邻接通路与不连通", () => {
    const map = ceremonyMap("s1", CFG);
    const clone = () => JSON.parse(JSON.stringify(map));
    const out = clone();
    out.rooms.灶棚.x = 13;
    expect(validateCeremonyLayout(CFG, out).join()).toMatch("越界");
    const dup = clone();
    dup.rooms.灶棚.x = dup.rooms.礼账台.x; dup.rooms.灶棚.y = dup.rooms.礼账台.y;
    expect(validateCeremonyLayout(CFG, dup).join()).toMatch("同格");
    const oneWay = clone();
    const [dir, target] = Object.entries(oneWay.rooms.灶棚.exits)[0];
    delete oneWay.rooms[target].exits[{ n: "s", s: "n", e: "w", w: "e" }[dir]];
    expect(validateCeremonyLayout(CFG, oneWay).join()).toMatch("单向");
    const cut = clone();
    for (const [d, t] of Object.entries(cut.rooms.礼账台.exits)) {
      delete cut.rooms[t].exits[{ n: "s", s: "n", e: "w", w: "e" }[d]];
    }
    cut.rooms.礼账台.exits = {};
    expect(validateCeremonyLayout(CFG, cut).join()).toMatch("走不到");
    const behind = clone();
    const [d0, via] = Object.entries(behind.rooms.迎亲路.exits)[0];
    behind.rooms[via] = { ...behind.rooms[via], roomKind: "ceremony_stage", stageId: "xi" };
    behind.rooms.迎亲路.exits = { [d0]: via };
    for (const [d, t] of Object.entries(map.rooms.迎亲路.exits)) {
      if (t !== via) delete behind.rooms[t].exits[{ n: "s", s: "n", e: "w", w: "e" }[d]];
    }
    expect(validateCeremonyLayout(CFG, behind).join()).toMatch("「迎亲」段入口走不到开着的：迎亲路");
    const missing = clone();
    delete missing.rooms.迎亲路;
    expect(validateCeremonyLayout(CFG, missing).join()).toMatch("迎亲路");
  });
});

describe("FEAST-1 三入口共享计量条", () => {
  it("三入口落脚不同房、事件池各自独立，但看的是同一份 meters 与在场 NPC", () => {
    const map = ceremonyMap("s1", CFG);
    let s = startCeremony(CFG, "s1", { present: ["老孙", "老孙", "才旦"] });
    const views = ["participant", "artisan", "organizer"].map((e) => enterCeremony(CFG, map, s, e));
    expect(views.map((v) => v.room)).toEqual(["主家大门", "灶棚", "礼账台"]);
    expect(new Set(views.map((v) => v.eventPool)).size).toBe(3);
    s = applyCeremonyMeter(CFG, s, "场面", -8, { entrance: "artisan", reason: "头菜烧糊" });
    expect(s.meters.场面).toBe(42);
    expect(s.meterLog.at(-1)).toMatchObject({ key: "场面", delta: -8, entrance: "artisan" });
    s = applyCeremonyMeter(CFG, s, "礼数", 5, { entrance: "organizer" });
    s = applyCeremonyMeter(CFG, s, "场面", 3, { entrance: "participant" });
    expect(s.meters).toEqual({ 场面: 45, 礼数: 65 });
    expect(s.present).toEqual(["老孙", "才旦"]);
    expect(enterCeremony(CFG, map, s, "thief")).toBeNull();
  });

  it("单步幅度上限、夹取 [0,max]、未知条/非数不动、不改入参", () => {
    const s0 = startCeremony(CFG, "s1");
    const frozen = JSON.stringify(s0);
    expect(applyCeremonyMeter(CFG, s0, "场面", 999).meters.场面).toBe(50 + METER_STEP_CAP);
    let s = s0;
    for (let i = 0; i < 5; i++) s = applyCeremonyMeter(CFG, s, "场面", -20);
    expect(s.meters.场面).toBe(0);
    expect(applyCeremonyMeter(CFG, s, "场面", -5)).toBe(s);
    expect(applyCeremonyMeter(CFG, s0, "人气", 5)).toBe(s0);
    expect(applyCeremonyMeter(CFG, s0, "场面", NaN)).toBe(s0);
    expect(JSON.stringify(s0)).toBe(frozen);
  });
});

describe("FEAST-1 仪程钟", () => {
  it("推进确定性：一次推 5 时辰与逐时辰推结果一致；到点切段，未办仪程扣礼数", () => {
    let s = startCeremony(CFG, "s1");
    s = completeRite(CFG, s, "拦门酒");
    s = completeRite(CFG, s, "敬茶");
    expect(s.doneRites).toEqual(["拦门酒"]);
    const once = advanceCeremonyClock(CFG, s, 5);
    let step = s;
    for (let i = 0; i < 5; i++) step = advanceCeremonyClock(CFG, step, 1);
    expect(step).toEqual(once);
    expect(once.clock).toEqual({ stageIndex: 2, hour: 5, stageStartHour: 4 });
    expect(once.meters.礼数).toBe(60 - 2 * RUSH_PENALTY);
    expect(once.meterLog.map((l) => l.reason)).toEqual(["草草收场:高堂礼", "草草收场:敬茶"]);
    expect(advanceCeremonyClock(CFG, s, 0)).toBe(s);
    expect(advanceCeremonyClock(CFG, s, 0.5)).toBe(s);
  });

  it("末段到点散席：只剩三入口开放，计量条与进场冻结", () => {
    const s = advanceCeremonyClock(CFG, startCeremony(CFG, "s1"), 30);
    expect(s.status).toBe("ended");
    expect(s.clock).toEqual({ stageIndex: 2, hour: 7, stageStartHour: 7 });
    let step = startCeremony(CFG, "s1");
    for (let i = 0; i < 30; i++) step = advanceCeremonyClock(CFG, step, 1);
    expect(step).toEqual(s);
    const map = ceremonyMap("s1", CFG);
    expect(isCeremonyRoomOpen(CFG, map, s, "灶棚")).toBe(true);
    expect(isCeremonyRoomOpen(CFG, map, s, "正堂")).toBe(false);
    expect(applyCeremonyMeter(CFG, s, "场面", 5)).toBe(s);
    expect(advanceCeremonyClock(CFG, s, 1)).toBe(s);
    expect(enterCeremony(CFG, map, s, "artisan")).toBeNull();
  });

  it("房间按阶段开闭：迎亲路只在迎亲段、偏院夜会只在开席段；正堂常开，压轴冲突只在拜堂段", () => {
    const map = ceremonyMap("s1", CFG);
    const at = (h) => advanceCeremonyClock(CFG, startCeremony(CFG, "s1"), h);
    const open = (s) => ["迎亲路", "正堂", "偏院夜会"].map((n) => isCeremonyRoomOpen(CFG, map, s, n));
    expect(open(startCeremony(CFG, "s1"))).toEqual([true, true, false]);
    expect(open(at(2))).toEqual([false, true, false]);
    expect(open(at(4))).toEqual([false, true, true]);
    expect([0, 2, 4, 30].map((h) => isCeremonyBossLive(CFG, at(h)))).toEqual([false, true, false, false]);
    const [dir, target] = Object.entries(map.rooms.迎亲路.exits)[0];
    const back = { n: "s", s: "n", e: "w", w: "e" }[dir];
    expect(moveCeremony(CFG, map, startCeremony(CFG, "s1"), { room: target }, back)).toMatchObject({ ok: true, cursor: { room: "迎亲路" } });
    expect(moveCeremony(CFG, map, at(2), { room: target }, back)).toMatchObject({ ok: false, reason: "未开" });
    expect(moveCeremony(CFG, map, at(2), { room: "迎亲路" }, "up")).toMatchObject({ ok: false, reason: "无路" });
  });
});

describe("FEAST-1 applyResult 状态桥", () => {
  const run = (state, result) => ({ ...state, varTree: result.changes.varTree ? result.changes.varTree(state.varTree) : state.varTree });

  it("开场、计量、仪程、推钟都以 changes.varTree 落到 世界.盛事[id]", () => {
    let state = { varTree: { 世界: { 人情: [] } } };
    state = run(state, ceremonyStartResult(state, CFG, "s1"));
    expect(readCeremony(state.varTree, CFG.id).status).toBe("running");
    expect(state.varTree.世界.人情).toEqual([]);
    expect(ceremonyStartResult(state, CFG, "s2").changes).toEqual({});
    state = run(state, ceremonyMeterResult(state, CFG, { key: "场面", delta: -8, entrance: "artisan" }));
    state = run(state, ceremonyRiteResult(state, CFG, "拦门酒"));
    state = run(state, ceremonyClockResult(state, CFG, 2));
    const c = readCeremony(state.varTree, CFG.id);
    expect(c.meters.场面).toBe(42);
    expect(c.clock.stageIndex).toBe(1);
    expect(ceremonyMeterResult(state, CFG, { key: "人气", delta: 3 }).changes).toEqual({});
    expect(ceremonyClockResult({ varTree: {} }, CFG, 2).changes).toEqual({});
  });
});
