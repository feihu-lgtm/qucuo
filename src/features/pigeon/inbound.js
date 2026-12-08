// ── 主动来信：认识的人不定期飞鸽捎信来——npcLetterRule 按时辰抽签把信入队，
// 到点由 useNpcLetters 生成正文（AI 现写 / 人设兜底）落盘成来信；玩家从「信」
// 面板翻阅历史并直接回信（回信走现有 sendPigeonLetter，鸽子 -1）。
// 存档键全在 varTree.世界：来信待发（在途）/来信箱（历史）。
import { add, updateField } from "../../domain/rules/state/applyWrite.js";
import { registerFact } from "../../domain/rules/prompt/knowledge.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { pigeonDelayShichen } from "./logic.js";
import { liveCarryOf, mergeChangeSets, npcGiftChanges, npcGiftEntry } from "../../domain/rules/npc/itemDelivery.js";
import { giftTierOf, planNpcGift, readFavorLedger } from "../../domain/rules/life/favorLedger.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { ADVENTURER_BY_NAME } from "../../domain/data/adventurers/adventurers.js";
import { ADVENTURER_IP_BY_NAME } from "../../domain/data/adventurers/adventurersIP.js";
import { NPC_POOL } from "../../domain/data/npc/npcPool.js";
import { LETTER_REASONS, collectLetterReasons, dayOf, pickLetters } from "../../domain/rules/letters/reasons.js";
import { penFallbackLine, penProfileOf } from "../../domain/rules/letters/penProfile.js";
import { SNOWSTORM_DELAY_TICKS, isSnowstormSealed } from "../../domain/rules/letters/worldNews.js";

// 可调参数：每 12 格（6 时辰，一日 24 格）抽一次；45% 中；同一写信人 48 格（2 日）
// 冷却；任一封落地后 24 格（1 日）内不再来新信；来信箱存最近 60 封。
// 世界规则不给 rng 参数：用时间窗做种子的确定性伪随机——同 seed 结果可复现，测试也稳。
export function seedRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LETTER_TUNE = {
  everyTurns: 12,
  chance: 0.45,
  senderCooldown: 48,
  globalCooldown: 24,
  maxInbox: 60,
};

import { getNpcRecentEvents } from "../../domain/rules/livingWorld/projectWorld.js";
import { inferQuirks, purseTierOf } from "../../domain/rules/livingWorld/npcGoals.js";
import { parsePromise, promiseFromLetter } from "./letterPromises.js";
import { smithyTrialFallbackLine, smithyTrialGift } from "../../domain/rules/letters/smithyTrial.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";
export { findNpcObject };

const 世界信箱 = (previous) => previous?.世界 || {};

// 送信人名单：已认识人物，滤掉兽类（不会写信）与随机合成龙套（randomPasser 日抛角色——
// 玩家一离开他们就蒸发，来信查无此人，按设计不写信）；名册 OC 冒险者游走时虽带日抛标记，
// 但身份是永久的（ocAdventurer），照常能写；不在场的合成龙套只剩 {name} 裸壳，一并滤掉。
// 好感越高权重越大。
export function pickLetterSender(state, rng = Math.random) {
  const known = state.varTree?.世界?.已认识人物 || [];
  const inbox = state.varTree?.世界?.来信箱 || [];
  const candidates = known
    .map((name) => ({ name, npc: findNpcObject(state, name, importedRegistry), aff: Number(state.varTree?.角色?.[name]?.好感度) || 0 }))
    .filter(({ name, npc }) => !npc.beast
      && (npc.randomPasser == null || npc.ocAdventurer)
      && Object.keys(npc).length > 1
      && !inbox.some((letter) => letter.npcName === name && state.time - letter.turn < LETTER_TUNE.senderCooldown));
  if (!candidates.length) return null;
  // WO-25J：最近 3 天（72 格）卷入 事件录 的熟人写信权重翻倍——来信由头锚真事；
  // 银囊窘迫是借钱飞鸽的引子，一并记进 hint 供生成与兜底消费。
  const enriched = candidates.map((c) => {
    const recentEvents = getNpcRecentEvents(state, c.name, 3)
      .filter((ev) => Number.isFinite(ev?.turn) && state.time - ev.turn <= 72 && typeof ev.text === "string" && ev.text);
    // 与 resolveLifeSlice 同口径：癖好（手痒赌徒波动最大）必须参与分档，
    // 否则同一个人的银囊在来信与生活切片里两个说法（Review 实证）。
    const poorPurse = purseTierOf(state.varTree, c.name, state.time, inferQuirks(c.npc || {})) === 0;
    return { ...c, recentEvents, poorPurse };
  });
  const weighted = enriched.map((c) => ({ ...c, w: (1 + c.aff / 25) * (c.recentEvents.length ? 2 : 1) * (c.poorPurse ? 1.5 : 1) }));
  const total = weighted.reduce((sum, c) => sum + c.w, 0);
  let roll = rng() * total;
  let picked = weighted[weighted.length - 1];
  for (const c of weighted) { roll -= c.w; if (roll <= 0) { picked = c; break; } }
  return {
    name: picked.name,
    npc: picked.npc,
    aff: picked.aff,
    hint: {
      events: picked.recentEvents.slice(0, 2).map((ev) => ev.text.replace(/。\s*$/, "")),
      poorPurse: picked.poorPurse,
    },
  };
}

// 入队一封：带 letterId / 频道 / 事由 / reasonKey / 事实；有 reasonKey 的同时记进信件记忆（同事由只寄一次）。
function queueLetterChanges(letter, day) {
  return {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.来信待发 = [...(世界.来信待发 || []), letter];
        // 实际随这封信送达的每个合并部分都记各自的源 reasonKey（PR #967 Review：只记头部会让被吸收的夜约信次日再寄、礼领两次）
        const keys = [...new Set([...(letter.reasonKeys || []), ...(letter.reasonKey ? [letter.reasonKey] : [])])];
        if (keys.length) 世界.信件记忆 = { ...(世界.信件记忆 || {}), ...Object.fromEntries(keys.map((k) => [k, day])) };
        return { ...previous, 世界 };
      },
    },
  };
}

const EXCLUSIVE_SLOTS = Object.freeze(["giftItem", "actions", "coSenders", "itinerary", "smithyTrial", "recipeName", "tastingKind", "meta"]);
const hasSlot = (part, slot) => (slot === "actions" || slot === "coSenders" ? Boolean(part?.[slot]?.length) : Boolean(part?.[slot]));
// 合信里实际送得出去的部分（头部必送）：与已收部分抢同一独占位的、带 meta 却不是头部的，一律留待后信
export function deliverableParts(parts = []) {
  const taken = new Set();
  const out = [];
  parts.forEach((part, i) => {
    const slots = EXCLUSIVE_SLOTS.filter((slot) => hasSlot(part, slot));
    if (i > 0 && (hasSlot(part, "meta") || slots.some((slot) => taken.has(slot)))) return;
    slots.forEach((slot) => taken.add(slot));
    out.push(part);
  });
  return out;
}

// 抽签入队（MAIL-2：先取事由、无事由才寒暄）：到点先扫各批登记的事由候选，按名额锁与优先级挑一封；
// 没有事由时照旧掷寒暄签（概率、全局冷却、同人冷却），寒暄同样受当日主动信名额与同人每日一封约束。
export function queueInboundLetter(state, rng = Math.random) {
  const 世界 = 世界信箱(state.varTree);
  if ((世界.来信待发 || []).length) return null; // 一封信路上时不再发第二封
  const day = dayOf(state.time);
  let [reasoned] = pickLetters(collectLetterReasons(state), { varTree: state.varTree, day });
  if (reasoned) {
    const { delay, loc } = pigeonDelayShichen(state, reasoned.npcName);
    const stormExtra = isSnowstormSealed(state) && (delay > 1 || (loc && loc !== state.room?.name)) ? SNOWSTORM_DELAY_TICKS : 0;
    const arriveTime = state.time + delay * 2 + stormExtra;
    // 合信只装得下各一份的独占负载（赠礼、信内动作、联名、行程、试刀、菜谱、品鉴、任务元信息）：按优先级逐部分收，
    // 撞上已占的独占位就整部分留给后续来信（不记 reasonKey、不写进正文）；带应答 / 任务追踪的部分（邀约、催办的 meta）
    // 只有自己当头时才随信送出——并进别的事由当头的信里会丢掉应答按钮与角标（PR #967 Review）。
    const parts = deliverableParts(reasoned.parts);
    reasoned = { ...reasoned, parts };
    const head = parts[0];
    const id = `letter_in_${reasoned.npcName}_${state.time}`;
    const giftItem = reasoned.parts.find((p) => p.giftItem)?.giftItem || null;
    const actions = reasoned.parts.find((p) => p.actions?.length)?.actions || null;
    const coSenders = reasoned.parts.find((p) => p.coSenders?.length)?.coSenders || null;
    const rawItinerary = reasoned.parts.find((p) => p.itinerary)?.itinerary || null;
    // 大雪封山顺延寄达时刻时，同步顺延定时邀约窗口（startAt / endAt），防止信未送到便先过期；
    // 保留原有效期跨度，玩家若在顺延后的 endAt 之后才点应约，仍正常判过期。
    const itinerary = rawItinerary && stormExtra > 0
      ? (() => {
        const span = rawItinerary.endAt != null
          ? Math.max(1, Number(rawItinerary.endAt) - Number(rawItinerary.startAt ?? state.time))
          : null;
        return {
          ...rawItinerary,
          ...(rawItinerary.startAt != null ? { startAt: Math.max(arriveTime, Number(rawItinerary.startAt) + stormExtra) } : {}),
          ...(rawItinerary.endAt != null ? { endAt: Math.max(arriveTime + span, Number(rawItinerary.endAt) + stormExtra) } : {}),
        };
      })()
      : rawItinerary;
    const smithyTrial = reasoned.parts.find((p) => p.smithyTrial)?.smithyTrial || null;
    const recipeName = reasoned.parts.find((p) => p.recipeName)?.recipeName || null;
    const tastingKind = reasoned.parts.find((p) => p.tastingKind)?.tastingKind || null;
    const moneyGift = reasoned.parts.reduce((sum, p) => sum + (Number(p.moneyGift) || 0), 0);
    return queueLetterChanges({
      id, letterId: id, npcName: reasoned.npcName, arriveTime, sentAt: state.time,
      channel: reasoned.channel, reason: reasoned.reason, reasonKey: head.reasonKey || null,
      reasonKeys: parts.map((p) => p.reasonKey).filter(Boolean),
      priority: LETTER_REASONS[reasoned.reason].priority,
      facts: { summary: reasoned.parts.map((p) => p.facts?.summary).filter(Boolean).join("；") },
      ...(giftItem ? { giftItem } : {}),
      ...(actions ? { actions } : {}),
      ...(coSenders ? { coSenders } : {}),
      ...(itinerary ? { itinerary } : {}),
      ...(smithyTrial ? { smithyTrial } : {}),
      ...(recipeName ? { recipeName } : {}),
      ...(tastingKind ? { tastingKind } : {}),
      ...(moneyGift > 0 ? { moneyGift } : {}),
      ...(head.meta ? { meta: head.meta } : {}), // MAIL-3/4：催办 / 邀约挂的任务信息（questId、段、封次……）
    }, day);
  }
  const inbox = 世界.来信箱 || [];
  const lastArrival = inbox.length ? Math.max(...inbox.map((l) => l.turn)) : -Infinity;
  if (state.time - lastArrival < LETTER_TUNE.globalCooldown) return null;
  if (rng() >= LETTER_TUNE.chance) return null;
  const picked = pickLetterSender(state, rng);
  if (!picked) return null;
  // 寒暄也过名额锁：当日主动信满额或此人今天已来过信，就不寄
  if (!pickLetters([{ npcName: picked.name, reason: "chitchat" }], { varTree: state.varTree, day }).length) return null;
  const { delay } = pigeonDelayShichen(state, picked.name);
  const id = `letter_in_${picked.name}_${state.time}`;
  return queueLetterChanges({
    id, letterId: id,
    npcName: picked.name,
    arriveTime: state.time + delay * 2,
    sentAt: state.time,
    channel: "daily_bond", reason: "chitchat", priority: LETTER_REASONS.chitchat.priority,
    ...(picked.hint && (picked.hint.events?.length || picked.hint.poorPurse) ? { hint: picked.hint } : {}),
  }, day);
}

export function dueInboundLetters(state) {
  return (state.varTree?.世界?.来信待发 || []).filter((letter) => state.time >= letter.arriveTime);
}

// ── 无 API 兜底：按人物成色（生气/媚骨/好感档）挑手写句，{name}=写信人自称。
const FALLBACK = {
  grudge: [
    "上回的事我还记着。这信不为和好，只想叫你知道——我可没忘。",
    "笔落成字，气还没消。你自己心里有数。",
  ],
  flirty: [
    "昨夜睡不着，枕畔翻来覆去想的尽是你。什么时候来看我？别叫我等得太久。",
    "鸽子比人乖，叫它来它就来了。你呢？什么时候才肯来？",
  ],
  warm: [
    "别来无恙？这几日总想起你，托这只鸽子捎句话——得空来寻我，煮茶等你。",
    "前几日说到的事有了眉目，你来了我细讲。近来可还顺遂？",
  ],
  poor: [
    "手头近来紧了些……你若宽裕，能不能看交情借我几两？来日必还。",
    "今年光景不好，揭锅都难。你若得空来一趟，我有事相求。",
  ],
  plain: [
    "一别多日，近来可还顺遂？乡里闲话多，念起旧交便写一笔，勿怪打扰。",
    "许久未通音讯。外头风紧，凡事多留个心眼。",
    "见字如面。你在那头闯荡，消息传回来时听一耳朵，便想写信问问近况。",
  ],
  cold: [
    "许久未有音讯。各忙各的也好——这封信只当留个记号，他日江湖再见。",
  ],
};

export function inboundFallbackLine(state, letter, rng = Math.random) {
  // WO-22B-P4a 复审：契约信 AI 失败/空白时不得落闲谈兜底——违约后收到
  // 「别来无恙」比没有信更穿帮。按 pactMeta 给确定性的催问句，点名原约。
  if (letter?.pactMeta?.reason) {
    const promise = String(letter.pactMeta.promise || "").trim();
    return promise
      ? `你我之约「${promise.slice(0, 20)}」，期限已过。这笔账我记着，你好自为之。`
      : "你我之约期限已过。这笔账我记着，你好自为之。";
  }
  const name = letter.npcName;
  const attrs = state.varTree?.角色?.[name] || {};
  const npc = findNpcObject(state, name, importedRegistry);
  // MAIL-2：有事由的信（非寒暄）按书信性情卡拼兜底短信，事实一字不差
  if (letter?.reason && letter.reason !== "chitchat" && letter.facts?.summary) {
    return penFallbackLine(penProfileOf(npc, attrs), letter.facts, name);
  }
  const aff = Number(attrs.好感度) || 0;
  const flirty = /媚|浪|婊|撩|妖/.test(`${npc.personality || ""}${npc.archetypeLabel || ""}${npc.brief || ""}`);
  const poor = /穷|破|落魄|乞|债|穷酸/.test(`${npc.brief || ""}${npc.personality || ""}`);
  const pool = attrs.生气状态 ? FALLBACK.grudge
    : flirty && aff >= 30 ? FALLBACK.flirty
    : poor || letter?.hint?.poorPurse ? FALLBACK.poor
    : aff >= 60 ? FALLBACK.warm
    : aff >= 30 ? FALLBACK.plain
    : FALLBACK.cold;
  const body = pool[Math.floor(rng() * pool.length)];
  // WO-25J：近期真实事件作由头——兜底句也不再是空泛问候。
  const evHead = letter?.hint?.events?.[0];
  return evHead ? `前些日子${evHead}，一言难尽。${body}` : body;
}

// 交情深的人来信时偶尔随信捎一件心意（COOK-6 四档关系赠礼）：好感 60 起三成机会，
// 档位/单人 7 天/全图日限 2 件由人情账裁定，礼只取此人身份家当（不从物件志凭空挑）。
// 礼挂在这封信上待领取，书信里点「领取」才入背包。
export const INBOUND_GIFT_MIN_AFFECTION = 60;
export const INBOUND_GIFT_CHANCE = 0.3;
const dayOfTime = (t) => Math.floor((t || 0) / 24);
export function rollInboundGift(state, npcName, rng = Math.random) {
  const aff = state.varTree?.角色?.[npcName]?.好感度;
  if (typeof aff !== "number" || aff < INBOUND_GIFT_MIN_AFFECTION) return null;
  if (rng() >= INBOUND_GIFT_CHANCE) return null;
  const time = state.time || 0;
  const plan = planNpcGift({
    ledger: readFavorLedger(state.varTree), npc: findNpcObject(state, npcName, importedRegistry), npcName,
    affection: aff, day: dayOfTime(time), source: "npcGift", rng, live: liveCarryOf(state, npcName),
  });
  return plan.ok ? npcGiftEntry(plan.item, npcName, time, `letter_gift_${npcName}_${time}`) : null;
}

// 来信落地的确定性收口：AI 失败（无正文）走人设兜底句且不附礼——AI 失败不动物品/人情账。
export function inboundLetterResult(state, letter, aiText, rng = Math.random) {
  const ok = !!aiText?.trim();
  // SMITHY-3 试刀来信：兵刃确定性随信（与 AI 成败无关），不走人情赠礼账；AI 失败落试刀兜底句
  if (letter?.smithyTrial) {
    const text = ok ? aiText : smithyTrialFallbackLine(letter) || inboundFallbackLine(state, letter, rng);
    return applyInboundLetter(state, letter, text, { giftItem: smithyTrialGift(letter), skipFavorLedger: true });
  }
  const text = ok ? aiText : inboundFallbackLine(state, letter, rng);
  // MAIL-5 / MAIL-6：系统定好的节礼/奇物/心意确定性随信（不因 AI 失败丢失），走 letterId 幂等锁
  if (letter?.giftItem) {
    const fixedGift = { ...letter.giftItem, id: letter.giftItem.id || `letter_gift_${letter.id}`, letterId: letter.letterId || letter.id, equipped: false };
    return applyInboundLetter(state, letter, text, { giftItem: fixedGift, skipFavorLedger: true });
  }
  return applyInboundLetter(state, letter, text, { giftItem: ok ? rollInboundGift(state, letter.npcName, rng) : null });
}

// 落地成信：鸽子落下+信纸卡+入来信箱（未读）+回信鸽 +1 + 事实登记。
// opts.giftItem：随信捎来的礼（rollInboundGift 掷出），挂在这封信上待领取。
export function applyInboundLetter(state, letter, content, opts = {}) {
  const { npcName, id } = letter;
  // 信真正落到玩家手里的时刻：AI 现写期间时辰可能已经走了很远，来信箱与约定一律按它算（存档实证：第 14 格入队、第 28 格才落地）
  const landedAt = Math.max(Number(state.time) || 0, Number(letter.arriveTime) || 0);
  // 7.26：信里约了什么（即使是说书人编的）落成真约会与事实
  const { meet, cleaned } = parsePromise(content);
  // 信正文一并交给立约：托付的收件人与东西以信里写的为准（Devin Review：系统另编会与信不符）
  const promise = meet ? promiseFromLetter(state, npcName, { ...meet, letterText: cleaned }, { at: landedAt }) : null;
  const text = cleaned.replace(/⟦[^⟧]*⟧/g, "").trim()
    || "（信纸上字迹潦草，辨不出写了什么。）";
  const fact = {
    id,
    摘要: `${npcName}来信问候${state.char?.name || "主角"}。`,
    标签: "飞鸽传书",
    知晓者: [{ name: npcName, 途径: "亲历" }],
  };
  const giftChanges = opts.giftItem && !opts.skipFavorLedger
    ? npcGiftChanges(state, npcName, {
      item: opts.giftItem, tier: giftTierOf(state.varTree?.角色?.[npcName]?.好感度), source: "npcGift", day: dayOfTime(state.time),
    })
    : {};
  return {
    factSummary: { id, cue: `${npcName}主动来信问候主角，信中大意：${text.slice(0, 50)}` },
    changes: mergeChangeSets({
      char: updateField("char", add("char.pigeons", 1)), // 来信的鸽子留了下来，回信可用
      varTree: (previous) => {
        const chars = { ...(previous?.角色 || {}) };
        const cur = chars[npcName] || {};
        chars[npcName] = {
          ...cur,
          飞鸽: [...(cur.飞鸽 || []), { dir: "recv", content: text, turn: landedAt, letterId: letter.letterId || id, ...(letter.channel ? { channel: letter.channel, reason: letter.reason } : {}), ...(letter.coSenders?.length ? { coSenders: letter.coSenders } : {}), ...(letter.actions?.length ? { actions: letter.actions } : {}), ...(letter.itinerary ? { itinerary: letter.itinerary } : {}), ...(letter.recipeName ? { recipeName: letter.recipeName } : {}), ...(letter.tastingKind ? { tastingKind: letter.tastingKind } : {}), ...(Number(letter.moneyGift) > 0 ? { moneyGift: Number(letter.moneyGift), moneyClaimed: false } : {}), ...(letter.hint?.events?.length ? { causeEvents: letter.hint.events } : {}), ...(opts.giftItem ? { gift: opts.giftItem.name, giftItem: opts.giftItem, giftClaimed: false } : {}) }],
        };
        const 世界 = { ...(previous?.世界 || {}) };
        世界.来信待发 = (世界.来信待发 || []).filter((pending) => pending.id !== id);
        世界.来信箱 = [
          // pactMeta 透传（WO-22B-P1）：契约信的事由/期限/酬谢随信入箱，
          // 供 P4 来信 prompt 换块与 UI 取用；非契约信无此字段不污染旧形状。
          { id, letterId: letter.letterId || id, npcName, content: text, turn: landedAt, sentAt: letter.sentAt ?? letter.arriveTime, read: false, ...(letter.channel ? { channel: letter.channel, reason: letter.reason, ...(letter.reasonKey ? { reasonKey: letter.reasonKey } : {}) } : {}), ...(letter.meta ? { meta: letter.meta, facts: letter.facts } : {}), ...(letter.coSenders?.length ? { coSenders: letter.coSenders } : {}), ...(letter.actions?.length ? { actions: letter.actions } : {}), ...(Number(letter.moneyGift) > 0 ? { moneyGift: Number(letter.moneyGift) } : {}), ...(letter.hint?.events?.length ? { causeEvents: letter.hint.events } : {}), ...(letter.pactMeta ? { pactMeta: letter.pactMeta } : {}), ...(letter.foodMeta ? { foodMeta: letter.foodMeta } : {}) },
          ...(世界.来信箱 || []),
        ].slice(0, LETTER_TUNE.maxInbox);
        if (letter.itinerary?.district && !letter.itinerary.requireAccept) {
          const itId = `itinerary_${id}`;
          const prevDates = Array.isArray(世界.约会) ? 世界.约会 : [];
          if (!prevDates.some((d) => d?.id === itId)) {
            世界.约会 = [...prevDates, {
              id: itId,
              npcName,
              kind: letter.itinerary.kind || "festival",
              origin: letter.reason || "letter",
              district: letter.itinerary.district,
              inner: letter.itinerary.inner || null,
              note: letter.itinerary.note || "",
              arriveAt: letter.itinerary.startAt ?? letter.arriveTime + 6,
              leaveAt: letter.itinerary.endAt ?? letter.arriveTime + 48,
              status: "pending",
            }];
          }
        }
        const next = registerFact({ ...previous, 角色: chars, 世界 }, fact, landedAt);
        return promise ? registerFact(promise.varTree(next), promise.fact, landedAt) : next;
      },
    }, giftChanges),
    logs: [
      ...(letter.hint?.events?.length ? [{ t: "sys", text: `  为何来信：前些日子${letter.hint.events[0]}。`, standalone: true }] : []),
      { t: "item", text: `  🕊 一只信鸽落下，${npcName}捎来一封信。`, standalone: true },
      { t: "narrator", text: `  「${npcName}来信」${text}`, standalone: true, letterFrom: npcName, letterBody: text },
      ...(opts.giftItem ? [{ t: "item", text: `  🎁 随信捎来「${opts.giftItem.name}」（${opts.giftItem.quality}），到书信里领取。` }] : []),
      ...(Number(letter.moneyGift) > 0 ? [{ t: "item", text: `  💰 随信捎来银两 ${Number(letter.moneyGift)} 两，到书信里领取。` }] : []),
      ...(promise ? promise.logs : []),
    ],
    note: opts.note === false ? undefined : {
      text: `${npcName}来信：${text.slice(0, 24)}${text.length > 24 ? "…" : ""}`,
      owner: [{ name: npcName, via: VIA.FIRSTHAND }],
      source: NOTE_SOURCE.PIGEON,
    },
  };
}

export const unreadLetterCount = (state) =>
  (state.varTree?.世界?.来信箱 || []).filter((l) => !l.read).length;

// 点开「信」即全部已读（顶栏计数清零）。
export function markAllLettersRead(state) {
  if (!unreadLetterCount(state)) return {};
  return {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.来信箱 = (世界.来信箱 || []).map((l) => (l.read ? l : { ...l, read: true }));
        return { ...previous, 世界 };
      },
    },
  };
}

// 世界规则：每 everyTurns 个时辰格掷一次签——克制，不刷屏。
export const npcLetterRule = {
  id: "npc.inbound-letter",
  deps: (state) => [Math.floor((state.time || 0) / LETTER_TUNE.everyTurns)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    return queueInboundLetter(state, seedRng((state.time || 0) * 2654435761));
  },
};
