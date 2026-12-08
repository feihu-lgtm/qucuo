import { legacyDcToNegotiationDc, resolveNegotiation } from "../../../domain/rules/checks/negotiation.js";
// FEAST-2 PR-B 压轴冲突动态生成（设计稿 §6.1「零预写剧本，直读人情账、仇怨账与十二路暗流」）。
// 严格溯源三本真实账：人情账（life/favorLedger）、宿敌谱（nemesis）、暗流（outlawGroups
// + factionWeb 断线率）。取不到候选就不出压轴——绝不用固定池硬凑。全部确定性纯函数。

import { readFavorLedger, PLAYER_ID, FAVOR_GRACE_DAYS } from "../../../domain/rules/life/favorLedger.js";
import { outlawGroupsAt, OUTLAW_GROUPS } from "../../../domain/data/livingWorld/outlawGroups.js";
import { outlawUnrestRate } from "../../../domain/data/factions/factionWeb.js";

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// ── 三源候选采集 ──────────────────────────────────────────────────────
// ①债主堵门：人情账里 NPC 借银给玩家（from=NPC to=玩家 kind=loan）逾期未还——
//   人家对你有恩，你欠钱不还，喜宴上门讨债天经地义。weight≥2 才够分量闹上门。
export function debtorsFromLedger(varTree, day) {
  const out = [];
  for (const e of readFavorLedger(varTree)) {
    if (e.kind !== "loan" || e.settled) continue;
    if (e.to !== PLAYER_ID || e.from === PLAYER_ID) continue;
    if (e.weight < 2) continue;
    if ((e.day ?? 0) + FAVOR_GRACE_DAYS > day) continue; // 宽限期内不算拖欠
    // 账目身份 from+day 入 climax（主审错账修）：settle 只结这一笔、只扣这一笔的钱，
    // 同名 NPC 别的债条不动；probe 核对该条当下仍未结，已还不再扣。
    out.push({ type: "debt", npc: e.from, weight: e.weight, sinceDay: e.day, loanDay: e.day });
  }
  return out;
}

export { nemesisAssassins } from "../../../domain/rules/nemesis/nemesisAssassins.js";
import { nemesisAssassins as _nemesisAssassins } from "../../../domain/rules/nemesis/nemesisAssassins.js";

// ③暗流抢礼金：喜事所在据点的活跃暗流（未被压断——断线率 <1 视为被压弱不出场，
//   完全断线 unrest===0 绝不出）。抢的是礼金箱，与势力仇恨无关，只看地盘。
export function undercurrentHeists(varTree, district) {
  const out = [];
  for (const group of outlawGroupsAt(district) || []) {
    if (!group?.id) continue;
    const unrest = outlawUnrestRate(varTree, group.id);
    if (unrest >= 1 && group.crimes?.some((c) => ["robbery", "pickpocket"].includes(c))) {
      out.push({ type: "heist", group: group.id, label: group.label, kind: group.kind });
    }
  }
  return out;
}

/**
 * 压轴定选（确定性，零固定池）：三源候选合并按 seed 抽签。
 * 取不到候选返回 null——喜宴平平淡淡收场也是真实结局，测试锁这条溯源链。
 */
export function pickClimax(varTree, { district, seedStr = "", day = 0 } = {}) {
  const candidates = [
    ...debtorsFromLedger(varTree, day),
    ..._nemesisAssassins(varTree),
    ...undercurrentHeists(varTree, district),
  ];
  if (!candidates.length) return null;
  const idx = hashOf(`climax|${seedStr}`) % candidates.length;
  return { ...candidates[idx], seedIdx: idx };
}

// ── 化解判定（确定性，玩家主动行动才推进）──────────────────────────────
// 文解：债——照数还银（真实扣银，weight×30 两）；刺/抢——口才或魅力过硬说退。
// 银两不足/属性不过就闸住，武解走 gauntlet（features 层，引擎不另写）。
export const CLIMAX_DEBT_RATE = 30; // 每 weight 折银两数
export const CLIMAX_TALK_STAT = 6;  // 口才/魅力说退线

export function climaxDemandSilver(climax) {
  if (climax?.type !== "debt") return 0;
  return Math.max(1, climax.weight || 1) * CLIMAX_DEBT_RATE;
}

// 该笔债条当下仍未结？（climax.loanDay 定位 from+day 那条；无 loanDay 旧账按 from 首条未结计）
export function climaxLoanOutstanding(varTree, climax) {
  if (climax?.type !== "debt") return false;
  return readFavorLedger(varTree).some((e) =>
    e.kind === "loan" && !e.settled && e.from === climax.npc && e.to === PLAYER_ID
    && (climax.loanDay == null || e.day === climax.loanDay));
}

// 文解闸：返回 null=可解；{ reason }=不可解。state 须含 char。
export function climaxTalkBlock(state, climax) {
  if (!climax) return { reason: "无压轴冲突" };
  if (climax.type === "debt") {
    if (!climaxLoanOutstanding(state?.varTree, climax)) return { reason: "这笔债已经结了，没什么好再还的" };
    const need = climaxDemandSilver(climax);
    const money = Number(state?.char?.money) || 0;
    return money >= need ? null : { reason: `还债需${need}两，银两不足` };
  }
  // NEGOT-1：废除悬空 special.口才，接入 resolveNegotiation（旧 dc=6 → DC=33，魅力 6 零 AI 必成）
  const res = resolveNegotiation({
    char: state?.char,
    varTree: state?.varTree,
    dc: legacyDcToNegotiationDc(CLIMAX_TALK_STAT),
    level: "L0",
    tacticFit: "neutral",
    sceneId: `feast_climax_${climax.type || "event"}`,
    npcId: climax.npc || "guest",
  });
  return res.success ? null : { reason: `说服分 ${res.score}/${res.dc} 未达标（需魅力达${CLIMAX_TALK_STAT}或补足口才）` };
}

// 文解落账计算（纯函数，返回账目增量描述，不写账——写账在 features settle）：
// debt → 银两实扣 + 对应人情账条 settled=true；assassin/heist → 不扣银，记礼数挽回。
export function climaxTalkOutcome(climax) {
  if (!climax) return null;
  if (climax.type === "debt") return { silver: climaxDemandSilver(climax), settleLoanFrom: climax.npc };
  return { silver: 0, settleLoanFrom: null };
}

// ── FEAST-4 鸿门宴/黑钱压轴增幅（确定性，取不到来源不出）──────────────────
// 撤空设伏：玩家故意撤空安保即鸿门宴——宿敌谱 active 仇家按种子定选一人潜入压轴。
// 黑钱：招商暗流进账抬 riskWeights，劫账权重每 0.15 折一名暗流徒众（上限 2），
// 只取 outlawGroups 在册活跃暗流，取不到不出。两者都只出敌队描述，战斗走 gauntlet 既有通道。
export function hongmenAmbushOf(varTree, { eventId = "", exclude = [] } = {}) {
  // 已在压轴敌队里的仇家不再重复上场（同一一波人不打两份）
  const assassins = _nemesisAssassins(varTree).filter((a) => !exclude.includes(a.npc));
  if (!assassins.length) return null;
  const pick = assassins[hashOf(`hongmen|${eventId}`) % assassins.length];
  return {
    id: `hongmen_${pick.npc}`, name: pick.npc,
    levelCap: Math.min(5, (pick.tier || 1) + 2), hostile: true, faction: pick.faction,
  };
}

export function darkStreamFoesOf(varTree, { district, eventId = "", riskWeights = {} } = {}) {
  const count = Math.min(2, Math.floor((riskWeights.heist || 0) / 0.15));
  if (!count) return [];
  // 只取 bases 真含该据点的在册暗流（不吃 FALLBACK 过路），与认购黑钱同口径。
  const groups = OUTLAW_GROUPS.filter((g) => g?.id && g.bases?.includes(district));
  if (!groups.length) return [];
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const g = groups[hashOf(`darkfoe|${eventId}|${i}`) % groups.length];
    out.push({
      id: `darkfoe_${g.id}_${i}`, name: `${g.label}徒众`, levelCap: 1 + i, hostile: true,
      faction: g.id, outlawId: g.id,
    });
  }
  return out;
}
