// PAOMA-5a 跑马会期副本 paomaFair：年度旗舰三日会期，复用 ceremony 13×13 外壳 + 仪程钟。
// 会期 = 每届筹备周末两日 + 正日（getPaomaCycleInfo 唯一口径），八大赛事仍只在正日不动。
// 系统态挂 state.paomaFestival.fair[monthIndex]，不进 varTree（AI 不可写）。
// 世界规则只开张/推钟；进场、移动、仪程、会场行动全部要玩家本人在后山平台真实到场 + 真实耗时。
import { getPaomaCycleInfo, PAOMA_CYCLE_DAYS } from "../../../domain/rules/festival/paomaSchedule.js";
import {
  advanceCeremonyClock,
  applyCeremonyMeter,
  ceremonyMap,
  completeRite,
  currentStage,
  enterCeremony,
  isCeremonyRoomOpen,
  moveCeremony,
  startCeremony,
  CEREMONY_ENTRANCES,
} from "./ceremony.js";

export const FAIR_DISTRICT = "后山平台";
export const FAIR_DAYS = 3;
export const FAIR_KEEP_EDITIONS = 3;
export const FAIR_STEP_HOURS = 1;

/** 六大空间分区（设计稿 §7）：限时房按会期阶段开闭。 */
export const FAIR_ZONES = Object.freeze({
  saima: "赛马主道",
  archery: "百步箭场",
  wrestle: "摔跤武擂",
  nightMarket: "篝火夜市",
  teaHorse: "茶马大集",
  bigTent: "大帐秘会",
});

export const FAIR_STAGES = Object.freeze([
  { id: "kai", label: "开集", hours: 24, rites: ["立彩门", "验马"], rooms: [FAIR_ZONES.teaHorse] },
  { id: "ye", label: "夜市", hours: 24, rites: ["巡夜"], rooms: [FAIR_ZONES.nightMarket] },
  {
    id: "zheng",
    label: "正日",
    hours: 24,
    rites: ["鸣锣开赛", "颁彩"],
    rooms: [FAIR_ZONES.saima, FAIR_ZONES.archery, FAIR_ZONES.wrestle, FAIR_ZONES.bigTent],
  },
]);

export const FAIR_METERS = Object.freeze([
  { key: "人气", max: 100, start: 50 },
  { key: "秩序", max: 100, start: 60 },
]);

/** 仪程落点：玩家须本人站在该房才可办；minHour 为当日最早时辰（颁彩须等赛事散场）。 */
export const FAIR_RITES = Object.freeze({
  立彩门: { room: "会场彩门", meter: "人气", delta: 4 },
  验马: { room: FAIR_ZONES.teaHorse, meter: "秩序", delta: 4 },
  巡夜: { room: FAIR_ZONES.nightMarket, meter: "秩序", delta: 5 },
  鸣锣开赛: { room: FAIR_ZONES.saima, meter: "人气", delta: 5 },
  颁彩: { room: "主看台终点线", meter: "人气", delta: 6, minHour: 20 },
});

/** 会场行动：按入场身份分流（三入口共享计量条），同房同日同行动只记一次。 */
export const FAIR_ACTS = Object.freeze({
  捧场: { entrance: "participant", meter: "人气", delta: 3 },
  吆喝: { entrance: "artisan", meter: "人气", delta: 3, rooms: [FAIR_ZONES.nightMarket, FAIR_ZONES.teaHorse] },
  巡场: { entrance: "organizer", meter: "秩序", delta: 3 },
});

export function buildPaomaFairConfig(monthIndex) {
  return {
    kind: "paomaFair",
    id: `paomaFair_${monthIndex}`,
    displayName: `后山平台·第${monthIndex}届跑马会期`,
    outerDistrict: FAIR_DISTRICT,
    anchor: "会场彩门",
    bossRoom: "主看台终点线",
    envTag: "feast",
    gridSize: 13,
    baseTier: 1,
    bossStage: "zheng",
    riteMeter: "秩序",
    prefixPool: ["东", "西", "南", "北", "上", "下", "前", "后"],
    suffixPool: ["草坡", "帐区", "马道", "拴马桩", "经幡坡", "溪滩", "毡房", "玛尼堆"],
    descPool: [
      "{name}经幡猎猎，牦牛与马匹挤作一处。",
      "{name}帐篷连片，酥油茶与烤肉的香气随风飘散。",
      "{name}人声鼎沸，各族看客挤得水泄不通。",
    ],
    exitsPool: ["东", "西", "南", "北", "上", "下"].map((n) => ({ name: `${n}场口`, type: "free" })),
    puzzles: [
      { id: "pf_lane_order", label: "马道排序" },
      { id: "pf_tent_order", label: "帐位编排" },
      { id: "pf_flag_order", label: "彩旗次序" },
    ],
    enemies: ["闹场醉汉", "扒手", "寻衅马贩", "雪棒棒探子", "赌坊打手"].map((name) => ({ name })),
    floors: FAIR_STAGES.map((f) => ({ ...f, rites: [...f.rites], rooms: [...f.rooms] })),
    meters: FAIR_METERS.map((m) => ({ ...m })),
    entrances: { participant: "会场彩门", artisan: "夜市灶棚", organizer: "会首大帐" },
    entrancePools: {
      participant: [{ kind: "meet", desc: "看客捧场", check: null, dc: 0, outcome: "" }],
      artisan: [{ kind: "supply", desc: "摆摊吆喝", check: null, dc: 0, outcome: "" }],
      organizer: [{ kind: "appraise", desc: "会首巡场", check: null, dc: 0, outcome: "" }],
    },
    eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"]
      .map((kind) => ({ kind, desc: `${kind}事`, check: null, dc: 0, outcome: "" })),
  };
}

/** 跑马会期独立校验器：kind/网格/三阶段 72 时辰/六分区齐全/两计量条/草草收场扣秩序。 */
export function validatePaomaFairConfig(cfg) {
  const errors = [];
  if (cfg?.kind !== "paomaFair") errors.push("kind 必须为 paomaFair");
  if (cfg?.gridSize !== 13) errors.push("gridSize 必须为 13");
  const floors = cfg?.floors || [];
  if (floors.length !== FAIR_DAYS) errors.push(`会期须 ${FAIR_DAYS} 阶段`);
  if (floors.reduce((n, f) => n + (f.hours || 0), 0) !== FAIR_DAYS * 24) errors.push("会期合计须 72 时辰");
  const rooms = floors.flatMap((f) => f.rooms || []);
  for (const zone of Object.values(FAIR_ZONES)) if (!rooms.includes(zone)) errors.push(`缺分区 ${zone}`);
  if (new Set(rooms).size !== rooms.length) errors.push("分区重复");
  const keys = (cfg?.meters || []).map((m) => m.key).sort().join(",");
  if (keys !== ["人气", "秩序"].sort().join(",")) errors.push("计量条须恰为 人气/秩序");
  if (cfg?.riteMeter !== "秩序") errors.push("草草收场须扣秩序");
  const ents = CEREMONY_ENTRANCES.map((e) => cfg?.entrances?.[e]);
  if (ents.some((e) => !e) || new Set(ents).size !== 3) errors.push("三入口须齐全且互异");
  for (const f of floors) {
    for (const r of f.rites || []) if (!FAIR_RITES[r]) errors.push(`仪程 ${r} 无落点`);
  }
  return { ok: errors.length === 0, errors };
}

/** 会期窗口：当届第 28/29/30 日（筹备末两日 + 正日）；startHour 为第 28 日零时。 */
export function paomaFairWindow(time = 0) {
  const info = getPaomaCycleInfo(time);
  const dayIndex = FAIR_DAYS - 1 - info.daysLeft;
  const open = info.daysLeft < FAIR_DAYS;
  const startDay = (info.monthIndex - 1) * PAOMA_CYCLE_DAYS + (PAOMA_CYCLE_DAYS - FAIR_DAYS);
  return { open, monthIndex: info.monthIndex, dayIndex: open ? dayIndex : null, startHour: startDay * 24 };
}

const mapCache = new Map();
export function paomaFairMap(monthIndex) {
  const key = String(monthIndex);
  if (!mapCache.has(key)) {
    if (mapCache.size > 8) mapCache.clear();
    mapCache.set(key, ceremonyMap(`paomaFair|${monthIndex}`, buildPaomaFairConfig(monthIndex)));
  }
  return mapCache.get(key);
}

export const fairsOf = (paomaFestival) => paomaFestival?.fair || {};
export const fairOf = (paomaFestival, monthIndex) => fairsOf(paomaFestival)[monthIndex] || null;

function withFair(paomaFestival, monthIndex, fair) {
  const pf = paomaFestival || {};
  const all = { ...fairsOf(pf), [monthIndex]: fair };
  const kept = Object.keys(all).map(Number).sort((a, b) => b - a).slice(0, FAIR_KEEP_EDITIONS);
  return { ...pf, fair: Object.fromEntries(kept.map((k) => [k, all[k]])) };
}

/**
 * 世界规则纯函数：会期开张 + 仪程钟按绝对时辰推到 time（幂等，重跑零变化）；
 * 玩家离开后山平台则清落脚（下回须重新进场）。返回 null 表示零变化。
 */
export function tickPaomaFair(paomaFestival, { time = 0, roomName = null } = {}) {
  const win = paomaFairWindow(time);
  // 跳过会期末尾（远行/长睡）时，往届仍在跑的会期按自己的钟补到散场，不留僵尸会期。
  let pf = paomaFestival;
  for (const [m, old] of Object.entries(fairsOf(pf))) {
    if (Number(m) === win.monthIndex || old?.status !== "running") continue;
    const ended = { ...old, ...advanceCeremonyClock(buildPaomaFairConfig(m), old, Math.floor(time) - old.clock.hour), cursor: null };
    pf = withFair(pf, Number(m), ended);
  }
  const touched = pf !== paomaFestival;
  let fair = fairOf(pf, win.monthIndex);
  if (!fair && !win.open) return touched ? pf : null;
  const cfg = buildPaomaFairConfig(win.monthIndex);
  const before = fair;
  if (!fair) fair = { ...startCeremony(cfg, `paomaFair|${win.monthIndex}`, { startHour: win.startHour }), kind: "paomaFair", cursor: null, acts: [] };
  const elapsed = Math.floor(time) - fair.clock.hour;
  if (elapsed > 0) fair = { ...fair, ...advanceCeremonyClock(cfg, fair, elapsed) };
  if (fair.status !== "running" && fair.cursor) fair = { ...fair, cursor: null };
  if (fair.cursor && roomName !== FAIR_DISTRICT) fair = { ...fair, cursor: null };
  if (fair === before) return touched ? pf : null;
  return withFair(pf, win.monthIndex, fair);
}

const refuse = (text) => ({ ok: false, refuse: text });

// 裁决前先按同一纯函数把钟补到当下（与世界规则同口径、幂等），免得按旧阶段放行。
function liveFair(paomaFestival, time, roomName) {
  const win = paomaFairWindow(time);
  const pf = tickPaomaFair(paomaFestival, { time, roomName }) || paomaFestival;
  const fair = fairOf(pf, win.monthIndex);
  if (!win.open || !fair) return { err: "跑马会期未开张（每届第二十八日起三日）。" };
  if (fair.status !== "running") return { err: "本届会期已散。" };
  return { win, pf, fair, cfg: buildPaomaFairConfig(win.monthIndex), map: paomaFairMap(win.monthIndex) };
}

/** 进场：本人在后山平台；三入口任选，落脚即该入口房。 */
export function fairEnter(paomaFestival, { time, roomName, entrance }) {
  if (roomName !== FAIR_DISTRICT) return refuse("须本人到后山平台才进得了会场。");
  const live = liveFair(paomaFestival, time, roomName);
  if (live.err) return refuse(live.err);
  const { win, pf, fair, cfg, map } = live;
  if (fair.cursor) return refuse("你已在会场里了。");
  const entered = enterCeremony(cfg, map, fair, entrance);
  if (!entered) return refuse("没有这个入口。");
  const next = { ...fair, cursor: { entrance, room: entered.room } };
  return { ok: true, paomaFestival: withFair(pf, win.monthIndex, next), hours: FAIR_STEP_HOURS, room: entered.room, entrance, stage: currentStage(cfg, fair).label };
}

/** 会场内移动：只走通路且目标房当阶段开着，每步耗时。 */
export function fairMove(paomaFestival, { time, roomName, dir }) {
  if (roomName !== FAIR_DISTRICT) return refuse("你不在后山平台。");
  const live = liveFair(paomaFestival, time, roomName);
  if (live.err) return refuse(live.err);
  const { win, pf, fair, cfg, map } = live;
  if (!fair.cursor) return refuse("先进场再走动。");
  const moved = moveCeremony(cfg, map, fair, fair.cursor, dir);
  if (!moved.ok) return refuse(moved.reason === "未开" ? "那片场子此刻还没开。" : "那边没有路。");
  const next = { ...fair, cursor: moved.cursor };
  return { ok: true, paomaFestival: withFair(pf, win.monthIndex, next), hours: FAIR_STEP_HOURS, room: moved.cursor.room, from: fair.cursor.room };
}

/** 办仪程：本人站在仪程落点房、当阶段该仪程未办；办成计量条按表变动。 */
export function fairRite(paomaFestival, { time, roomName, riteId }) {
  if (roomName !== FAIR_DISTRICT) return refuse("你不在后山平台。");
  const live = liveFair(paomaFestival, time, roomName);
  if (live.err) return refuse(live.err);
  const { win, pf, fair, cfg, map } = live;
  const rite = FAIR_RITES[riteId];
  const stage = currentStage(cfg, fair);
  if (!rite || !stage.rites.includes(riteId)) return refuse("眼下不是办这道仪程的时候。");
  if (fair.doneRites.includes(riteId)) return refuse("这道仪程已经办过了。");
  if (fair.cursor?.room !== rite.room) return refuse(`得亲自到${rite.room}去办。`);
  if (!isCeremonyRoomOpen(cfg, map, fair, rite.room)) return refuse("那片场子此刻还没开。");
  if (rite.minHour != null && Math.floor(time) % 24 < rite.minHour) return refuse("赛事还没散，颁彩候着傍晚再办。");
  let next = completeRite(cfg, fair, riteId);
  next = applyCeremonyMeter(cfg, next, rite.meter, rite.delta, { entrance: fair.cursor.entrance, reason: `仪程:${riteId}` });
  next = { ...fair, ...next };
  return { ok: true, paomaFestival: withFair(pf, win.monthIndex, next), hours: FAIR_STEP_HOURS, riteId, room: rite.room, meter: rite.meter, delta: next.meters[rite.meter] - fair.meters[rite.meter] };
}

/** 会场行动：按入场身份分流，只能在当阶段开着的分区里做，同房同日同行动一次。 */
export function fairAct(paomaFestival, { time, roomName, act }) {
  if (roomName !== FAIR_DISTRICT) return refuse("你不在后山平台。");
  const live = liveFair(paomaFestival, time, roomName);
  if (live.err) return refuse(live.err);
  const { win, pf, fair, cfg, map } = live;
  const def = FAIR_ACTS[act];
  if (!def) return refuse("没有这种做法。");
  if (!fair.cursor) return refuse("先进场再说。");
  if (fair.cursor.entrance !== def.entrance) return refuse("你这身份办不了这事。");
  const room = fair.cursor.room;
  const zone = map.rooms[room]?.roomKind === "ceremony_stage";
  if (!zone || !isCeremonyRoomOpen(cfg, map, fair, room)) return refuse("得到开着的会场分区里才行。");
  if (def.rooms && !def.rooms.includes(room)) return refuse(`得到${def.rooms.join("或")}才行。`);
  const key = `${act}|${room}|${win.dayIndex}`;
  if ((fair.acts || []).includes(key)) return refuse("今日在这儿已经做过了。");
  const shifted = applyCeremonyMeter(cfg, fair, def.meter, def.delta, { entrance: def.entrance, reason: `${act}:${room}` });
  const next = { ...fair, ...shifted, acts: [...(fair.acts || []), key] };
  return { ok: true, paomaFestival: withFair(pf, win.monthIndex, next), hours: FAIR_STEP_HOURS, act, room, meter: def.meter, delta: next.meters[def.meter] - fair.meters[def.meter] };
}

/**
 * 会首后台开张偏移（世界规则调用，幂等）：当届会期在办且未落过偏移时，按玩家已设后台的
 * 确定性偏移写一次人气/秩序并钉 organizerApplied；shift 为 null（玩家未设后台）则零变化。
 */
export function applyFairOpening(paomaFestival, monthIndex, shift) {
  const fair = fairOf(paomaFestival, monthIndex);
  if (!shift || !fair || fair.status !== "running" || fair.organizerApplied) return null;
  const cfg = buildPaomaFairConfig(monthIndex);
  let next = fair;
  for (const m of FAIR_METERS) {
    next = applyCeremonyMeter(cfg, next, m.key, shift[m.key] || 0, { entrance: "organizer", reason: "会首后台" });
  }
  return withFair(paomaFestival, monthIndex, { ...next, organizerApplied: true });
}
