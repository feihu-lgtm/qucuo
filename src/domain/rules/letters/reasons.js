import { scanFestivalReasons } from "./festivalCalendar.js";
import { scanWorldNewsReasons } from "./worldNews.js";
import { scanDailyBondReasons } from "./dailyBond.js";

// MAIL-2 来信事由队列（设计稿《鸿雁千里与活世界书信系统合稿终版》§三、§11.3）：
// 系统先定频道与事由、再交 AI 现写正文。十四种事由各归一个频道；三类名额：
//   事务信（催办 / 邀约 / 约会 / 契约）、主动信（节令 / 传闻 / 羁绊 / 趣味菜单 / 寒暄）、急报与丧讯（单列）。
// 名额锁：主动信每日 ≤ 2；事务信 + 主动信合计 ≤ 4（事务信先占、不被主动信挤）；急报丧讯另计 ≤ 2；同人每日 ≤ 1 封。
// 同日同人合并：多个事由命中同一人合成一封，频道取优先级最高者，段落按优先级排。同 reasonKey 只寄一次（信件记忆）。
// 纯函数、确定性，零 AI。
import { questNudgeReasons } from "./questNudge.js";
import { questInviteReasons } from "./questInvite.js";

export const LETTER_CHANNELS = Object.freeze({
  quest_nudge: { label: "催办", quota: "affairs" },
  quest_invite: { label: "邀约", quota: "affairs" },
  rendezvous: { label: "约会", quota: "affairs" },
  world_event: { label: "江湖", quota: "active" },
  festival_gift: { label: "节令", quota: "active" },
  daily_bond: { label: "羁绊", quota: "active" },
});

// 事由：优先级（小者先）、频道、名额类（world_event 下急报 / 丧讯单列 urgent）
export const LETTER_REASONS = Object.freeze({
  urgent: { priority: 1, channel: "world_event", quota: "urgent", label: "急报" },
  obituary: { priority: 2, channel: "world_event", quota: "urgent", label: "丧讯" },
  invite: { priority: 3, channel: "quest_invite", quota: "affairs", label: "邀约" },
  date_confirm: { priority: 4, channel: "rendezvous", quota: "affairs", label: "约会" },
  main_nudge: { priority: 5, channel: "quest_nudge", quota: "affairs", label: "主线催办" },
  side_nudge: { priority: 6, channel: "quest_nudge", quota: "affairs", label: "支线催办" },
  pact_nudge: { priority: 7, channel: "quest_nudge", quota: "affairs", label: "契约催问" },
  rumor: { priority: 8, channel: "world_event", quota: "active", label: "江湖传闻" },
  festival: { priority: 9, channel: "festival_gift", quota: "active", label: "节令问候" },
  good_news: { priority: 10, channel: "world_event", quota: "active", label: "喜讯" },
  miss_you: { priority: 11, channel: "daily_bond", quota: "active", label: "留守想念" },
  joint: { priority: 12, channel: "daily_bond", quota: "active", label: "双人联名" },
  menu: { priority: 13, channel: "daily_bond", quota: "active", label: "趣味来信" },
  chitchat: { priority: 14, channel: "daily_bond", quota: "active", label: "寒暄" },
});

export const LETTER_QUOTA = Object.freeze({ active: 2, total: 4, urgent: 2 });

const DAY = 24;
export const dayOf = (time) => Math.floor((Number(time) || 0) / DAY);

// 老信无 channel / reason：视作 daily_bond 寒暄（兼容）
export function letterChannelOf(letter) {
  const reason = LETTER_REASONS[letter?.reason] ? letter.reason : "chitchat";
  return { reason, channel: letter?.channel && LETTER_CHANNELS[letter.channel] ? letter.channel : LETTER_REASONS[reason].channel, quota: LETTER_REASONS[reason].quota };
}

// 信件记忆：{ [reasonKey]: day }——同 reasonKey 只寄一次；带 coolDays 的按天冷却。
export const letterMemoryOf = (varTree) => varTree?.世界?.信件记忆 || {};
export function reasonKeyFresh(varTree, reasonKey, day, coolDays = Infinity) {
  if (!reasonKey) return true;
  const last = letterMemoryOf(varTree)[reasonKey];
  if (last === undefined || last === null) return true;
  return Number.isFinite(coolDays) && day - Number(last) >= coolDays;
}

// 当日已用名额：按寄出日（sentAt）统计在途与已到的信
export function quotaUsedOn(varTree, day) {
  const world = varTree?.世界 || {};
  const letters = [...(world.来信待发 || []), ...(world.来信箱 || [])].filter((l) => dayOf(l?.sentAt ?? l?.turn) === day);
  const used = { active: 0, affairs: 0, urgent: 0, people: new Set() };
  for (const l of letters) {
    used[letterChannelOf(l).quota] += 1;
    if (l?.npcName) used.people.add(l.npcName);
  }
  return used;
}

// 候选 { npcName, reason, reasonKey, facts, coolDays?, gifts?, actions?, extra? } → 当日要寄的信（合并 + 名额截断）
export function pickLetters(candidates, { varTree, day }) {
  const used = quotaUsedOn(varTree, day);
  const live = (candidates || [])
    .filter((c) => c?.npcName && LETTER_REASONS[c.reason])
    .filter((c) => reasonKeyFresh(varTree, c.reasonKey, day, c.coolDays))
    .filter((c) => !used.people.has(c.npcName));
  // 同人合并：按优先级排，频道取最高者，段落按优先级
  const byPerson = new Map();
  for (const c of [...live].sort((a, b) => LETTER_REASONS[a.reason].priority - LETTER_REASONS[b.reason].priority)) {
    const cur = byPerson.get(c.npcName);
    if (!cur) byPerson.set(c.npcName, { npcName: c.npcName, reason: c.reason, parts: [c] });
    else if (!cur.parts.some((p) => p.reasonKey && p.reasonKey === c.reasonKey)) cur.parts.push(c);
  }
  const merged = [...byPerson.values()].sort((a, b) => LETTER_REASONS[a.reason].priority - LETTER_REASONS[b.reason].priority);
  const taken = { ...used };
  const out = [];
  for (const m of merged) {
    const q = LETTER_REASONS[m.reason].quota;
    if (q === "urgent") {
      if (taken.urgent >= LETTER_QUOTA.urgent) continue;
      taken.urgent += 1;
    } else if (q === "affairs") {
      // 事务信优先级都高于主动信，同日先占；主动信封顶 2，事务信至少留 2 个位，不被挤
      if (taken.affairs + taken.active >= LETTER_QUOTA.total) continue;
      taken.affairs += 1;
    } else {
      if (taken.active >= LETTER_QUOTA.active || taken.affairs + taken.active >= LETTER_QUOTA.total) continue;
      taken.active += 1;
    }
    out.push({ ...m, channel: LETTER_REASONS[m.reason].channel });
  }
  return out;
}

// 事由来源：MAIL-3 起各批（催办 / 邀约 / 节令 / 江湖大事 / 羁绊与趣味菜单）往这里登记扫描函数，
// 每个 (state) => 候选数组。MAIL-2 只立框架——没有事由时 inbound 走寒暄。
// MAIL-3 / MAIL-4（催办、邀约）与 MAIL-5 / MAIL-6（节令、江湖大事、羁绊）的事由来源合在一处，按优先级统一挑
const REASON_SOURCES = [questNudgeReasons, questInviteReasons, scanFestivalReasons, scanWorldNewsReasons, scanDailyBondReasons];
export function collectLetterReasons(state) {
  return REASON_SOURCES.flatMap((scan) => {
    try {
      return scan(state) || [];
    } catch {
      return [];
    }
  });
}
