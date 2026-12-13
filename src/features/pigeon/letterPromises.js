// 7.26 书信里的约定一律落成真的（主人口径：即使是 AI 编的，也要变成约，后面聊起来能想起）。
// 说书人在信末附隐藏标记 ⟦约:地点|几日后|事由|类型⟧（类型可省），这里解析成：
//   ① 世界.约会 里一条 NPC 发起、已答应的约会（与玩家约信同一套 runRendezvous 推进：提前一个时辰到场、等一日）；
//   ② 一条事实账（知晓者含写信人），之后对话检索得到；③ 一行「已记下」的系统提示。
// 回礼按性情：知礼的人收了礼一定回礼（没写回礼标记也从随身杂物里挑一件），不讲礼数的可回可不回。
import { QUCUO_MAP } from "../../domain/data/map/qucuoMap.js";
import { planAutoTravel } from "../map/logic.js";
import { DIRS } from "../../utils/mudHelpers.js";
import { INNER_MAP, getDistrictAnchor, isInnerRoomReachable } from "../../domain/rules/map/innerMap.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { getTimeStr } from "../../utils/mudHelpers.js";
import { planAgenda } from "../../domain/rules/letters/rendezvousAgenda.js";

const WAIT_TURNS = 24;
const PROMISE_RE = /⟦约[:：]\s*([^|｜⟧]+)[|｜]\s*([^|｜⟧]*)[|｜]\s*([^|｜⟧]*)(?:[|｜]\s*([^⟧]*))?⟧/;
// 约定至少在落地后两个时辰才到点：信写得慢、玩家又连点修炼时，按入队时刻算会一落地就过期（存档实证）。
const MIN_LEAD_TICKS = 4;
const NUM = { 今: 0, 零: 0, 一: 1, 明: 1, 两: 2, 二: 2, 后: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7 };

export { isPoliteNpc } from "../../domain/rules/npc/manners.js";

function parseDays(raw) {
  const s = String(raw || "").trim();
  const n = Number.parseInt(s, 10);
  if (Number.isFinite(n)) return Math.max(0, Math.min(7, n));
  const hit = Object.keys(NUM).find((k) => s.startsWith(k));
  return hit != null ? NUM[hit] : 1;
}

// 解析并剥掉标记；没有约定返回 meet=null。
export function parsePromise(text) {
  const raw = String(text || "");
  const m = raw.match(PROMISE_RE);
  const cleaned = raw.replace(/⟦约[:：][^⟧]*⟧/g, "").trim();
  if (!m) return { meet: null, cleaned };
  const place = m[1].trim();
  const matter = m[3].trim().slice(0, 40);
  const hint = (m[4] || "").trim().slice(0, 6);
  return { meet: place ? { place, days: parseDays(m[2]), matter, ...(hint ? { hint } : {}) } : null, cleaned };
}

// 从事由/信正文里补抓该据点真实可达的公共内层房（标记里省略房间或写偏时，以信里提到的去处为准）。
function innerFromText(district, texts, ctx) {
  const rooms = INNER_MAP[district]?.rooms;
  if (!rooms) return null;
  const names = Object.keys(rooms)
    .filter((name) => !rooms[name]?.privateHome && isInnerRoomReachable(district, name, ctx))
    .sort((a, b) => b.length - a.length);
  for (const raw of texts) {
    const text = String(raw || "");
    if (!text) continue;
    const hit = names.find((name) => text.includes(name));
    if (hit) return hit;
  }
  return null;
}

// 地点落到能走到的据点/内层房：标记写明房间优先，其次从信正文补抓，否则落到据点锚点房，确保明确写出具体内层房。
function resolvePlace(state, npcName, place, texts = []) {
  const [districtRaw, innerRaw] = String(place).split(/[·・]/).map((s) => s.trim());
  const ctx = { questProgress: state.questProgress, flags: state.flags, inv: state.inv, char: state.char, varTree: state.varTree };
  let district = QUCUO_MAP[districtRaw] ? districtRaw : null;
  if (!district) {
    const npc = findNpcObject(state, npcName) || {};
    district = [npc.homeDistrict, npc.district, state.room?.name].find((d) => d && QUCUO_MAP[d]) || null;
  }
  if (!district) return null;
  const explicit = innerRaw && isInnerRoomReachable(district, innerRaw, ctx) ? innerRaw : null;
  const fromText = !explicit ? innerFromText(district, texts, ctx) : null;
  const anchor = getDistrictAnchor(district);
  const fallback = anchor && isInnerRoomReachable(district, anchor, ctx) ? anchor : null;
  return { district, inner: explicit || fromText || fallback };
}


// 立约导航：按玩家此刻所在据点给出方向与程数，寻路与行程「前往」同一个口（planAutoTravel：
// 只走已探明、已解锁的路）。同据点、路未通或未探明都不写，不编造。
export function travelHintTo(state, district) {
  const from = state?.room?.name;
  if (!from || !district || from === district) return "";
  const route = planAutoTravel(state, district);
  if (route.locked || !route.path?.length) return "";
  return `从${from}去${district}，向${DIRS[route.path[0]] || route.path[0]}行约${route.path.length}程（每程一个时辰）`;
}

export const MAX_OPEN_LETTER_RDV = 3;

const isOpenRdv = (r) => r && !r.shopKey && (r.status === "pending" || r.status === "arrived");

const hasOpenRendezvous = (varTree, npcName) => (varTree?.世界?.约会 || [])
  .some((r) => isOpenRdv(r) && r.npcName === npcName);

const openLetterRdvCount = (varTree) => (varTree?.世界?.约会 || [])
  .filter((r) => isOpenRdv(r) && r.origin === "letter").length;

/**
 * 把信里的约定落成约会 + 事实。返回 { varTree(updater) , logs, factSummary } 或 null（没约定/已有约在身/超上限）。
 */
export function promiseFromLetter(state, npcName, meet, { at } = {}) {
  if (!meet || !npcName || hasOpenRendezvous(state.varTree, npcName)) return null;
  if (openLetterRdvCount(state.varTree) >= MAX_OPEN_LETTER_RDV) return null;
  const spot = resolvePlace(state, npcName, meet.place, [meet.matter, meet.letterText]);
  if (!spot) return null;
  // 基准取信真正落到玩家手里的时刻（不早于当前时辰），并且至少留出两个时辰
  const now = Number(state.time) || 0;
  const time = Math.max(Number(at ?? now) || 0, now);
  const arriveAt = Math.max(time + Math.max(MIN_LEAD_TICKS, meet.days * 24), now + MIN_LEAD_TICKS);
  const placeText = spot.inner ? `${spot.district}·${spot.inner}` : spot.district;
  const whenText = getTimeStr(arriveAt).split("·").slice(0, 2).join("");
  const agenda = planAgenda(state, { npcName, district: spot.district, matter: meet.matter, hint: meet.hint, letterText: meet.letterText, seedTime: time });
  const pron = findNpcObject(state, npcName)?.gender === "女" ? "她" : "他";
  const entry = {
    id: `rdv_${npcName}_${time}_letter`, npcName, district: spot.district, inner: spot.inner, note: agenda.text, matter: meet.matter || "",
    sentAt: time, arriveAt, leaveAt: arriveAt + WAIT_TURNS, status: "pending",
    answer: "accept", reason: "", replied: true, origin: "letter", kind: "date", agenda,
    letterBody: String(meet.letterText || "").replace(/\s+/g, "").slice(0, 120),
  };
  const routeHint = travelHintTo(state, spot.district);
  const summary = `${npcName}在信里约你${whenText}到${placeText}相见，要${agenda.text}${meet.matter && meet.matter !== agenda.text ? `（信里说：${meet.matter}）` : ""}。`;
  const lead = Math.ceil((arriveAt - now) / 2);
  return {
    entry,
    factSummary: { id: entry.id, cue: summary },
    fact: { id: entry.id, 摘要: summary, 标签: "书信之约", 知晓者: [{ name: npcName, 途径: "亲历" }] },
    logs: [{
      t: "sys", standalone: true,
      text: `  📜 约定已记下｜${npcName}约你${whenText}（约${lead}个时辰后）在${placeText}相见。${pron}要${agenda.text}${meet.matter && meet.matter !== agenda.text ? `（信里说的是：${meet.matter}）` : ""}。到时人在${placeText}即可赴约，${pron}会提前一个时辰到场，等你一日；见了面直接答话即可，底栏抉择栏也能表态。任务栏「待赴约」里也记着。${routeHint ? `${routeHint}。` : ""}`,
    }],
    varTree: (prev) => {
      const world = prev?.世界 || {};
      return { ...(prev || {}), 世界: { ...world, 约会: [...(world.约会 || []), entry] } };
    },
  };
}

// 知礼的人没写回礼标记时，从随身杂物里挑一件当回礼（没有就不回，绝不凭空造物）。
export function fallbackReturnGift(state, npcName) {
  const npc = findNpcObject(state, npcName) || {};
  const misc = (npc.carriedItems || npc.carry || []).find((i) => i && !i.stolen && !i.dropped && (i.category === "misc" || i.slot === "bag"));
  return misc ? { name: misc.name, category: "misc" } : null;
}
