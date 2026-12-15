import { potWord } from "../../domain/rules/combat/martialScale.js";
import { makeNamedItem } from "../../domain/data/items/catalog.js";
import { RECIPES, recipeForScrollItem } from "../../domain/rules/economy/cooking.js";
import { cookLedgerOf, withCookLedger } from "../../domain/rules/economy/cookArt.js";
import { add, applyWrite, set, updateField } from "../../domain/rules/state/applyWrite.js";
import { random } from "../../utils/rng.js";
import { AFFECTION_RULES } from "../../domain/rules/state/fields.js";
import { makeItem } from "../../domain/rules/economy/equipment.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { registerFact } from "../../domain/rules/prompt/knowledge.js";
import { makeItemSmart } from "../../domain/data/items/catalog.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { QUCUO_MAP } from "../../domain/data/map/qucuoMap.js";
import { carryEntryOf, deliverItemChanges, liveCarryOf, mergeChangeSets, npcGiftChanges, npcGiftEntry, takeFromInv } from "../../domain/rules/npc/itemDelivery.js";
import { GIFT_TIERS, giftTierOf, planNpcGift, readFavorLedger, repayNpcGifts } from "../../domain/rules/life/favorLedger.js";
import { questPropHolder } from "../npc/exchange.js";
import { isPoliteNpc, parsePromise, promiseFromLetter } from "./letterPromises.js";
import { itemTier } from "../../domain/data/items/tierNames.js";

const makeGameItem = (spec) => makeItemSmart(spec, makeItem);

export function pigeonDelayShichen(state, npcName) {
  const here = QUCUO_MAP[state.room?.name] || { x: 0, y: 0 };
  const loc = state.varTree?.角色?.[npcName]?.所在地 || state.room?.name;
  const there = QUCUO_MAP[loc] || here;
  const dist = Math.hypot((there.x ?? 0) - (here.x ?? 0), (there.y ?? 0) - (here.y ?? 0));
  return { delay: Math.max(1, Math.min(12, Math.round(dist * 1.5) || 1)), loc };
}

export function recordPigeonNpcLocations(state) {
  const npcs = state.room?.npcs || [];
  if (!npcs.length) return {};
  if (!npcs.some((npc) => state.varTree?.角色?.[npc.name]?.所在地 !== state.room.name)) return {};

  return {
    changes: {
      varTree: (previous) => {
        const chars = { ...(previous?.角色 || {}) };
        let changed = false;
        for (const npc of npcs) {
          const current = chars[npc.name] || {};
          if (current.所在地 !== state.room.name) {
            chars[npc.name] = { ...current, 所在地: state.room.name };
            changed = true;
          }
        }
        return changed ? { ...previous, 角色: chars } : previous;
      },
    },
  };
}

// 附礼：opts.gift 可以是背包条目对象（按 id 寻址）或名字。飞鸽与驿站两路都真扣背包，
// 礼物随信在途，信到之日交到收信人手上（见 applyPigeonReply / failPigeonReply）。
export function sendPigeonLetter(state, npcName, content, opts = {}) {
  const channel = opts.channel || "pigeon";
  const giftTaken = opts.gift ? takeFromInv(state.inv, opts.gift) : null;
  const giftName = giftTaken ? (typeof giftTaken.item === "string" ? giftTaken.item : giftTaken.item.name) : null;
  const giftItem = giftTaken ? carryEntryOf(giftTaken.item, npcName, state.time || 0) : null;
  const text = (content || "").trim();
  if (opts.gift && !giftTaken) return { logs: [{ t: "sys", text: "  要附的礼已不在包袱里，信没有寄出。" }] };
  // 进行中任务还要用的证物不能随信寄走：任务交付须当面复命，寄丢了任务就卡死（与当面送礼、势力商店同一道闸）。
  const heldBy = giftName ? questPropHolder(state, giftName) : null;
  if (heldBy) {
    return { logs: [{ t: "sys", text: `  「${giftName}」是「${heldBy.title}」还要用的东西，不能随信寄走，信没有寄出。` }] };
  }
  if (!npcName) return { logs: [{ t: "sys", text: "  未指定收信之人。" }] };
  // Review 修：兽类（村口大公鸡之流）不通书信——系统级拒信不耗鸽，防各入口漏拦。
  if (findNpcObject(state, npcName).beast) {
    return { logs: [{ t: "sys", text: `  ${npcName}是禽兽之流，不通书信——信鸽绕了两圈又落回你肩头。` }] };
  }
  if (!text) return { logs: [{ t: "sys", text: "  信笺空空，无从落笔。" }] };
  if (channel === "pigeon" && (state.char?.pigeons || 0) <= 0) {
    return { logs: [{ t: "sys", text: "  你手头没有信鸽——去驿站买鸽子，或直接到驿站寄信。" }] };
  }

  const { delay, loc } = pigeonDelayShichen(state, npcName);
  const shichen = channel === "pigeon" ? delay : Math.max(1, Math.min(12, Math.round(delay * 1.5)));
  const arriveTime = state.time + shichen * 2;
  const factId = `letter_send_${npcName}_${state.time}`;
  const chLabel = channel === "pigeon" ? "飞鸽传书" : channel === "postgift" ? "驿站送礼" : "驿站寄书";
  const fact = {
    id: factId,
    摘要: `${state.char?.name || "主角"}${chLabel}致信${npcName}${giftName ? `并附礼「${giftName}」` : ""}（往${loc}）。`,
    标签: "飞鸽传书",
    知晓者: [{ name: npcName, 途径: "亲历" }],
  };

  return {
    sent: true,
    factSummary: {
      id: factId,
      cue: `主角${chLabel}修书给${npcName}${giftName ? `，随信附礼「${giftName}」` : ""}，信中大意：${text.slice(0, 50)}`,
    },
    changes: {
      ...(channel === "pigeon" ? {
        char: updateField("char", add("char.pigeons", -1)),
      } : {}),
      ...(giftTaken ? {
        inv: updateField("inv", (previous) => set("inv", takeFromInv(previous, giftTaken.item)?.nextInv ?? (previous || []))),
      } : {}),
      time: state.time + 1,
      convo: (prev) => [...(Array.isArray(prev) ? prev : []), { role: "user", kind: "letter", npcName, content: `[${chLabel}致${npcName}${giftName ? `（附礼：${giftName}）` : ""}] ${text}` }],
      varTree: (previous) => {
        const chars = { ...(previous?.角色 || {}) };
        const current = chars[npcName] || {};
        chars[npcName] = {
          ...current,
          飞鸽: [...(current.飞鸽 || []), { dir: "send", content: text, turn: state.time, gift: giftName || undefined, ...(giftItem ? { giftItem } : {}) }],
        };
        const 世界 = { ...(previous?.世界 || {}) };
        世界.飞鸽待回 = [
          ...(世界.飞鸽待回 || []),
          { id: factId, npcName, sentContent: text, arriveTime, npcLoc: loc, channel, giftName: giftName || null, ...(giftItem ? { giftItem } : {}) },
        ];
        return registerFact({ ...previous, 角色: chars, 世界 }, fact, state.time);
      },
    },
    logs: [
      { t: "cmd", text: `> ${chLabel} 致「${npcName}」 ${text}${giftName ? `（附礼 ${giftName}）` : ""}` },
      { t: "item", text: `  🕊 ${channel === "pigeon" ? "信鸽已放飞" : "书信已托驿卒送出"}，往「${loc}」，约 ${shichen} 个时辰后当有回音。` },
    ],
    note: {
      text: `修书致${npcName}${giftName ? `并附礼「${giftName}」` : ""}：${text.slice(0, 24)}${text.length > 24 ? "…" : ""}`,
      owner: [{ name: npcName, via: VIA.FIRSTHAND }],
      source: NOTE_SOURCE.PIGEON,
    },
  };
}

export function buyPigeon(state, qty, price) {
  const cost = qty * price;
  if ((state.char?.money || 0) < cost) {
    return { logs: [{ t: "sys", text: "  银两不够，买不起这些鸽子。" }] };
  }
  return {
    changes: {
      char: updateField("char", [add("char.money", -cost), add("char.pigeons", qty)]),
    },
    logs: [{ t: "item", text: `  🕊 买下 ${qty} 只信鸽（-${cost} 两），现有 ${(state.char?.pigeons || 0) + qty} 只。` }],
  };
}

export function collectPigeons(state, { qty, dayIdx }) {
  if ((state.flags || []).includes(`pigeon_collected_day_${dayIdx}`)) return {};
  return {
    changes: {
      flags: updateField("flags", (previous) => set("flags", [
        `pigeon_collected_day_${dayIdx}`,
        ...(previous || []).filter((flag) => !flag.startsWith("pigeon_collected_day_")),
      ])),
      char: updateField("char", add("char.pigeons", qty)),
    },
    logs: [{ t: "item", text: `  🕊 从鸽子笼领了 ${qty} 只信鸽，现有 ${(state.char?.pigeons || 0) + qty} 只。` }],
  };
}

export function processPigeons(state) {
  return (state.varTree?.世界?.飞鸽待回 || [])
    .filter((letter) => state.time >= letter.arriveTime)
    // 夜班急修：超时重试中的信件在 nextRetryTime 前不重复触发
    .filter((letter) => !letter.nextRetryTime || state.time >= letter.nextRetryTime);
}

// 夜班急修：上游抖动超时不许一次定死——信留待回名单，attempts+1、nextRetryTime
// 延时重试（+2 时间单位，与 arriveTime 同刻度）；attempts 到 3 才走 failPigeonReply 兜底。
export function retryPigeonReply(state, letter) {
  const { id } = letter;
  return {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.飞鸽待回 = (世界.飞鸽待回 || []).map((pending) => (pending.id !== id ? pending : {
          ...pending,
          attempts: (pending.attempts || 0) + 1,
          nextRetryTime: state.time + 2,
        }));
        return { ...previous, 世界 };
      },
    },
    logs: [{ t: "sys", text: `  （寄往${letter.npcName}的回信一时未至，信鸽仍在路上——过些时辰再等。）` }],
  };
}

export function applyPigeonReply(state, letter, responseText) {
  const { npcName, id, arriveTime, channel, giftName } = letter;
  const attrs = state.varTree?.角色?.[npcName] || {};
  const curAff = typeof attrs.好感度 === "number" ? attrs.好感度 : 0;
  let reply = (responseText || "").trim() || "（信纸空落落的，对方似乎无话可说。）";
  let affDelta = 1;
  const affectionMatch = reply.match(/⟦好感\s*([+-]?\d+)\s*⟧/);
  if (affectionMatch) affDelta = Math.max(AFFECTION_RULES.pigeon.min, Math.min(AFFECTION_RULES.pigeon.max, parseInt(affectionMatch[1], 10) || 0));
  const giftMatch = reply.match(/⟦回礼[:：]\s*([^|｜⟧]+)[|｜]\s*(weapon|armor|accessory|misc)\s*⟧/);
  const taggedGift = giftMatch
    ? { name: giftMatch[1].trim(), category: giftMatch[2].trim() }
    : null;
  reply = reply.replace(/⟦好感\s*[+-]?\d+\s*⟧/g, "").replace(/⟦回礼[:：][^⟧]*⟧/g, "").trim();
  // 7.26：信里约的事落成真约会；回礼按性情——知礼的人收礼必回，不讲礼数的看交情
  const { meet, cleaned } = parsePromise(reply);
  reply = cleaned;
  const polite = isPoliteNpc(findNpcObject(state, npcName));

  const affectionPath = ["角色", npcName, "好感度"];
  const newAff = applyWrite(state, add(affectionPath, affDelta)).finalValue;
  const canReturnGift = !!giftName;
  // COOK-6：回礼只取此人身份家当——AI 标的⟦回礼⟧只作挑选偏好，家当里没有就按档另挑一件或不回。
  const day = Math.floor((state.time || 0) / 24);
  // 回礼：知礼的人收礼必回；交好及以上的朋友也必回（12-16 定案，不再等说书人点头）；其余看说书人是否写了回礼
  const friendly = newAff >= GIFT_TIERS[1].min;
  const giftPlan = canReturnGift && (polite || friendly || (taggedGift && giftTierOf(newAff)))
    ? planNpcGift({
      ledger: readFavorLedger(state.varTree), npc: findNpcObject(state, npcName), npcName, affection: newAff, day,
      source: "returnGift", rng: random, live: liveCarryOf(state, npcName), preferName: taggedGift?.name, floorTier: polite,
    })
    : null;
  const doReturnGift = !!giftPlan?.ok;
  const promise = meet ? promiseFromLetter(state, npcName, { ...meet, letterText: cleaned }, { at: arriveTime }) : null;
  const giftItem = doReturnGift ? npcGiftEntry(giftPlan.item, npcName, arriveTime, `reply_gift_${id}`) : null;

  const replyFactId = `letter_reply_${npcName}_${arriveTime}`;
  const fact = {
    id: replyFactId,
    摘要: `${npcName}回信${state.char?.name || "主角"}${doReturnGift ? `并回赠「${giftItem.name}」` : ""}。`,
    标签: "飞鸽传书",
    知晓者: [{ name: npcName, 途径: "亲历" }],
  };
  const logs = [
    { t: "item", text: `  🕊 一只信鸽落下，${npcName}的回信到了。`, standalone: true },
    { t: "narrator", text: `  「${npcName}来信」${reply}`, standalone: true, letterFrom: npcName, letterBody: reply },
  ];
  if (affDelta !== 0) logs.push({ t: "affection", text: `  💗 ${npcName} 好感度 ${affDelta > 0 ? "+" : ""}${affDelta}（${curAff} → ${newAff}）` });
  if (doReturnGift) logs.push({ t: "item", text: `  🎁 随信附回礼一件：「${giftItem.name}」（${itemTier(giftItem).name}），到书信里领取。` });
  else if (canReturnGift) logs.push({ t: "sys", text: `  （${npcName}收下了礼，没有回赠。）` });
  if (promise) logs.push(...promise.logs);

  const replyResult = withRendezvousAnswer(letter, withSentGiftDelivered(state, letter, {
    factSummary: {
      id: replyFactId,
      cue: `${npcName}回信${state.char?.name || "主角"}${doReturnGift ? `，并回赠「${giftItem.name}」` : ""}，信中大意：${reply.slice(0, 50)}`,
    },
    changes: {
      convo: (prev) => [...(Array.isArray(prev) ? prev : []), { role: "assistant", kind: "letter", npcName, content: `[${npcName}回信${doReturnGift ? `（回礼：${giftItem.name}）` : ""}] ${reply}` }],
      varTree: (previous) => {
        const { state: { varTree } } = applyWrite({ varTree: previous }, set(affectionPath, newAff));
        const chars = { ...varTree.角色 };
        const current = chars[npcName];
        chars[npcName] = {
          ...current,
          // 回礼不再直接塞进背包：挂在这封回信上待领取（claimLetterGift），书信里点「领取」才到手
          飞鸽: [...(current.飞鸽 || []), { dir: "reply", content: reply, turn: arriveTime, gift: doReturnGift ? giftItem.name : undefined, ...(giftItem ? { giftItem, giftClaimed: false } : {}) }],
        };
        const 世界 = { ...(previous?.世界 || {}) };
        世界.飞鸽待回 = (世界.飞鸽待回 || []).filter((pending) => pending.id !== id);
        const next = registerFact({ ...previous, 角色: chars, 世界 }, fact, arriveTime);
        return promise ? registerFact(promise.varTree(next), promise.fact, arriveTime) : next;
      },
    },
    logs,
    note: {
      text: `收到${npcName}的回信${doReturnGift ? `并得回礼「${giftItem.name}」` : ""}：${reply.slice(0, 24)}${reply.length > 24 ? "…" : ""}`,
      owner: [{ name: npcName, via: VIA.FIRSTHAND }],
      source: NOTE_SOURCE.PIGEON,
    },
  }));
  if (!doReturnGift) return replyResult;
  return {
    ...replyResult,
    changes: mergeChangeSets(replyResult.changes, npcGiftChanges(state, npcName, { item: giftPlan.item, tier: giftPlan.tier, source: "returnGift", day })),
  };
}

export function failPigeonReply(state, letter) {
  const { npcName, id } = letter;
  // 迷路的是回信的鸽子：去信与附礼已经到了对方手上，礼照样交付。
  return withSentGiftDelivered(state || {}, letter, {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.飞鸽待回 = (世界.飞鸽待回 || []).filter((pending) => pending.id !== id);
        return { ...previous, 世界 };
      },
    },
    logs: [{ t: "sys", text: `  （寄往${npcName}的信鸽半途迷了路，这封回信终未送达。）` }],
  });
}

// 约信的回信落地：给约会单记「已表态」，婉拒的就此作罢（约会本体在 rendezvous.js；
// 这里只认 letter.rendezvousId / rendezvous.answer，不反引 rendezvous.js，免得两模块互引）。
function withRendezvousAnswer(letter, result) {
  if (!letter?.rendezvousId) return result;
  const declined = letter.rendezvous?.answer === "decline";
  const place = letter.rendezvous?.place || "";
  const mark = (previous) => {
    const 世界 = { ...(previous?.世界 || {}) };
    世界.约会 = (Array.isArray(世界.约会) ? 世界.约会 : []).map((r) => (r.id !== letter.rendezvousId ? r : {
      ...r, replied: true, ...(declined && r.status === "pending" ? { status: "declined", endedAt: letter.arriveTime } : {}),
    }));
    return { ...previous, 世界 };
  };
  const prev = result.changes?.varTree;
  return {
    ...result,
    changes: { ...(result.changes || {}), varTree: prev ? (value) => mark(prev(value)) : mark },
    logs: [...(result.logs || []), declined
      ? { t: "sys", text: `  （${letter.npcName}婉拒了${place}之约。）` }
      : { t: "affection", text: `  ✦ ${letter.npcName}应下了${place}之约，${letter.rendezvous?.when || "明日"}会到。` }],
  };
}

// 去信附的礼在信到之日交到收信人手上：并进同一份结果的 changes，并补一行落账。
function withSentGiftDelivered(state, letter, result) {
  if (!letter?.giftItem || !letter.npcName) return result;
  const delivery = deliverItemChanges(state, letter.npcName, letter.giftItem);
  const changes = mergeChangeSets(result.changes || {}, mergeChangeSets(delivery.changes, {
    varTree: (vt) => repayNpcGifts(vt, letter.npcName),
  }));
  return {
    ...result,
    changes,
    logs: [...(result.logs || []), { t: "sys", text: `  随信附去的「${letter.giftItem.name}」已交到${letter.npcName}手上。` }],
  };
}

// 领取书信附的礼：找 角色[npcName].飞鸽 里第 index 条、带 giftItem 且未领的那封，礼入背包并记已领。
// MAIL-2 领礼幂等：礼件带 fromLetter（这封信的 letterId，老信按人名 + 序号 + 时辰拼），入包时包里已有同一封信的礼就不再放，
// 记已领时也只在仍未领时写——重复点击、排队重放、读档回滚都不会双领。
const letterGiftKeyOf = (npcName, index, entry) => entry?.letterId || `${npcName}#${index}#${entry?.turn ?? 0}`;
export function claimLetterGift(state, npcName, index) {
  const thread = state.varTree?.角色?.[npcName]?.飞鸽 || [];
  const entry = thread[index];
  const hasItem = !!entry?.giftItem && entry.giftClaimed === false;
  const silver = Number(entry?.moneyGift) > 0 && entry.moneyClaimed === false ? Number(entry.moneyGift) : 0;
  const key = entry ? letterGiftKeyOf(npcName, index, entry) : "";
  const silverMemKey = key ? `money_claimed:${key}` : "";
  const silverFresh = silver > 0 && !state.varTree?.世界?.信件记忆?.[silverMemKey];
  if (!hasItem && !silverFresh) return { logs: [{ t: "sys", text: "  这封信里没有待领的礼。" }] };
  const item = hasItem ? { ...entry.giftItem, equipped: false, fromLetter: key } : null;
  const changes = {
    varTree: (previous) => {
      const chars = { ...(previous?.角色 || {}) };
      const cur = chars[npcName] || {};
      const list = [...(cur.飞鸽 || [])];
      if (list[index]) {
        list[index] = {
          ...list[index],
          ...(hasItem ? { giftClaimed: true } : {}),
          ...(silverFresh ? { moneyClaimed: true } : {}),
        };
      }
      chars[npcName] = { ...cur, 飞鸽: list };
      const 世界 = { ...(previous?.世界 || {}) };
      if (silverFresh) 世界.信件记忆 = { ...(世界.信件记忆 || {}), [silverMemKey]: true };
      return { ...previous, 角色: chars, 世界 };
    },
  };
  if (item) {
    changes.inv = updateField("inv", (previous) => set("inv", (previous || []).some((it) => it?.fromLetter === key) ? (previous || []) : [...(previous || []), item]));
  }
  if (silverFresh) {
    changes.char = (prevChar) => {
      const claimed = Array.isArray(prevChar?._claimedSilverLetters) ? prevChar._claimedSilverLetters : [];
      if (claimed.includes(key)) return prevChar;
      return { ...prevChar, money: (Number(prevChar?.money) || 0) + silver, _claimedSilverLetters: [...claimed, key].slice(-60) };
    };
  }
  const logs = [];
  if (item) logs.push({ t: "item", text: `  你收下了${npcName}随信寄来的「${item.name}」（${item.quality || "白"}）。` });
  if (silverFresh) logs.push({ t: "item", text: `  你收下了${npcName}随信附上的银两 ${silver} 两。` });
  return { changes, logs };
}

// MAIL-6：书信交互按钮结算（研读食谱 / 研读武学 / 今夜赴约 / 试酿试药评语 / 说书定调 / 应战或撕信 / 收刃试刀），幂等防重复点击。
export function resolveLetterAction(state, npcName, index, actionId) {
  const thread = state.varTree?.角色?.[npcName]?.飞鸽 || [];
  const entry = thread[index];
  const act = Array.isArray(entry?.actions) ? entry.actions.find((a) => a?.id === actionId) : null;
  if (!entry || !act || entry.actionDone) return { logs: [{ t: "sys", text: "  这封信已经处置过了。" }] };
  const key = letterGiftKeyOf(npcName, index, entry);
  const time = Number(state.time) || 0;

  // 定时邀约（如夜约 / 挑战书）若已过截期，直接标过期不立死约、不扣好感
  const expiredInvite = (actionId === "accept_night_date" || actionId === "accept_duel")
    && entry.itinerary?.endAt != null && time > Number(entry.itinerary.endAt);

  // 食谱研读：走既有 RECIPES / recipeForScrollItem 校验并写入 世界.灶艺.unlockedRecipes
  const targetRecipe = actionId === "study_recipe"
    ? (RECIPES.find((r) => r.name === entry.recipeName || r.id === entry.recipeName) || recipeForScrollItem(entry.giftItem))
    : null;

  // 试酒 / 试药评语：区分主题发放真实可用道具（虎骨酒 vs 雪山当归丸），杜绝无法核销的空券
  const isMedicineTasting = actionId.startsWith("rate_")
    && (entry.tastingKind === "medicine" || /药|散|丸|丹/.test(entry.giftItem?.name || entry.content || ""));
  const tastingRewardName = isMedicineTasting ? "雪山当归丸" : "虎骨酒";

  const changes = {
    varTree: (previous) => {
      const chars = { ...(previous?.角色 || {}) };
      const cur = chars[npcName] || {};
      const list = [...(cur.飞鸽 || [])];
      if (list[index] && !list[index].actionDone) {
        list[index] = {
          ...list[index],
          actionDone: expiredInvite ? "expired" : actionId,
          actionLabel: expiredInvite ? "已过期" : act.label,
        };
      }
      chars[npcName] = { ...cur, 飞鸽: list };
      const 世界 = { ...(previous?.世界 || {}) };
      世界.信件记忆 = { ...(世界.信件记忆 || {}), [`action:${key}`]: expiredInvite ? "expired" : actionId };

      if (!expiredInvite && (actionId === "accept_night_date" || actionId === "accept_duel")) {
        const itId = `itinerary_${entry.letterId || key}`;
        const prevDates = Array.isArray(世界.约会) ? 世界.约会 : [];
        const isDuel = actionId === "accept_duel";
        const defaultDistrict = isDuel ? "锦官城" : "鱼定村";
        const defaultInner = isDuel ? "城西破庙" : null;
        if (prevDates.some((d) => d?.id === itId)) {
          世界.约会 = prevDates.map((d) => (d?.id === itId ? { ...d, replied: true, answer: "accept" } : d));
        } else {
          世界.约会 = [...prevDates, {
            id: itId,
            npcName,
            kind: isDuel ? "urgent" : "date",
            origin: actionId,
            district: entry.itinerary?.district || defaultDistrict,
            inner: entry.itinerary?.inner ?? defaultInner,
            note: entry.itinerary?.note || (isDuel ? `${defaultDistrict}·${defaultInner}应战${npcName}` : `${npcName}夜约`),
            arriveAt: entry.itinerary?.startAt ?? time + 6,
            leaveAt: entry.itinerary?.endAt ?? time + 24,
            status: "pending",
            replied: true,
            answer: "accept",
          }];
        }
      } else if (actionId.startsWith("tone_")) {
        世界.说书定调 = { ...(世界.说书定调 || {}), [key]: act.label };
        世界.威望 = Math.min(100, (Number(世界.威望) || 0) + 2);
      } else if (actionId.startsWith("rate_")) {
        const tasteKey = isMedicineTasting ? "试药口碑" : "试酿口碑";
        世界[tasteKey] = { ...(世界[tasteKey] || {}), [npcName]: act.label };
      }
      let nextTree = { ...previous, 角色: chars, 世界 };
      if (targetRecipe) {
        const ledger = cookLedgerOf({ varTree: nextTree });
        const prevUnlocked = Array.isArray(ledger.unlockedRecipes) ? ledger.unlockedRecipes : [];
        if (!prevUnlocked.includes(targetRecipe.name)) {
          nextTree = withCookLedger({ ...ledger, unlockedRecipes: [...prevUnlocked, targetRecipe.name] })(nextTree);
        }
      }
      return nextTree;
    },
  };

  let logText = `  你对${npcName}的来信选择了「${act.label}」。`;
  if (expiredInvite) {
    logText = `  这封邀约已过约定之期，下次赶早吧。`;
  } else if (actionId === "study_recipe") {
    logText = targetRecipe
      ? `  你拆封研读了${npcName}寄来的食谱，学会了「${targetRecipe.name}」！`
      : `  你翻阅了${npcName}寄来的食谱笔记。`;
  } else if (actionId === "study_manual") {
    changes.pot = (prevPot) => (Number(prevPot) || 0) + 5;
    logText = `  你拆封研读了${npcName}寄来的秘传武学心得，${potWord()} +5。`;
  } else if (actionId.startsWith("rate_")) {
    const rewardKey = `tasting_${key}`;
    const baseItem = makeNamedItem(tastingRewardName) || { name: tastingRewardName, quality: "绿", category: "misc" };
    const rewardItem = { ...baseItem, id: rewardKey, equipped: false, fromLetter: rewardKey };
    changes.inv = updateField("inv", (previous) => set("inv", (previous || []).some((it) => it?.fromLetter === rewardKey) ? (previous || []) : [...(previous || []), rewardItem]));
    logText = isMedicineTasting
      ? `  你回信评了「${act.label}」，${npcName}依方回赠了一颗「${rewardItem.name}」。`
      : `  你回信评了「${act.label}」，${npcName}爽快回赠了一壶「${rewardItem.name}」。`;
  } else if (actionId === "accept_night_date") {
    logText = `  你应下了${npcName}的夜约，已记入任务栏行程。`;
  } else if (actionId === "accept_duel") {
    logText = `  你接下了${npcName}的挑战书，已记入锦官城·城西破庙行程。`;
  } else if (actionId === "tear_letter") {
    logText = `  你随手撕了这封挑战书，懒得理会。`;
  } else if (actionId.startsWith("tone_")) {
    logText = `  你给说书人定了调：「${act.label}」，江湖威望 +2。`;
  } else if (actionId === "accept_trial") {
    logText = `  你应下了${npcName}的试刀之托，实战切磋三场后再来回信评手感。`;
  }
  return { changes, logs: [{ t: "sys", text: logText }] };
}

// 打开某位联系人的书信：只把他的来信记为已读（顶栏计数同步减）。
export function markLettersReadFrom(state, npcName) {
  const inbox = state.varTree?.世界?.来信箱 || [];
  if (!inbox.some((l) => l.npcName === npcName && !l.read)) return {};
  return {
    changes: {
      varTree: (previous) => {
        const 世界 = { ...(previous?.世界 || {}) };
        世界.来信箱 = (世界.来信箱 || []).map((l) => (l.npcName === npcName && !l.read ? { ...l, read: true } : l));
        return { ...previous, 世界 };
      },
    },
  };
}
