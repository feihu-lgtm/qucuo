// 地宫共屏叙事：
//   - 内层进房（kind = "room_enter"，含进宫 / 走动换房 / 续进）：出口等专属底景原样保留，其余模板或空底景
//     按地宫与房型从 roomProsePool 确定性取白话描写，再补足可见事实，不调 AI；同一趟走回已经去过的房间或
//     续进旧格不再复述描写（主聊天框已有房名分隔行）。
//   - 其余时刻（细看 scene / 动作结果 action_outcome / 交手与战罢 / 出宫 / 旧层节点）：先由系统确定性裁定，
//     再把裁定后的【系统事实】连同房间上下文交给说书人（withAI "dungeon.beat"）现写正文，经 addLog 落进正文流。
// 降级：未配 Key、AI 失败/超时/空正文 → 把系统事实摘要以系统提示（t = "sys"）写进正文流，探索不卡、不吞状态、不双落账。
// 陈旧（换房/退宫/新一次叙事已开）：进房描写整条丢弃，动作结果退回事实摘要。
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { gameStore, subscribeGameReplaced } from "../../../store/gameStore.js";
import { activeCompanion } from "../../../domain/rules/companion/companion.js";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { beatCueFor } from "./beatCues.js";
import { pickRoomProse } from "./roomProsePool.js";
import { registerDungeonWorldContextReader } from "../rules/mapRun.js";

// X4：把生产 store 游走册与副本占用上下文挂入 ensureDungeonWorld，地宫入口无需改 UI 即可就地优先签入。
registerDungeonWorldContextReader(() => ({
  ...gameStore.getState(),
  dungeonShell: sessionUiStore.getState().dungeonShell ?? null,
}));

const webAi = createWebAi();

const DIR_LABEL = Object.freeze({ n: "北", s: "南", e: "东", w: "西", u: "上", d: "下" });
export const ROOM_KIND_LABEL = Object.freeze({
  entry: "入口", exit: "出口", boss: "首领之室", merchant: "商贩", trade: "交易", supply: "补给",
  puzzle: "机关", chest: "宝匣", trap_chest: "陷阱箱", combat: "凶险通廊", neutral: "通廊",
});

const nameOf = (it) => (typeof it === "string" ? it : it?.name);

const MAX_TRACKED_RUNS = 64;
const FALLBACK_EXIT_DESC = "一道通往地宫之外的偏僻暗口。";
const narratedRoomsByRun = new Map();
subscribeGameReplaced(() => { narratedRoomsByRun.clear(); });

function runTrackKey(mapRun) {
  if (!mapRun) return "";
  const id = mapRun.runId || "";
  const seed = mapRun.seed || "";
  const district = mapRun.districtKey || "";
  return (id || seed || district) ? `${id}|${seed}|${district}` : "";
}

// 记录本趟已落过内置描写的房间；返回 true 表示走回旧格或续进已探之格，无需重复写描述。
function markOrCheckVisitedRoom(mapRun, roomName, moment) {
  const key = runTrackKey(mapRun);
  if (!key || !roomName) return false;
  let seen = moment === "enter" ? null : narratedRoomsByRun.get(key);
  if (!seen) {
    seen = new Set();
    for (const name of mapRun?.visited || []) {
      if (!name) continue;
      if (moment === "resume" || name !== roomName) seen.add(name);
    }
    if (!narratedRoomsByRun.has(key) && narratedRoomsByRun.size >= MAX_TRACKED_RUNS) {
      const oldest = narratedRoomsByRun.keys().next().value;
      narratedRoomsByRun.delete(oldest);
    }
    narratedRoomsByRun.set(key, seen);
  }
  if (seen.has(roomName)) return true;
  seen.add(roomName);
  return false;
}

function ensureSentence(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  return /[。！？…—」』]$/.test(s) ? s : `${s}。`;
}

// 仅当底景为空、兜底出口句，或逐字来自本宫通用 descPool 模板时切入分房型变体池；战术出口等专属底景原样保留。
function isGenericPoolDesc(rawDesc, districtKey, roomName) {
  if (!rawDesc || rawDesc === FALLBACK_EXIT_DESC) return true;
  const pool = DUNGEON_DISTRICTS_ALL[districtKey]?.descPool;
  if (!Array.isArray(pool) || !pool.length) return false;
  return pool.some((tpl) => String(tpl || "").replaceAll("{name}", roomName || "").trim() === rawDesc);
}

// 内层房间首访内置描写：保留专属底景、其余按地宫与房型确定性取变体，再补可见事实（不重复已提到的项），零 AI 调用。
function builtinRoomProse(ctx, facts, mapRun, districtKey) {
  const rawDesc = String(ctx?.roomDesc || "").trim();
  const resolvedDistrict = districtKey || mapRun?.districtKey || "";
  const roomName = ctx?.roomName || "";
  const room = roomName ? mapRun?.map?.rooms?.[roomName] : null;
  const pooled = ctx && isGenericPoolDesc(rawDesc, resolvedDistrict, roomName)
    ? pickRoomProse({
      districtKey: resolvedDistrict,
      roomKind: ctx.roomKind || (room?.isCheckpoint ? "supply" : "neutral"),
      seed: mapRun?.seed || mapRun?.runId || "",
      x: room?.x ?? 0,
      y: room?.y ?? 0,
      roomName,
    })
    : "";
  const fallback = roomName
    ? `踏进「${roomName}」${ctx?.roomKindLabel ? `（${ctx.roomKindLabel}）` : ""}。`
    : String(facts || "").trim();
  const base = pooled || rawDesc || fallback;
  const parts = [ensureSentence(base)];
  if (ctx?.exitState && !base.includes(ctx.exitState)) parts.push(`此处是${ctx.exitState}。`);
  if (ctx?.npcName && !base.includes(ctx.npcName)) parts.push(`场中可见${ctx.npcName}。`);
  if (ctx?.groundItems && !base.includes(ctx.groundItems)) parts.push(`地上散着${ctx.groundItems}。`);
  if (ctx?.exits) parts.push(`去路：${ctx.exits}。`);
  return parts.filter(Boolean).join("");
}

// 当前房间的可见上下文（只读 runState，不改账）。
export function roomContext(mapRun) {
  if (!mapRun?.map?.rooms) return null;
  const room = mapRun.map.rooms[mapRun.current] || {};
  const visited = new Set(mapRun.visited || []);
  const exits = Object.entries(room.exits || {})
    .map(([dir, target]) => `${DIR_LABEL[dir] || dir}·${visited.has(target) ? target : "未探"}`).join("、");
  const kind = room.isAnchor ? "entry" : room.roomKind;
  return {
    districtName: mapRun.displayName || mapRun.districtKey || "地宫",
    roomName: mapRun.current,
    roomKind: kind || "",
    roomKindLabel: ROOM_KIND_LABEL[kind] || "",
    roomDesc: room.desc || "",
    npcName: room.residentNpcName || "",
    groundItems: (room.groundLoot || []).map(nameOf).filter(Boolean).join("、"),
    exits,
    exitState: room.isExit ? (room.exitUnlocked ? "已通出口" : "封堵出口") : "",
  };
}

// 主输入栏未命中确定性动作时随主回合送去的地宫上下文：说清人在哪座地宫哪间房、房里有谁有什么、能往哪走。
export function dungeonForcedEvent(mapRun) {
  const c = roomContext(mapRun);
  if (!c) return "";
  return [
    `玩家此刻身在地宫「${c.districtName}」内层的「${c.roomName}」${c.roomKindLabel ? `（${c.roomKindLabel}）` : ""}，不在外城街面上。`,
    c.roomDesc ? `房内景象：${c.roomDesc}` : "",
    c.npcName ? `在场人物：${c.npcName}。` : "房内没有旁人。",
    c.groundItems ? `地上之物：${c.groundItems}。` : "",
    c.exits ? `出口：${c.exits}。` : "",
    c.exitState ? `此处是${c.exitState}。` : "",
    "只写玩家在这间房里的这一下所见所为，不许把人挪出地宫，不许许诺系统未给的物品与银两。",
  ].filter(Boolean).join("");
}

// 时刻缺省按 kind 推：进房 → room，环顾 → look，其余动作 → action（调用方可显式给 enter / exit / fight_* / node）。
const MOMENT_OF_KIND = Object.freeze({ room_enter: "room", scene: "look", action_outcome: "action" });

const companionNameNow = () => {
  try { return activeCompanion(gameStore.getState().companionState)?.label || ""; } catch { return ""; }
};

// 一桩地宫事件写进主聊天框。返回 { ok } / { fallback } / { drop }。
// 内层进房（kind = "room_enter"）走内置描写且回走不复述；其余时刻由 beatCues 组写法提示交说书人现写。
export async function narrateDungeonScene({
  kind = "scene", facts, mapRun, districtName, addLog, moment, nodeType = "", districtKey,
  companionName = companionNameNow(),
  isStale, onStale = "drop", isDead,
  ai = webAi, apiCfg = sessionUiStore.getState().apiCfg, narrateOverride,
}) {
  if (typeof addLog !== "function" || !String(facts || "").trim()) return { skip: true };
  if (isDead?.()) return { drop: true, dead: true };
  const ctx = mapRun ? roomContext(mapRun) : null;
  const resolvedMoment = moment || MOMENT_OF_KIND[kind] || "action";
  if (kind === "room_enter") {
    if (isStale?.()) return { drop: true };
    if (markOrCheckVisitedRoom(mapRun, ctx?.roomName || "", resolvedMoment)) {
      return { ok: true, builtin: true, revisit: true };
    }
    const text = builtinRoomProse(ctx, facts, mapRun, districtKey);
    if (text) addLog([{ t: "desc", text }]);
    return { ok: true, builtin: true };
  }
  const cue = beatCueFor({
    moment: resolvedMoment,
    districtKey: districtKey || mapRun?.districtKey || "",
    roomKind: ctx?.roomKind || "", exitState: ctx?.exitState || "",
    nodeType, companionName, mapRun,
  });
  const beat = {
    kind, prompt: facts, ...(ctx || {}), ...(districtName ? { districtName } : {}),
    ...cue, ...(companionName ? { companionName } : {}),
  };
  const factsLine = [{ t: "sys", text: `  【地宫】${facts}` }];
  let out = null;
  try {
    out = narrateOverride
      ? await narrateOverride(beat)
      : await withAI("dungeon.beat", { beat }, { ai, apiCfg, isStale: () => Boolean(isDead?.() || isStale?.()), throwOnError: false });
  } catch {
    out = null;
  }
  // 读档/换档（存档代次变）：硬丢弃，连事实摘要也不写——那是旧存档的事
  if (isDead?.()) return { drop: true, dead: true };
  if (isStale?.()) {
    if (onStale === "facts") addLog(factsLine);
    return { drop: true };
  }
  const text = String(out?.text || "").trim();
  if (out?.ok && text) {
    addLog([{ t: "desc", text }]);
    return { ok: true };
  }
  addLog(factsLine);
  return { fallback: true };
}

// 一次动作新增的 run.log 行（确定性裁定的结果）拼成系统事实。
export function newLogFacts(prevRun, nextRun, actionLabel = "") {
  const before = Array.isArray(prevRun?.log) ? prevRun.log.length : 0;
  const lines = Array.isArray(nextRun?.log) ? nextRun.log.slice(before) : [];
  const body = lines.map((l) => String(l).trim()).filter(Boolean).join("；");
  if (!actionLabel) return body;
  return body ? `玩家「${actionLabel}」：${body}` : `玩家「${actionLabel}」。`;
}
