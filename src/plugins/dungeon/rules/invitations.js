// FEAST-6 PR-B 请帖六档确定性分档（设计稿 §6.3）。
// 铁律：只读人情账/好感/三名号，确定性纯函数，玩家不可传档位；
// 档位是主家事实——什么关系发什么帖，AI 只据此叙事。
import { readFavorLedger, PLAYER_ID } from "../../../domain/rules/life/favorLedger.js";
import { readRenownLedger } from "../../../domain/rules/life/renown.js";

export const INVITE_TIERS = Object.freeze([
  "none",        // 不请
  "wordOnly",    // 仅托人捎信随礼（没你的座，信儿到了）
  "normalSeat",  // 普通席
  "upperSeat",   // 上席
  "hireCook",    // 聘你掌勺
  "hireSteward", // 聘你当总管
]);

export const INVITE_TIER_LABELS = Object.freeze({
  none: "不请", wordOnly: "捎信随礼", normalSeat: "普通席",
  upperSeat: "上席", hireCook: "聘掌勺", hireSteward: "聘总管",
});

// 分档闸值（确定性，文档化）：
//   好感 <20 不请；20–39 捎信随礼；40–59 普通席；60+ 上席起步。
//   厨名 ≥300 且好感 ≥60 → 聘掌勺；商名或侠名 ≥300 且好感 ≥80 → 聘总管（总管压掌勺）。
//   人情账加一档：主家欠玩家未结人情（weight 合计 ≥2）者，席位升一级不落聘档——知恩的人家记着你。
export const INVITE_FAVOR_LINES = Object.freeze({ wordOnly: 20, normalSeat: 40, upperSeat: 60 });
export const HIRE_COOK_RENOWN = 300;
export const HIRE_STEWARD_RENOWN = 300;
export const HIRE_STEWARD_FAVOR = 80;
export const DEBT_LIFT_WEIGHT = 2;

export function invitationTierFor(varTree, { hostName } = {}) {
  if (!hostName) return "none";
  const favor = Number(varTree?.角色?.[hostName]?.好感度) || 0;
  const renown = readRenownLedger(varTree);
  const lines = INVITE_FAVOR_LINES;
  let tier;
  if (favor < lines.wordOnly) tier = "none";
  else if (favor < lines.normalSeat) tier = "wordOnly";
  else if (favor < lines.upperSeat) tier = "normalSeat";
  else tier = "upperSeat";
  // 人情账升档：主家欠玩家厚恩（未结 weight≥2），席位升一级（不到聘档）
  if (tier === "normalSeat" || tier === "wordOnly") {
    const ledger = readFavorLedger(varTree);
    const owed = ledger
      .filter((e) => e.from === PLAYER_ID && e.to === hostName && !e.settled)
      .reduce((s, e) => s + (Number(e.weight) || 1), 0);
    if (owed >= DEBT_LIFT_WEIGHT) tier = tier === "wordOnly" ? "normalSeat" : "upperSeat";
  }
  // 聘档压席档
  if (favor >= lines.upperSeat && (renown["厨名"] || 0) >= HIRE_COOK_RENOWN) tier = "hireCook";
  if (favor >= HIRE_STEWARD_FAVOR && ((renown["商名"] || 0) >= HIRE_STEWARD_RENOWN || (renown["侠名"] || 0) >= HIRE_STEWARD_RENOWN)) tier = "hireSteward";
  return tier;
}

// 盛事主家溯源：cast 主角/师傅/新人夫妇/主丧家属，取第一个真实名字。
// 白事铁律（调度必修）：主家是 mourner 主丧家属——奠仪/请帖/好感都对他；
// 绝不取 deceased（死者不收礼、不发帖、不计好感）。
export function hostOfCast(cast) {
  const host = cast?.protagonist || cast?.master || cast?.coupleNames?.[0] || cast?.couple?.[0] || cast?.mourner || null;
  if (host && host === cast?.deceased) return null; // 防御：任何 kind 主家都不许是死者
  return host;
}

// ── 托人捎信随礼（设计稿 §6.3：真实扣银、进人情账）────────────────────
// 礼金按关系确定性定价：2 + floor(好感/20) 两（2–6 两，交情越厚礼越重）。
// 复用既有礼账（favorLedger kind:"gift"），不另造。weight 1 寻常礼。
export function regardsCostOf(favor) {
  return 2 + Math.floor((Number(favor) || 0) / 20);
}

export const REGARDS_REASON = "捎信随礼";

// 可否捎礼：盛事账上有这场（不论在办已散）、此前没捎过（source=盛事 id 幂等）。
// 返回 { ok, reason?, cost, host }
export function regardsCheck(varTree, feastId) {
  const feast = varTree?.世界?.盛事?.[feastId];
  if (!feast?.cast) return { ok: false, reason: "noFeast" };
  const host = hostOfCast(feast.cast);
  if (!host) return { ok: false, reason: "noHost" };
  const ledger = readFavorLedger(varTree);
  const sent = ledger.some((e) => e.source === feastId && e.reason === REGARDS_REASON && e.from === PLAYER_ID);
  if (sent) return { ok: false, reason: "alreadySent" };
  const favor = Number(varTree?.角色?.[host]?.好感度) || 0;
  return { ok: true, cost: regardsCostOf(favor), host };
}
