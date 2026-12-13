// 副本统一只读视图（设计稿《全副本前端统一与人物隔离》第五节第 2 小节 DungeonViewAdapter）。
// 外壳三栏只认这一份契约；地宫、村口大集先接，红白喜事、跑马会期、厨艺大赛后续各补一个适配。
//
// dungeonViewOf(state) → {
//   meta: { id, name, kind: "closed" | "venue", district },
//   people: { here: [{ name, tag, hostile, checkedIn }], party: [{ name, tag }], left: [{ name, where }] },
//   map: { kind: "grid" | "zones", cells, here, moves: { n, s, e, w } },
//   events: { title, sub, items, gauges, rite },
//   exitPolicy: { mode: "retreat" | "pause", inCombat, consequences: [{ k, v }] },
// }
// checkedIn 由游走侠客就地签入（X4 的 occupancyOf(state)）提供；state.occupancy 缺省时一律为 false。
// 没有进行中的内层进度时返回 null，外壳据此不接管。
import { potWord } from "../../../../domain/rules/combat/lifePractice.js";

// 潜能显示名（新版武学体系显示为「历练」），供地宫界面经本视图读取
export { potWord };
import { normalizeDungeonStore } from "../../rules/mapRun.js";

// 开放会场：退出等于暂离、进度保留（设计稿第二节第 3 小节）；其余都是封闭探险，退出即撤退结算
const VENUE_KEYS = new Set(["村口大集"]);
const HOSTILE_RE = /rob|guard|bandit|hostile|劫|匪|守/i;
const DIRS = ["n", "s", "e", "w"];

const nameOf = (a) => a?.name || a?.adventurer?.name || "";

function peopleOf(run, room, state) {
  const occupancy = state?.occupancy || {};
  const here = [];
  if (room?.residentNpcName) here.push({ name: room.residentNpcName, tag: "驻守", hostile: false, checkedIn: Boolean(occupancy[room.residentNpcName]) });
  for (const a of run.adventurers || []) {
    if (a?.alive === false || a?.currentRoom !== run.current || !nameOf(a)) continue;
    const identity = String(a.identity || a.roomRole || "");
    here.push({ name: nameOf(a), tag: a.title || a.adventurer?.title || "冒险者", hostile: HOSTILE_RE.test(identity), checkedIn: Boolean(occupancy[nameOf(a)]) });
  }
  if (run.activeBattle?.npc?.name && !here.some((p) => p.name === run.activeBattle.npc.name)) {
    here.push({ name: run.activeBattle.npc.name, tag: run.activeBattle.isBoss ? "首领" : "对手", hostile: true, checkedIn: false });
  }
  return { here, ...partyOf(state?.companionState) };
}

/** 随行同伴与留守的人（地宫、盛事共用）：留守的不算随行，另列出来供左栏写明召不回来 */
export function partyOf(companionState) {
  const party = [];
  const left = [];
  for (const c of Object.values(companionState || {})) {
    if (!c?.unlocked || !c?.label) continue;
    if (c.stationed) { left.push({ name: c.label, where: c.stationed.roomName || c.stationed.district || "别处" }); continue; }
    party.push({ name: c.label, tag: c.active ? "出战" : c.reserve ? "替补" : "随行" });
  }
  return { party, left };
}

function mapOf(run, room) {
  const exits = room?.exits || {};
  const moves = Object.fromEntries(DIRS.map((d) => [d, exits[d] || null]));
  if (run.map?.gridSize) {
    return { kind: "grid", size: run.map.gridSize, cells: run.map.rooms, visited: run.visited || [], here: run.current, moves };
  }
  return { kind: "zones", cells: Object.keys(run.map?.rooms || {}), here: run.current, moves };
}

function eventsOf(run, room) {
  if (run.status === "combat" && run.activeBattle?.npc) {
    const npc = run.activeBattle.npc;
    const hp = Array.isArray(npc.hp) ? npc.hp : null;
    return {
      title: "交手", sub: room?.name || run.current,
      items: [],
      gauges: [
        { n: npc.name || "对手", v: hp ? `${hp[0]} / ${hp[1]}` : "", ratio: hp && hp[1] ? hp[0] / hp[1] : null },
        { n: "你", v: `${run.hp?.[0] ?? 0} / ${run.hp?.[1] ?? 0}`, ratio: run.hp?.[1] ? run.hp[0] / run.hp[1] : null },
      ],
      rite: null,
    };
  }
  const options = (room?.roomEvent?.options || []).map((o) => ({ label: o.label, check: o.check || null, dc: o.dc ?? null }));
  const loot = (room?.groundLoot || []).map((g) => (typeof g === "string" ? g : g?.name)).filter(Boolean);
  // envTag 多是机关规则的内部键，只有写成中文的才给玩家看
  const env = /[\u4e00-\u9fff]/.test(room?.envTag || "") ? room.envTag : "";
  const tags = [room?.isTreasure && "藏宝", room?.isExit && (room.exitUnlocked ? "已通出口" : "封堵出口"), room?.isCheckpoint && "检点", env].filter(Boolean);
  return {
    title: run.current, sub: tags.join(" · "),
    items: [...options.map((o) => ({ kind: "action", ...o })), ...loot.map((name) => ({ kind: "loot", label: `拾取地上的${name}`, name }))],
    gauges: [{ n: "气血", v: `${run.hp?.[0] ?? 0} / ${run.hp?.[1] ?? 0}`, ratio: run.hp?.[1] ? run.hp[0] / run.hp[1] : null }],
    rite: null,
    puzzle: run.activePuzzle?.instance && run.activePuzzle.room === run.current ? run.activePuzzle : null,
  };
}

function exitPolicyOf(run, venue) {
  const inCombat = run.status === "combat";
  const items = run.loot?.items?.length || 0;
  const canRetreatHere = run.current === run.map?.anchor || Boolean(run.map?.rooms?.[run.current]?.exitUnlocked);
  if (venue) {
    return {
      mode: "pause", inCombat, canLeaveHere: true,
      consequences: [
        { k: "会场", v: "进度保留，随时可再进" },
        { k: "时辰", v: "外头时辰照常流逝" },
        { k: "所得", v: `已到手的 ${run.loot?.money || 0} 两、${items} 件物事先记着，散集时一并结算` },
      ],
    };
  }
  return {
    mode: "retreat", inCombat, canLeaveHere: canRetreatHere,
    consequences: [
      { k: "战利品", v: `带出 ${run.loot?.money || 0} 两、${potWord()} ${run.loot?.pot || 0}、物事 ${items} 件` },
      { k: "这一趟", v: "就此结束，下回从入口或已通出口重新潜入" },
      { k: "出口", v: canRetreatHere ? "已打通的出口保留" : "此处不是出口，要先走回入口或已通的出口" },
    ],
  };
}

export function dungeonViewOf(state = {}) {
  const run = normalizeDungeonStore(state?.dungeonRun).active;
  if (!run || !run.map?.rooms) return null;
  const room = run.map.rooms[run.current] || {};
  const venue = VENUE_KEYS.has(run.districtKey);
  return {
    meta: { id: run.districtKey, name: run.displayName || run.districtKey, kind: venue ? "venue" : "closed", district: state?.room?.name || "", step: run.step || 0 },
    people: peopleOf(run, room, state),
    map: mapOf(run, room),
    events: eventsOf(run, room),
    exitPolicy: exitPolicyOf(run, venue),
  };
}
