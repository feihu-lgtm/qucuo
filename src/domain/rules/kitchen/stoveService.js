// 起灶统一·营业线（线 4）纯规则：营业状态机、来客现请、吃饱离席、苏唐守灶。
// atStove（人在灶前）与 service（挂牌营业）双态解耦——起灶不自动挂牌，挂牌也不等于人寸步不离：
//   · 苏唐在队（跟随中）可代守灶——玩家离灶生意照开；
//   · 独身离灶（无人代守）即打烊。
// 营业时段卯正–戌正（idx 7–21，mudHelpers 时辰格口径）：时段外不得挂牌，在营被时段扫到即打烊。
// 全部纯函数：读 state 返 { changes, logs, events } 或 null（拒绝零状态），不读写 localStorage、零 AI。
// 事件只发不收——跨线逻辑（收功/黄历等）只听 KITCHEN_EVENTS，互不调用。
import { calendarOf } from "../time/calendar.js";
import { followingCompanionKey } from "../companion/companion.js";
import { readStove, SERVICE, ROUND_GUESTS, KITCHEN_EVENTS } from "./qizaoLedger.js";

// 时辰格口径（mudHelpers）：idx=t%24，卯初6卯正7……戌初20戌正21。挂牌窗口含两端。
export const SERVICE_OPEN_IDX = 7;  // 卯正
export const SERVICE_LAST_IDX = 21; // 戌正

export const idxOfTime = (time) => ((Math.floor(Number(time) || 0) % 24) + 24) % 24;

/** 此刻是否在可挂牌时段（卯正–戌正，含两端） */
export function inServiceHours(time) {
  const idx = idxOfTime(time);
  return idx >= SERVICE_OPEN_IDX && idx <= SERVICE_LAST_IDX;
}

/** 苏唐在队跟随中可代守灶（留守不算——留守她不在灶边照应这摊） */
export function suTangMindingStove(companionState) {
  return followingCompanionKey(companionState, "苏唐") != null;
}

const patchStove = (patch) => (prev) => {
  const next = { ...(prev || {}) };
  next.世界 = { ...(next.世界 || {}) };
  const cur = readStove(prev);
  next.世界.驻灶 = { ...(next.世界.驻灶 || {}), ...patch };
  // served 永远不超过 queue 长度（与 readStove 口径一致，写账也守）
  const q = patch.queue !== undefined ? patch.queue : cur.queue;
  if (patch.served !== undefined || patch.queue !== undefined) {
    const served = patch.served !== undefined ? patch.served : cur.served;
    next.世界.驻灶.served = Math.min(served, q.length);
  }
  return next;
};

const sysLog = (text) => [{ t: "sys", text }];

/**
 * 起灶：人站到灶前。不挂牌——起灶与挂牌是两件事（设计稿线 4 明文）。
 * 已在灶前零状态幂等拒绝。
 */
export function lightStove(state) {
  const cur = readStove(state?.varTree);
  if (cur.atStove) return null;
  return {
    changes: { varTree: patchStove({ atStove: true }) },
    logs: sysLog("  起灶：灶火生起，人在灶前。要开张还得另挂牌。"),
    events: [],
  };
}

/**
 * 挂牌开张：须在营业时段、人照看着摊（本人在灶前或苏唐在队代守）、当前未在营。
 * venueId 记真实灶台建筑 id；closing 中重新挂牌即回 open（客还未散，幡子再挂出去）。
 */
export function openService(state, { venueId = null } = {}) {
  const cur = readStove(state?.varTree);
  if (cur.service === SERVICE.OPEN) return null;
  if (!inServiceHours(state?.time)) return null;
  if (!cur.atStove && !suTangMindingStove(state?.companionState)) return null;
  return {
    changes: { varTree: patchStove({ service: SERVICE.OPEN, ...(venueId ? { venueId } : {}) }) },
    logs: sysLog("  挂牌：幌子挂出，开张纳客。"),
    events: [{ type: KITCHEN_EVENTS.SERVICE_OPENED, venueId: venueId || cur.venueId }],
  };
}

/**
 * 打烊：open/closing 才有效。
 * 座上还有客 → closing（不再迎新，座上客吃完照送）；座空了 → closed 并发放 SERVICE_CLOSED。
 * 主动打烊不分时段——摊主收摊是任何时候都能做的事。
 */
export function closeService(state) {
  const cur = readStove(state?.varTree);
  if (cur.service === SERVICE.CLOSED) return null;
  const empty = cur.queue.length === 0;
  const nextService = empty ? SERVICE.CLOSED : SERVICE.CLOSING;
  const events = empty ? [{ type: KITCHEN_EVENTS.SERVICE_CLOSED }] : [];
  return {
    changes: { varTree: patchStove({ service: nextService }) },
    logs: sysLog(empty ? "  打烊：幌子收下，今日不再迎客。" : "  打烊：不再迎新客，座上几位吃完即送。"),
    events,
  };
}

/**
 * 离灶：人离开灶前。已在营业的摊子——苏唐在队代守则照开不误；
 * 独身离灶即打烊（open→closing/closed，同 closeService 口径），并放 STOVE_EXITED。
 * 不在灶前零状态幂等拒绝。
 */
export function exitStove(state) {
  const cur = readStove(state?.varTree);
  if (!cur.atStove) return null;
  const events = [{ type: KITCHEN_EVENTS.STOVE_EXITED }];
  const patch = { atStove: false };
  let logText = "  出灶：人离灶前。";
  const minded = suTangMindingStove(state?.companionState);
  if (cur.service === SERVICE.OPEN || cur.service === SERVICE.CLOSING) {
    if (minded) {
      logText = "  出灶：人离灶前，苏唐守着摊子，生意照开。";
    } else {
      const empty = cur.queue.length === 0;
      patch.service = empty ? SERVICE.CLOSED : SERVICE.CLOSING;
      if (empty) events.push({ type: KITCHEN_EVENTS.SERVICE_CLOSED });
      logText = empty
        ? "  出灶：无人守摊，只好收幌打烊。"
        : "  出灶：无人守摊，不再迎新客，座上几位吃完即散。";
    }
  }
  return {
    changes: { varTree: patchStove(patch) },
    logs: sysLog(logText),
    events,
  };
}

/**
 * 单客现请入座：须在营 open（closing 不迎新）、未满一轮、不重复入座、名字非空。
 * 来客是谁、从哪来不归本线判——在场真实性由调用方（入口/交互层）核。
 */
export function inviteGuest(state, name) {
  const cur = readStove(state?.varTree);
  const guest = typeof name === "string" ? name.trim() : "";
  if (!guest) return null;
  if (cur.service !== SERVICE.OPEN) return null;
  if (cur.queue.length >= ROUND_GUESTS) return null;
  if (cur.queue.includes(guest)) return null;
  return {
    changes: { varTree: patchStove({ queue: [...cur.queue, guest] }) },
    logs: sysLog(`  来客：${guest}入座候菜。`),
    events: [],
  };
}

/**
 * 吃饱离席：客离座。结账记账归上菜线/收功线，本线只管座位与事件。
 * 座序在 served 之前的客走了，served 跟着退一格（不错指下一位）。
 * closing 中最后一位离席 → 摊收讫转 closed 并放 SERVICE_CLOSED。
 */
export function guestLeave(state, name) {
  const cur = readStove(state?.varTree);
  const idx = cur.queue.indexOf(name);
  if (idx < 0) return null;
  const queue = cur.queue.filter((n) => n !== name);
  const served = Math.max(0, cur.served - (idx < cur.served ? 1 : 0));
  const events = [{ type: KITCHEN_EVENTS.GUEST_LEFT, name }];
  const patch = { queue, served };
  let logText = `  离席：${name}吃饱抹嘴，起身告辞。`;
  if (cur.service === SERVICE.CLOSING && queue.length === 0) {
    patch.service = SERVICE.CLOSED;
    events.push({ type: KITCHEN_EVENTS.SERVICE_CLOSED });
    logText = `  离席：${name}起身告辞——座上散尽，摊子收讫。`;
  }
  return {
    changes: { varTree: patchStove(patch) },
    logs: sysLog(logText),
    events,
  };
}

/**
 * 时段扫账（时间推进时由调用方拍）：出了卯正–戌正，在营的摊子自动打烊。
 * open→closing（座上客吃完照送）或 closed（座空），幂等——不在营/时段内零状态 null。
 */
export function tickServiceHours(state) {
  const cur = readStove(state?.varTree);
  if (cur.service === SERVICE.CLOSED) return null;
  if (inServiceHours(state?.time)) return null;
  const empty = cur.queue.length === 0;
  const events = empty ? [{ type: KITCHEN_EVENTS.SERVICE_CLOSED }] : [];
  return {
    changes: { varTree: patchStove({ service: empty ? SERVICE.CLOSED : SERVICE.CLOSING }) },
    logs: sysLog(empty
      ? "  时辰已晚，幌子收下打烊。"
      : "  时辰已晚，不再迎新客，座上几位吃完即送。"),
    events,
  };
}
