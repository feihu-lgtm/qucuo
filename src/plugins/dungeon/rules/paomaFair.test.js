// PAOMA-5a 跑马会期副本行为验收：13×13 六分区确定性落位、三日会期开张/推钟幂等、
// 草草收场扣秩序（婚礼/红事变体仍扣礼数）、真实到场/移动/仪程/会场行动耗时与计量条、系统态不进 AI 可写面。
import { describe, expect, it } from "vitest";
import {
  buildPaomaFairConfig, fairAct, fairEnter, fairMove, fairOf, fairRite, FAIR_ZONES, FAIR_KEEP_EDITIONS,
  paomaFairMap, paomaFairWindow, tickPaomaFair, validatePaomaFairConfig,
} from "./paomaFair.js";
import { advanceCeremonyClock, isCeremonyRoomOpen, RUSH_PENALTY, startCeremony, validateCeremonyLayout } from "./ceremony.js";
import { buildWeddingConfig } from "./weddingFeast.js";
import { buildVariantConfig, VARIANT_KINDS } from "./feastVariants.js";
import { FIELDS } from "../../../domain/rules/state/fields.js";

const t = (day, hour = 0) => (day - 1) * 24 + hour;
const AT = "后山平台";
const open = (time) => tickPaomaFair(undefined, { time, roomName: AT });

// 会场内按当阶段开着的房走 BFS，返回方向序列（测试辅助，不进产品码）。
function pathTo(monthIndex, fair, from, to) {
  const cfg = buildPaomaFairConfig(monthIndex);
  const map = paomaFairMap(monthIndex);
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const [dir, next] of Object.entries(map.rooms[cur].exits)) {
      if (prev.has(next) || !isCeremonyRoomOpen(cfg, map, fair, next)) continue;
      prev.set(next, [cur, dir]);
      queue.push(next);
    }
  }
  const dirs = [];
  for (let cur = to; prev.get(cur); cur = prev.get(cur)[0]) dirs.unshift(prev.get(cur)[1]);
  return dirs;
}
function walk(pf, time, to) {
  const m = paomaFairWindow(time).monthIndex;
  let cur = pf;
  let tm = time;
  for (const dir of pathTo(m, fairOf(cur, m), fairOf(cur, m).cursor.room, to)) {
    const out = fairMove(cur, { time: tm, roomName: AT, dir });
    expect(out.ok).toBe(true);
    cur = out.paomaFestival;
    tm += out.hours;
  }
  return { pf: cur, time: tm };
}

describe("PAOMA-5a 会期配置与地图", () => {
  it("独立校验器通过；kind/计量条/扣秩序缺一即报错", () => {
    expect(validatePaomaFairConfig(buildPaomaFairConfig(1))).toEqual({ ok: true, errors: [] });
    expect(validatePaomaFairConfig({ ...buildPaomaFairConfig(1), kind: "ceremony" }).ok).toBe(false);
    expect(validatePaomaFairConfig({ ...buildPaomaFairConfig(1), riteMeter: "礼数" }).ok).toBe(false);
    expect(validatePaomaFairConfig({ ...buildPaomaFairConfig(1), meters: [{ key: "人气", max: 100, start: 50 }] }).ok).toBe(false);
  });

  it("十二届 13×13 地图均合法、确定性；六分区落为按阶段开闭的限时房", () => {
    for (let m = 1; m <= 12; m++) {
      const cfg = buildPaomaFairConfig(m);
      const map = paomaFairMap(m);
      expect(map.gridSize).toBe(13);
      expect(validateCeremonyLayout(cfg, map)).toEqual([]);
      for (const zone of Object.values(FAIR_ZONES)) expect(map.rooms[zone]?.roomKind).toBe("ceremony_stage");
      expect(Object.keys(map.rooms).some((n) => n.includes("号窟"))).toBe(false);
    }
    expect(paomaFairMap(3).rooms[FAIR_ZONES.saima].stageId).toBe("zheng");
    expect(paomaFairMap(3).rooms[FAIR_ZONES.teaHorse].stageId).toBe("kai");
    expect(paomaFairMap(3).rooms[FAIR_ZONES.nightMarket].stageId).toBe("ye");
  });
});

describe("PAOMA-5a 世界规则只开张推钟", () => {
  it("会期 = 第 28/29/30 日，正日仍是第 30 日", () => {
    expect(paomaFairWindow(t(27, 23)).open).toBe(false);
    expect(paomaFairWindow(t(28, 0))).toMatchObject({ open: true, monthIndex: 1, dayIndex: 0, startHour: t(28, 0) });
    expect(paomaFairWindow(t(30, 23))).toMatchObject({ open: true, dayIndex: 2 });
    expect(paomaFairWindow(t(31, 0)).open).toBe(false);
    expect(paomaFairWindow(t(58, 5))).toMatchObject({ open: true, monthIndex: 2, startHour: t(58, 0) });
  });

  it("窗口外零变化；开张后同一时辰重跑零变化（幂等）", () => {
    expect(tickPaomaFair(undefined, { time: t(27, 12), roomName: AT })).toBeNull();
    const pf = open(t(28, 3));
    const fair = fairOf(pf, 1);
    expect(fair).toMatchObject({ kind: "paomaFair", status: "running", cursor: null, meters: { 人气: 50, 秩序: 60 } });
    expect(fair.clock).toMatchObject({ stageIndex: 0, hour: t(28, 3), stageStartHour: t(28, 0) });
    expect(tickPaomaFair(pf, { time: t(28, 3), roomName: AT })).toBeNull();
    expect(pf.authorityScore).toBeUndefined();
  });

  it("既有 paomaFestival 字段原样保留，只挂 fair 子态", () => {
    const base = { authorityScore: 70, lastMonthIndex: 1, contests: { a: 1 }, midnight: { b: 2 } };
    const pf = tickPaomaFair(base, { time: t(28, 1), roomName: AT });
    expect(pf).toMatchObject(base);
    expect(Object.keys(pf.fair)).toEqual(["1"]);
  });

  it("没人办仪程：开集到点草草收场扣秩序、人气不动；三日到点散场", () => {
    const day29 = tickPaomaFair(open(t(28, 0)), { time: t(29, 1), roomName: AT });
    const f = fairOf(day29, 1);
    expect(f.clock.stageIndex).toBe(1);
    expect(f.meters).toEqual({ 人气: 50, 秩序: 60 - 2 * RUSH_PENALTY });
    const ended = fairOf(tickPaomaFair(day29, { time: t(31, 0), roomName: AT }), 1);
    expect(ended.status).toBe("ended");
    expect(ended.meters.人气).toBe(50);
  });

  it("跳过整届后补钟也确定；仅保留最近三届", () => {
    let pf;
    for (let m = 1; m <= 5; m++) pf = tickPaomaFair(pf, { time: t(m * 30 - 2, 0), roomName: AT }) || pf;
    expect(Object.keys(pf.fair).map(Number)).toEqual([3, 4, 5].slice(-FAIR_KEEP_EDITIONS));
  });

  it("玩家离开后山平台，世界规则清落脚，回来须重新进场", () => {
    const entered = fairEnter(open(t(28, 2)), { time: t(28, 2), roomName: AT, entrance: "participant" });
    const left = tickPaomaFair(entered.paomaFestival, { time: t(28, 3), roomName: "天都镇" });
    expect(fairOf(left, 1).cursor).toBeNull();
    expect(fairMove(left, { time: t(28, 3), roomName: AT, dir: "n" }).refuse).toBe("先进场再走动。");
  });
});

describe("PAOMA-5a 草草收场计量条（riteMeter 回归锁）", () => {
  const rush = (cfg) => advanceCeremonyClock(cfg, startCeremony(cfg, "s", { startHour: 0 }), cfg.floors[0].hours);
  it("婚礼仍扣礼数", () => {
    const cfg = buildWeddingConfig({ id: "w", district: "鱼定村" });
    const s = rush(cfg);
    const start = Object.fromEntries(cfg.meters.map((m) => [m.key, m.start]));
    expect(s.meters.礼数).toBe(start.礼数 - cfg.floors[0].rites.length * RUSH_PENALTY);
  });
  it("六种红事变体仍扣礼数", () => {
    for (const kind of VARIANT_KINDS) {
      const cfg = buildVariantConfig(kind, { id: `v_${kind}`, district: "鱼定村" });
      const s = rush(cfg);
      const start = cfg.meters.find((m) => m.key === "礼数").start;
      expect(s.meters.礼数).toBe(start - cfg.floors[0].rites.length * RUSH_PENALTY);
    }
  });
  it("跑马会期扣秩序、无礼数条", () => {
    const s = rush(buildPaomaFairConfig(1));
    expect(s.meters).toEqual({ 人气: 50, 秩序: 60 - 2 * RUSH_PENALTY });
  });
});

describe("PAOMA-5a 玩家本人到场推进", () => {
  it("不在后山平台不能进场；会期外不能进场；进场耗时且落脚入口房", () => {
    expect(fairEnter(undefined, { time: t(28, 2), roomName: "天都镇", entrance: "participant" }).ok).toBe(false);
    expect(fairEnter(undefined, { time: t(20, 2), roomName: AT, entrance: "participant" }).ok).toBe(false);
    const out = fairEnter(undefined, { time: t(28, 2), roomName: AT, entrance: "organizer" });
    expect(out).toMatchObject({ ok: true, hours: 1, room: "会首大帐", entrance: "organizer" });
    expect(fairOf(out.paomaFestival, 1).cursor).toEqual({ entrance: "organizer", room: "会首大帐" });
    expect(fairEnter(out.paomaFestival, { time: t(28, 3), roomName: AT, entrance: "participant" }).ok).toBe(false);
  });

  it("仪程必须本人走到落点房才办得成；办成计入计量条且同一仪程不重复", () => {
    // 开集阶段共 24 时辰，入场后走到茶马大集最短路可达 23 步：从开集时辰起步才走得到。
    const entered = fairEnter(undefined, { time: t(28, 0), roomName: AT, entrance: "participant" });
    expect(fairRite(entered.paomaFestival, { time: t(28, 1), roomName: AT, riteId: "验马" }).refuse).toBe("得亲自到茶马大集去办。");
    const at = walk(entered.paomaFestival, t(28, 0), FAIR_ZONES.teaHorse);
    const done = fairRite(at.pf, { time: at.time, roomName: AT, riteId: "验马" });
    expect(done).toMatchObject({ ok: true, hours: 1, meter: "秩序", delta: 4 });
    expect(fairOf(done.paomaFestival, 1).doneRites).toEqual(["验马"]);
    expect(fairRite(done.paomaFestival, { time: at.time + 1, roomName: AT, riteId: "验马" }).ok).toBe(false);
  });

  it("未到阶段的分区走不进、仪程不让办", () => {
    const entered = fairEnter(undefined, { time: t(28, 2), roomName: AT, entrance: "participant" });
    const m = paomaFairMap(1);
    const fair = fairOf(entered.paomaFestival, 1);
    expect(pathTo(1, fair, "会场彩门", FAIR_ZONES.saima)).toEqual([]);
    expect(isCeremonyRoomOpen(buildPaomaFairConfig(1), m, fair, FAIR_ZONES.saima)).toBe(false);
    expect(fairRite(entered.paomaFestival, { time: t(28, 3), roomName: AT, riteId: "鸣锣开赛" }).ok).toBe(false);
  });

  it("颁彩须等正日傍晚；到点后在主看台办成", () => {
    const entered = fairEnter(undefined, { time: t(30, 0), roomName: AT, entrance: "participant" });
    const at = walk(entered.paomaFestival, t(30, 1), "主看台终点线");
    expect(at.time).toBeLessThan(t(30, 19));
    expect(fairRite(at.pf, { time: t(30, 19), roomName: AT, riteId: "颁彩" }).refuse).toContain("颁彩");
    const ok = fairRite(at.pf, { time: t(30, 20), roomName: AT, riteId: "颁彩" });
    expect(ok).toMatchObject({ ok: true, meter: "人气", delta: 6 });
  });

  it("会场行动按入场身份分流，只在开着的分区，同房同日一次", () => {
    const entered = fairEnter(undefined, { time: t(29, 2), roomName: AT, entrance: "artisan" });
    expect(fairAct(entered.paomaFestival, { time: t(29, 3), roomName: AT, act: "吆喝" }).ok).toBe(false);
    const at = walk(entered.paomaFestival, t(29, 3), FAIR_ZONES.nightMarket);
    expect(fairAct(at.pf, { time: at.time, roomName: AT, act: "捧场" }).refuse).toBe("你这身份办不了这事。");
    const ok = fairAct(at.pf, { time: at.time, roomName: AT, act: "吆喝" });
    expect(ok).toMatchObject({ ok: true, meter: "人气", delta: 3, hours: 1 });
    expect(fairAct(ok.paomaFestival, { time: at.time + 1, roomName: AT, act: "吆喝" }).refuse).toBe("今日在这儿已经做过了。");
  });

  it("裁决先把钟补到当下：已过开集的旧状态不能再按开集办仪程", () => {
    const entered = fairEnter(undefined, { time: t(28, 0), roomName: AT, entrance: "participant" });
    const at = walk(entered.paomaFestival, t(28, 0), FAIR_ZONES.teaHorse);
    expect(fairRite(at.pf, { time: t(29, 1), roomName: AT, riteId: "验马" }).ok).toBe(false);
  });
});

describe("PAOMA-5a 系统态不进 AI 可写面", () => {
  it("字段登记表无 paomaFestival 路径，会期不写 世界.盛事", () => {
    expect(Object.keys(FIELDS).some((k) => k.includes("paomaFestival") || k.includes("paomaFair"))).toBe(false);
    const pf = open(t(28, 0));
    expect(JSON.stringify(pf)).not.toContain("varTree");
  });
});
