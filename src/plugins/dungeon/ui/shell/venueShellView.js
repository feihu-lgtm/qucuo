// 跑马会期与三城厨艺大赛接进副本统一视图（C5 / K3 后半）。两者都是开放会场：退出即暂离，会期与赛程照走。
// 左栏的会场图按设计稿第七节修订四画 3×3 分区图（每格写区名，开没开、你在不在），不画 13×13 迷雾格。
//   paomaShellViewOf(state)       跑马会期：读 state.paomaFestival.fair[第几届]（系统态，AI 不可写）
//   cookoffShellViewOf(state, id) 厨艺大赛：读 varTree.世界.盛事[id]（cast.kind = cookoff）
import { CEREMONY_ENTRANCES, currentStage, isCeremonyRoomOpen } from "../../rules/ceremony.js";
import { FAIR_ACTS, FAIR_RITES, FAIR_ZONES, buildPaomaFairConfig, fairOf, paomaFairMap, paomaFairWindow } from "../../rules/paomaFair.js";
import { buildCookoffConfig, COOKOFF_STAGES } from "../../rules/cookoffContest.js";
import { cookoffBoardOf } from "../../rules/cookoffEvents.js";
import { probeFairAct, probeFairRite } from "../../features/paomaFair.js";
import { probeCookoffEntry } from "../../features/cookoffContest.js";
import { partyOf } from "./dungeonView.js";

const ENTRANCE_LABEL = Object.freeze({ participant: "看客", artisan: "摊主", organizer: "会首" });
const blockOf = (probe) => (probe?.pass ? null : probe?.refuse || "眼下办不了");
const pauseLines = (stageLabel, hoursLeft, extra) => [
  { k: "会场", v: "会期照走，回到右栏入口再进就接着逛" },
  { k: "时辰", v: `外头时辰照常流逝；「${stageLabel}」余 ${hoursLeft} 时辰` },
  extra,
].filter(Boolean);

/** 跑马会期此刻的视图；会期没开张时为 null */
export function paomaShellViewOf(state = {}) {
  const time = Number(state.time) || 0;
  const win = paomaFairWindow(time);
  const fair = win.open ? fairOf(state.paomaFestival, win.monthIndex) : null;
  if (!fair || fair.status !== "running") return null;
  const cfg = buildPaomaFairConfig(win.monthIndex);
  const map = paomaFairMap(win.monthIndex);
  const stage = currentStage(cfg, fair);
  const stageEnd = (fair.clock?.stageStartHour || 0) + (stage?.hours || 0);
  const hoursLeft = Math.max(0, stageEnd - (fair.clock?.hour ?? time));
  const here = fair.cursor?.room || null;
  const entrance = fair.cursor?.entrance || null;
  const zoneNames = ["会场彩门", ...Object.values(FAIR_ZONES), "主看台终点线"];
  const cells = zoneNames.map((name) => ({ name, open: Boolean(map.rooms[name]) && isCeremonyRoomOpen(cfg, map, fair, name), here: name === here }));
  const exits = here ? map.rooms[here]?.exits || {} : {};
  const probeState = { ...state, room: state.room };
  return {
    meta: { id: `paoma_${win.monthIndex}`, name: cfg.displayName, kind: "venue", district: "后山平台", venueKind: "paoma" },
    people: { here: [], ...partyOf(state.companionState) },
    map: { kind: "zones", cells, here, moves: Object.fromEntries(["n", "s", "e", "w"].map((d) => [d, exits[d] || null])) },
    events: {
      title: stage?.label || "", sub: `余 ${hoursLeft} 时辰到下一段`,
      gauges: cfg.meters.map((m) => ({ n: m.key, v: `${fair.meters?.[m.key] ?? m.start} / ${m.max}`, ratio: m.max ? (fair.meters?.[m.key] ?? m.start) / m.max : null })),
      rite: cfg.floors.map((f, i) => ({ id: f.id, label: f.label, phase: i < fair.clock.stageIndex ? "done" : i === fair.clock.stageIndex ? "current" : "upcoming" })),
      items: [
        ...(stage?.rites || []).map((r) => ({ kind: "rite", id: r, label: r, where: FAIR_RITES[r]?.room || "", done: (fair.doneRites || []).includes(r), block: (fair.doneRites || []).includes(r) ? null : blockOf(probeFairRite(probeState, { riteId: r })) })),
        ...Object.entries(FAIR_ACTS).filter(([, d]) => !entrance || d.entrance === entrance).map(([act]) => ({ kind: "act", id: act, label: act, block: blockOf(probeFairAct(probeState, { act })) })),
      ],
    },
    entered: Boolean(fair.cursor),
    entrance,
    entrances: CEREMONY_ENTRANCES.map((e) => ({ id: e, label: ENTRANCE_LABEL[e], room: cfg.entrances[e] })),
    atVenue: state.room?.name === "后山平台",
    exitPolicy: { mode: "pause", inCombat: false, canLeaveHere: true, consequences: pauseLines(stage?.label || "", hoursLeft) },
  };
}

/** 厨艺大赛某一场此刻的视图；不在办时为 null */
export function cookoffShellViewOf(state = {}, id) {
  const cur = state.varTree?.世界?.盛事?.[id];
  if (!cur || cur.status !== "running" || cur.cast?.kind !== "cookoff") return null;
  const cfg = buildCookoffConfig(cur.cast.cityKey, { id });
  const stage = currentStage(cfg, cur);
  const stageEnd = (cur.clock?.stageStartHour || 0) + (stage?.hours || 0);
  const hoursLeft = Math.max(0, stageEnd - (cur.clock?.hour ?? state.time ?? 0));
  const board = cookoffBoardOf(cur);
  const entryOf = (sid) => (board.entries || []).find((e) => e.stage === sid) || null;
  const cells = COOKOFF_STAGES.map((s, i) => ({ name: s.label, sub: entryOf(s.id) ? `第 ${entryOf(s.id).rank} 名` : i === cur.clock.stageIndex ? "进行中" : i < cur.clock.stageIndex ? "已过" : "未开", open: i === cur.clock.stageIndex, here: i === cur.clock.stageIndex }));
  const people = [
    ...(cur.cast.judges || []).map((n) => ({ name: n, tag: "评委", hostile: false, checkedIn: false })),
    ...(cur.cast.opponents || []).map((n) => ({ name: n, tag: "对手", hostile: false, checkedIn: false })),
  ];
  return {
    meta: { id, name: cfg.displayName, kind: "venue", district: cur.cast.district, venueKind: "cookoff" },
    people: { here: people, ...partyOf(state.companionState) },
    map: { kind: "zones", cells, here: stage?.label || null, moves: {} },
    events: {
      title: stage?.label || "", sub: `余 ${hoursLeft} 时辰到下一场`,
      gauges: cfg.meters.map((m) => ({ n: m.key, v: `${cur.meters?.[m.key] ?? m.start} / ${m.max}`, ratio: m.max ? (cur.meters?.[m.key] ?? m.start) / m.max : null })),
      rite: cfg.floors.map((f, i) => ({ id: f.id, label: f.label, phase: i < cur.clock.stageIndex ? "done" : i === cur.clock.stageIndex ? "current" : "upcoming" })),
      items: [{ kind: "entry", id, label: stage ? `${stage.label}呈菜` : "呈菜", block: entryOf(stage?.id) ? "这一场已经呈过菜了" : blockOf(probeCookoffEntry(state, { id })) }],
      board: (board.entries || []).map((e) => ({ stage: COOKOFF_STAGES.find((s) => s.id === e.stage)?.label || e.stage, dish: e.dishName, score: e.score, rank: e.rank })),
    },
    atVenue: state.room?.name === cur.cast.district,
    exitPolicy: { mode: "pause", inCombat: false, canLeaveHere: true, consequences: pauseLines(stage?.label || "", hoursLeft, { k: "下厨", v: `参赛菜须是开赛后在${cur.cast.district}灶上亲手做的新菜，做好再回来呈` }) },
  };
}
