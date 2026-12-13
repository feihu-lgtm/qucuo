import { wanderArrivalLine } from "../npc/ocWander.js";
// STAGE-1 主回合 11 号位：【本刻舞台余光】与动态块共享字数预算（纯函数，零 AI 调用）。
//
// 余光只取已经落账的确定性事实，最多 2 行：
//   · 同屋微互动——npc.pairVignette 规则写在 世界.微戏.last 的既成结局（同房、本拍或上一拍）；
//   · 游走侠客到此——世界.游走册 中本拍或上一拍落脚本据点的人（ocWander 位置真源）。
// 本据点常驻者的进出已由【方才人物进出】（roundNotes.buildRecentMovementNote）注入，这里不重复。
// 当地风声折射与侠客态度表分属 rumorLens / HOOK-1 工单，落地后在此追加来源。

export const STAGE_GLOW_MAX_LINES = 2;
const GLOW_HEAD = "【本刻舞台余光】（可写可不写，写则一笔带过；不得改动下列事实，不得让其中人物离场）";
const MAX_LINE_CHARS = 80;

const isRecent = (turn, time) => Number.isFinite(turn) && (turn === time || turn === time - 1);

export function buildStageGlowBlock({ varTree, time, room, innerRoomName } = {}) {
  const district = room?.name;
  if (!district) return "";
  const t = Number(time) || 0;
  const world = varTree?.世界 || {};
  const lines = [];
  const last = world.微戏?.last;
  if (last?.outcome && isRecent(last.turn, t) && last.room === district
    && (last.inner ?? null) === (innerRoomName ?? null)) {
    lines.push(String(last.outcome).slice(0, MAX_LINE_CHARS));
  }
  for (const [name, entry] of Object.entries(world.游走册 || {})) {
    if (lines.length >= STAGE_GLOW_MAX_LINES) break;
    if (entry?.at === district && (entry.inner ?? null) === (innerRoomName ?? null) && entry.since > 0 && isRecent(entry.since, t)) {
      lines.push(wanderArrivalLine(name, district));
    }
  }
  if (!lines.length) return "";
  return `${GLOW_HEAD}\n${lines.slice(0, STAGE_GLOW_MAX_LINES).join("\n")}`;
}

// 11 号位共享总字数预算：契约、宿敌、此地局势与风声、本刻舞台余光、备料素材五个块合计
// 不超过上限。按确定性块级优先级分配：在场者的账（契约、宿敌）最先保住，其次此地局势，
// 再次舞台余光，非事实的备料素材最后。SEAL-1 的 salience 是「上一轮正文这一段的分量」，
// 不是这五个输入块各自的分量，拿它给块排序没有对应关系，故此处刻意不接。超限的块按行截断，
// 标题行之外一行内容都放不下时整块不注入。
export const DYNAMIC_INJECT_BUDGET_CHARS = 600;
export const DYNAMIC_BLOCK_PRIORITY = Object.freeze(["pact", "nemesis", "living", "glow", "prep"]);

export function applyDynamicInjectBudget(blocks = {}, cap = DYNAMIC_INJECT_BUDGET_CHARS) {
  let left = cap;
  const out = {};
  for (const key of DYNAMIC_BLOCK_PRIORITY) {
    const text = blocks[key] || "";
    if (text.length <= left) {
      out[key] = text;
      left -= text.length;
      continue;
    }
    const kept = [];
    let used = 0;
    for (const line of text.split("\n")) {
      const cost = line.length + (kept.length ? 1 : 0);
      if (used + cost > left) break;
      kept.push(line);
      used += cost;
    }
    out[key] = kept.length >= 2 ? kept.join("\n") : "";
    left -= out[key].length;
  }
  return out;
}
