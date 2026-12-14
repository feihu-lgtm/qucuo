// AI 生成记录的构造（纯函数）：withAI 报上来的一次调用 + 当时的游戏状态 → 一条可检索的记录。
// 只存输出全文与检索字段，不存提示词与输入（控制体积）。字段顺序即导出文件里的顺序，
// 检索最常用的（时辰、类别、人名）排在最前，导出文件里一条一行，grep 一个人名就整条带出。
import { getGameDay, getTimeStr } from "../../../utils/mudHelpers.js";
import { redactSecrets } from "../../../utils/apiErrors.js";
import { headBranch } from "../memory/lineage.js";

// 路由 → 类别。按玩家能认出来的东西分：心账、书信、端详、正文……
// 路由名即各调用在提示词注册表里登记的 call id；未登记的落「其他」，以后加路由在这里补一行。
const CATEGORY_BY_ROUTE = {
  "ledger.detail": "心账", "ledger.resolve": "心账", "bookkeep.turn": "心账", "turn.appease": "心账",
  "pigeon.inbound": "书信", "pigeon.reply": "书信", "food.letter": "书信",
  "inspect.describe": "端详",
  "turn.main": "正文", "narrator.whisper": "旁白",
  "turn.intake": "判定", "intent.classify": "判定", "kitchen.intake": "判定", "narrator.affinity": "判定",
  "persuasion.turn": "说服",
  "day.summary": "摘要", "fact.summary": "摘要", "fact.summaryFromRecall": "摘要",
  "map.prerun": "地图", "world.prep": "地图",
  "kitchen.cook": "灶台", "kitchen.laosunTutorial": "灶台", "food.beat": "灶台",
  "wedding.beat": "盛事", "festivalBanquet.beat": "盛事", "ceremony.rumor": "盛事",
  "dungeon.beat": "地宫",
  "crime.scene": "江湖", "road.resolution": "江湖", "items.groundPickup": "江湖",
  "commission.board": "江湖", "nemesis.epithet": "江湖",
  "crafting.appraise": "器物", "item.inscription": "器物", "forge.design": "器物",
  "goldenEgg.prize": "器物", "outfit.advice": "器物",
  "card.scan": "导卡",
};

export function aiGenCategory(callId, label = "") {
  if (CATEGORY_BY_ROUTE[callId]) return CATEGORY_BY_ROUTE[callId];
  // 说书润色是公共通道，按调用方给的标签细分（看人描写走的就是它）
  if (callId === "storyteller.flavor") return /端详/.test(label) ? "端详" : "润色";
  return "其他";
}

const MAX_OUTPUT = 12000; // 单条输出上限（字）：正文回合最长也就几千字，超出的截断并标记
const MAX_NAMES = 12;

// 上下文里显式点名的字段（各路由 ctx 形状不一，只取这些浅层名字，不遍历整个 ctx）
const CTX_NAME_PATHS = [
  ["npc", "name"], ["npcName"], ["target", "name"], ["targetName"], ["who"], ["from"], ["to"],
  ["letter", "from"], ["letter", "to"], ["letter", "npcName"], ["persuade", "who"], ["speaker"],
];

function ctxNames(ctx) {
  const out = [];
  if (!ctx || typeof ctx !== "object") return out;
  for (const path of CTX_NAME_PATHS) {
    let v = ctx;
    for (const k of path) v = v && typeof v === "object" ? v[k] : undefined;
    if (typeof v === "string" && v.trim() && v.length <= 12) out.push(v.trim());
  }
  return out;
}

// 这份存档「认识的人」：角色台账（心账/飞鸽都记在这里）、在场与地图缓存里的人、同伴。
export function knownNames(state) {
  const names = new Set(Object.keys(state?.varTree?.角色 || {}));
  for (const npc of state?.room?.npcs || []) if (npc?.name) names.add(npc.name);
  for (const cached of Object.values(state?.roomMap || {})) {
    for (const npc of cached?.npcs || []) if (npc?.name) names.add(npc.name);
  }
  for (const slot of Object.values(state?.companionState || {})) {
    for (const n of [slot?.label, slot?.humanName, slot?.data?.name]) if (typeof n === "string" && n) names.add(n);
  }
  const self = state?.char?.name;
  if (self) names.delete(self);
  // 单字名在正文里一扫全是误命中（「白」「云」），不做全文匹配
  return [...names].filter((n) => n.length >= 2);
}

export function namesIn(text, ctx, known) {
  const hits = new Set(ctxNames(ctx));
  const body = String(text || "");
  if (body) {
    // 从长名扫到短名：名额满了的时候，先留下更具体的长名
    for (const name of [...known].sort((a, b) => b.length - a.length)) {
      if (hits.size >= MAX_NAMES) break;
      if (body.includes(name)) hits.add(name);
    }
  }
  return [...hits].slice(0, MAX_NAMES);
}

function tokenCounts(usage) {
  const u = usage || {};
  const input = u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount;
  const output = u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount;
  return { input: Number.isFinite(input) ? input : null, output: Number.isFinite(output) ? output : null };
}

function clockText(turn) {
  if (!Number.isFinite(turn)) return "";
  const shichen = getTimeStr(turn).replace(/^第\d+日·/, "").split("·")[0].trim();
  return `第${getGameDay(turn)}日·${shichen}　第${turn}回合`;
}

let seq = 0;

/**
 * event：withAI 报上来的 { callId, label, ctx, ok, text, error, usage, model, ms, turnId }
 * state：当时的游戏状态（gameStore）。返回 null 表示这次不值得记（没输出也没报错）。
 */
export function buildAiGenRecord(event, state, { now = Date.now() } = {}) {
  if (!event?.callId) return null;
  const raw = String(event.text || "");
  const error = event.ok ? "" : redactSecrets(String(event.error || ""));
  if (!raw.trim() && !error) return null;
  const turn = Number.isFinite(state?.time) ? state.time : null;
  const label = String(event.label || event.callId);
  const truncated = raw.length > MAX_OUTPUT;
  const output = truncated ? raw.slice(0, MAX_OUTPUT) : raw;
  const tokens = tokenCounts(event.usage);
  seq = (seq + 1) % 1e6;
  return {
    id: `G${turn ?? "x"}_${now.toString(36)}_${seq.toString(36)}`,
    clock: clockText(turn),
    category: aiGenCategory(event.callId, label),
    names: namesIn(raw, event.ctx, knownNames(state)),
    label,
    place: [state?.room?.name, state?.innerRoomName].filter(Boolean).join("·"),
    ok: !!event.ok,
    ...(error ? { error } : {}),
    output,
    ...(truncated ? { truncated: raw.length } : {}),
    route: event.callId,
    model: event.model || "",
    tokensIn: tokens.input,
    tokensOut: tokens.output,
    ms: Number.isFinite(event.ms) ? event.ms : null,
    at: new Date(now).toISOString(),
    ts: now,
    turn,
    branchId: headBranch(state?.proseLineage)?.b || "",
    ...(event.turnId ? { turnId: event.turnId } : {}),
  };
}
