// 7.26 书信里的约定一律落成真的（主人口径：即使是 AI 编的，也要变成约，后面聊起来能想起）。
// 说书人在信末附隐藏标记 ⟦约:地点|几日后|事由⟧，这里解析成：
//   ① 世界.约会 里一条 NPC 发起、已答应的约会（与玩家约信同一套 runRendezvous 推进：到点人到、等一日）；
//   ② 一条事实账（知晓者含写信人），之后对话检索得到；③ 一行「已记下」的系统提示。
// 回礼按性情：知礼的人收了礼一定回礼（没写回礼标记也从随身杂物里挑一件），不讲礼数的可回可不回。
import { QUCUO_MAP } from "../../domain/data/map/qucuoMap.js";
import { getDistrictAnchor, isInnerRoomReachable } from "../../domain/rules/map/innerMap.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { getTimeStr } from "../../utils/mudHelpers.js";

const WAIT_TURNS = 24;
const PROMISE_RE = /⟦约[:：]\s*([^|｜⟧]+)[|｜]\s*([^|｜⟧]*)[|｜]\s*([^⟧]*)⟧/;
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
  return { meet: place ? { place, days: parseDays(m[2]), matter } : null, cleaned };
}

// 地点落到能走到的据点/内层房：写错或走不到的，退回写信人所在（或常驻）据点的锚点房。
function resolvePlace(state, npcName, place) {
  const [districtRaw, innerRaw] = String(place).split(/[·・]/).map((s) => s.trim());
  const ctx = { questProgress: state.questProgress, flags: state.flags, inv: state.inv, char: state.char, varTree: state.varTree };
  let district = QUCUO_MAP[districtRaw] ? districtRaw : null;
  if (!district) {
    const npc = findNpcObject(state, npcName) || {};
    district = [npc.homeDistrict, npc.district, state.room?.name].find((d) => d && QUCUO_MAP[d]) || null;
  }
  if (!district) return null;
  const inner = innerRaw && isInnerRoomReachable(district, innerRaw, ctx) ? innerRaw : null;
  const target = inner || getDistrictAnchor(district);
  if (target && !isInnerRoomReachable(district, target, ctx)) return { district, inner: null };
  return { district, inner };
}

const hasOpenRendezvous = (varTree, npcName) => (varTree?.世界?.约会 || [])
  .some((r) => !r.shopKey && r.npcName === npcName && (r.status === "pending" || r.status === "arrived"));

/**
 * 把信里的约定落成约会 + 事实。返回 { varTree(updater) , logs, factSummary } 或 null（没约定/已有约在身）。
 */
export function promiseFromLetter(state, npcName, meet, { at } = {}) {
  if (!meet || !npcName || hasOpenRendezvous(state.varTree, npcName)) return null;
  const spot = resolvePlace(state, npcName, meet.place);
  if (!spot) return null;
  const time = Number(at ?? state.time) || 0;
  const arriveAt = time + Math.max(4, meet.days * 24);
  const placeText = spot.inner ? `${spot.district}·${spot.inner}` : spot.district;
  const whenText = getTimeStr(arriveAt).split("·").slice(0, 2).join("");
  const entry = {
    id: `rdv_${npcName}_${time}_letter`, npcName, district: spot.district, inner: spot.inner, note: meet.matter,
    sentAt: time, arriveAt, leaveAt: arriveAt + WAIT_TURNS, status: "pending",
    answer: "accept", reason: "", replied: true, origin: "letter", kind: "date",
  };
  const summary = `${npcName}在信里约你${whenText}到${placeText}相见${meet.matter ? `，为的是${meet.matter}` : ""}。`;
  return {
    entry,
    factSummary: { id: entry.id, cue: summary },
    fact: { id: entry.id, 摘要: summary, 标签: "书信之约", 知晓者: [{ name: npcName, 途径: "亲历" }] },
    logs: [{ t: "sys", text: `  ✦ 约定已记下：${whenText}，${placeText}${meet.matter ? `，${meet.matter}` : ""}。（${npcName}会如约前去等你）`, standalone: true }],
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
