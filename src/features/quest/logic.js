import { MAX_ACTIVE_COMMISSIONS, commissionBoard, commissionBoosts, factTitle, rewardItemInstance, sanitizeCommissionText } from "../../domain/rules/quests/radiantCommission.js";
import { slainNames } from "../../domain/rules/combat/lethal.js";
import { applyTradeToNpcState, resolveBuyInId } from "../../domain/rules/npc/npcTradeFlow.js";
import { worldLensForState } from "../buildings/worldLens.js";
import { escortNotice } from "../../domain/rules/livingWorld/buildingRules/transport.js";
import { dynamicBounties, raiderBountyClaimable } from "../../domain/rules/livingWorld/buildingRules/bounty.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { adjustTension } from "../../domain/rules/conflict/tension.js";
import { ESCORT_QUESTS } from "../../domain/data/quests/escortQuests.js";
import { BOUNTY_QUESTS } from "../../domain/data/quests/bountyQuests.js";
import { advanceQuestStages, createQuestProgress, getCurrentStage, isChoiceOpen, isQuestChoiceOpen, isQuestGateOpen, lockExclusiveSiblings } from "../../domain/rules/quests/questEngine.js";
import { resolveStageRewards, stageRewardPatches } from "../../domain/rules/quests/questRewards.js";
import { commitPatches } from "../../domain/rules/state/applyPatches.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { set, updateField } from "../../domain/rules/state/applyWrite.js";
import { getLocalQuestStage, isLocalQuestStageFlag } from "../../domain/rules/quests/localStages.js";
import { questAdvanceBlocker } from "../../domain/rules/quests/legworkGate.js";
import { nextStageHintLine } from "../../domain/rules/quests/stageBrief.js";
import { stageServeGateMet } from "../../domain/rules/quests/questServeGate.js";
import { dishesMeetCookReq , hitDishForCookReq} from "../../domain/rules/quests/questCookGate.js";

const noOpResult = () => ({ logs: [] });
const invalidAmountResult = () => ({ logs: [{ t: "err", text: "  数额无效" }] });

const flagList = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const invIndexOf = (inv, wanted) => (inv || []).findIndex((entry) => {
  const name = typeof entry === "string" ? entry : entry?.name;
  return !!name && (name === wanted || name.includes(wanted) || wanted.includes(name));
});

export function forceAdvanceQuest(state, quest, targetFlag, now) {
  const stage = quest.localOnly && getLocalQuestStage(quest, state);
  if (quest.localOnly && !isLocalQuestStageFlag(stage, targetFlag)) return { changes: {} };
  let deliverToConsume = null;
  const progPre = state.questProgress?.[quest.id];
  const curStage = quest.localOnly
    ? (progPre ? getCurrentStage(quest, progPre) : quest.stages?.[0])
    : null;
  if (!quest.localOnly) {
    // 兜底校验：门槛（前置任务/声誉/威望，经 varTree）没过、任务已完结、
    // 或目标 flag 不属于当前阶段的 completionFlag 一律拒收——不然提前塞进
    // 靠后阶段的 flag 会留在 flags 里，轮到那步时被白捡完成。
    if (!isQuestGateOpen(quest, state.questProgress, state.flags, state.varTree, state.time, state.char)) return { changes: {} };
    if (progPre && progPre.status !== "active") return { changes: {} };
    if (!flagList((progPre ? getCurrentStage(quest, progPre) : quest.stages?.[0])?.completionFlag).includes(targetFlag)) return { changes: {} };
  }
  // 下厨闸（与 questAdvanceCandidates/legworkGate 同口径）：写旗前最后一步核验
  let cookHitStage = null;
  let cookHitDish = null;
  {
    const cur = progPre ? getCurrentStage(quest, progPre) : quest.stages?.[0];
    if (!dishesMeetCookReq(state.varTree?.世界?.灶艺?.dishes, cur?.requiresCook, progPre?.cookMark ?? 0)) return { changes: {} };
    if (!stageServeGateMet(state.varTree, cur, progPre)) return { changes: {} };
    // 过闸即落事实：这段凭哪道菜过的闸记进 questProgress.cookHits——seq/score 快照，
    // 后查（余味簪星等）只读事实不回扫 dishes（FIFO 20 挤不掉、段前旧菜不算）。
    if (cur?.requiresCook) {
      cookHitStage = cur.id;
      cookHitDish = hitDishForCookReq(state.varTree?.世界?.灶艺?.dishes, cur.requiresCook, progPre?.cookMark ?? 0);
    }
  }
  // 实物校验（localOnly 与非 local 同口径）：deliver 阶段要玩家手里真有这件东西、
  // 收件人此刻在场；collect 阶段要采集物都已在包里。❢ 面板、送礼、决斗分支都过
  // 这道闸，空手点按钮或隔空交物一律拒收（村2 曾空手 ❢ 直接置旗）。
  {
    const cur = quest.localOnly ? curStage : (progPre ? getCurrentStage(quest, progPre) : quest.stages?.[0]);
    const delivery = cur?.deliver;
    if (delivery) {
      // 分支可点名自己的收件人（choices[].deliverTo）——交付对象随分支走，
      // 与 legworkGate 的 ❢ 闸同口径。
      const chosen = cur.choices?.find((entry) => entry.flag === targetFlag);
      const deliverRecipient = chosen?.deliverTo || delivery.to;
      // room.npcs 是据点级花名册，得再过一道内层在场判定——不然在发布人家
      // 隔空把东西"送"给镇子另一头的收件人也算数（村2 糌粑→老孙曾如此）。
      const roomNpcs = state.room?.npcs;
      // 空数组=此地真没人（收件人必不在场），不得放行；只有名册缺失（undefined）
      // 才按数据不全从宽——空数组洞开曾让「发布人不在场点 ❢ 也推进」成案。
      const targetHere = !Array.isArray(roomNpcs) || roomNpcs.some(
        (n) => n.name === deliverRecipient && isNpcVisibleInInnerRoom(state.room?.name, state.innerRoomName, n),
      );
      if (invIndexOf(state.inv, delivery.item) === -1 || !targetHere) return { changes: {} };
      // keep：剧情里对方看完把东西还回来（霜天月/银锁片），交付不扣背包。
      if (!delivery.keep) deliverToConsume = delivery;
    }
    const collectReqs = cur?.collect ? (Array.isArray(cur.collect) ? cur.collect : [cur.collect]) : [];
    if (collectReqs.some((c) => c?.item && invIndexOf(state.inv, c.item) === -1)) return { changes: {} };
  }
  const progressNow = state.questProgress?.[quest.id];
  const choice = (progressNow ? getCurrentStage(quest, progressNow) : quest.stages?.[0])?.choices?.find((entry) => entry.flag === targetFlag);
  if (choice && !isChoiceOpen(choice, state.flags)) return { changes: {} };
  const flags = state.flags || [];
  const addedFlag = flags.includes(targetFlag) ? flags : [...flags, targetFlag];
  let progress = state.questProgress?.[quest.id] || createQuestProgress(quest.id, now);
  const gameState = { flags: addedFlag, char: state.char || {}, varTree: state.varTree };
  const pendingRewards = [];

  while (progress.status === "active") {
    const result = advanceQuestStages(quest, progress, quest.localOnly ? { ...gameState, flags: [targetFlag], choiceFlags: addedFlag } : gameState, now);
    if (!result.advanced) break;
    progress = result.progress;
    if (result.completedStage) {
      const rewards = resolveStageRewards(result.completedStage, result.hitFlags);
      if (rewards) pendingRewards.push(rewards);
    }
    if (result.justCompleted) break;
  }

  if (cookHitStage && cookHitDish) {
    progress = { ...progress, cookHits: { ...(progress.cookHits || {}), [cookHitStage]: cookHitDish } };
  }
  let nextProgress = { ...(state.questProgress || {}), [quest.id]: progress };
  if (progress.status === "completed") {
    nextProgress = lockExclusiveSiblings(nextProgress, QUCUO_QUESTS, quest.id);
  }

  const flagUpdates = [updateField("flags", (prev) => set("flags", prev.includes(targetFlag) ? prev : [...prev, targetFlag]))];
  const changedProgress = Object.fromEntries(
    Object.entries(nextProgress).filter(([id, value]) => state.questProgress?.[id] !== value),
  );
  const changes = {
    flags: (prev) => flagUpdates.reduce((value, update) => update(value), prev || []),
    questProgress: (prev) => ({ ...(prev || {}), ...changedProgress }),
  };
  const local = {
    inv: state.inv || [],
    char: state.char || {},
    varTree: state.varTree || {},
    flags: addedFlag,
    exp: state.exp || 0,
    pot: state.pot || 0,
  };
  const varTreeUpdates = [];
  const invUpdates = [];
  const charUpdates = [];
  const expUpdates = [];
  const potUpdates = [];
  const setters = {
    setExp: (update) => {
      expUpdates.push(update);
      local.exp = typeof update === "function" ? update(local.exp) : update;
    },
    setPot: (update) => {
      potUpdates.push(update);
      local.pot = typeof update === "function" ? update(local.pot) : update;
    },
    setInv: (update) => {
      invUpdates.push(update);
      local.inv = typeof update === "function" ? update(local.inv) : update;
    },
    setChar: (update) => {
      charUpdates.push(update);
      local.char = typeof update === "function" ? update(local.char) : update;
    },
    setVarTree: (update) => {
      varTreeUpdates.push(update);
      local.varTree = typeof update === "function" ? update(local.varTree) : update;
    },
    setFlags: (update) => {
      flagUpdates.push(update);
      local.flags = typeof update === "function" ? update(local.flags) : update;
    },
  };

  for (const rewards of pendingRewards) commitPatches(setters, stageRewardPatches(rewards, now));
  // 交付件由这里统一扣一件——礼物通道（exchange）已跳过自己的预扣，
  // ❢ 面板/决斗分支原本根本不扣，都会在这里落到背包上。
  if (deliverToConsume) {
    const wanted = deliverToConsume.item;
    invUpdates.push((prevInv) => {
      const idx = invIndexOf(prevInv, wanted);
      return idx === -1 ? prevInv : [...prevInv.slice(0, idx), ...prevInv.slice(idx + 1)];
    });
  }
  if (invUpdates.length) {
    changes.inv = (prev) => invUpdates.reduce(
      (value, update) => typeof update === "function" ? update(value) : update,
      prev || [],
    );
  }
  if (charUpdates.length) {
    changes.char = (prev) => charUpdates.reduce(
      (value, update) => typeof update === "function" ? update(value) : update,
      prev || {},
    );
  }
  if (expUpdates.length) {
    changes.exp = (prev) => expUpdates.reduce(
      (value, update) => typeof update === "function" ? update(value) : update,
      prev || 0,
    );
  }
  if (potUpdates.length) {
    changes.pot = (prev) => potUpdates.reduce(
      (value, update) => typeof update === "function" ? update(value) : update,
      prev || 0,
    );
  }
  changes.flags = (prev) => flagUpdates.reduce(
    (value, update) => typeof update === "function" ? update(value) : update,
    prev || [],
  );
  if (varTreeUpdates.length) {
    changes.varTree = (prev) => varTreeUpdates.reduce(
      (tree, update) => typeof update === "function" ? update(tree) : update,
      prev || {},
    );
  }
  return { changes };
}

const QUEST_NARRATION_PROCESS_SPEC = "【过程描写规范】凡任务触发、阶段推进、道具转交、NPC托付与抉择收尾，须用具体的神态、动作、情绪转折、环境细节与江湖对白把过程铺陈出来，严禁写成干瘪的系统总结句（如「某人记起某事，当即摸出某物交给你，拜托你去某地」）。";
const QUEST_NARRATION_CHOICES_SPEC = "当前阶段存在待玩家抉择的分支，只写到局势悬停或对方开口询问、静候表态为止，绝不替玩家拍板，也不提前塞入交接道具。";

function formatQuestNarrationPrompt(raw, { hasChoices = false } = {}) {
  const text = String(raw || "").trim();
  if (!text) return "";
  return `${text}\n${QUEST_NARRATION_PROCESS_SPEC}${hasChoices ? QUEST_NARRATION_CHOICES_SPEC : ""}`;
}

export function playLocalQuestStage(state, quest, choiceLabel, now) {
  const stage = getLocalQuestStage(quest, state);
  const error = (text) => ({ logs: [{ t: "sys", text }] });
  if (!stage) return error("此处没有可推进的任务阶段，或尚未满足门槛。");
  // 复命闸与 ❢ 面板/分支按钮同出一源（#732 legworkGate）：collect 未齐件、
  // deliver 空手或收件人不在场，都只提示不推进——真去某地办事、回发布人跟前复命。
  const choicePre = stage.choices?.find((entry) => entry.label === choiceLabel);
  // 不过关的分支（rejectHint）：只回一行系统提示，不请 AI、不置旗、不扣不发。
  if (choicePre?.rejectHint && !flagList(stage.completionFlag).includes(choicePre.flag)) return error(choicePre.rejectHint);
  const blocked = questAdvanceBlocker(state, quest, stage, choicePre?.flag);
  if (blocked) return error(blocked.text);
  const choice = stage.choices?.find((entry) => entry.label === choiceLabel);
  if (stage.choices && !choice) return error(`可选：${stage.choices.filter((entry) => entry.resolve === "none").map((entry) => entry.label).join(" / ")}`);
  if (choice && !isQuestChoiceOpen(choice, state)) return error(`「${choice.label}」的条件还不满足。`);
  if (choice && choice.resolve !== "none") return error("此分支须在任务面板中开启战斗，不能直接结算。");
  if (choice?.requiresMoney && (state.char?.money ?? 0) < choice.requiresMoney) return error(`银两不足，「${choice.label}」要${choice.requiresMoney}两。`);
  const special = Object.entries(choice?.requiresSpecialAny || {});
  if (special.length && !special.some(([key, min]) => (state.char?.special?.[key] || 0) >= min)) {
    return error(`此分支须${special.map(([key, min]) => `${key} ≥ ${min}`).join("或")}。`);
  }
  // 不许预制正文：narration/description 只作提示词（narrationPrompt）交给 AI
  // 演绎，日志只落系统行；由调用方先请 AI 写成正文、写成了才落 changes。
  const advanced = forceAdvanceQuest(state, quest, choice?.flag ?? stage.completionFlag, now);
  const nextQp = typeof advanced.changes?.questProgress === "function"
    ? advanced.changes.questProgress(state.questProgress || {})
    : advanced.changes?.questProgress;
  const nextHint = nextStageHintLine(quest, nextQp?.[quest.id]);
  return {
    ...advanced,
    narrationPrompt: formatQuestNarrationPrompt(choice?.narration ?? stage.description, { hasChoices: Boolean(!choice && stage.choices?.length) }),
    logs: [
      { t: "quest", text: `  ❖ 任务推进 「${quest.title}」${choice ? `——你选择：${choice.label}` : ""}` },
      ...(nextHint ? [nextHint] : []),
    ],
  };
}

const escortDoneFlag = (quest, time) => (quest.daily ? `${quest.daily}${Math.floor((time || 0) / 24)}` : `quest_done_${quest.id}`);

export function acceptEscort(state, questRef) {
  const quest = ESCORT_QUESTS.find((entry) => entry.id === questRef?.id);
  if (!quest) return noOpResult();
  if (quest.fromLocations && !quest.fromLocations.includes(state.room?.name)) return noOpResult();
  // WO-26B：山道封锁期间镖局不接新镖（结算侧以当下局势重查，不信界面）
  const escortGate = escortNotice(worldLensForState(state));
  if (!escortGate.open) return { logs: [{ t: "sys", text: `  ${escortGate.reason}。` }] };
  if ((state.flags || []).includes(escortDoneFlag(quest, state.time)) || state.questProgress?.[quest.id]?.active) {
    return noOpResult();
  }

  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [quest.id]: { active: true } },
    },
    settle: `接下护镖任务「${quest.title}」，目标是前往${quest.targetLocation}找${quest.targetNpc}交货`,
  };
}

export function acceptBounty(state, questRef) {
  const quest = BOUNTY_QUESTS.find((entry) => entry.id === questRef?.id);
  if (!quest) return noOpResult();
  if ((state.flags || []).includes(`quest_done_${quest.id}`) || state.questProgress?.[quest.id]?.active) {
    return noOpResult();
  }

  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [quest.id]: { active: true, count: 0 } },
    },
    settle: `接下悬赏「${quest.title}」`,
  };
}

// WO-26C 动态悬赏：接领都按当下透镜与编队册重算，不信界面传入的旧快照。
const dynRegistry = () => buildDefaultRegistry();

export function acceptDynamicBounty(state, bountyRef) {
  const world = state.varTree?.世界 || {};
  const bounty = dynamicBounties(worldLensForState(state), world.编队册 || {}, dynRegistry())
    .find((b) => b.id === bountyRef?.id);
  if (!bounty) return noOpResult();
  if ((state.flags || []).includes(`quest_done_${bounty.id}`) || state.questProgress?.[bounty.id]?.active) return noOpResult();
  return {
    // 接时把复命所需快照存进 questProgress——事件老化出透镜、编队除名后仍能按所接之榜复命（Review 0001）
    changes: { questProgress: { ...(state.questProgress || {}), [bounty.id]: { active: true, count: 0, snapshot: { title: bounty.title, reward: bounty.reward, karmaBonus: bounty.karmaBonus, squadId: bounty.squadId || null, faction: bounty.faction || null } } } },
    settle: `接下悬赏「${bounty.title}」`,
  };
}

export function claimDynamicBounty(state, bountyRef) {
  const world = state.varTree?.世界 || {};
  const progress = state.questProgress?.[bountyRef?.id];
  if (!progress?.active) return noOpResult();
  // 复命以接时快照为准（真凶编队在接榜时已指认）；编队被剿除名后生成函数已不含它，快照是唯一正源
  const snap = progress.snapshot || {};
  const target = { id: bountyRef?.id, title: snap.title || bountyRef?.title || "缉拿悬赏", reward: snap.reward ?? 60, karmaBonus: snap.karmaBonus ?? 4, squadId: snap.squadId || bountyRef?.squadId || null, faction: snap.faction || bountyRef?.faction };
  if (!target?.squadId || !raiderBountyClaimable(target, world.编队册 || {})) return noOpResult();
  if (!Number.isFinite(target.reward) || target.reward < 0) return invalidAmountResult();
  // 写回走既有出口：张力用 adjustTension（匪势与本地官府之间缓和），不新增世界键
  const faction = target.faction || "黑风寨";
  const district = state.room?.name || "鱼定村";
  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [target.id]: { active: false } },
      flags: [...(state.flags || []), `quest_done_${target.id}`],
      char: { ...state.char, money: (state.char.money || 0) + target.reward },
      dao: { ...(state.dao || {}), karma: ((state.dao || {}).karma || 0) + (target.karmaBonus || 0) },
      varTree: (prev) => {
        const w = prev?.世界 || {};
        return { ...(prev || {}), 世界: { ...w, tension: adjustTension(w.tension || {}, faction, district, -6) } };
      },
    },
    settle: `回来交付悬赏「${target.title}」，领取赏金${target.reward}两`,
  };
}

export function claimBounty(state, questRef) {
  const quest = BOUNTY_QUESTS.find((entry) => entry.id === questRef?.id);
  if (!quest || (state.flags || []).includes(`quest_done_${quest.id}`)) return noOpResult();
  const progress = state.questProgress?.[quest.id];
  if (!progress?.active || progress.count < (quest.requiredCount || 1)) return noOpResult();
  if (!Number.isFinite(quest.reward) || quest.reward < 0 || !Number.isFinite(quest.karmaBonus || 0)) {
    return invalidAmountResult();
  }

  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [quest.id]: { active: false } },
      flags: [...(state.flags || []), `quest_done_${quest.id}`],
      char: { ...state.char, money: (state.char.money || 0) + quest.reward },
      dao: { ...(state.dao || {}), karma: ((state.dao || {}).karma || 0) + (quest.karmaBonus || 0) },
      pot: (state.pot || 0) + 10,
    },
    settle: `回来交付悬赏「${quest.title}」，领取赏金${quest.reward}两`,
  };
}

// ── 民间委托（程序化随机支线，设计稿《随机支线委托与开源奖励生成》第二节）──────────────
// 接单按此刻告示栏重算比对（不信界面快照），七维加成在接单当刻锁进快照；交差只认快照。
const activeCommissions = (qp) => Object.values(qp || {}).filter((p) => p?.active && p?.snapshot?.radiant);

/** 告示栏重算要用的世界情形：死活、解锁、随身交易台账都按此刻存档 */
export const commissionBoardArgs = (state, district) => ({
  district, time: state?.time || 0, varTree: state?.varTree || null, flags: state?.flags || [], npcState: state?.npcState || null,
  reach: { questProgress: state?.questProgress || {}, inv: state?.inv || [], char: state?.char || {} },
});

// 押下委托人随身的那件报酬：记进随身交易台账（同买走一样从他身上划走，不再上货架、不再被偷被掉），
// 他若正站在眼前，房间名单里也一并拿掉；交差时这件原物交到玩家手上（Devin Review #989）
function escrowGift(state, giver, item) {
  const roomId = String(item.id).replace(/_ci\d+$/, "");
  const npcState = applyTradeToNpcState(state.npcState, { id: roomId, name: giver }, { sold: item });
  const hasItem = (n) => n?.name === giver && (n.carriedItems || []).some((it) => it?.id === item.id);
  const stripItem = (list) => list.map((n) => (hasItem(n) ? { ...n, carriedItems: (n.carriedItems || []).filter((it) => it?.id !== item.id) } : n));
  const npcs = state.room?.npcs;
  const here = Array.isArray(npcs) && npcs.some(hasItem);
  const room = here ? { ...state.room, npcs: stripItem(npcs) } : null;
  // 远地曾到访并落过 roomCache 的据点也要同步划走这件随身物，否则回头进城恢复缓存 NPC 后仍能买/偷/掉（Devin Review #989）
  const cachedEntries = Object.entries(state.roomCache || {});
  const inCache = cachedEntries.some(([, c]) => Array.isArray(c?.npcs) && c.npcs.some(hasItem));
  const roomCache = inCache
    ? (prev) => Object.fromEntries(
      Object.entries(prev || {}).map(([d, c]) => (
        Array.isArray(c?.npcs) && c.npcs.some(hasItem) ? [d, { ...c, npcs: stripItem(c.npcs) }] : [d, c]
      )),
    )
    : null;
  return { npcState, ...(room ? { room } : {}), ...(roomCache ? { roomCache } : {}) };
}

export function acceptCommission(state, ref, { district } = {}) {
  const board = commissionBoard(commissionBoardArgs(state, district || ref?.boardDistrict || state.room?.name));
  const c = board.find((x) => x.id === ref?.id);
  if (!c) return noOpResult();
  if ((state.flags || []).includes(`quest_done_${c.id}`) || state.questProgress?.[c.id]?.active) return noOpResult();
  if (activeCommissions(state.questProgress).length >= MAX_ACTIVE_COMMISSIONS) return noOpResult();
  // 说书人现写的卡片文字（界面传来的只信文字，人地物与报酬品阶一律按重算的为准），过闸后锁进快照
  const t = sanitizeCommissionText(ref?.text || {});
  const named = c.reward?.item && c.reward.heirloom && t.rewardName ? { ...c.reward.item, name: t.rewardName, desc: t.rewardDesc } : c.reward?.item;
  const { facts: _facts, cue: _cue, ...core } = c;
  const written = { ...core, title: t.title || factTitle(c), ...(t.reason ? { reason: t.reason } : {}), reward: { ...c.reward, item: named } };
  const { reward, tags } = commissionBoosts(written, state.char?.special);
  // 报酬锁成实物：具名货的攻防倍率、七维与词条一样不丢，气运抬档按新品阶重算
  const item = named ? rewardItemInstance(named, reward.item?.quality, { heirloom: Boolean(c.reward?.heirloom) }) : null;
  const escrow = item && c.reward?.item?.carryId ? escrowGift(state, c.giver, item) : {};
  const dishes = state.varTree?.世界?.灶艺?.dishes || [];
  const cookMark = c.kind === "cook" ? dishes.reduce((m, d) => Math.max(m, Number(d?.seq) || 0), 0) : undefined;
  const deliverProp = c.kind === "deliver" && c.deliverItem?.name
    ? { id: `comm_letter_${c.id}`, name: c.deliverItem.name, category: "misc", quality: "白", questProp: true, commissionId: c.id, equipped: false }
    : null;
  const invNext = deliverProp ? [...(state.inv || []), deliverProp] : null;
  return {
    changes: {
      questProgress: {
        ...(state.questProgress || {}),
        [c.id]: {
          active: true,
          count: 0,
          ...(cookMark !== undefined ? { cookMark } : {}),
          snapshot: { ...written, reward: { ...reward, item }, boosts: tags, radiant: true },
        },
      },
      ...(invNext ? { inv: invNext } : {}),
      ...escrow,
    },
    settle: `接下${c.giver}的委托「${written.title}」`,
  };
}

const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
/**
 * 取物单交差用哪一件：同名、没穿戴、品阶不低于单子要的；有几件时取品阶最低的那件，
 * 玩家自己攒下的更好的一件不会被顺手交掉（Devin Review #989）。readiness 与交差共用这一个判定。
 */
export function commissionItemIndex(inv = [], want = {}) {
  const need = want?.quality ? QUALITY_ORDER.indexOf(want.quality) : -1;
  let best = -1;
  let bestQ = Infinity;
  (inv || []).forEach((it, i) => {
    const obj = it && typeof it === "object";
    if ((obj ? it.name : it) !== want?.name || (obj && it.equipped)) return;
    const q = obj && it.quality ? QUALITY_ORDER.indexOf(it.quality) : need;
    if (q < need || q >= bestQ) return;
    best = i;
    bestQ = q;
  });
  return best;
}

/** 造器单交差用哪一件：同品类、未穿戴、品阶不低于要求；多件时取品阶最低的那件 */
export function commissionCraftItemIndex(inv = [], craftReq = {}) {
  if (!craftReq?.category) return -1;
  const need = craftReq.minQuality ? QUALITY_ORDER.indexOf(craftReq.minQuality) : 0;
  let best = -1;
  let bestQ = Infinity;
  (inv || []).forEach((it, i) => {
    if (!it || typeof it !== "object" || it.equipped || it.category !== craftReq.category) return;
    const q = it.quality ? QUALITY_ORDER.indexOf(it.quality) : -1;
    if (q < need || q >= bestQ) return;
    best = i;
    bestQ = q;
  });
  return best;
}

/** 捎信/收账在场闸（复用 isNpcVisibleInInnerRoom 同口径）：目标存活且此刻在玩家当前房间可见 */
function isCommissionTargetVisible(state, targetName) {
  if (!targetName) return false;
  if (slainNames(state?.varTree).has(targetName)) return false;
  const roomNpcs = state?.room?.npcs;
  if (!Array.isArray(roomNpcs)) return false;
  return roomNpcs.some((n) => n?.name === targetName && isNpcVisibleInInnerRoom(state.room?.name, state.innerRoomName, n));
}

/** 捎信委托办事：玩家身在收信人面前且包里带着信件时交信，置 count = 1 */
export function completeCommissionDeliver(state, ref) {
  const id = typeof ref === "string" ? ref : ref?.id;
  const progress = state?.questProgress?.[id];
  const s = progress?.snapshot;
  if (!progress?.active || !s?.radiant || s.kind !== "deliver" || (progress.count || 0) >= 1) return noOpResult();
  if (!isCommissionTargetVisible(state, s.target?.name)) return { logs: [{ t: "sys", text: `  ${s.target?.name || "收信人"}此刻不在此处。` }] };
  const inv = [...(state.inv || [])];
  // 先认带这张委托编号的那封；没有才退回同名、且不属于别的委托的老信（Devin Review，PR 996）
  const byId = inv.findIndex((it) => it && typeof it === "object" && it.commissionId === id);
  const idx = byId >= 0 ? byId : inv.findIndex((it) => it && typeof it === "object" && !it.commissionId && s.deliverItem?.name && it.name === s.deliverItem.name);
  if (idx === -1) return { logs: [{ t: "sys", text: "  包里没有要捎的信件。" }] };
  const nextInv = [...inv.slice(0, idx), ...inv.slice(idx + 1)];
  return {
    changes: {
      inv: nextInv,
      questProgress: { ...(state.questProgress || {}), [id]: { ...progress, count: 1 } },
    },
    settle: `把${s.giver}托带的信交给${s.target.name}，可回告示栏交差`,
  };
}

/** 收账委托办事（当面催讨/说服路径；切磋/决斗赢下也会在 settleDuel 置 count = 1） */
export function completeCommissionDebt(state, ref) {
  const id = typeof ref === "string" ? ref : ref?.id;
  const progress = state?.questProgress?.[id];
  const s = progress?.snapshot;
  if (!progress?.active || !s?.radiant || s.kind !== "collect_debt" || (progress.count || 0) >= 1) return noOpResult();
  if (!isCommissionTargetVisible(state, s.target?.name)) return { logs: [{ t: "sys", text: `  ${s.target?.name || "欠债人"}此刻不在此处。` }] };
  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [id]: { ...progress, count: 1 } },
    },
    settle: `向${s.target.name}追回${s.debtAmount || 30}两欠账，可回告示栏交差`,
  };
}

/** 这件委托此刻能不能交差：支持惩戒/切磋/取物/捎信/做饭/收账/带打/造器全类 */
export function commissionReady(progress, inv = [], state = null) {
  const s = progress?.snapshot;
  if (!progress?.active || !s?.radiant) return false;
  if (["punish", "spar", "brawl", "deliver", "collect_debt"].includes(s.kind)) return (progress.count || 0) >= 1;
  if (s.kind === "fetch") return commissionItemIndex(inv, s.item) >= 0;
  if (s.kind === "cook") {
    if ((progress.count || 0) >= 1) return true;
    return dishesMeetCookReq(state?.varTree?.世界?.灶艺?.dishes, s.cookReq, progress.cookMark ?? 0);
  }
  if (s.kind === "craft") {
    if ((progress.count || 0) >= 1) return true;
    return commissionCraftItemIndex(inv, s.craftReq) >= 0;
  }
  return false;
}

export function claimCommission(state, ref) {
  const progress = state.questProgress?.[ref?.id];
  const s = progress?.snapshot;
  if (!commissionReady(progress, state.inv || [], state)) return noOpResult();
  let inv = [...(state.inv || [])];
  if (s.kind === "fetch") {
    const at = commissionItemIndex(inv, s.item);
    inv = [...inv.slice(0, at), ...inv.slice(at + 1)];
  } else if (s.kind === "craft" && (progress.count || 0) < 1) {
    const at = commissionCraftItemIndex(inv, s.craftReq);
    if (at >= 0) inv = [...inv.slice(0, at), ...inv.slice(at + 1)];
  }
  const money = Number(s.reward?.money) || 0;
  if (!Number.isFinite(money) || money < 0) return invalidAmountResult();
  // 接单时押下的就是这件原物（具名数值、词条都在）；老快照只有名字品阶的，按名字现造。来历没写就只记事实
  const raw = s.reward?.item;
  const gift = raw
    ? (raw.id ? { ...raw, id: resolveBuyInId(raw, inv), equipped: false, desc: raw.desc || `${s.giver}的委托报酬` }
      : rewardItemInstance({ ...raw, desc: raw.desc || `${s.giver}的委托报酬` }, raw.quality, { heirloom: Boolean(s.reward?.heirloom) }))
    : null;
  return {
    changes: {
      questProgress: { ...(state.questProgress || {}), [ref.id]: { active: false } },
      flags: [...(state.flags || []), `quest_done_${ref.id}`],
      char: { ...state.char, money: (state.char?.money || 0) + money },
      inv: gift ? [...inv, gift] : inv,
    },
    settle: `回来交差${s.giver}的委托「${s.title}」，得赏钱${money}两${gift ? `，另得${s.reward?.heirloom ? `${s.giver}箱底的` : ""}「${gift.name}」` : ""}`,
  };
}
