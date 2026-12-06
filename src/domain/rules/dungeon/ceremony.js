// FEAST-1 盛事活动副本引擎（kind:"ceremony"，设计稿 §5.4）：复用 13×13 网格生成器，
// 叠加三入口命名落位、仪程钟（按阶段开闭房间）与三入口共享计量条。
// 纯函数、确定性、零 AI；存档只存 {seed, clock, meters, doneRites, present, meterLog}，地图按 seed 重算。

import { genDungeonMap } from "./genMap.js";

export const CEREMONY_ENTRANCES = Object.freeze(["participant", "artisan", "organizer"]);
export const RITE_METER = "礼数";
export const METER_STEP_CAP = 20;
export const RUSH_PENALTY = 10;
const LAYOUT_ATTEMPTS = 32;
const METER_LOG_CAP = 40;
const GRID_STEP = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const OPPOSITE = { n: "s", s: "n", e: "w", w: "e" };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const byName = (a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : 0);

/** 盛事里须占专属房名的房间：灶棚/礼账台两入口 + 各阶段限时房。 */
export function ceremonySpecialRooms(config) {
  return [
    config?.entrances?.artisan,
    config?.entrances?.organizer,
    ...(config?.floors || []).flatMap((f) => f.rooms || []),
  ];
}

/** 关掉全部阶段限时房后，常开房仍自大门连通，且每间限时房都贴着一间常开房。 */
function gatedStaysReachable(base, gated, extra) {
  const closed = new Set([...gated, extra]);
  const reach = new Set([base.anchor]);
  const queue = [base.anchor];
  while (queue.length) {
    for (const t of Object.values(base.rooms[queue.shift()].exits)) {
      if (!closed.has(t) && !reach.has(t)) { reach.add(t); queue.push(t); }
    }
  }
  if (reach.size + closed.size !== Object.keys(base.rooms).length) return false;
  return [...closed].every((n) => Object.values(base.rooms[n].exits).some((t) => reach.has(t)));
}

/**
 * 同 seed 同 config 逐字节一致的盛事地图：网格骨架交给地宫 genDungeonMap，
 * 再把最外圈两格改名为灶棚/礼账台入口、把近中心格改名为各阶段限时房。
 */
export function ceremonyMap(seed, config) {
  for (let attempt = 0; attempt < LAYOUT_ATTEMPTS; attempt++) {
    const map = layoutCeremony(genDungeonMap(attempt ? `ceremony|${seed}|${attempt}` : `ceremony|${seed}`, config), config);
    if (map) return map;
  }
  throw new Error(`盛事地图 ${LAYOUT_ATTEMPTS} 次重排仍无法落位全部限时房`);
}

function layoutCeremony(base, config) {
  const c = Math.floor(base.gridSize / 2);
  const reserved = new Set([base.anchor, base.bossRoom, ...(base.exitRooms || [])]);
  const pool = Object.entries(base.rooms)
    .filter(([n, r]) => !reserved.has(n) && r.roomKind !== "puzzle" && !r.isCheckpoint)
    .map(([n, r]) => ({ n, d: Math.abs(r.x - c) + Math.abs(r.y - c) }))
    .sort((a, b) => b.d - a.d || byName(a, b));
  const rename = new Map();
  const meta = new Map();
  const place = (name, from, extra) => {
    if (!from) return false;
    rename.set(from.n, name);
    meta.set(name, extra);
    return true;
  };
  if (!place(config.entrances.artisan, pool.shift(), { roomKind: "ceremony_entrance", entrance: "artisan" })) return null;
  if (!place(config.entrances.organizer, pool.shift(), { roomKind: "ceremony_entrance", entrance: "organizer" })) return null;
  const gated = new Set();
  const candidates = pool.reverse();
  for (const floor of config.floors) {
    for (const name of floor.rooms || []) {
      const i = candidates.findIndex((cand) => gatedStaysReachable(base, gated, cand.n));
      const pick = i < 0 ? null : candidates.splice(i, 1)[0];
      if (pick) gated.add(pick.n);
      if (!place(name, pick, { roomKind: "ceremony_stage", stageId: floor.id })) return null;
    }
  }
  const renamed = (n) => rename.get(n) || n;
  const rooms = {};
  for (const [n, r] of Object.entries(base.rooms)) {
    const name = renamed(n);
    if (rooms[name]) throw new Error(`盛事地图房名冲突「${name}」`);
    const exits = Object.fromEntries(Object.entries(r.exits).map(([d, t]) => [d, renamed(t)]));
    rooms[name] = { ...r, exits, ...(meta.get(name) || {}) };
  }
  rooms[base.anchor] = { ...rooms[base.anchor], entrance: "participant" };
  return {
    ...base,
    rooms,
    exitRooms: (base.exitRooms || []).map(renamed),
    entrances: { participant: base.anchor, artisan: config.entrances.artisan, organizer: config.entrances.organizer },
  };
}

/** 布局校验：越界、重格、非邻接或单向的通路、专属房缺失/重复、不连通一律报错。 */
export function validateCeremonyLayout(config, map) {
  const errors = [];
  const size = map?.gridSize;
  const rooms = map?.rooms || {};
  if (size !== config?.gridSize) errors.push(`gridSize ${size} 与配置 ${config?.gridSize} 不符`);
  const seen = new Map();
  for (const [name, r] of Object.entries(rooms)) {
    if (!Number.isInteger(r.x) || !Number.isInteger(r.y) || r.x < 0 || r.y < 0 || r.x >= size || r.y >= size) {
      errors.push(`「${name}」坐标 (${r.x},${r.y}) 越界`);
    }
    const key = `${r.x},${r.y}`;
    if (seen.has(key)) errors.push(`「${name}」与「${seen.get(key)}」同格 ${key}`);
    seen.set(key, name);
    for (const [dir, target] of Object.entries(r.exits || {})) {
      const t = rooms[target];
      const step = GRID_STEP[dir];
      if (!t || !step) { errors.push(`「${name}」${dir} 通向不存在的「${target}」`); continue; }
      if (t.x - r.x !== step[0] || t.y - r.y !== step[1]) errors.push(`「${name}」${dir} 与「${target}」不相邻`);
      if (t.exits?.[OPPOSITE[dir]] !== name) errors.push(`「${name}」→「${target}」是单向通路`);
    }
  }
  const named = [config?.anchor, config?.bossRoom, ...ceremonySpecialRooms(config)];
  for (const n of named) if (!rooms[n]) errors.push(`缺少专属房「${n}」`);
  if (rooms[config?.anchor]?.entrance !== "participant") errors.push("大门入口未标 participant");
  for (const e of ["artisan", "organizer"]) {
    if (rooms[config?.entrances?.[e]]?.entrance !== e) errors.push(`${e} 入口未落位`);
  }
  if (rooms[config?.anchor]) {
    const reach = new Set([config.anchor]);
    const queue = [config.anchor];
    while (queue.length) {
      for (const t of Object.values(rooms[queue.shift()]?.exits || {})) {
        if (rooms[t] && !reach.has(t)) { reach.add(t); queue.push(t); }
      }
    }
    const lost = Object.keys(rooms).filter((n) => !reach.has(n));
    if (lost.length) errors.push(`大门走不到：${lost.join("、")}`);
  }
  if (!errors.length) {
    for (const [stageIndex, floor] of (config.floors || []).entries()) {
      const state = { status: "running", clock: { stageIndex } };
      const open = (n) => isCeremonyRoomOpen(config, map, state, n);
      const starts = CEREMONY_ENTRANCES.map((e) => map.entrances?.[e]).filter((n) => rooms[n] && open(n));
      const reach = new Set(starts);
      const queue = [...starts];
      while (queue.length) {
        for (const t of Object.values(rooms[queue.shift()].exits || {})) {
          if (rooms[t] && !reach.has(t) && open(t)) { reach.add(t); queue.push(t); }
        }
      }
      const shut = Object.keys(rooms).filter((n) => open(n) && !reach.has(n));
      if (shut.length) errors.push(`「${floor.label || floor.id}」段入口走不到开着的：${shut.join("、")}`);
    }
  }
  return errors;
}

export function startCeremony(config, seed, { startHour = 0, present = [] } = {}) {
  return {
    kind: "ceremony",
    id: config.id,
    seed: String(seed),
    status: "running",
    clock: { stageIndex: 0, hour: startHour, stageStartHour: startHour },
    meters: Object.fromEntries(config.meters.map((m) => [m.key, m.start])),
    doneRites: [],
    present: [...new Set(present)],
    meterLog: [],
  };
}

export const currentStage = (config, state) => config.floors[state.clock.stageIndex] || null;

const bossStageId = (config) => config.bossStage || config.floors[config.floors.length - 1].id;

/** 仪程钟开闭：阶段限时房只在本阶段开，散席后只剩三入口。压轴房是网格枢纽，常开，压轴冲突另由 isCeremonyBossLive 按阶段判。 */
export function isCeremonyRoomOpen(config, map, state, roomName) {
  const room = map.rooms[roomName];
  if (!room) return false;
  if (state.status !== "running") return !!room.entrance;
  const stage = currentStage(config, state);
  if (room.roomKind === "ceremony_stage") return room.stageId === stage.id;
  return true;
}

export function isCeremonyBossLive(config, state) {
  return state.status === "running" && currentStage(config, state)?.id === bossStageId(config);
}

/** 三入口进场：同一张图、同一份 state（计量条/在场 NPC），只是落脚房与事件池不同。 */
export function enterCeremony(config, map, state, entrance) {
  if (!CEREMONY_ENTRANCES.includes(entrance) || state.status !== "running") return null;
  return { entrance, room: map.entrances[entrance], eventPool: config.entrancePools[entrance] };
}

export function moveCeremony(config, map, state, cursor, dir) {
  const target = map.rooms[cursor?.room]?.exits?.[dir];
  if (!target) return { ok: false, reason: "无路", cursor };
  if (!isCeremonyRoomOpen(config, map, state, target)) return { ok: false, reason: "未开", cursor };
  return { ok: true, cursor: { ...cursor, room: target } };
}

function shiftMeter(config, state, key, delta, { entrance = null, reason = "", hour = state.clock.hour } = {}) {
  const def = config.meters.find((m) => m.key === key);
  if (!def || !Number.isFinite(delta)) return state;
  const prev = state.meters[key] ?? def.start;
  const next = clamp(prev + clamp(Math.round(delta), -METER_STEP_CAP, METER_STEP_CAP), 0, def.max);
  if (next === prev) return state;
  return {
    ...state,
    meters: { ...state.meters, [key]: next },
    meterLog: [...state.meterLog, { key, delta: next - prev, entrance, hour, reason }].slice(-METER_LOG_CAP),
  };
}

/** 共享计量条：任一入口的动作都改同一份 meters；单步幅度 ±20、夹在 [0,max]，散席后不再变。 */
export function applyCeremonyMeter(config, state, key, delta, opts = {}) {
  if (state.status !== "running") return state;
  return shiftMeter(config, state, key, delta, opts);
}

export function completeRite(config, state, riteId) {
  const stage = currentStage(config, state);
  if (state.status !== "running" || !stage?.rites?.includes(riteId) || state.doneRites.includes(riteId)) return state;
  return { ...state, doneRites: [...state.doneRites, riteId] };
}

/** 仪程钟推进：整时辰前进，到点切下一阶段；本阶段未办完的仪程每件扣礼数 RUSH_PENALTY，末段到点散席。 */
export function advanceCeremonyClock(config, state, hours) {
  const step = Math.floor(Number(hours));
  if (state.status !== "running" || !(step > 0)) return state;
  let s = state;
  let { stageIndex, stageStartHour } = s.clock;
  let hour = s.clock.hour + step;
  let status = "running";
  for (;;) {
    const stage = config.floors[stageIndex];
    const end = stageStartHour + stage.hours;
    if (hour < end) break;
    for (const rite of stage.rites || []) {
      if (!s.doneRites.includes(rite)) {
        s = shiftMeter(config, s, config.riteMeter ?? RITE_METER, -RUSH_PENALTY, { reason: `草草收场:${rite}`, hour: end });
      }
    }
    if (stageIndex + 1 >= config.floors.length) { status = "ended"; stageStartHour = end; hour = end; break; }
    stageIndex += 1;
    stageStartHour = end;
  }
  return { ...s, status, clock: { stageIndex, hour, stageStartHour } };
}
