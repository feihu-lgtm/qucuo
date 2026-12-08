// MAIL-3 催办信（设计稿《鸿雁千里与活世界书信系统合稿终版》§四）：按游戏日、按任务段计时，推进一段即重置。
//   主线（带 chapter 的章节任务）：停滞 5 / 10 日各一封，不发第三封、无惩罚；第二封起附一条相邻新线索（当前段 playerHint）。
//   限时支线（任务或进度带 timeLimitDays）：剩 3 / 1 日与到期当日各一封；到期失败，委托人好感 -10、记一笔「怨」。
//   无时限支线：停滞 7 / 14 / 21 日各一封。只有任务或其进度显式 opt-in（closeOnNeglect: true）才在第三封最后通牒后再停滞 7 日
//   （第 28 日）由委托人另请高明、支线关闭、好感 -5；没有 opt-in 的村庄 / 支线任务只发提醒、永不因停滞失败——
//   否则会锁死依赖它完成的后续任务链（PR #967 Review：《路见不平》→《界石下的旧账》）。
//   限时失败同理只认显式 timeLimitDays（任务或进度上写明）。
//   随从个人支线（COMP-3）：停滞 10 / 20 日各一封，不关闭；第二封起随从情绪转低（冷落），推进一段即恢复。
// 写信人：当前段 giver 优先、否则任务 giver；主线（章节任务多无发布人字段）再退同行同伴；
// 写信人亡故则本段不寄（无可靠亲属代笔名单时宁缺毋滥）；
// 随从支线的随从正在队里不寄信（当面开口，本批不另做营地对白）。
// 停滞账 varTree.世界.催办[questId] = { stage, since, cold?, closedAt? }：questNudgeRule 每回合对齐——首见或段号变化即以当下为起点
// （旧档零迁移：从本功能上线时起算）。去重靠信件记忆的 reasonKey（nudge:id:stage:n）。纯函数零 AI。
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { CORE_COMPANION_QUEST_BY_ID } from "../../data/quests/coreCompanionQuests.js";
import { slainNames } from "../combat/lethal.js";
import { activeCompanion } from "../companion/companion.js";
import { createHeartLedgerEntry } from "../memory/npcLedgerCore.js";

const DAY = 24;
const QUEST_BY_ID = new Map(QUCUO_QUESTS.map((q) => [q.id, q]));
export const NUDGE_DAYS = Object.freeze({ main: [5, 10], side: [7, 14, 21], companion: [10, 20] });
export const TIMED_LEFT_DAYS = Object.freeze([3, 1, 0]);
export const SIDE_CLOSE_DAY = 28;
export const NUDGE_FAVOR = Object.freeze({ timedFail: -10, sideClose: -5 });

const nudgeLedgerOf = (varTree) => varTree?.世界?.催办 || {};
const activeEntries = (questProgress) => Object.entries(questProgress || {}).filter(([, p]) => p && typeof p === "object" && p.status === "active");

export function questLineOf(questId, quest, progress) {
  if (CORE_COMPANION_QUEST_BY_ID[questId]) return "companion";
  if (Number(progress?.timeLimitDays ?? quest?.timeLimitDays) > 0) return "timed";
  if (quest?.chapter) return "main";
  return "side";
}

function writerOf(questId, quest, progress, companionName = null) {
  const cq = CORE_COMPANION_QUEST_BY_ID[questId];
  if (cq) return cq.companionName || null;
  const stage = quest?.stages?.[progress?.currentStageIndex ?? 0];
  return stage?.giver || quest?.giver || (quest?.chapter ? companionName : null) || null;
}

// 第几封到期：主线 / 支线 / 随从按停滞日数，限时按剩余日数
function dueLevel(line, stallDays, leftDays) {
  if (line === "timed") return TIMED_LEFT_DAYS.filter((d) => leftDays <= d).length;
  return NUDGE_DAYS[line].filter((d) => stallDays >= d).length;
}

// 事由来源（登记进 reasons.collectLetterReasons）：到期未寄的催办信候选
export function questNudgeReasons(state) {
  const ledger = nudgeLedgerOf(state?.varTree);
  const time = Number(state?.time) || 0;
  const dead = slainNames(state?.varTree);
  const inParty = activeCompanion(state?.companionState)?.label || null;
  const out = [];
  for (const [id, progress] of activeEntries(state?.questProgress)) {
    const entry = ledger[id];
    const stage = progress.currentStageIndex ?? 0;
    if (!entry || entry.stage !== stage || entry.closedAt) continue;
    const quest = QUEST_BY_ID.get(id) || null;
    const line = questLineOf(id, quest, progress);
    const stallDays = Math.floor((time - entry.since) / DAY);
    const limit = Number(progress.timeLimitDays ?? quest?.timeLimitDays) || 0;
    const leftDays = line === "timed" ? Math.ceil((entry.since + limit * DAY - time) / DAY) : Infinity;
    const level = dueLevel(line, stallDays, leftDays);
    if (!level) continue;
    const npcName = writerOf(id, quest, progress, inParty);
    if (!npcName || dead.has(npcName) || (line === "companion" && inParty === npcName)) continue;
    const title = quest?.title || CORE_COMPANION_QUEST_BY_ID[id]?.title || id;
    const clue = line === "main" && level >= 2 ? quest?.stages?.[stage]?.playerHint || "" : "";
    const ask = line === "timed"
      ? (leftDays <= 0 ? `「${title}」今日便是期限` : `「${title}」只剩 ${leftDays} 日`)
      : `「${title}」已搁了 ${stallDays} 日`;
    out.push({
      npcName, reason: line === "main" ? "main_nudge" : "side_nudge",
      reasonKey: `nudge:${id}:${stage}:${level}`,
      facts: { summary: `${ask}，盼你早些料理${clue ? `；另有一条线索：${clue}` : ""}` },
      meta: { questId: id, stage, level, line },
    });
  }
  return out;
}

// 世界规则：对齐停滞账 + 结算后果（限时到期失败、无时限支线第 28 日关闭、随从支线第二封起冷落 / 推进即恢复）
export function settleQuestNudges(state) {
  const ledger = nudgeLedgerOf(state?.varTree);
  const time = Number(state?.time) || 0;
  const next = {};
  const fail = [];
  const close = [];
  const favor = {};
  const grudge = {};
  let dirty = false;
  for (const [id, progress] of activeEntries(state?.questProgress)) {
    const stage = progress.currentStageIndex ?? 0;
    const prev = ledger[id];
    if (!prev || prev.stage !== stage) { next[id] = { stage, since: time }; dirty = true; continue; }
    const quest = QUEST_BY_ID.get(id) || null;
    const line = questLineOf(id, quest, progress);
    const stallDays = Math.floor((time - prev.since) / DAY);
    const entry = { ...prev };
    if (line === "timed") {
      const limit = Number(progress.timeLimitDays ?? quest?.timeLimitDays) || 0;
      if (time >= prev.since + limit * DAY && !prev.closedAt) {
        entry.closedAt = time; fail.push(id);
        const who = writerOf(id, quest, progress);
        if (who) { favor[who] = (favor[who] || 0) + NUDGE_FAVOR.timedFail; (grudge[who] ||= []).push(quest?.title || id); }
      }
    } else if (line === "side" && (quest?.closeOnNeglect === true || progress.closeOnNeglect === true) && stallDays >= SIDE_CLOSE_DAY && !prev.closedAt) {
      entry.closedAt = time; close.push(id);
      const who = writerOf(id, quest, progress);
      if (who) favor[who] = (favor[who] || 0) + NUDGE_FAVOR.sideClose;
    } else if (line === "companion") {
      const cold = stallDays >= NUDGE_DAYS.companion[1];
      if (Boolean(prev.cold) !== cold) entry.cold = cold;
    }
    next[id] = entry;
    if (entry !== prev && JSON.stringify(entry) !== JSON.stringify(prev)) dirty = true;
  }
  // 已不在进行中的任务从账上撤
  for (const id of Object.keys(ledger)) if (!next[id]) dirty = true;
  if (!dirty) return null;
  const changes = {
    varTree: (prevTree) => {
      const 世界 = { ...(prevTree?.世界 || {}), 催办: next };
      const 角色 = { ...(prevTree?.角色 || {}) };
      for (const [name, d] of Object.entries(favor)) {
        const cur = 角色[name] || {};
        // 限时误期记一笔「怨」：走心账规范写径 createHeartLedgerEntry（恩/怨/欠/诺/见），单人 16 条上限淘汰最旧
        const owed = (grudge[name] || []).map((title) => createHeartLedgerEntry({ tag: "怨", summary: `托你办的「${title}」误了期限`, turn: time })).filter(Boolean);
        const ledger = owed.length ? [...(Array.isArray(cur.心账) ? cur.心账 : []), ...owed].slice(-16) : cur.心账;
        角色[name] = { ...cur, 好感度: (Number(cur.好感度) || 0) + d, ...(owed.length ? { 心账: ledger } : {}) };
      }
      return { ...(prevTree || {}), 世界, 角色 };
    },
  };
  if (fail.length || close.length) {
    changes.questProgress = (prevQp) => {
      const qp = { ...(prevQp || {}) };
      for (const id of fail) if (qp[id]?.status === "active") qp[id] = { ...qp[id], status: "failed", failedReason: "期限已过" };
      for (const id of close) if (qp[id]?.status === "active") qp[id] = { ...qp[id], status: "failed", failedReason: "委托人另请高明" };
      return qp;
    };
  }
  const logs = [
    ...fail.map((id) => ({ t: "sys", text: `  「${QUEST_BY_ID.get(id)?.title || id}」误了期限，委托告吹。` })),
    ...close.map((id) => ({ t: "sys", text: `  「${QUEST_BY_ID.get(id)?.title || id}」搁得太久，委托人另请高明了。` })),
  ];
  return { changes, logs };
}

export const questNudgeRule = {
  id: "letters.quest-nudge",
  deps: (state) => [Math.floor((Number(state?.time) || 0) / DAY), state?.questProgress],
  run: settleQuestNudges,
};

// 任务栏「来信催促」角标：信箱里该任务当前段的催办信（取最高封次），推进一段即消
export function questNudgeBadges(varTree, questProgress) {
  const inbox = varTree?.世界?.来信箱 || [];
  const out = {};
  for (const l of inbox) {
    const m = l?.meta;
    if (!m?.questId || (l.reason !== "main_nudge" && l.reason !== "side_nudge")) continue;
    const p = questProgress?.[m.questId];
    if (!p || p.status !== "active" || (p.currentStageIndex ?? 0) !== m.stage) continue;
    if (!out[m.questId] || m.level > out[m.questId].level) out[m.questId] = { level: m.level, npcName: l.npcName, summary: l.facts?.summary || "", read: Boolean(l.read) };
  }
  return out;
}
