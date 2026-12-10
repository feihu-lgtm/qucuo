// COOK-7B / QZ-7.3 请厨差事三步：本人在发布者跟前接单 → 到真实据点交三菜一酒（支持统一菜库上菜去处、亲手现做或苏唐全包代劳）
// → 回发布者跟前复命结算。probe/settle 全纯函数，经 narrateFoodBeat（app 层）先叙事后落账：
// AI 失败/stale/换房零状态。银两走 char.money，声誉只走 applyFactionRipple（不碰城镇声望）。
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";
import { applyFactionRipple } from "../../domain/data/factions/factionWeb.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { suTangFullServiceUnlocked } from "../../domain/rules/companion/suTangKitchen.js";
import { isSuTangAvailable } from "../../domain/rules/companion/companionAnimals.js";
import { dayOfTime } from "../../domain/rules/economy/pouch.js";
import { composeGrandLines, yuweiGrandStarChanges } from "../../domain/rules/kitchen/yuweiPin.js";
import {
  ERRAND_DISHES, SU_TANG_PROXY_HOURS, ZAOWANG_FLAG,
  errandBoard, errandDeliverCopy, errandDiners, errandDishes, errandLedgerOf, errandLiveActive,
  errandOrderCopy, errandPayout, errandRewardCopy, errandWeek,
  judgeErrandMenu, makeErrandServeDestination, pickWineIndex, probeErrandServeDestination,
  publisherByKey, suTangProxyMenu,
} from "../../domain/rules/kitchen/chefErrand.js";

const DONE_CAP = 40;
const refuse = (text) => ({ pass: false, refuse: text });
const err = (text) => ({ changes: {}, logs: [{ t: "err", text: `  ${text}` }] });
const today = (state) => dayOfTime(state?.time);
const nextTime = (state, hours = 1) => (state?.time || 0) + hours;
const placeOf = (p) => [p.district, p.inner].filter(Boolean).join("·");

const errandWrite = (update) => (prev) => ({ ...prev, 世界: { ...(prev?.世界 || {}), 请厨差事: update(errandLedgerOf(prev)) } });
const publisherHere = (state, p) => state?.room?.name === p.district && (state?.room?.npcs || []).some((n) =>
  n?.name === p.npcName && isNpcVisibleInInnerRoom(state.room.name, state?.innerRoomName, n));
const atVenue = (state, p) => state?.room?.name === p.district && (!p.inner || state?.innerRoomName === p.inner);

// 未交菜且已过周、或发布者已不在的旧单视为作废，可接新单（导出供灶事簿 errandView 同口径复用）
export const liveActive = errandLiveActive;

// —— 接单：差事板上真有这一单、本人在发布者跟前、手上没有未了的单 ——
export function probeErrandTake(state, errandId) {
  if (liveActive(state)) return refuse("手上还有一单请厨没办完。");
  const e = errandBoard(state).find((x) => x.id === errandId);
  if (!e) return refuse("差事板上没有这一单。");
  if (e.pointer) return refuse(`${e.host || "主家"}正办盛事，去席上掌勺走宴事三巡，这里不另结账。`);
  const p = publisherByKey(e.key);
  if (!publisherHere(state, p)) return refuse(`得当面在${p.npcName}跟前接这单。`);
  return { pass: true, e, p };
}
export function settleErrandTake(state, errandId) {
  const r = probeErrandTake(state, errandId);
  if (!r.pass) return err(r.refuse);
  const active = { id: r.e.id, key: r.p.key, week: errandWeek(state?.time), takenDay: today(state), mark: Number(cookLedgerOf(state).dishSeq) || 0, delivered: null };
  const order = errandOrderCopy(r.p);
  return {
    changes: { time: nextTime(state), varTree: errandWrite((l) => ({ ...l, active })) },
    logs: [{ t: "sys", text: `  接下请厨差事：${order.heading}——${order.orderLine}` }],
    facts: `${order.orderLine}（${order.wineNote}；${order.tabooNote}）。做好在${placeOf(r.p)}上席，再回${r.p.npcName}跟前复命。只写东家点菜与托付的画面，不得许诺酬劳数目。`,
  };
}

// —— 交菜：人在差事据点；支持统一菜库 picks 上菜去处、接单后亲手三道或苏唐全包代做 + 一壶酒（喇嘛庙免酒）——
export function probeErrandDeliver(state, { delegate = false, picks = null } = {}) {
  if (!delegate && Array.isArray(picks)) {
    return probeErrandServeDestination(state, picks);
  }
  const active = liveActive(state);
  if (!active) return refuse("手上没有请厨差事。");
  if (active.delivered) return refuse("菜已经上过席了，回去复命吧。");
  const p = publisherByKey(active.key);
  if (!atVenue(state, p)) return refuse(`得到${placeOf(p)}去上菜。`);
  const inv = state?.inv || [];
  const wineIdx = p.strict ? -1 : pickWineIndex(inv);
  if (!p.strict && wineIdx < 0) return refuse("三菜一酒，背包里还缺一壶酒。");
  let dishes;
  if (delegate) {
    const cs = state?.companionState;
    if (!suTangFullServiceUnlocked(cs, Number(state?.varTree?.角色?.苏唐?.好感度)) || !isSuTangAvailable(cs)) return refuse("苏唐眼下接不了全包。");
    dishes = suTangProxyMenu(inv, p, cookLedgerOf(state).unlockedRecipes);
    if (!dishes) return refuse("背包里的料不够苏唐配出三道菜。");
  } else {
    dishes = errandDishes(cookLedgerOf(state), active, p);
    if (dishes.length < ERRAND_DISHES) return refuse(`还差${ERRAND_DISHES - dishes.length}道：接单后须在${placeOf(p)}亲手做满三道菜。`);
  }
  const diners = errandDiners(state, p, active.id);
  if (!diners.length) return refuse("席上没有食客。");
  const round = judgeErrandMenu(dishes, diners, { strict: p.strict });
  return { pass: true, active, p, dishes, diners, round, wineIdx, delegate };
}
function removeMaterials(inv, dishes) {
  const next = [...inv];
  for (const m of dishes.flatMap((d) => d.materials)) {
    const i = next.findIndex((it) => (typeof it === "object" ? it?.name : it) === m);
    if (i >= 0) next.splice(i, 1);
  }
  return next;
}
export function settleErrandDeliver(state, opts = {}) {
  if (!opts.delegate && Array.isArray(opts.picks)) {
    const active = liveActive(state);
    const p = active ? publisherByKey(active.key) : null;
    return makeErrandServeDestination(p).settle(state, opts.picks);
  }
  const r = probeErrandDeliver(state, opts);
  if (!r.pass) return err(r.refuse);
  let inv = [...(state?.inv || [])];
  const wine = r.wineIdx >= 0 ? inv[r.wineIdx] : null;
  if (r.wineIdx >= 0) inv.splice(r.wineIdx, 1);
  if (r.delegate) inv = removeMaterials(inv, r.dishes);
  const wineName = wine ? (typeof wine === "object" ? wine.name : wine) : null;
  const delivered = {
    day: today(state),
    avg: Math.round(r.round.roundAvg),
    offendedNames: [...r.round.offendedNames],
    dishes: r.dishes.map((d) => d.name || "无名菜"),
    wine: wineName,
    delegate: !!r.delegate,
  };
  const copy = errandDeliverCopy({
    publisher: r.p,
    dishes: delivered.dishes,
    wineName,
    avg: delivered.avg,
    offendedNames: delivered.offendedNames,
    delegate: !!r.delegate,
    fromDishStore: false,
  });
  const perDiner = r.round.perDiner.map((d) => `${d.name}均分${Math.round(d.avg)}${d.offended ? "（犯忌）" : ""}：${d.dishScores.map((x) => `${x.name}${x.score}${[...x.hits, ...x.violations].length ? `[${[...x.hits, ...x.violations].join("、")}]` : ""}`).join("，")}`).join("；");
  // COOK-8 大阵仗喂数（同一 changes 落账、AI 失败零状态）：余味在座（真实可见）才评——
  // 四线取本席实际呈菜分（主菜/汤/小吃按 dishLineOf，酒水按所上酒品阶），米酒配甜按 tags/材料事实。
  const yuweiHere = (state?.room?.npcs || []).some((n) =>
    n?.name === "余味" && isNpcVisibleInInnerRoom(state.room.name, state?.innerRoomName, n));
  let yuweiPatch = null;
  let yuweiLog = null;
  if (yuweiHere) {
    const composed = composeGrandLines(r.dishes, wine);
    const gc = yuweiGrandStarChanges(state, composed.lines, {
      drinkNames: composed.drinkNames, drinkItems: composed.drinkItems, snackTasteTags: composed.snackTasteTags,
    });
    if (gc) {
      yuweiPatch = gc.changes.varTree;
      yuweiLog = gc.logs[0];
    }
  }
  const baseWrite = errandWrite((l) => ({ ...l, active: { ...l.active, delivered } }));
  return {
    changes: {
      time: nextTime(state, r.delegate ? SU_TANG_PROXY_HOURS : 1),
      inv,
      varTree: yuweiPatch ? (prev) => yuweiPatch(baseWrite(prev)) : baseWrite,
    },
    logs: [
      { t: "sys", text: copy.logLine },
      ...(yuweiLog ? [yuweiLog] : []),
    ],
    facts: `${r.delegate ? "苏唐代主角" : "主角"}在${placeOf(r.p)}为${r.p.npcName}一席上菜${delivered.dishes.join("、")}${wineName ? `，配酒${wineName}` : "（素席免酒）"}。系统逐人判定：${perDiner}。席均${delivered.avg}（${copy.tier}）${delivered.offendedNames.length ? `，${delivered.offendedNames.join("、")}犯了忌口` : ""}。只写上菜与食客反应，不得改分数。${yuweiLog ? "余味在座尝菜——她按四线定星落簪（系统已记账，照簪数实写，不得虚构评语改分）。" : ""}`,
  };
}

// —— 复命：已上席，本人回到发布者跟前；结算银两与当地势力声誉（灶王 +20%）——
export function probeErrandReport(state) {
  const active = liveActive(state);
  if (!active) return refuse("手上没有请厨差事。");
  if (!active.delivered) return refuse("菜还没上席，复命不了。");
  const p = publisherByKey(active.key);
  if (!publisherHere(state, p)) return refuse(`得回${p.npcName}跟前复命。`);
  const zaowang = (state?.flags || []).includes(ZAOWANG_FLAG);
  const payout = errandPayout(p, { roundAvg: active.delivered.avg, offendedNames: active.delivered.offendedNames }, { zaowang });
  return { pass: true, active, p, payout, zaowang };
}
export function settleErrandReport(state) {
  const r = probeErrandReport(state);
  if (!r.pass) return err(r.refuse);
  const { pay, rep, tier } = r.payout;
  const reward = errandRewardCopy({ publisher: r.p, payout: r.payout, delivered: r.active.delivered, zaowang: r.zaowang });
  const record = { day: today(state), tier, pay, rep, avg: r.active.delivered.avg, delegate: r.active.delivered.delegate };
  const varTree = (prev) => {
    let vt = errandWrite((l) => ({ active: null, done: Object.fromEntries([...Object.entries(l.done), [r.active.id, record]].slice(-DONE_CAP)) }))(prev);
    if (r.p.faction && rep) vt = applyFactionRipple(vt, r.p.faction, rep).varTree;
    return vt;
  };
  return {
    changes: {
      time: nextTime(state),
      varTree,
      ...(pay > 0 ? { char: applyWrite(state, add("char.money", pay)).state.char } : {}),
    },
    logs: [{ t: "sys", text: reward.logLine }],
    facts: `主角回${placeOf(r.p)}向${r.p.npcName}复命。${reward.verdict}只写复命赏罚画面，不得改动酬银与声誉。`,
  };
}
