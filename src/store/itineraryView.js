// MAIL-1 行程视图（设计稿《鸿雁千里与活世界书信系统合稿终版》§六）：底层不另起账，只读拼装
// varTree.世界.约会（带 kind）与 世界.盛事（在办的喜事 / 白事），给任务栏两处呈现（时辰 = 2 格，见下方换算）：
//   顶部「待赴约 / 邀约会面」分组：全部 arrived（人在等）+ 12 时辰内开始的 pending，按开始时间排，至多 3 条；
//   「行程」页签：完整列表——距开始不足 6 时辰标黄、进入等候时段且人不在约定处标红、arrived 标绿、missed 灰置保留 3 日。
// 老约会无 kind 视作 date；分号掌柜驻店钉点（shopKey）不是行程，不列。只读不写。
import { isTravelingWithYou } from "../domain/rules/companion/companion.js";
import { getDistrictAnchor } from "../domain/rules/map/innerMap.js";
import { upcomingNpcBirthdays } from "../domain/rules/letters/festivalCalendar.js";
import { missingContactAlerts } from "../domain/rules/letters/dailyBond.js";
import { ceremonyFacts, ceremonyKnownVia } from "../domain/rules/festival/ceremonyKnowledge.js";
import { getTimeStr } from "../utils/mudHelpers.js";

export const ITINERARY_TOP_MAX = 3;
// 时间口径（PR #962 Review 修）：存档 time / arriveAt / leaveAt 是「格」，一日 24 格 = 12 时辰，2 格合 1 时辰
// （mudHelpers.getTimeStr 同口径）。倒计时与 12 / 6 时辰阈值一律先把格数换成时辰再比；绝对时间戳与三日保留期仍按格算。
export const TICKS_PER_SHICHEN = 2;
export const ITINERARY_SOON_SHICHEN = 12;
export const ITINERARY_WARN_SHICHEN = 6;
export const MISSED_KEEP_TICKS = 3 * 24;
// 剩余格数 → 剩余时辰（不足一时辰按一时辰计，0 格即 0）
export const ticksToShichen = (ticks) => Math.ceil(Math.max(0, Number(ticks) || 0) / TICKS_PER_SHICHEN);

export const ITINERARY_KIND_LABEL = Object.freeze({
  date: "约会", invite: "邀约会面", funeral: "吊唁", feast: "赴宴", festival: "节会", urgent: "急", missing: "失联",
});

const placeOf = (district, inner) => (inner && inner !== getDistrictAnchor(district) ? `${district}·${inner}` : district || "");

// 人在不在约定处：同 rendezvous.playerAt 口径（据点 + 内层房间，未写内层按据点锚点）
function playerAtPlace(state, district, inner) {
  if (state?.room?.name !== district) return false;
  const here = state?.innerRoomName || getDistrictAnchor(district) || null;
  return here === (inner || getDistrictAnchor(district) || null);
}

// 行程卡右侧那行小注：约会按色调写；盛事只在人就在当地时写「就在此地」（远处的盛事没人在等你）。
const TONE_NOTE = Object.freeze({ late: "再不去就误了", arrived: "人在等", soon: "快到时辰了", missed: "", normal: "" });
const timeLabel = (ticks) => (Number.isFinite(ticks) ? getTimeStr(ticks).replace(/·\d+:\d+$/, "") : "");

// 行程色调：arrived 绿；等候时段内人不在 → late 红；6 时辰内开始 → soon 黄；missed 灰；其余 normal
function toneOf(item, state) {
  if (item.status === "missed") return "missed";
  if (item.status === "arrived" || item.status === "met") {
    return item.status === "arrived" && !playerAtPlace(state, item.district, item.inner) ? "late" : "arrived";
  }
  if (item.status === "pending" && item.hoursLeft !== null && item.hoursLeft <= ITINERARY_WARN_SHICHEN) return "soon";
  return "normal";
}

function rendezvousItems(state) {
  const time = Number(state?.time) || 0;
  const list = Array.isArray(state?.varTree?.世界?.约会) ? state.varTree.世界.约会 : [];
  return list
    // 带 ceremonyId 的是盛事请柬落下的约，并进那场盛事一条里列（见 ceremonyItems），不另起一条
    .filter((r) => r && !r.shopKey && r.id && !r.ceremonyId)
    .filter((r) => r.status === "pending" || r.status === "arrived" || r.status === "met"
      || (r.status === "missed" && time - (Number(r.endedAt ?? r.leaveAt) || 0) <= MISSED_KEEP_TICKS))
    .filter((r) => !(r.status === "pending" && r.answer === "decline"))
    // 约的人如今随你同行：人在身边，没了结的约（含挂任务、等到点的）不再列进行程
    .filter((r) => !((r.status === "pending" || r.status === "arrived") && isTravelingWithYou(state?.companionState, r.npcName)))
    .map((r) => {
      const kind = ITINERARY_KIND_LABEL[r.kind] ? r.kind : "date";
      const startAt = Number(r.arriveAt) || 0;
      const endAt = Number(r.leaveAt) || startAt;
      return {
        id: r.id, source: "rendezvous", kind, kindLabel: ITINERARY_KIND_LABEL[kind],
        npcName: r.npcName || "", questId: r.questId || null, origin: r.origin || null,
        district: r.district, inner: r.inner || null, place: placeOf(r.district, r.inner),
        // 书信约定的事务（托付、赠物、同游……）写进备注，任务栏一眼看得到她到底要干什么
        note: r.agenda?.text ? `${r.agenda.label}：${r.agenda.text}` : r.note || "", startAt, endAt, status: r.status,
        agendaOpen: r.status === "met" && r.agendaStatus === "open",
        // hoursLeft / hoursToEnd 单位是时辰（格数折算），startAt / endAt 仍是格
        hoursLeft: r.status === "pending" ? ticksToShichen(startAt - time) : null,
        hoursToEnd: ticksToShichen(endAt - time),
        replied: Boolean(r.replied || r.answer === "accept"),
        title: r.npcName || "", agendaLabel: r.agenda?.label || "", agendaText: r.agenda?.text || "",
        startLabel: timeLabel(startAt), endLabel: timeLabel(endAt),
      };
    });
}

// 在办的盛事（喜事 / 白事 / 六种变体）：只列玩家知道的（亲眼见过、熟人来信相请、自家的拜师出师宴），
// 不知道的不列——玩家不全知。开始时刻取仪程起点。
function ceremonyItems(state) {
  const varTree = state?.varTree;
  const all = varTree?.世界?.盛事 || {};
  return Object.entries(all)
    .filter(([, cur]) => cur?.kind === "ceremony" && cur?.status === "running" && cur?.cast?.district)
    .map(([id, cur]) => [id, cur, ceremonyKnownVia(varTree, id, cur)])
    .filter(([, , known]) => known)
    .map(([id, cur, known]) => {
      const facts = ceremonyFacts(id, cur, varTree);
      const funeral = facts.kind === "funeral";
      const kind = funeral ? "funeral" : "feast";
      const startAt = Number(cur.clock?.stageStartHour ?? cur.startHour) || 0;
      return {
        id: `ceremony:${id}`, source: "ceremony", kind, kindLabel: ITINERARY_KIND_LABEL[kind],
        npcName: facts.hosts.join("、"), questId: null, origin: "ceremony", ceremonyId: id,
        district: facts.district, inner: facts.inner, place: facts.place,
        note: facts.title, title: facts.title, cause: facts.cause, hostTitle: facts.hostTitle, startAt,
        endAt: null, status: "met", hoursLeft: null, hoursToEnd: null, replied: true, ongoing: true,
        here: state?.room?.name === facts.district,
        // 人就站在会场那间房门前，才能当场进去；同据点别的房只算「就在此地」，得自己走过去
        atVenue: playerAtPlace(state, facts.district, facts.inner),
        knownVia: known.via, knownFrom: known.from || "",
        guests: facts.guests,
        startLabel: timeLabel(Number(cur.startHour ?? cur.clock?.hour ?? startAt) || startAt),
      };
    });
}

function birthdayItems(state) {
  return upcomingNpcBirthdays(state).map((b) => ({
    id: b.id, source: "birthday", kind: "festival", kindLabel: ITINERARY_KIND_LABEL.festival,
    npcName: b.npcName, questId: null, origin: "npc_birthday",
    district: null, inner: null, place: "",
    note: b.note, startAt: b.startAt, endAt: null, status: "pending",
    hoursLeft: ticksToShichen(b.startAt - (Number(state?.time) || 0)),
    hoursToEnd: null, replied: false,
  }));
}

function missingItems(state) {
  return missingContactAlerts(state).map((m) => ({
    id: m.id, source: "missing", kind: "missing", kindLabel: ITINERARY_KIND_LABEL.missing,
    npcName: m.npcName, questId: null, origin: "missing_contact",
    district: m.district, inner: null, place: placeOf(m.district, null),
    note: m.note, startAt: m.startAt, endAt: null, status: "pending",
    hoursLeft: null, hoursToEnd: null, replied: false,
  }));
}

export function itineraryView(state) {
  const items = [...rendezvousItems(state), ...ceremonyItems(state), ...birthdayItems(state), ...missingItems(state)]
    .map((it) => {
      // 盛事：人就在当地才算「在场」（绿），远处在办的只是寻常一条，不写「人在等」
      const tone = it.source === "ceremony" ? (it.here ? "arrived" : "normal") : toneOf(it, state);
      const toneNote = it.source === "ceremony" ? (it.here ? "就在此地" : "") : TONE_NOTE[tone];
      return { ...it, title: it.title || it.npcName || it.note, tone, toneNote };
    });
  const order = { late: 0, arrived: 1, soon: 2, normal: 3, missed: 4 };
  const all = [...items].sort((a, b) => order[a.tone] - order[b.tone] || a.startAt - b.startAt);
  // 顶部分组：只取约会单里人在等的（arrived）与 12 时辰内开始的 pending；盛事不进顶部（不占「待赴约」名额）
  const topPool = items
    .filter((it) => it.source === "rendezvous")
    .filter((it) => it.status === "arrived" || it.agendaOpen || (it.status === "pending" && it.hoursLeft <= ITINERARY_SOON_SHICHEN))
    .sort((a, b) => (a.status === "pending" ? 1 : 0) - (b.status === "pending" ? 1 : 0) || a.startAt - b.startAt);
  return {
    top: topPool.slice(0, ITINERARY_TOP_MAX),
    topOverflow: Math.max(0, topPool.length - ITINERARY_TOP_MAX),
    all,
    count: all.length,
  };
}
