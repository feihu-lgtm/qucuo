// 「女眷一次卡·不可拒绝」由玩家自己决定用不用（小狐狸钦定）：
//   一、主动用：输入栏上方亮出「亮卡待用」，下一句发出时附上亮卡的话；
//   二、弹出来问：发出一句亲密举动、对方好感又没到时，先停住问一声「亮卡 / 不用卡照常说 / 再想想」。
// 两条路最后都只是在玩家原话末尾补一句明说亮卡，引擎照旧按「这一句明说要用」才烧卡（judgePhase）。
// 纯函数、零 AI；不写任何状态，弹不弹由调用方据返回值决定。
import { INTIMATE_TICKET_NAME } from "./goldenEgg.js";
import { intimacyGate, intimacyThresholdsOf } from "./intimacyGateLeaf.js";
import { isTicketUseCommand, resolveIntimateTarget, withCanonicalIntimacy } from "./intimacy.js";
import { detectIntimateLevel } from "../prompt/inputIntent.js";

export const TICKET_MARK = `（亮出「${INTIMATE_TICKET_NAME}」）`;

const itemName = (it) => (typeof it === "object" && it ? it.name : it);
export const hasIntimateTicket = (inv) => (Array.isArray(inv) ? inv : []).some((it) => itemName(it) === INTIMATE_TICKET_NAME);

/** 原话末尾补一句亮卡；原话已明说用卡就不重复补。 */
export function withTicketMark(cmd = "") {
  const text = String(cmd || "");
  return isTicketUseCommand(text) ? text : `${text}${TICKET_MARK}`;
}

// 随行同伴（同伴不进 room.npcs，门禁那边同样把他们算进在场名单）
function travelingCompanions(companionState) {
  return Object.values(companionState || {})
    .filter((c) => c?.unlocked && c?.data && !c?.stationed)
    .map((c) => ({ ...c.data, name: c.label || c.data.name, companion: true }));
}

/**
 * 发出前要不要先问一声：这一句认得出是亲密举动、身上有卡、对方好感没到线、这句没明说用卡。
 * 返回 { npc, affection, threshold } 或 null（不用问，照常发）。
 */
export function ticketPromptFor({ cmd = "", targetHint = "", nsfwOn = true, inv = [], varTree = null, roomNpcs = [], companionState = null, convo = [] } = {}) {
  if (!nsfwOn || !hasIntimateTicket(inv)) return null;
  // 分级门槛（设计稿§4）：0级口头不弹卡；弹问基准为本句对应 intimateLevel 的层级门槛——
  // 好感 20 亲吻元朵朵（过 1 级线 15）不弹不耗，做 2 级抚弄（20/26）才弹。
  const level = detectIntimateLevel(cmd);
  if (isTicketUseCommand(cmd) || level === "none") return null;
  const npcs = [...(roomNpcs || []), ...travelingCompanions(companionState)];
  const rt = resolveIntimateTarget({ targetName: targetHint || "", cmd, npcs, convo, allNpcs: roomNpcs || [] });
  const found = npcs.find((n) => n?.name === rt.targetName) || rt.explicitHit;
  if (!found?.name) return null;
  const npc = withCanonicalIntimacy(found);
  if (npc.beast) return null;
  const affection = Number(varTree?.角色?.[npc.name]?.好感度) || 0;
  const gate = intimacyGate(npc, affection, { varTree });
  if (gate.unlocked) return null; // 已定情/满档全无弹卡必要
  const threshold = intimacyThresholdsOf(npc)[level] ?? gate.threshold;
  if (affection >= threshold) return null;
  return { npc: npc.name, affection, threshold };
}
