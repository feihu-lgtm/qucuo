// COOK-7B / QZ-7.3 请厨差事（烹饪设计稿 L185/L187；起灶统一·线 7 接入统一上菜去处与统一菜库）。
// 全部确定性纯函数、零 AI：发布者取真实名册人物与真实据点；口味/禁忌评分只读复用
// 宴事掌勺 scoreBanquetRound + culinaryProfile（不另造评分）。红白喜事只出指引条目，
// 指向既有宴事三巡，不另结算（杜绝同一批菜双结）。
import { scoreBanquetRound } from "../../../plugins/dungeon/rules/feastBanquet.js";
import { dishTasteFacts } from "./culinaryProfile.js";
import { SHOP_SITES } from "./foodNetwork.js";
import { isServeDestination, readStove } from "./qizaoLedger.js";
import { composeGrandLines, yuweiGrandStarChanges } from "./yuweiPin.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { factionOfDistrict } from "../economy/factionRep.js";
import { COOKWARE_MILESTONES } from "../economy/cookArt.js";
import { QUALITY } from "../economy/equipment.js";
import { RECIPES, availableMaterials, isRecipeUnlocked } from "../economy/cooking.js";
import { dayOfTime } from "../economy/pouch.js";
import { ceremonyNpcAvailable } from "../npc/ceremonyNpcAvailable.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

export const ERRAND_DISHES = 3;
export const ERRAND_WEEK_DAYS = 7;
export const ERRAND_DINERS_MAX = 3;
export const ERRAND_SERVE_KEY = "chefErrand";
// 暂定数值（PR 正文列为待平衡）
export const ERRAND_BASE_PAY = Object.freeze({ 土司府: 60, 酒楼: 40, 喇嘛庙: 30 });
export const ERRAND_REP = 10;
export const ERRAND_OFFEND_REP = -5;
export const ZAOWANG_REP_MULT = 1.2;
export const SU_TANG_PROXY_SCORE = 65;
export const SU_TANG_PROXY_HOURS = 4;
export const ERRAND_TIERS = Object.freeze([
  { min: 80, label: "上席", mult: 1.5 },
  { min: 60, label: "合席", mult: 1 },
  { min: 40, label: "将就", mult: 0.6 },
  { min: -Infinity, label: "砸席", mult: 0 },
]);
export const ZAOWANG_FLAG = COOKWARE_MILESTONES.find((m) => m.count === 18).flag;

function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}
const nameOf = (it) => (typeof it === "object" ? it?.name : it) || null;
const placeOf = (p) => [p?.district, p?.inner].filter(Boolean).join("·");

// ── 酒：只认名录 tags（酒 / 酒饮 / 药酒），酒曲、醪糟等料不算 ─────────────
export const WINE_TAGS = Object.freeze(["酒", "酒饮", "药酒"]);
const NOT_WINE_RE = /酒曲|醪糟/;
const catalogOf = (it) => CATALOG_INDEX[nameOf(it)] || null;
export function isWineItem(it) {
  const name = nameOf(it);
  if (!name || NOT_WINE_RE.test(name)) return false;
  const own = typeof it === "object" && Array.isArray(it?.tags) ? it.tags : [];
  return [...own, ...(catalogOf(it)?.tags || [])].some((t) => WINE_TAGS.includes(t));
}
export const wineQualityRank = (it) => QUALITY.indexOf((typeof it === "object" && it?.quality) || catalogOf(it)?.quality || "白");
// 背包里第一件达标的酒（背包顺序确定性），无则 -1
export function pickWineIndex(inv, minQuality = "白") {
  const min = Math.max(0, QUALITY.indexOf(minQuality));
  return (inv || []).findIndex((it) => isWineItem(it) && wineQualityRank(it) >= min);
}

// ── 发布者：真实名册人物 × 真实据点 ─────────────────────────────────
const innKeeper = (site) => {
  const at = getResidentNpcs(site.district).filter((n) => n?.innerRoom === site.room && !n.beast);
  return at.find((n) => /掌柜|老板/.test(n.title || "")) || at[0] || null;
};
const publisher = (p) => Object.freeze({ ...p, faction: factionOfDistrict(p.district) });
export const ERRAND_PUBLISHERS = Object.freeze([
  publisher({ key: "tusi", kind: "土司府", npcName: "桑杰朵杰", district: "鱼定土司", inner: null, strict: false }),
  publisher({ key: "lama", kind: "喇嘛庙", npcName: "喇嘛庙住持", district: "喇嘛庙", inner: null, strict: true }),
  ...SHOP_SITES.map((s) => {
    const k = innKeeper(s);
    return k ? publisher({ key: `inn_${s.key}`, kind: "酒楼", npcName: k.name, district: s.district, inner: s.room, strict: false }) : null;
  }).filter(Boolean),
]);
export const publisherByKey = (key) => ERRAND_PUBLISHERS.find((p) => p.key === key) || null;
export const publisherNpc = (p) => getResidentNpcs(p?.district).find((n) => n.name === p?.npcName) || null;

export function errandLedgerOf(varTree) {
  const raw = varTree?.世界?.请厨差事 || {};
  return {
    active: raw.active && typeof raw.active === "object" ? raw.active : null,
    done: raw.done && typeof raw.done === "object" ? raw.done : {},
  };
}
export const errandWeek = (time) => Math.floor(dayOfTime(time) / ERRAND_WEEK_DAYS);
export const errandIdOf = (p, week) => `${p.key}_w${week}`;

// 有效在手差事：过周未交菜、或发布者已不在的旧单视为作废（领域层唯一口径）
export function errandLiveActive(state) {
  const { active } = errandLedgerOf(state?.varTree);
  if (!active) return null;
  const p = publisherByKey(active.key);
  const npc = p ? publisherNpc(p) : null;
  if (!p || !npc || !ceremonyNpcAvailable(state || {})(npc)) return null;
  if (!active.delivered && active.week !== errandWeek(state?.time)) return null;
  return active;
}

// 红白喜事：在办宴事（非赛事、非跑马会期）只作指引，pointer 条目无酬无声誉
function ceremonyPointers(varTree) {
  return Object.entries(varTree?.世界?.盛事 || {})
    .filter(([id, c]) => c?.status === "running" && c?.cast?.kind !== "cookoff" && !id.startsWith("paomaFair_"))
    .map(([id, c]) => ({ id: `feast_${id}`, kind: "红白喜事", pointer: true, eventId: id, district: c?.cast?.district || null, host: c?.cast?.protagonist || null }));
}

// 差事板：每位发布者每周一单；发布者须在世、未离场、未入队。
export function errandBoard(state) {
  const week = errandWeek(state?.time);
  const { active, done } = errandLedgerOf(state?.varTree);
  const ok = ceremonyNpcAvailable(state || {});
  const errands = ERRAND_PUBLISHERS.filter((p) => {
    const npc = publisherNpc(p);
    const id = errandIdOf(p, week);
    return npc && ok(npc) && !done[id] && active?.id !== id;
  }).map((p) => ({ id: errandIdOf(p, week), key: p.key, kind: p.kind, npcName: p.npcName, district: p.district, inner: p.inner, faction: p.faction, strict: p.strict, pointer: false, pay: ERRAND_BASE_PAY[p.kind] }));
  return [...errands, ...ceremonyPointers(state?.varTree)];
}

// 食客：发布者 + 同据点至多两位真实在册人物（按差事 id 确定性抽），喇嘛庙全席加荤酒忌
export function errandDiners(state, p, id) {
  const ok = ceremonyNpcAvailable(state || {});
  const host = publisherNpc(p);
  const others = getResidentNpcs(p.district)
    .filter((n) => n?.name && n.name !== p.npcName && !n.beast && n.gender !== "雄" && n.gender !== "雌" && ok(n))
    .sort((a, b) => hashOf(`${id}:${a.name}`) - hashOf(`${id}:${b.name}`))
    .slice(0, ERRAND_DINERS_MAX - 1);
  return [host, ...others].filter(Boolean);
}

export function judgeErrandMenu(dishes, diners, { strict = false } = {}) {
  const extraTaboos = strict ? ["荤腥", "酒"] : [];
  return scoreBanquetRound(dishes, (diners || []).map((npc) => ({ name: npc.name, npc, extraTaboos })));
}

// 本单接下后在该据点（有内室则须同内室）亲手做的最近三道菜
export function errandDishes(ledger, active, p) {
  const mark = Number(active?.mark) || 0;
  return (ledger?.dishes || [])
    .filter((d) => (Number(d?.seq) || 0) > mark && d?.district === p.district && (p.inner ? d?.inner === p.inner : true))
    .slice(-ERRAND_DISHES);
}

// 苏唐全包代劳：按 RECIPES 顺序取背包料够的三道（喇嘛庙跳荤），料逐件扣
export function suTangProxyMenu(inv, p, unlockedRecipes = []) {
  const have = new Map(availableMaterials(inv).map((m) => [m.name, m.count]));
  const picks = [];
  for (const r of RECIPES) {
    if (picks.length >= ERRAND_DISHES) break;
    if (!isRecipeUnlocked(r, unlockedRecipes)) continue;
    const need = {};
    for (const m of r.materials) need[m] = (need[m] || 0) + 1;
    if (!Object.entries(need).every(([m, c]) => (have.get(m) || 0) >= c)) continue;
    const dish = { name: r.name, materials: [...r.materials], techniqueId: r.technique, flavorId: null, score: SU_TANG_PROXY_SCORE };
    if (p.strict && (dishTasteFacts(dish).meat || dishTasteFacts(dish).alcohol)) continue;
    for (const [m, c] of Object.entries(need)) have.set(m, have.get(m) - c);
    picks.push(dish);
  }
  return picks.length === ERRAND_DISHES ? picks : null;
}

export function errandPayout(p, round, { zaowang = false } = {}) {
  const offended = (round?.offendedNames || []).length > 0;
  const avg = Number(round?.roundAvg) || 0;
  const tier = ERRAND_TIERS.find((t) => avg >= t.min);
  if (offended) return { tier: "犯忌", pay: 0, rep: ERRAND_OFFEND_REP, offended };
  const base = ERRAND_REP * tier.mult;
  return {
    tier: tier.label,
    pay: Math.round((ERRAND_BASE_PAY[p.kind] || 0) * tier.mult),
    rep: Math.round(zaowang && base > 0 ? base * ZAOWANG_REP_MULT : base),
    offended,
  };
}

// ── 江湖中文文案（东家点菜 / 差事交菜 / 赏罚反馈，全确定性零 AI） ────────────
export function errandOrderCopy(p) {
  const place = placeOf(p) || "席上";
  const host = p?.npcName || "东家";
  if (p?.kind === "喇嘛庙" || p?.strict) {
    return {
      heading: `${p?.kind || "斋堂"}托厨 · ${host}`,
      orderLine: `${place}摆清净斋席，${host}嘱托三道全素斋菜，滴酒不沾、荤腥莫入，须得清鲜洁净。`,
      wineNote: "寺规滴酒不沾，素席免酒",
      tabooNote: "全席忌荤腥与酒水，犯忌即刻撤席",
    };
  }
  if (p?.kind === "土司府") {
    return {
      heading: `土司府请厨 · ${host}`,
      orderLine: `${place}设席待贵客，${host}点要三道硬菜配一壶好酒，须得火候地道、味型端正，莫落了寨主颜面。`,
      wineNote: "须配一壶席酒（酒、酒饮或药酒皆可）",
      tabooNote: "留心席上诸客忌口，莫触东家所忌",
    };
  }
  return {
    heading: `${p?.kind || "酒楼"}请厨 · ${host}`,
    orderLine: `${place}堂口正忙，${host}托你掌勺一桌招牌席：三道热菜配一壶席酒，合了客人口味自有重酬。`,
    wineNote: "须配一壶席酒（酒、酒饮或药酒皆可）",
    tabooNote: "留心座上食客好恶，犯忌则扣酬失誉",
  };
}

export function errandDeliverCopy({ publisher: p, dishes = [], wineName = null, avg = 0, offendedNames = [], delegate = false, fromDishStore = false } = {}) {
  const dishNames = dishes.map((d) => `「${typeof d === "string" ? d : d?.name || "无名菜"}」`).join("、");
  const winePart = wineName ? `，配一壶「${wineName}」` : (p?.strict ? "，素斋免酒" : "");
  const via = delegate ? "（苏唐全包代做）" : (fromDishStore ? "（菜库拣菜上席）" : "");
  const score = Math.round(Number(avg) || 0);
  const offended = Array.isArray(offendedNames) ? offendedNames : [];
  const tier = offended.length ? "犯忌" : (ERRAND_TIERS.find((t) => score >= t.min)?.label || "砸席");
  const reaction = offended.length
    ? `${offended.join("、")}动箸色变，触了席上忌口`
    : tier === "上席"
      ? "满座闻香举箸，连声称妙"
      : tier === "合席"
        ? "座上诸客品罢频频颔首"
        : tier === "将就"
          ? "席间众人尝了两口，神色平平"
          : "几道菜火候失准，满席皆静";
  return {
    tier,
    logLine: `  请厨上席：呈${dishNames}${winePart}${via} · 席均 ${score}（${tier}）· ${reaction}。`,
    summary: `已呈${dishNames}${winePart}，席均 ${score} 分（${tier}）——${reaction}。`,
  };
}

export function errandRewardCopy({ publisher: p, payout, delivered = null, zaowang = false } = {}) {
  const host = p?.npcName || "东家";
  const faction = p?.faction || "当地";
  const tier = payout?.tier || "砸席";
  const pay = Number(payout?.pay) || 0;
  const rep = Number(payout?.rep) || 0;
  const offended = Array.isArray(delivered?.offendedNames) ? delivered.offendedNames : [];
  const repText = p?.faction && rep ? `，${faction}声誉 ${rep > 0 ? "+" : ""}${rep}` : "";
  const kingNote = zaowang && rep > 0 ? "（西蜀灶王名号在身，声誉加两成）" : "";

  if (tier === "犯忌") {
    const who = offended.length ? `${offended.join("、")}的` : "席上";
    return {
      tone: "err",
      verdict: `${host}拂袖撤席：此席触了${who}忌口，酬银分文不给${repText}。`,
      logLine: `  请厨复命：犯忌，${host}拂袖不纳，酬银 0 两${repText}。`,
    };
  }
  if (tier === "上席") {
    return {
      tone: "ok",
      verdict: `${host}抚掌大赞这桌「上席」体面周全，亲手奉上酬银 ${pay} 两${repText}${kingNote}。`,
      logLine: `  请厨复命：上席，${host}抚掌称善，酬银 ${pay} 两${repText}${kingNote}。`,
    };
  }
  if (tier === "合席") {
    return {
      tone: "ok",
      verdict: `${host}尝罢颔首称「合席」，席面妥帖得体，付酬银 ${pay} 两${repText}${kingNote}。`,
      logLine: `  请厨复命：合席，${host}颔首嘉许，酬银 ${pay} 两${repText}${kingNote}。`,
    };
  }
  if (tier === "将就") {
    return {
      tone: "warn",
      verdict: `${host}皱眉尝罢只道「将就」，折付酬银 ${pay} 两${repText}${kingNote}。`,
      logLine: `  请厨复命：将就，${host}勉强收席，酬银 ${pay} 两${repText}${kingNote}。`,
    };
  }
  return {
    tone: "err",
    verdict: `${host}推箸冷言此席已然「砸席」，酬银分文不付${repText}。`,
    logLine: `  请厨复命：砸席，${host}推箸辞谢，酬银 0 两${repText}。`,
  };
}

// ── QZ-7.3 统一上菜去处接入（isServeDestination 契约 + 统一菜库 dishStore） ──
const atErrandVenue = (state, p) => state?.room?.name === p.district && (!p.inner || state?.innerRoomName === p.inner);

export function probeErrandServeDestination(state, picks, publisherOverride = null) {
  const active = errandLiveActive(state);
  if (!active) return { pass: false, refuse: "手上没有请厨差事。" };
  if (active.delivered) return { pass: false, refuse: "菜已经上过席了，回去复命吧。" };
  const p = publisherByKey(active.key);
  if (!p) return { pass: false, refuse: "这单差事的东家已寻不见。" };
  if (publisherOverride && publisherOverride.key !== p.key) {
    return { pass: false, refuse: `眼下接的是${p.npcName}的差事，对不上${publisherOverride.npcName}这席。` };
  }
  if (!atErrandVenue(state, p)) return { pass: false, refuse: `得到${placeOf(p)}去上菜。` };

  const list = Array.isArray(picks) ? picks : [];
  if (!list.length) return { pass: false, refuse: "先从菜库拣出三道菜再上席。" };
  if (list.length < ERRAND_DISHES) return { pass: false, refuse: `还差${ERRAND_DISHES - list.length}道：请厨差事须从菜库拣满三道菜上席。` };
  if (list.length > ERRAND_DISHES) return { pass: false, refuse: `请厨差事一席至多呈 ${ERRAND_DISHES} 道菜。` };

  const stove = readStove(state?.varTree);
  const dishCounts = new Map();
  const pickedDishes = [];
  for (const pick of list) {
    const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
    if (!dish) return { pass: false, refuse: `菜库里没有第${pick?.seq ?? "？"}样菜。` };
    const used = (dishCounts.get(dish.seq) || 0) + 1;
    if (used > (dish.portions || 1)) return { pass: false, refuse: `「${dish.name}」菜库份数不够。` };
    dishCounts.set(dish.seq, used);
    pickedDishes.push(dish);
  }

  const chosenWines = list.map((x) => (typeof x?.wine === "string" ? x.wine.trim() : "")).filter(Boolean);
  let wineIdx = -1;
  let wineItem = null;
  let wineName = null;
  if (p.strict) {
    if (chosenWines.length > 0) return { pass: false, refuse: "寺规滴酒不沾，素席不可配酒。" };
  } else {
    if (!chosenWines.length) return { pass: false, refuse: "三菜一酒，请从背包选一壶席酒。" };
    if (chosenWines.length > 1) return { pass: false, refuse: "请厨一席只需配一壶酒，不必多拣。" };
    const wanted = chosenWines[0];
    const inv = Array.isArray(state?.inv) ? state.inv : [];
    const idx = inv.findIndex((it) => nameOf(it) === wanted);
    if (idx < 0) return { pass: false, refuse: `背包里没有「${wanted}」。` };
    if (!isWineItem(inv[idx])) return { pass: false, refuse: `「${wanted}」算不得席上酒水，须拣正经酒饮。` };
    wineIdx = idx;
    wineItem = inv[idx];
    wineName = nameOf(wineItem);
  }

  const diners = errandDiners(state, p, active.id);
  if (!diners.length) return { pass: false, refuse: "席上没有食客。" };
  const scoredDishes = pickedDishes.map((d) => ({
    ...d,
    name: d.name || "无名菜",
    score: Number.isFinite(d.score) ? d.score : (Number(d.base) || 0),
  }));
  const round = judgeErrandMenu(scoredDishes, diners, { strict: p.strict });
  return { pass: true, active, p, pickedDishes, scoredDishes, diners, round, wineIdx, wineItem, wineName, dishCounts };
}

export function makeErrandServeDestination(p = null) {
  return {
    key: ERRAND_SERVE_KEY,
    label: p ? `${p.kind}·${p.npcName}请厨席` : "请厨差事上席",
    maxFood: ERRAND_DISHES,
    wineRule: p?.strict ? "none" : "required",
    settle(state, picks) {
      const r = probeErrandServeDestination(state, picks, p);
      if (!r.pass) return { changes: {}, logs: [{ t: "err", text: `  ${r.refuse}` }] };

      const day = dayOfTime(state?.time);
      const delivered = {
        day,
        avg: Math.round(r.round.roundAvg),
        offendedNames: [...r.round.offendedNames],
        dishes: r.pickedDishes.map((d) => d.name || "无名菜"),
        wine: r.wineName,
        delegate: false,
        fromDishStore: true,
      };
      const copy = errandDeliverCopy({
        publisher: r.p,
        dishes: delivered.dishes,
        wineName: r.wineName,
        avg: delivered.avg,
        offendedNames: delivered.offendedNames,
        delegate: false,
        fromDishStore: true,
      });
      const perDiner = r.round.perDiner.map((d) =>
        `${d.name}均分${Math.round(d.avg)}${d.offended ? "（犯忌）" : ""}：${d.dishScores.map((x) => `${x.name}${x.score}${[...x.hits, ...x.violations].length ? `[${[...x.hits, ...x.violations].join("、")}]` : ""}`).join("，")}`,
      ).join("；");

      const yuweiHere = (state?.room?.npcs || []).some((n) =>
        n?.name === "余味" && isNpcVisibleInInnerRoom(state.room.name, state?.innerRoomName, n));
      let yuweiPatch = null;
      let yuweiLog = null;
      if (yuweiHere) {
        const composed = composeGrandLines(r.scoredDishes, r.wineItem);
        const gc = yuweiGrandStarChanges(state, composed.lines, {
          drinkNames: composed.drinkNames, drinkItems: composed.drinkItems, snackTasteTags: composed.snackTasteTags,
        });
        if (gc) {
          yuweiPatch = gc.changes.varTree;
          yuweiLog = gc.logs[0];
        }
      }

      const changes = {
        time: (Number(state?.time) || 0) + 1,
        varTree: (prev) => {
          const curStove = readStove(prev);
          const dishStore = curStove.dishStore
            .map((d) => {
              const used = r.dishCounts.get(d.seq) || 0;
              return used > 0 ? { ...d, portions: Math.max(0, (d.portions || 1) - used) } : d;
            })
            .filter((d) => d.portions > 0);
          const curErrand = errandLedgerOf(prev);
          let vt = {
            ...(prev || {}),
            世界: {
              ...((prev || {}).世界 || {}),
              驻灶: { ...((prev || {}).世界?.驻灶 || {}), dishStore },
              请厨差事: { ...curErrand, active: { ...(curErrand.active || r.active), delivered } },
            },
          };
          if (yuweiPatch) vt = yuweiPatch(vt);
          return vt;
        },
      };
      if (r.wineIdx >= 0) {
        const targetWine = r.wineName;
        changes.inv = (prev) => {
          const inv = [...(prev || [])];
          const idx = inv.findIndex((it) => nameOf(it) === targetWine && isWineItem(it));
          if (idx >= 0) inv.splice(idx, 1);
          return inv;
        };
      }

      const payoutPreview = errandPayout(r.p, { roundAvg: delivered.avg, offendedNames: delivered.offendedNames }, { zaowang: (state?.flags || []).includes(ZAOWANG_FLAG) });
      return {
        changes,
        logs: [
          { t: "sys", text: copy.logLine },
          ...(yuweiLog ? [yuweiLog] : []),
        ],
        facts: `主角在${placeOf(r.p)}从菜库端出${delivered.dishes.join("、")}${r.wineName ? `，配酒${r.wineName}` : "（素席免酒）"}呈上${r.p.npcName}请厨席。系统逐人判定：${perDiner}。席均${delivered.avg}（${copy.tier}）${delivered.offendedNames.length ? `，${delivered.offendedNames.join("、")}犯了忌口` : ""}。只写上菜与食客反应，不得改分数。${yuweiLog ? "余味在座尝菜——她按四线定星落簪（系统已记账，照簪数实写，不得虚构评语改分）。" : ""}`,
        delivered,
        round: r.round,
        payoutPreview,
      };
    },
  };
}

export const ERRAND_SERVE_DESTINATION = makeErrandServeDestination();
export const ERRAND_DESTINATION_VALID = isServeDestination(ERRAND_SERVE_DESTINATION);

export function errandServeDestinationOf(state) {
  const active = errandLiveActive(state);
  const p = active ? publisherByKey(active.key) : null;
  return p ? makeErrandServeDestination(p) : ERRAND_SERVE_DESTINATION;
}
