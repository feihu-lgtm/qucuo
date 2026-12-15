// ── 主动来信：认识的人不定期飞鸽捎信来——npcLetterRule 按时辰抽签把信入队，
// 到点由 useNpcLetters 生成正文（AI 现写 / 人设兜底）落盘成来信；玩家从「信」
// 面板翻阅历史并直接回信（回信走现有 sendPigeonLetter，鸽子 -1）。
// 存档键全在 varTree.世界：来信待发（在途）/来信箱（历史）。
import { isTravelingWithYou } from "../../domain/rules/companion/companion.js";
import { add, updateField } from "../../domain/rules/state/applyWrite.js";
import { registerFact } from "../../domain/rules/prompt/knowledge.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { pigeonDelayShichen } from "./logic.js";
import { liveCarryOf, mergeChangeSets, npcGiftChanges, npcGiftEntry } from "../../domain/rules/npc/itemDelivery.js";
import { GIFT_TIERS, giftTierOf, planNpcGift, readFavorLedger } from "../../domain/rules/life/favorLedger.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { ADVENTURER_BY_NAME } from "../../domain/data/adventurers/adventurers.js";
import { ADVENTURER_IP_BY_NAME } from "../../domain/data/adventurers/adventurersIP.js";
import { NPC_POOL } from "../../domain/data/npc/npcPool.js";
import { LETTER_REASONS, collectLetterReasons, dayOf, pickLetters } from "../../domain/rules/letters/reasons.js";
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
import { smithyTrialGift } from "../../domain/rules/letters/smithyTrial.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";
import { itemTier } from "../../domain/data/items/tierNames.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
export { findNpcObject };

const 世界信箱 = (previous) => previous?.世界 || {};

// 送信人名单：已认识人物，滤掉兽类（不会写信）与随机合成龙套（randomPasser 日抛角色——
// 玩家一离开他们就蒸发，来信查无此人，按设计不写信）；名册 OC 冒险者游走时虽带日抛标记，
// 但身份是永久的（ocAdventurer），照常能写；不在场的合成龙套只剩 {name} 裸壳，一并滤掉。
// 好感越高权重越大。
// 此人眼下就在你所在的据点（本据点在场名单里）：有话当面说，不放飞鸽。
// 12 日存档实测：荆棘与你同在鱼定村村口，却飞鸽来信约你「明日在村口」相见。
// 「就在跟前」只算同一间屋里看得见的人：锦官城这种大城二十来处地方，你在书肆、她在成衣铺，
// 托人捎封信合情合理（以前按整个据点算，熟人都住在同城时七天一封主动信都没有——存档实录）。
// 没有内层地图的据点，人都在一处，仍按整个据点算。
export function isHereWithYou(state, name) {
  const room = state?.room;
  return (room?.npcs || []).some((npc) => npc?.name === name
    && isNpcVisibleInInnerRoom(room.name, state?.innerRoomName ?? null, npc));
}

export function pickLetterSender(state, rng = Math.random) {
  const known = state.varTree?.世界?.已认识人物 || [];
  const inbox = state.varTree?.世界?.来信箱 || [];
  const candidates = known
    .map((name) => ({ name, npc: findNpcObject(state, name, importedRegistry), aff: Number(state.varTree?.角色?.[name]?.好感度) || 0 }))
    .filter(({ name, npc }) => !npc.beast
      && !isTravelingWithYou(state.companionState, name) // 随你同行的人就在身边，不写信
      && !isHereWithYou(state, name) // 同在一个据点的人，也不写信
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
  // 随你同行的人就在身边：无论什么事由都当面说，不飞鸽
  // 同在一个据点的人也当面说（见 isHereWithYou）
  const reasons = collectLetterReasons(state).filter((r) => !isTravelingWithYou(state.companionState, r.npcName) && !isHereWithYou(state, r.npcName));
  let [reasoned] = pickLetters(reasons, { varTree: state.varTree, day });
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

// 信在路上时寄信人已随你同行（入队、出战或同行替补）：人就在身边，这封信作废、不再请人代笔。
// 从「来信待发」里撤掉，也解开「一封信路上时不再发第二封」的闸。
export function isMootLetter(state, letter) {
  return Boolean(letter?.npcName) && isTravelingWithYou(state?.companionState, letter.npcName);
}
export function dropPendingLetter(letter) {
  return {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.来信待发 = (世界.来信待发 || []).filter((l) => l.id !== letter.id);
        return { ...previous, 世界 };
      },
    },
  };
}

export function dueInboundLetters(state) {
  return (state.varTree?.世界?.来信待发 || []).filter((letter) => state.time >= letter.arriveTime);
}

// ── 无 API 兜底：按人物成色（生气/媚骨/好感档）挑手写句，{name}=写信人自称。
// 说书人没写成这封信（未配 Key、失败、空白）时，不拿成句顶替——只记一行事实：谁来的信、为何事、
// 随信捎了什么、约在何处，并写明信文没能誊出。礼物、银两、行程照常随信落账，不因 AI 失败丢失。
function formatItineraryFact(it) {
  if (!it?.district) return null;
  const loc = `${it.district}${it.inner ? `·${it.inner}` : ""}`;
  const note = String(it.note || "").trim();
  if (it.kind === "urgent") return it.requireAccept
    ? `应下后前往${loc}${note ? `（${note}）` : ""}`
    : `急报前往${loc}${note ? `（${note}）` : ""}`;
  if (it.kind === "funeral") return `前往${loc}${note ? `（${note}）` : ""}`;
  if (it.kind === "feast") return `请去${loc}${note ? `赴${note}` : "赴宴"}`;
  if (it.requireAccept) return `邀约在${loc}${note ? `（${note}）` : ""}相见（待应约）`;
  return `约在${loc}相见${note ? `（${note}）` : ""}`;
}

export function inboundFallbackLine(state, letter) {
  const name = letter?.npcName || "有人";
  if (letter?.pactMeta?.reason) {
    const promise = String(letter.pactMeta.promise || "").trim().slice(0, 20);
    return `${name}来信催问：你们的约定${promise ? `「${promise}」` : ""}期限已过。信文没能誊出。`;
  }
  const label = LETTER_REASONS[letter?.reason]?.label;
  const bits = [];
  if (letter?.meta?.invite) {
    if (letter.meta.title) bits.push(`邀你同办「${letter.meta.title}」`);
    if (letter.meta.place?.district) {
      const place = `${letter.meta.place.district}${letter.meta.place.inner ? `·${letter.meta.place.inner}` : ""}`;
      bits.push(`应下后在${place}相见`);
    }
    if (Number(letter.meta.variant?.deposit) > 0) bits.push(`应下后先付定金${letter.meta.variant.deposit}两`);
    if (letter.meta.variant?.token) bits.push(`应下后附信物「${letter.meta.variant.token}」`);
  }
  if (letter?.smithyTrial?.item) bits.push(`寄来试手兵刃「${letter.smithyTrial.item}」`);
  if (letter?.giftItem?.name) bits.push(`随信捎来「${letter.giftItem.name}」`);
  if (Number(letter?.moneyGift) > 0) bits.push(`附碎银${letter.moneyGift}两`);
  const itineraryFact = formatItineraryFact(letter?.itinerary);
  if (itineraryFact) bits.push(itineraryFact);
  return `${name}来信${label && letter?.reason !== "chitchat" ? `（${label}）` : ""}${bits.length ? `：${bits.join("，")}` : ""}。信文没能誊出。`;
}

// 有交情的人来信时随信捎一件心意（COOK-6 四档关系赠礼）：相识档四成机会捎点吃食，交好及以上必捎
//（12-16 玩家定案「好朋友就要给礼物」）。档位/单人 7 天/全图日限 2 件仍由人情账裁定，
// 礼只取此人身份家当（不从物件志凭空挑）。礼挂在这封信上待领取，书信里点「领取」才入背包。
export const INBOUND_GIFT_MIN_AFFECTION = GIFT_TIERS[0].min;
export const INBOUND_GIFT_CHANCE = 0.4;
const inboundGiftChance = (aff) => (aff >= GIFT_TIERS[1].min ? 1 : INBOUND_GIFT_CHANCE);
const dayOfTime = (t) => Math.floor((t || 0) / 24);
export function rollInboundGift(state, npcName, rng = Math.random) {
  const aff = state.varTree?.角色?.[npcName]?.好感度;
  if (typeof aff !== "number" || aff < INBOUND_GIFT_MIN_AFFECTION) return null;
  if (rng() >= inboundGiftChance(aff)) return null;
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
    // 事实行只写实际随信送达的试刀兵刃；未随此分支送达的合信礼不列入，blade 为空时也不虚报
    const blade = smithyTrialGift(letter);
    const fallbackLetter = {
      ...letter,
      giftItem: null,
      smithyTrial: blade ? { ...letter.smithyTrial, item: blade.name } : null,
    };
    const text = ok ? aiText : inboundFallbackLine(state, fallbackLetter);
    return applyInboundLetter(state, letter, text, { giftItem: blade, skipFavorLedger: true });
  }
  const text = ok ? aiText : inboundFallbackLine(state, letter);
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
  // 江湖大事来信或已带行程的信不再叠立额外书信约定，防止约定泛滥
  const allowPromise = meet && letter.channel !== "world_event" && !letter.itinerary;
  // 信正文一并交给立约：托付的收件人与东西以信里写的为准（Devin Review：系统另编会与信不符）
  const promise = allowPromise ? promiseFromLetter(state, npcName, { ...meet, letterText: cleaned }, { at: landedAt }) : null;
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
      convo: (prev) => [...(Array.isArray(prev) ? prev : []), { role: "assistant", kind: "letter", npcName, content: `[${npcName}来信] ${text}` }],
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
              // 盛事请柬 / 丧讯：记下是哪一场，行程把这封信算作你知道那场盛事的来由
              ...(letter.itinerary.ceremonyId ? { ceremonyId: letter.itinerary.ceremonyId } : {}),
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
      ...(opts.giftItem ? [{ t: "item", text: `  🎁 随信捎来「${opts.giftItem.name}」（${itemTier(opts.giftItem).name}），到书信里领取。` }] : []),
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
