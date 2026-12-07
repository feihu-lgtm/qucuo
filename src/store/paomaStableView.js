// PAOMA-2 马厩面板只读视图：只读 varTree.世界.马厩 一本账（readStable + expireLoans），不另立账本。
// 坐骑六维按后端字段：速度 / 耐力 / 胆气 / 性子 / 伤病 / 心情；另有记仇（grudges）、借期（loanUntil）、当日已喂/已歇。
// 六动作（buy / tame / borrow / feed / rest / setActive）的禁用原因与后端同源：直接用 stableAction 在当前状态上
// 试跑（它是纯函数，只返回 changes 不落账），回的是 err 即取其原话；动作本身仍只走 handlePaomaStable。
import {
  GRUDGE_MAX, HORSE_FEEDS, HORSE_SOURCES, HORSE_TEMPERS, LOAN_DAYS, SPOOK_RACE_PENALTY, STABLE_CAP, STABLE_ROOMS, WILD_HORSE_ROOMS,
  activeHorse, expireLoans, horsePrice, mountRaceBonus, readStable, spookCheck,
} from "../domain/rules/festival/horseStable.js";
import { stableAction } from "../features/festival/logic.js";

export { GRUDGE_MAX, HORSE_FEEDS, HORSE_SOURCES, HORSE_TEMPERS, LOAN_DAYS, SPOOK_RACE_PENALTY, STABLE_CAP, STABLE_ROOMS, WILD_HORSE_ROOMS };

const DAY = 24;
const dayOf = (time) => Math.floor((Number(time) || 0) / DAY);
const nameOf = (it) => (typeof it === "object" ? it?.name : it);
// 性子对再遇仇家时惊马几率的修正（与 horseStable.spookCheck 同表；只用于展示「性子」含义）
export const TEMPER_NOTE = Object.freeze({ 烈: "烈性难驯，遇仇家易惊", 稳: "性子稳，临场少惊", 狡: "机灵记事，惊不惊看仇深", 怯: "胆小，最易受惊" });

// 后端动作试跑：err 结果（只有 t:"err" 日志、没有 changes）即为禁用，原话做原因；其余视为可做。
export function stableBlockOf(state, kind, payload) {
  try {
    const r = stableAction(state, kind, payload);
    if (r?.changes) return null;
    const line = (r?.logs || []).find((l) => l?.t === "err");
    return line ? String(line.text).trim() : null;
  } catch {
    return "这一项的账目残缺，暂时办不了";
  }
}

// 包里能喂的草料：只认 HORSE_FEEDS 名录，按名合并数量（喂料按名找第一份，后端同口径）。
function feedOptions(inv) {
  const counts = new Map();
  for (const it of inv || []) {
    const n = nameOf(it);
    if (n && HORSE_FEEDS[n]) counts.set(n, (counts.get(n) || 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count, gain: HORSE_FEEDS[name] }));
}

function horseRow(state, h, activeId, feeds, day) {
  // 记仇与惊马：再遇这名骑手时的惊马几率按后端 spookCheck 同式（几率与种子无关，惊了赛马总分 SPOOK_RACE_PENALTY）
  const grudges = Object.entries(h.grudges || {}).map(([rider, n]) => ({ rider, count: n, max: GRUDGE_MAX, spookChance: spookCheck(h, rider, "view").chance }));
  return {
    id: h.id, label: h.name || h.label, source: h.source, sourceLabel: HORSE_SOURCES[h.source]?.label || h.source,
    origin: h.origin || null, active: h.id === activeId,
    速度: h.速度, 耐力: h.耐力, 胆气: h.胆气, 性子: h.性子, 伤病: h.伤病, 心情: h.心情,
    temperNote: TEMPER_NOTE[h.性子] || "",
    raceBonus: mountRaceBonus(h),
    loanDaysLeft: h.loanUntil == null ? null : Math.max(0, Math.ceil((h.loanUntil - (Number(state?.time) || 0)) / DAY)),
    fedToday: h.fedDay === day, restedToday: h.restDay === day,
    grudges,
    feed: feeds.map((f) => ({ item: f.name, count: f.count, gain: f.gain, block: stableBlockOf(state, "feed", { horseId: h.id, itemName: f.name }) })),
    rest: stableBlockOf(state, "rest", { horseId: h.id }),
    setActive: h.id === activeId ? "已是出赛马" : stableBlockOf(state, "setActive", { horseId: h.id }),
  };
}

export function paomaStableView(state) {
  const time = Number(state?.time) || 0;
  const day = dayOf(time);
  const stable = expireLoans(readStable(state?.varTree), time);
  const active = activeHorse(readStable(state?.varTree), time);
  const feeds = feedOptions(state?.inv);
  const roomName = state?.room?.name || "";
  return {
    day, roomName, money: Number(state?.char?.money) || 0,
    inStable: STABLE_ROOMS.includes(roomName), atWild: WILD_HORSE_ROOMS.includes(roomName),
    cap: STABLE_CAP, count: stable.horses.length,
    activeId: active?.id || null, activeLabel: active ? active.name || active.label : null, activeBonus: active ? mountRaceBonus(active) : 0,
    horses: stable.horses.map((h) => horseRow(state, h, stable.active, feeds, day)),
    feeds,
    sources: {
      buy: { ...HORSE_SOURCES.马帮, block: stableBlockOf(state, "buy"), priceHint: `底价 ${horsePriceFloor()} 两起，按当日货源的速度与耐力加价` },
      tame: { ...HORSE_SOURCES.驯野, block: stableBlockOf(state, "tame"), rooms: WILD_HORSE_ROOMS },
      borrow: { ...HORSE_SOURCES.暂借, block: stableBlockOf(state, "borrow"), loanDays: LOAN_DAYS },
      prize: { ...HORSE_SOURCES.彩头 },
    },
  };
}

// 马帮马的最低可能价（速度/耐力各取 40 下限）——只作提示，实价以兰措当日那匹为准（后端 horsePrice）。
const horsePriceFloor = () => horsePrice({ 速度: 40, 耐力: 40 });
