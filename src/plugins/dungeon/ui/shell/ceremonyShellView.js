// 红白喜事接进副本统一视图（C4）：把盛事仪程的一帧（ceremonyView）翻成外壳认的同一份契约，
// 外加 ceremony 字段原样带上，供事件段直接摆仪程钟、计量条与各入口面板。
// 盛事都是开放会场：退出即暂离，仪程照走，回到会场门前再进就接着办（设计稿第二节第 3 小节）。
import { ceremonyView } from "../screens/ceremony/ceremonyView.js";
import { partyOf } from "./dungeonView.js";

const castPeople = (cast = {}) => {
  const out = [];
  const add = (name, tag) => { if (name && !out.some((p) => p.name === name)) out.push({ name, tag, hostile: false, checkedIn: false }); };
  for (const n of cast.couple || []) add(n, "新人");
  for (const n of cast.coupleNames || []) add(n, "主家");
  add(cast.protagonist, "主家");
  add(cast.mourner, "孝子");
  for (const n of cast.guests || []) add(n, "宾客");
  return out;
};

export function ceremonyShellViewOf(state, id, { inCombat = false } = {}) {
  const v = ceremonyView(state, id);
  if (!v) return null;
  const cast = state?.varTree?.世界?.盛事?.[id]?.cast || {};
  const occupancy = state?.occupancy || {};
  const here = castPeople(cast).map((p) => ({ ...p, checkedIn: Boolean(occupancy[p.name]) }));
  if (v.climax?.live && !v.climax.resolved && v.climax.foe && !here.some((p) => p.name === v.climax.foe)) {
    here.push({ name: v.climax.foe, tag: v.climax.title, hostile: true, checkedIn: false });
  }
  return {
    meta: { id, name: v.title, kind: "venue", district: v.district },
    people: { here, ...partyOf(state?.companionState) },
    map: { kind: "zones", cells: v.grid.cells, here: null, moves: {} },
    events: {
      title: v.stageLabel, sub: v.status === "running" ? `余 ${v.clock.hoursLeft} 时辰到点` : "已散席",
      items: v.actions.rites.map((r) => ({ kind: "rite", label: r.id, done: r.done, block: r.block })),
      gauges: v.meters.map((m) => ({ n: m.key, v: `${m.value} / ${m.max}`, ratio: m.max ? m.value / m.max : null })),
      rite: v.stages,
    },
    exitPolicy: {
      mode: "pause", inCombat, canLeaveHere: true,
      consequences: [
        { k: "会场", v: `仪程照走，回到${v.venueRoom || v.district}门前再进就接着办` },
        { k: "时辰", v: `外头时辰照常流逝；「${v.stageLabel}」余 ${v.clock.hoursLeft} 时辰，未办完的仪程每件扣礼数` },
        { k: "下厨", v: "要掌勺就回本据点灶台做好菜，再端回来上席" },
      ],
    },
    ceremony: v,
  };
}
