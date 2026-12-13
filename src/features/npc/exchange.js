// NPC 财物往来：赠礼 / 送银 / 交易。
// 从 logic.js 按动作分组拆出——这组只管"东西和银子的来往"。
import { carryEntryOf, deliverItemChanges } from "../../domain/rules/npc/itemDelivery.js";
import { CATEGORY_LABEL } from "../../domain/rules/economy/equipment.js";
import { huntedConflictWithNpc } from "../../domain/rules/nemesis/huntedOrders.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { plainGiftOutcome, repayNpcGifts } from "../../domain/rules/life/favorLedger.js";
import { darkGiftHook } from "../../domain/rules/economy/cookAlchemy.js";
import { computeGiftWeight, giftPreferenceLabel } from "../../domain/rules/npc/giftWeight.js";
import { isNpcAngry } from "../../domain/rules/combat/stealSystem.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getCurrentStage, isQuestGateOpen } from "../../domain/rules/quests/questEngine.js";
import { snowMedicineGift, snowMeatGift } from "../quest/snowLeopard.js";
import { completeCommissionDeliver } from "../quest/logic.js";
import { buildShopInventory, buildOcShopInventory, rollShopStock } from "../../domain/data/shops/qucuoShops.js";
import { affectionOf, buildCarryShelf, flattenShelf, sellCoefOf, tradeDiscountSummary } from "../../domain/rules/npc/npcTradeFlow.js";
import { getDistrictSnapshot } from "../../domain/rules/livingWorld/projectWorld.js";
import { statAdjustPriceMod, statShaveRatio } from "../../domain/rules/economy/bargain.js";
import { worldPriceNotes } from "../../domain/rules/livingWorld/buildingLens.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { refreshDailyShop, dailyShopDayKey, promoForDay, isDailyShopNpc, isPeddlerNpc, isPeddlerSecretOpen } from "../../domain/rules/npc/dailyShop.js";
import { appeaseAngryNpc, recordNpcAttempt } from "./anger.js";
import { add, applyWrite, set, updateField } from "../../domain/rules/state/applyWrite.js";
import { giftRange } from "../../domain/rules/state/fields.js";
import { systemAffectionDelta, hasNoAffectionTrack } from "../../domain/rules/state/affection.js";
import { selectEffectiveStats } from "../stats/logic.js";
import { companionMeta, isCompanionUnlockedByName, unlockedCompanions } from "../../domain/rules/companion/companion.js";
import { COMPANION_PROFILES } from "../../domain/data/npc/companionProfiles.js";
import { forceAdvanceQuest } from "../quest/logic.js";
import { soupKitchenRepGain } from "../../domain/rules/economy/soupKitchen.js";
import { factionTurnInOf } from "../../domain/rules/economy/factionTurnIn.js";
import { isNpcKnown, INITIAL_FAVORABILITY } from "../../domain/rules/npc/npcAwareness.js";
import { herbDonationRepGain } from "../../domain/rules/economy/herbDonation.js";
import { applyFactionRep, factionShopCoef } from "../../domain/rules/economy/factionRep.js";
import { npcDailyStock, npcStockShelf } from "../../domain/rules/npc/npcShop.js";
import { discountedBuyPrice } from "../../domain/rules/economy/equipment.js";
import { calendarOf } from "../../domain/rules/time/calendar.js";
import { isReturnToOwner } from "../../domain/rules/economy/itemProvenance.js";

function composeUpdates(first, second) {
  return (prev) => {
    const intermediate = typeof first === "function" ? first(prev) : first;
    return typeof second === "function" ? second(intermediate) : second;
  };
}

export function describeGiftForPrompt(item) {
  const itemName = typeof item === "string" ? item : item?.name;
  const catalogEntry = CATALOG_INDEX[itemName];
  const inventoryEntry = typeof item === "object" ? item : null;
  const quality = catalogEntry?.quality || inventoryEntry?.quality || "白";
  const desc = catalogEntry?.desc || inventoryEntry?.desc || "";
  const category = catalogEntry?.category || inventoryEntry?.category || null;
  const categoryLabel = category ? (CATEGORY_LABEL[category] || category) : null;
  const [lo, hi] = giftRange(quality);
  const provenance = inventoryEntry?.provenance || null;
  return { itemName, quality, desc, categoryLabel, provenance, range: [lo, hi], suggestedDelta: Math.round((lo + hi) / 2) };
}

// 进行中任务前面阶段发到手的道具（田契残页、密函这类），没对上当前阶段的 deliver 就不能当普通礼物送掉，
// 否则物品被扣、任务却不推进。fromCatalog 的是铁莲子这类普通货，照常能送——除非后面阶段点名要它。
const stageNeedsItem = (stage, itemName) => stage.requiresItems?.includes(itemName)
  || stage.onReach?.consumeItems?.includes(itemName)
  || stage.deliver?.item === itemName
  || (Array.isArray(stage.collect) ? stage.collect : stage.collect ? [stage.collect] : []).some((c) => c?.item === itemName)
  || stage.choices?.some((choice) => choice.requiresItems?.includes(itemName) || choice.deliver?.item === itemName);

const stageGrantedItems = (stage) => [
  ...(stage.onReach?.items || []),
  ...Object.values(stage.onReach?.byFlag || {})
    .flatMap((branch) => branch?.items || [])
    .filter((entry) => Array.isArray(entry?.tags) && entry.tags.includes("任务")),
];

export function questPropHolder(state, itemName) {
  for (const quest of QUCUO_QUESTS) {
    const progress = state.questProgress?.[quest.id];
    if (progress?.status !== "active" || !quest.stages?.length) continue;
    const index = progress.currentStageIndex ?? 0;
    const reached = quest.stages.slice(0, index);
    if (reached.some((stage) => stageGrantedItems(stage).some((entry) => entry?.name === itemName && !entry.fromCatalog))) return quest;
    if (quest.stages.slice(index).some((stage) => stageNeedsItem(stage, itemName))) return quest;
  }
  return null;
}

export function giftNpc(state, npc, item, now = Date.now(), { deferToJudge = false, giftOutcome = plainGiftOutcome } = {}) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  if (!item) return { logs: [{ t: "err", text: "  背包中没有这件物品。" }] };
  const itemName = typeof item === "string" ? item : item.name;
  const giftInfo = describeGiftForPrompt(item);
  const weight = computeGiftWeight(npc, typeof item === "string" ? CATALOG_INDEX[item] || {} : item);
  giftInfo.weight = weight;
  giftInfo.preferLabel = giftPreferenceLabel(npc);
  const inv = state.inv || [];
  let nextInv = inv;
  if (typeof item === "object" && item.id != null) {
    nextInv = inv.filter((entry) => !(typeof entry === "object" && entry.id === item.id));
  } else {
    const index = inv.findIndex((entry) => (typeof entry === "string" ? entry : entry.name) === itemName);
    if (index !== -1) nextInv = [...inv.slice(0, index), ...inv.slice(index + 1)];
  }
  if (nextInv.length === inv.length) return { logs: [{ t: "err", text: "  背包中没有这件物品。" }] };

  let deliveredQuest = null;
  for (const quest of QUCUO_QUESTS) {
    if (!quest.stages?.length) continue;
    const progress = state.questProgress?.[quest.id];
    // 交物任务还没「接」也能交到收件人手上：无发布人（山3·上山）和有发布人
    // （村2 替才旦送糌粑）都一样，门开着交到即开启并推进，不会被当普通礼物吞掉。
    const unstartedHandIn = !progress && isQuestGateOpen(quest, state.questProgress, state.flags, state.varTree, state.time, state.char);
    if (progress?.status !== "active" && !unstartedHandIn) continue;
    const stage = progress ? getCurrentStage(quest, progress) : quest.stages[0];
    const delivery = stage?.deliver;
    if (!delivery) continue;
    // choices 段不走直通交付——自动按 firstFlag 推进等于替玩家吞掉分支
    //（「归途」交腰牌直接落成投靠线的实证），分支归面板玩家亲选。
    if (stage.choices?.length) continue;
    const toMatches = delivery.to === npc.name;
    const itemMatches = itemName === delivery.item || itemName.includes(delivery.item) || delivery.item.includes(itemName);
    if (toMatches && itemMatches) {
      deliveredQuest = {
        quest,
        flag: Array.isArray(stage.completionFlag) ? stage.completionFlag[0] : stage.completionFlag,
      };
      break;
    }
  }

  if (!deliveredQuest) {
    // 民间委托捎信：交信给收信人走 completeCommissionDeliver，交错人时保护信件不被当普通礼物吞掉（Devin Review #996）
    const activeDelivers = Object.entries(state.questProgress || {}).filter(([, p]) => (
      p?.active && p?.snapshot?.radiant && p.snapshot.kind === "deliver" && (p.count || 0) < 1
    ));
    // 递出去的信若带着委托编号就只认编号：同名的两封信各归各的委托；没编号的老信才按名字认（Devin Review，PR 996）
    const selectedCid = typeof item === "object" ? item.commissionId : null;
    const matchedCommission = selectedCid
      ? activeDelivers.find(([cid]) => cid === selectedCid)
      : activeDelivers.find(([, p]) => p.snapshot.deliverItem?.name && itemName === p.snapshot.deliverItem.name);
    if (matchedCommission) {
      const [cid, prog] = matchedCommission;
      if (prog.snapshot.target?.name === npc.name) {
        const delivered = completeCommissionDeliver(state, cid);
        if (delivered?.changes) {
          return {
            ...delivered,
            logs: [{ t: "quest", text: `  ❖ 委托进展：${delivered.settle}` }],
          };
        }
        return delivered;
      }
      return { logs: [{ t: "sys", text: `  「${itemName}」是委托信件，需交给${prog.snapshot.target?.name || "收信人"}，没有送出。` }] };
    }
    const held = questPropHolder(state, itemName);
    if (held) {
      return { logs: [{ t: "sys", text: `  「${itemName}」是「${held.title}」还要用的东西，没有送出——到任务面板里推进那一步时再交。` }] };
    }
  }
  // 赠礼结果挂点：纯函数返回非空 FeatureResult 即接管本次赠礼。
  // COOK-4：黑暗料理/毒料理先走 darkGiftHook（知音暴涨/投毒识破结仇/未识破毒效落槽），
  // 非黑暗物放行回落调用方 hook（默认 plainGiftOutcome）。
  const hooked = deliveredQuest ? null : (darkGiftHook({ state, npc, item, itemName, giftInfo, nextInv, now }) || giftOutcome({ state, npc, item, itemName, giftInfo, nextInv, now }));
  if (hooked) return hooked;

  const isAngry = isNpcAngry(state.varTree, npc.name);
  const command = isAngry ? `在${npc.name}气头上，将「${itemName}」赠予对方，试图以此赔罪示好` : (deliveredQuest ? `将「${itemName}」郑重交给${npc.name}——这正是${npc.name}等着的东西` : `将「${itemName}」赠予${npc.name}`);

  // WO-16F-F4a 先裁后落：判官链激活时普通送礼不在叙事前扣物/写好感——只记尝试，
  // 扣物+好感收拒由 settle 回合本地合成 give 听意单 → judgeTurn 裁定 → materializeFacts
  // 落账（TRANSFER_ITEM 玩家→NPC + MUTATE_SOCIAL 恩），与自由文本 give 同口径。
  // 以下情形仍走 legacy 前置硬结算（各有独立确定性通道，非判官自由裁量）：
  //   · 任务交付（forceAdvanceQuest 统一扣件推进）
  //   · 雪豹药/肉（任务旗）、草药捐赠声誉、势力信物交还（声誉联动）
  //   · 生气送礼（settleKind=appease，归 WO-16F-F3 赔罪判官路）
  // 判定词与 runTurn 闸门必须同源（judgePipelineEnabled && extractionEnabled），
  // 由调用方按 sessionUiStore apiCfg 传入；谓词错位最多退化为 legacy，不会双结算。
  const specialChannel = deliveredQuest
    || snowMedicineGift(state, npc, item) || snowMeatGift(state, npc, item)
    || !!herbDonationRepGain(state, npc, typeof item === "string" ? CATALOG_INDEX[item] : item)
    || !!factionTurnInOf(npc, itemName);
  if (deferToJudge && !isAngry && !specialChannel) {
    return {
      changes: { varTree: (prev) => recordNpcAttempt(prev, npc.name, { kind: "gift", detail: itemName, time: now }) },
      logs: [],
      settle: command,
      settleOptions: {
        settleNpc: npc.name, settleKind: "gift", giftInfo,
        // 确定性寻址：对象条目优先 id（同名不混淆），字符串/目录条目退化为名字。
        giftRequest: {
          itemId: (typeof item === "object" && item?.id != null) ? item.id : itemName,
          itemName,
        },
      },
    };
  }

  // 命中任务交付时不在此预扣——交付物由 forceAdvanceQuest 统一扣，否则一件东西被扣两次。
  const changes = { varTree: (prev) => recordNpcAttempt(prev, npc.name, { kind: "gift", detail: itemName, time: now }) };
  if (!deliveredQuest) changes.varTree = composeUpdates(changes.varTree, (prev) => repayNpcGifts(prev, npc.name));
  // WO-16B：好感增量随 feature 硬结算确定性落账（不再等 AI 写 MVU）。
  // 生气时礼物只走 appease 仲裁，不双重加挂念；无好感轨道跳过。
  if (!isAngry && !hasNoAffectionTrack(npc)) {
    const range = weight?.range ?? giftRange(giftInfo.quality);
    const preferHit = giftInfo.preferLabel && giftInfo.categoryLabel === giftInfo.preferLabel;
    // 物归原主：切磋时从对方身上赢来的东西又送回去，按这档礼的上限记感激
    const returning = isReturnToOwner(giftInfo.provenance, npc.name);
    const baseDelta = preferHit || returning ? range[1] : Math.round((range[0] + range[1]) / 2);
    const charm = selectEffectiveStats(state).effectiveSpecialNow?.魅力 ?? 5;
    changes.varTree = composeUpdates(changes.varTree, (prev) =>
      systemAffectionDelta(prev, npc.name, baseDelta, { charm, time: state.time ?? 0, range }).tree);
  }
  if (!deliveredQuest) changes.inv = applyWrite(state, set("inv", nextInv)).state.inv;
  const logs = [];
  const snowFlags = [];
  if (snowMedicineGift(state, npc, item)) {
    snowFlags.push("snow_spirit_medicine");
    logs.push({ t: "sys", text: "  你替雪豹敷药，前爪的陈年旧伤终于好了。" });
  }
  if (snowMeatGift(state, npc, item)) {
    snowFlags.push("snow_spirit_meat");
    logs.push({ t: "sys", text: `  雪豹叼过「${typeof item === "string" ? item : item?.name || "吃食"}」，三两口吃了个干净，金瞳里透出几分满足。` });
  }
  if (snowFlags.length) {
    changes.flags = updateField("flags", (flags) => set("flags", [...new Set([...flags, ...snowFlags])]));
  }
  const herb = herbDonationRepGain(state, npc, typeof item === "string" ? CATALOG_INDEX[item] : item);
  if (herb) {
    changes.varTree = composeUpdates(changes.varTree, (prev) => applyFactionRep(prev, { [herb.faction]: herb.delta }, { ripple: false }));
    changes.flags = changes.flags ? composeUpdates(changes.flags, herb.flags) : herb.flags;
    logs.push({ t: "affection", text: `  ✦ ${herb.text}，${herb.faction}声誉 +${herb.delta}` });
  }
  // 势力信物交还：血刀信物/流亡凭证/蜜蜡残珠这类交到指定人物手上，涨本派声誉（死对头扣分走联动）。
  const turnIn = factionTurnInOf(npc, itemName);
  if (turnIn) {
    changes.varTree = composeUpdates(changes.varTree, (prev) => {
      // 联动扣分只挂本派那笔；extra 的友派加分按合稿面值给，不二次联动。
      let next = applyFactionRep(prev, { [turnIn.faction]: turnIn.rep });
      if (turnIn.extra && Object.keys(turnIn.extra).length) {
        next = applyFactionRep(next, turnIn.extra, { ripple: false });
      }
      // favor 是合稿「大幅拉升好感」，写在实际收物人的档案名下（npc.name，
      // 比如嘉措的档案名是「喇嘛庙住持」）；没照过面的先按初始分起底再加。
      if (turnIn.favor) {
        const write = isNpcKnown(next, npc.name)
          ? add(["角色", npc.name, "好感度"], turnIn.favor)
          : set(["角色", npc.name, "好感度"], INITIAL_FAVORABILITY + turnIn.favor);
        next = applyWrite({ varTree: next }, write).state.varTree;
      }
      return next;
    });
    logs.push({ t: "affection", text: `  ✦ ${turnIn.log}（${turnIn.faction}声誉 +${turnIn.rep}）` });
  }
  if (deliveredQuest) {
    // 交付闸以 room.npcs 在场为准；而本路是「当面把东西递给 npc」——收件人
    // 由交互本身保证在场（合成态/名册暂缺时 room.npcs 可能不含他），注入后再过闸。
    const giftedName = npc?.name;
    const stateForAdvance = giftedName && !(state.room?.npcs || []).some((n) => n.name === giftedName)
      ? { ...state, room: { ...(state.room || {}), npcs: [...(state.room?.npcs || []), { name: giftedName }] } }
      : state;
    const advancement = forceAdvanceQuest(stateForAdvance, deliveredQuest.quest, deliveredQuest.flag, now);
    if (Object.keys(advancement.changes).length) {
      for (const [key, update] of Object.entries(advancement.changes)) {
        changes[key] = (key === "varTree" || key === "inv") && changes[key]
          ? composeUpdates(changes[key], update)
          : update;
      }
      logs.push({
        t: "affection",
        text: `  ✓ 你把「${itemName}」交到${npc.name}手上，「${deliveredQuest.quest.title}」推进。`,
      });
    } else {
      // 闸口没放行（如任务被别的旗锁住）——退回普通赠予，物品自己扣，不落「推进」假日志。
      deliveredQuest = null;
      changes.inv = applyWrite(state, set("inv", nextInv)).state.inv;
    }
  }
  // 礼物真正交到对方手上（itemDelivery）：此前只有兵器护甲饰品写进在场者随身，杂物扣了就没了，
  // 送随行同伴连兵器也落空。任务交付由 forceAdvanceQuest 统一扣件，不再另记一份。
  // 换装同步链④：装备类送到在场者手上即当场换上（deriveAppearance/npcGear 立即反映）。
  if (!deliveredQuest && npc?.name) {
    const entry = carryEntryOf(item, npc.name, now);
    const delivery = deliverItemChanges(state, npc.name, entry);
    for (const [key, update] of Object.entries(delivery.changes)) {
      changes[key] = changes[key] ? composeUpdates(changes[key], update) : update;
    }
    if (GIFT_GEAR_CATEGORIES.has(entry.category) && delivery.where.kind === "room") {
      logs.push({ t: "sys", text: `  ${npc.name}换上了${itemName}。` });
    } else {
      logs.push({ t: "sys", text: `  「${itemName}」已交到${npc.name}手上。` });
    }
  }
  return {
    changes,
    logs,
    settle: command,
    settleOptions: { settleNpc: npc.name, settleKind: isAngry ? "appease" : "gift", giftInfo },
    deliveredQuest: deliveredQuest?.quest || null,
  };
}

const GIFT_GEAR_CATEGORIES = new Set(["weapon", "armor", "accessory"]);

export function giftSilver(state, npc, amount, now = Date.now()) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  if (!Number.isSafeInteger(amount) || amount <= 0) return { logs: [{ t: "err", text: "  礼金须为正整数两。" }] };
  if ((state.char?.money ?? 0) < amount) return { logs: [{ t: "err", text: "  随身银两不足，未送出。" }] };
  const angry = isNpcAngry(state.varTree, npc.name);
  const itemName = `${amount}两银子`;
  const alms = soupKitchenRepGain(state, npc, amount);
  return {
    changes: {
      char: updateField("char", add("char.money", -amount)),
      varTree: (prev) => {
        let tree = repayNpcGifts(recordNpcAttempt(prev, npc.name, { kind: "gift", detail: itemName, time: now }), npc.name);
        // WO-16B：送银好感确定性硬结算；生气只走 appease，无好感轨道跳过。
        if (!angry && !hasNoAffectionTrack(npc)) {
          const range = computeGiftWeight(npc, { amount })?.range;
          const baseDelta = range ? Math.round((range[0] + range[1]) / 2) : 2;
          const charm = selectEffectiveStats(state).effectiveSpecialNow?.魅力 ?? 5;
          tree = systemAffectionDelta(tree, npc.name, baseDelta, { charm, time: state.time ?? 0, range }).tree;
        }
        if (!alms) return tree;
        return applyFactionRep(tree, { [alms.faction]: alms.delta });
      },
      ...(alms ? { flags: alms.flags } : {}),
    },
    ...(alms ? { logs: [{ t: "affection", text: `  ✦ ${alms.log}，${alms.faction}声誉 +${alms.delta}` }] } : {}),
    settle: `将${itemName}赠予${npc.name}`,
    settleOptions: {
      settleNpc: npc.name,
      settleKind: angry ? "appease" : "gift",
      giftInfo: { itemName, amount, weight: computeGiftWeight(npc, { amount }) },
    },
  };
}

function findUnlockedCompanionKey(companionState, ref) {
  if (!companionState || !ref) return null;
  const id = typeof ref === "string" ? ref : (ref.id ?? ref.npcId ?? null);
  const name = typeof ref === "string" ? ref : (ref.name ?? ref.npcName ?? null);
  if (id && companionState[id]?.unlocked && companionState[id]?.data) return id;
  for (const meta of unlockedCompanions(companionState)) {
    const k = meta.key;
    const c = companionState[k];
    if (!c?.unlocked || !c?.data) continue;
    if (id && (k === id || c.data.id === id)) return k;
    if (!name) continue;
    const aliases = c.data.aliases || COMPANION_PROFILES[k]?.aliases || [];
    if (
      meta.label === name
      || meta.displayName === name
      || c.data.name === name
      || c.humanName === name
      || c.data.humanName === name
      || aliases.includes(name)
    ) return k;
  }
  return null;
}

function isStationedElsewhere(stationed, state) {
  if (!stationed) return false;
  if (typeof stationed !== "object") return true;
  const curDistrict = state?.room?.name || null;
  if (!curDistrict || !stationed.district || stationed.district !== curDistrict) return true;
  const curInner = state?.innerRoomName || null;
  const curRoomId = state?.room?.id || null;
  if (stationed.roomName && curInner !== stationed.roomName && curRoomId !== stationed.roomId) return true;
  if (!stationed.roomName && stationed.roomId && curRoomId !== stationed.roomId) return true;
  return false;
}

/** 写回随行队友 companionState[key].data.carriedItems 的纯函数。 */
export function updateCompanionCarriedItems(companionState, compKey, nextCarriedItems) {
  const slot = companionState?.[compKey];
  if (!slot) return companionState;
  return {
    ...companionState,
    [compKey]: {
      ...slot,
      data: { ...(slot.data || {}), carriedItems: nextCarriedItems },
    },
  };
}

/**
 * 统一查找当前可交易的在场 NPC 或随行队友：
 * 先查 room.npcs，未命中再查 companionState 中已解锁且未异地留守的队友（兼容 id/槽位键/name/化形名/别名）。
 */
export function findTradeTarget(state, ref) {
  if (!state || !ref) return null;
  const id = ref.id ?? ref.npcId ?? null;
  const name = ref.name ?? ref.npcName ?? null;
  const roomNpc = (state.room?.npcs || []).find(
    (n) => (id && n?.id === id) || (name && n?.name === name),
  );
  if (roomNpc) {
    const compKey = findUnlockedCompanionKey(state.companionState, roomNpc);
    const compSlot = compKey ? state.companionState[compKey] : null;
    return {
      source: "room",
      npc: roomNpc,
      companionKey: compKey,
      isCompanion: Boolean((roomNpc.companion && !roomNpc.stationed) || (compSlot && !isStationedElsewhere(compSlot.stationed, state))),
    };
  }
  const compKey = findUnlockedCompanionKey(state.companionState, { id, name });
  if (!compKey) return null;
  const slot = state.companionState[compKey];
  if (isStationedElsewhere(slot.stationed, state)) return null;
  const meta = companionMeta(state.companionState, compKey);
  const data = slot.data || {};
  const compNpc = {
    ...data,
    id: data.id || compKey,
    name: data.name || meta.label,
    companion: true,
    carriedItems: companionCarryOf(data),
  };
  return {
    source: "companion",
    npc: compNpc,
    companionKey: compKey,
    isCompanion: true,
  };
}

// 随从的随身物：交易与偷窃改动过的 carriedItems 为准；入队时只写了人设 carry（苏唐）的，按 carry 起底。
// 之前只认 carriedItems，苏唐带着三样东西货架却是空的。
export function companionCarryOf(data) {
  if (Array.isArray(data?.carriedItems)) return data.carriedItems;
  return Array.isArray(data?.carry) ? data.carry.map((it) => ({ ...it })) : [];
}

export function tradeWithNpc(state, npc) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  // PR-933：直接查 companionState 中该队友的 stationed（不依赖入参 npc.stationed），
  // 留守在非当前据点/房间立即拒收且不写补货；随行队友放开交易并享队友折上折。
  const compKey = findUnlockedCompanionKey(state?.companionState, npc);
  const compSlot = compKey ? state.companionState[compKey] : null;
  if (npc.stationed || (compSlot?.stationed && isStationedElsewhere(compSlot.stationed, state))) {
    return { logs: [{ t: "sys", text: `  ${npc.name}眼下留守他处，待唤回身侧再做交易。` }] };
  }
  const inRoom = (state?.room?.npcs || []).some(
    (n) => n === npc || (npc.id && n?.id === npc.id) || (npc.name && n?.name === npc.name),
  );
  const tradeTargetSource = (!inRoom && compKey) ? "companion" : "room";
  if (tradeTargetSource === "companion") {
    const slotData = compSlot?.data || {};
    const canonicalCarry = Array.isArray(slotData.carriedItems) || Array.isArray(slotData.carry)
      ? companionCarryOf(slotData)
      : (Array.isArray(npc.carriedItems) ? npc.carriedItems : []);
    npc = { ...slotData, ...npc, carriedItems: canonicalCarry };
  }
  if (isNpcAngry(state.varTree, npc.name)) return appeaseAngryNpc(state, npc, { kind: "trade" });
  // WO-23C6 追杀令后果：随行同伴是被该势力通缉的叛徒 → deterministic 冷遇拒绝交易。
  // 纯读追杀令账，不改任何事实；叛徒不随行（留守/未入队）则照常交易。
  const hunted = huntedConflictWithNpc(state, npc);
  if (hunted) {
    return { logs: [{ t: "sys", text: `  ${npc.name}认出你身侧的${hunted.companionName}是叛门之徒，不肯与你做这桩生意。` }] };
  }
  // 日更杂货摊：换日先刷新货架（changes{room,npcState,companionState}+吆喝 logs 由调用方落账）。
  const refreshed = refreshDailyShop(state, npc);
  if (refreshed) npc = refreshed.npc;
  // 货架换源（设计稿 §2.1）：不再出独立 goods 货架——货架=对方 carriedItems
  // 经 normalizeCarryEntry 后按 slot 分区；mount 只展示，sellable=false 标「不卖」，
  // 钟爱走 quoteBuy 价档（中钟爱 3×、挚爱拒售、好感≥60 割爱 2×）。
  const affection = affectionOf(state.varTree, npc.name);
  // WO-25H 活世界物价：据点快照 priceMod 叠入报价；局势原因标签随货架传给 UI
  const snap = state.room?.name
    ? getDistrictSnapshot({ time: state.time, varTree: state.varTree }, state.room.name, LIVING_WORLD_REGISTRY_EXCHANGE)
    : null;
  // WO-25L 议价：智谋/魅力削局势溢价幅度 5%~15%（受统一区间钳制），打折不加深。
  const rawPriceMod = snap && Object.keys(snap.priceMod || {}).length > 0 ? snap.priceMod : null;
  const bargainStats = selectEffectiveStats(state).effectiveSpecialNow || {};
  const priceMod = rawPriceMod
    ? statAdjustPriceMod(rawPriceMod, { wit: bargainStats.智谋 ?? 5, charm: bargainStats.魅力 ?? 5 })
    : null;
  // 标签按实际成交倍率写（议价削过之后），议价生效时补一条说明——与建筑商铺同一口径。
  const priceNotes = worldPriceNotes({
    situations: (snap?.situations || []).map((sit) => ({ id: sit.id, label: sit.label, priceMod: sit.priceMod || null })),
    rawPriceMod, effectivePriceMod: priceMod,
    shaveRatio: statShaveRatio({ wit: bargainStats.智谋 ?? 5, charm: bargainStats.魅力 ?? 5 }),
    stats: { wit: bargainStats.智谋 ?? 5, charm: bargainStats.魅力 ?? 5 },
  });
  const isCompanion = Boolean((npc.companion && !npc.stationed) || compSlot || isCompanionUnlockedByName(state.companionState, npc.name));
  const discountSummary = tradeDiscountSummary({ affection, isCompanion });
  const sections = buildCarryShelf(npc, affection, priceMod, { isCompanion });
  // SHOP-1 今日货：身份+游戏日种子刷新、按份数补满，店里陈列一并上架可买（npcShop.js）；
  // 掌柜的招牌货（随身杂物）只在今日货里出，不在随身之物里重复。
  const district = state.room?.name;
  const day = calendarOf(state.time).day;
  const stock = npcStockShelf(npc, {
    npcState: refreshed?.npcState ?? state.npcState, district, day, priceMod,
    wit: bargainStats.智谋 ?? 5, repCoef: factionShopCoef(state.varTree, district), discount: discountedBuyPrice,
  });
  const signature = new Set(npcDailyStock(npc, { district, day }).filter((s) => s.signature).map((s) => s.name));
  sections.bag = sections.bag.filter((entry) => !signature.has(entry.name));
  const items = flattenShelf(sections);
  const displayData = buildOcShopInventory(npc.name) || rollShopStock(npc.name, state.time) || buildShopInventory(npc.name);
  if (!items.length && !stock.length) {
    return { logs: [{ t: "sys", text: `  ${npc.name}身无长物，眼下没有可交易之物。` }] };
  }
  const refreshChanges = refreshed ? {
    ...(refreshed.room ? { room: refreshed.room } : {}),
    npcState: refreshed.npcState,
    ...(tradeTargetSource === "companion" && compKey ? {
      companionState: updateCompanionCarriedItems(state.companionState, compKey, refreshed.npc.carriedItems),
    } : {}),
  } : null;
  return {
    shop: {
      npcName: npc.name,
      npcId: npc.id ?? compKey ?? npc.name,
      district: state.room?.name,
      shopName: displayData?.shopName || `${npc.name}的货`,
      sections,
      sellCoef: sellCoefOf(npc, affection, { isCompanion }),
      isCompanion,
      discountSummary,
      // WO-27D 小贩货郎担：UI footer 挂「塞看茶钱/对春点掀夹层」叙事先行按钮
      ...(isPeddlerNpc(npc) ? { isPeddler: true, peddlerSecretOpen: isPeddlerSecretOpen(state) } : {}),
      // 节气日给 UI 一个「大促」标识——折扣已在生成时折进 price，不再二次减价。
      promo: refreshed ? refreshed.promo : (isDailyShopNpc(npc) ? promoForDay(dailyShopDayKey()) : null),
      priceNotes,
      priceMod,
      items: [...items, ...stock],
    },
    // 日更刷新落账：换货后的 room / companionState + 记了刷新日的 npcState + 吆喝日志。
    ...(refreshChanges ? { changes: refreshChanges, logs: refreshed.logs } : {}),
  };
}

// WO-25H 活世界注册表（模块级单例，纯数据装配）
const LIVING_WORLD_REGISTRY_EXCHANGE = buildDefaultRegistry();
