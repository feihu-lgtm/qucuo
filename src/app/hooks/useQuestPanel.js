import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { applyResult } from "../../features/run.js";
import { activeCrimeById, borrowMarkResult } from "../../domain/rules/livingWorld/streetCrime.js";
import { forceAdvanceQuest as forceAdvanceQuestFeature, playLocalQuestStage } from "../../features/quest/logic.js";
import { buildQuestFoe } from "../../features/quest/combatChoice.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { getCurrentStage, isQuestChoiceOpen, isQuestGateOpen } from "../../domain/rules/quests/questEngine.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { isAtQuestPlace } from "../../domain/rules/quests/questPlace.js";
import { questAdvanceBlocker, questNotYetReason } from "../../domain/rules/quests/legworkGate.js";
import { nextStageHintLine } from "../../domain/rules/quests/stageBrief.js";
import { narrateBeat, UNDO_CLEARED_TEXT } from "./narrativeBeat.js";
import { choiceDisplayLabel } from "../../domain/rules/quests/immersionText.js";
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";
import { currentTurnContext } from "./useUndo.js";
import { tidyProse } from "../../domain/rules/log/tidyProse.js";
import { questChoiceBridge, questSceneBridge } from "../../domain/rules/quests/sceneBridge.js";
import { shelveMessages, shelveQuestChanges } from "../../domain/rules/quests/questShelve.js";
import { playOpeningOnce } from "./useQuestSceneOpening.js";

function recordPersuasionTranscript({ addLog, setConvo }, active, result) {
  const turns = Array.isArray(result?.turns) ? result.turns.filter((t) => t && t.text) : [];
  if (!turns.length) return;
  const npcName = active?.persuade?.who || active?.helper || "对方";
  const logLines = turns.map((t) => (
    t.who === "player"
      ? { t: "cmd", text: `> [说服·${npcName}] ${t.text}` }
      : { t: "narrator", text: `  ${npcName}：「${t.text}」` }
  ));
  addLog?.(logLines);
  const transcript = turns
    .map((t) => `${t.who === "player" ? "你" : npcName}：${t.text}`)
    .join("\n");
  const updateConvo = setConvo || featureCtx()?.gameActions?.setConvo;
  updateConvo?.((prev) => [
    ...(Array.isArray(prev) ? prev : []),
    { role: "assistant", kind: "persuasion", npcName, outcome: result?.outcome || "leave", content: `[说服·${npcName}]\n${transcript}` },
  ]);
}

function panelStageReady(state, quest, stage, flag) {
  const progress = state.questProgress?.[quest.id];
  if (progress && progress.status !== "active") return false;
  if ((progress ? getCurrentStage(quest, progress) : quest.stages?.[0]) !== stage) return false;
  if (!flag || (state.flags || []).includes(flag)) return false;
  if (!isQuestGateOpen(quest, state.questProgress, state.flags, state.varTree, state.time, state.char)) return false;
  const { district, inner } = stage.requireLocation || {};
  if ((district && state.room?.name !== district) || (inner && state.innerRoomName !== inner)) return false;
  const choice = stage.choices?.find((entry) => entry.flag === flag);
  if (choice && !isQuestChoiceOpen(choice, state)) return false;
  if (questAdvanceBlocker(state, quest, stage, flag)) return false;
  if (!stage.requireLocation && !stage.deliver) {
    const { room, innerRoomName } = state;
    if (quest.giver && !room?.npcs?.some((npc) => npc.name === quest.giver
      && isNpcVisibleInInnerRoom(room.name, innerRoomName, npc))) return false;
    if (!quest.giver && stage.at && !isAtQuestPlace(stage.at, room?.name, innerRoomName)) return false;
  }
  return true;
}

const pendingPanelQuests = new Map();

async function withPendingPanelQuest(questId, run) {
  const epoch = getGameEpoch();
  if (pendingPanelQuests.get(questId) === epoch) return;
  pendingPanelQuests.set(questId, epoch);
  try {
    return await run();
  } finally {
    if (pendingPanelQuests.get(questId) === epoch) pendingPanelQuests.delete(questId);
  }
}

// 面板已挑好阶段和分支。标题只供显示，旗、交付件和奖励仍由任务规则落账。
async function narratePanelStage({ act, addLog, captureUndo, forceAdvanceQuest, isCancelled },
  { quest, stage, flag, choice, forcedEvent, recipient }) {
  const state = gameStore.getState();
  const notYet = (current) => addLog([{ t: "sys", text: questNotYetReason(current, quest, stage, flag) }]);
  if (!panelStageReady(state, quest, stage, flag)) { notYet(state); return false; }
  const undo = (captureUndo.deferred || captureUndo)();
  let advanced = false;
  try {
    const result = await act(`❢ ${quest.title}${choice ? `：${choiceDisplayLabel(choice)}` : ""}`, [], {
      questPanelStage: {
        questId: quest.id, stageId: stage.id, flag,
        isCurrent: () => !isCancelled() && panelStageReady(gameStore.getState(), quest, stage, flag),
      },
      forcedEvent,
      forcedEventNpc: recipient,
      forceAction: true,
      keepUndo: true,
      deliveredItems: stage.deliver ? [stage.deliver.item] : undefined,
    });
    if (isCancelled() || result?.stale) return false;
    if (!result?.ok || result.narrated === false) {
      addLog([{ t: "sys", text: `  天机暂阻——「${quest.title}」这一步没有推进，等天时好转再试。` }]);
      return false;
    }
    const current = gameStore.getState();
    if ((current.flags || []).includes(flag)) return false;
    if (!panelStageReady(current, quest, stage, flag) || !forceAdvanceQuest(quest, flag, { skipCaptureUndo: true })) {
      notYet(current);
      return false;
    }
    advanced = true;
    if (undo?.install?.({ isolate: true }) === "cleared") addLog([{ t: "sys", text: UNDO_CLEARED_TEXT }]);
    return true;
  } finally {
    if (!advanced) undo?.discard?.();
    undo?.release?.();
  }
}

export function settlePersuasion({ setActivePersuasion, setPersuasionProgress, setChar, setConvo, forceAdvanceQuest, addLog, getActivePersuasion }, active, result) {
  return applyResult(null, () => {
    const currentActive = getActivePersuasion ? getActivePersuasion() : undefined;
    if (currentActive !== undefined && currentActive !== active) return;
    recordPersuasionTranscript({ addLog, setConvo }, active, result);
    const { questId, flag } = active || {};
    // 借刀·当面说服：说动则记「已说动」，说不动则记「不肯」；不推进任务、不耗时辰
    if (active?.kind === "borrowBlade") {
      const crime = activeCrimeById(gameStore.getState(), active.crimeId);
      if (crime && crime.borrow?.[active.helper] !== "failed") return;
      setActivePersuasion(null);
      setPersuasionProgress(progress => {
        const rest = { ...progress };
        delete rest[`${questId}|${flag}`];
        return rest;
      });
      if (!crime) { addLog([{ t: "sys", text: "  那桩事已经了结了。" }]); return; }
      if (result.outcome === "success" && result.via === "bribe" && result.cost) setChar(c => ({ ...c, money: (c.money || 0) - result.cost }));
      applyResult(featureCtx(), borrowMarkResult(crime, active.helper, result.outcome === "success" ? "won" : "refused"), { feature: "crime.borrowTalk" });
      return;
    }
    setActivePersuasion(null);
    setPersuasionProgress(progress => {
      const rest = { ...progress };
      delete rest[`${questId}|${flag}`];
      return rest;
    });
    if (result.outcome !== "success") {
      addLog([{ t: "sys", text: "  没谈成——这条路暂时没走通，可换个法子再试。" }]);
      return;
    }
    if (result.via === "bribe" && result.cost) {
      setChar(c => ({ ...c, money: (c.money || 0) - result.cost }));
    }
    const quest = QUCUO_QUESTS.find(x => x.id === questId);
    if (quest) {
      forceAdvanceQuest(quest, flag);
      const viaText = result.via === "bribe" ? "使了银子" : result.via === "identity" ? "亮了身份" : "把话说到了点子上";
      const nextHint = nextStageHintLine(quest, gameStore.getState().questProgress?.[quest.id]);
      addLog([
        { t: "affection", text: `  ✓ 你${viaText}，「${quest.title}」推进。` },
        ...(nextHint ? [nextHint] : []),
      ]);
    }
  }, { feature: "quest.persuasionFinish" });
}

export function runQuestChoice(ctx, entry, choice) {
  return applyResult(null, () => withPendingPanelQuest(entry.quest.id, () => resolveQuestChoice(ctx, entry, choice)), { feature: "quest.choose" });
}

export async function resolveQuestChoice({
  act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc,
  setActivePersuasion, captureUndo, forceAdvanceQuest,
  
  ask, canAsk, isCancelled: isCancelledDep,
}, entry, pickedChoice) {
  // 同步段捕获：本任务的轨迹（停止时调度器打 cancelled）与存档代际（切档即作废）
  const trace = currentTurnContext();
  const epoch = getGameEpoch();
  const isCancelled = isCancelledDep || (() => !!trace?.cancelled || isGameEpochStale(epoch));
  const { quest, stage } = entry;
  // 暂且放下：不推进、不关线，记一笔搁置，人留在原处等玩家回来（questShelve.js）
  if (pickedChoice?.shelve) return shelveQuestChoice({ addLog, captureUndo, ask, canAsk, isCancelled }, quest, stage, pickedChoice);
  let choice = pickedChoice;
  if (quest.localOnly) {
    const state = gameStore.getState();
    choice = getLocalQuestStage(quest, state)?.choices?.find((entry) => entry.flag === pickedChoice.flag);
    if (!choice || !isQuestChoiceOpen(choice, state)) return;
    if (choice.resolve !== "combat") return narrateLocalStage({ act, addLog, captureUndo }, quest, choice, stage);
  }
  // 复命闸在所有分支（combat/persuade/script/auto）之前——带 collect/deliver 的
  // choices 段，物没到手或人不在跟前，任何分支按钮都不该生效。
  const earlyState = gameStore.getState();
  const earlyBlocker = questAdvanceBlocker(earlyState, quest, stage, choice.flag);
  if (earlyBlocker) {
    addLog([{ t: "sys", text: earlyBlocker.text }]);
    return;
  }
  // 战斗分支在剧本模式下也真打，不交给叙事代判输赢。
  if (!quest.localOnly && apiCfg.questTriggerMode === "script" && !(choice.resolve === "combat" && choice.combatNpc)) {
    act(`（关于「${quest.title}」）我选择：${choiceDisplayLabel(choice)}`);
    return;
  }
  const resolve = choice.resolve || "auto";

  if (resolve === "combat" && choice.combatNpc) {
    captureUndo();
    addLog([{ t: "cmd", text: `> ❢ ${quest.title}：${choiceDisplayLabel(choice)}` }]);
    const scene = await narratePreBattle({ addLog, ask, canAsk, isCancelled }, quest, stage, choice);
    if (scene === "cancelled") return; // 停止或切档：不写兜底、不挂分支、不开打
    // aftermath：打赢后叙事段要写的收尾（怎么作结、怎么回归），见 useDuel.duelFinishHandler
    setPendingQuestBranch({
      questId: quest.id,
      flag: choice.flag,
      mode: "combat",
      title: quest.title,
      aftermath: choice.aftermath,
      ...(choice.loseFlag ? { loseFlag: choice.loseFlag } : {}),
      ...(choice.noLosePenalty ? { noLosePenalty: true } : {}),
      ...(choice.loseAftermath ? { loseAftermath: choice.loseAftermath } : {}),
    });
    setDuelingNpc(buildQuestFoe(choice));
    return;
  }

  if (resolve === "talk" && choice.persuade) {
    captureUndo();
    addLog([{ t: "cmd", text: `> ❢ ${quest.title}：${choiceDisplayLabel(choice)}` }]);
    setActivePersuasion({ persuade: choice.persuade, questId: quest.id, flag: choice.flag });
    return;
  }

  const choiceAdvanced = await narratePanelStage({ act, addLog, captureUndo, forceAdvanceQuest, isCancelled }, {
    quest, stage, flag: choice.flag, choice,
    forcedEvent: `${questChoiceBridge(quest, gameStore.getState(), stage)}${stage.description}${choice.narration ? `（情节要点：${choice.narration}）` : ""}（玩家的选择：${choiceDisplayLabel(choice)}）`,
    recipient: choice.deliverTo || stage.deliver?.to || quest.giver,
  });
  if (isCancelled() || !choiceAdvanced) return;
  const nextHint = nextStageHintLine(quest, gameStore.getState().questProgress?.[quest.id]);
  addLog([
    { t: "quest", text: `  ❖ 任务推进 「${quest.title}」——你选择：${choiceDisplayLabel(choice)}` },
    ...(nextHint ? [nextHint] : [{ t: "sys", text: `  〔详情可查任务面板〕` }]),
  ]);
}

// 暂且放下的落地：先写一小段（玩家这句话与在场的人的反应，写到转身要走为止），再记搁置。
// 没配 AI 只记搁置与事实行，不拿预制文字顶替；等 AI 时停止或切档就什么都不记。
export async function shelveQuestChoice({ addLog, captureUndo, ask = askStoryteller, canAsk = hasApiKey, isCancelled = () => false }, quest, stage, choice) {
  captureUndo?.();
  addLog([{ t: "cmd", text: `> ❢ ${quest.title}：${choiceDisplayLabel(choice)}` }]);
  if (canAsk()) {
    const { sys, user } = shelveMessages(quest, stage, choice, questChoiceBridge(quest, gameStore.getState(), stage));
    let text = null;
    try { text = await ask(sys, user, { callLabel: "暂且放下", maxTokens: 700, warmth: 0.2 }); } catch { text = null; }
    if (isCancelled()) return false;
    const prose = typeof text === "string" ? text.trim() : "";
    if (prose) addLog([{ t: "desc", text: `  ${tidyProse(prose)}` }]);
  }
  if (isCancelled()) return false;
  applyResult(featureCtx(), {
    changes: shelveQuestChanges(quest, stage, choice, gameStore.getState().time),
    logs: [{ t: "quest", text: `  ❖ 「${quest.title}」暂且放下，人还在，日后可再来。` }],
  }, { feature: "quest.shelve" });
  return true;
}

// 任务战斗抉择的开战前过场：拉起切磋界面之前先写一段紧凑过场——主角挺身亮明立场、盟友又惊又喜、
// 对手恼羞成怒扑上，画面定格在一触即发；不写交手过程与胜负，也不推进任务旗标。
// 走独立的纯叙事调用（askStoryteller：显式 sys + user，不过判官、不走 commitRound、不推进回合时钟），
// 过场指令与「写到一触即发即止」的约束都在实际发出的消息里。
// 请求期间玩家点了停止（调度器给本任务轨迹打 cancelled）或切了存档（game epoch 变）：安静返回，
// 不写兜底也不开打；只有没配 AI、网络失败这类真失败才落一行简短过场并开打。
export function preBattlePrompt(quest, stage, choice) {
  if (typeof choice?.preBattle === "string" && choice.preBattle.trim()) return choice.preBattle.trim();
  const foe = choice?.combatNpc?.name || "对手";
  const ally = choice?.allyName || stage?.giver || quest?.giver || "";
  return [
    `你挺身而出、亮明立场（比如喊一声「我来助你」）${ally ? `，${ally}又惊又喜` : ""}，${foe}恼羞成怒扑了上来，`,
    "画面定格在一触即发的那一刻。",
  ].join("");
}

export const PRE_BATTLE_RULES = "只写到冲突一触即发即止：不写任何招式交锋、伤势与胜负结果，不替任务下结论。";

export function preBattleMessages(quest, stage, choice, bridge = "") {
  const sys = [
    "你是曲措乡的说书人，替一场即将开打的冲突写开战前的过场。",
    `一段，一百二十字以内，白话古文的说书人口吻，玩家一律写「你」，其余人名照抄，句子完整、每个动作都有主语，不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话，禁无引号逗号转述（须写「喝道「……」」，禁写「喝道，……」）。${PRE_BATTLE_RULES}`,
    "只输出这段正文，不要任何前后缀。",
  ].join("\n");
  const user = [
    `事由：${quest?.title || "江湖事"}。${stage?.description || ""}`,
    bridge,
    `玩家的选择：${choiceDisplayLabel(choice)}。`,
    `对手：${choice?.combatNpc?.name || "对手"}。`,
    `过场要写：${preBattlePrompt(quest, stage, choice)}`,
    `约束：${PRE_BATTLE_RULES}`,
  ].filter(Boolean).join("\n");
  return { sys, user };
}

export function preBattleFallback(choice) {
  const foe = choice?.combatNpc?.name || "对手";
  return { t: "desc", text: `  你一步跨上前去，亮明了立场。${foe}脸色一沉，转身朝你扑来，一场恶斗一触即发。` };
}

// 返回 "narrated" | "fallback" | "cancelled"；"cancelled" 时调用方不得开打
export async function narratePreBattle({ addLog, ask = askStoryteller, canAsk = hasApiKey, isCancelled = () => false }, quest, stage, choice) {
  if (canAsk()) {
    const { sys, user } = preBattleMessages(quest, stage, choice, questChoiceBridge(quest, gameStore.getState(), stage));
    let text = null;
    try { text = await ask(sys, user, { callLabel: "战前过场", maxTokens: 600, warmth: 0.2 }); } catch { text = null; }
    if (isCancelled()) return "cancelled";
    const prose = typeof text === "string" ? text.trim() : "";
    if (prose) {
      addLog([{ t: "desc", text: `  ${tidyProse(prose)}` }]);
      return "narrated";
    }
  }
  if (isCancelled()) return "cancelled";
  addLog([preBattleFallback(choice)]);
  return "fallback";
}

// 本地任务同守「叙事先行」：系统先裁决能否推进，预制 narration/description
// 只作提示词交 AI 写正文；AI 没写成就不推进不发奖，写成后按最新状态重裁再落账。
// 编排走公共通道 narrativeBeat.narrateBeat——与地宫/节日/风月同一套，不另起炉灶。
export async function narrateLocalStage({ act, addLog, captureUndo }, quest, choice, expectedStage) {
  const epoch = getGameEpoch();
  const trace = currentTurnContext();
  const isCancelled = () => !!trace?.cancelled || isGameEpochStale(epoch);
  const stage = getLocalQuestStage(quest, gameStore.getState());
  if (stage && expectedStage && stage !== expectedStage) return;
  const delivery = stage?.deliver;
  return narrateBeat({
    addLog,
    captureUndo,
    adjudicate: () => {
      const current = gameStore.getState();
      if (getLocalQuestStage(quest, current) !== stage) return { changes: {} };
      return playLocalQuestStage(current, quest, choice?.label);
    },
    narrate: async (pre) => {
      const result = await act(`❢ ${quest.title}${choice ? `：${choiceDisplayLabel(choice)}` : ""}`, [], {
        questPanelStage: {
          questId: quest.id, stageId: stage.id, flag: choice?.flag ?? stage.completionFlag,
          isCurrent: () => {
            const current = gameStore.getState();
            return !isCancelled() && getLocalQuestStage(quest, current) === stage
              && Object.keys(playLocalQuestStage(current, quest, choice?.label).changes || {}).length > 0;
          },
        },
        // 衔接：本地任务同样先接住上一幕（段间）或本幕开场（段内抉择）
        forcedEvent: `${choice ? questChoiceBridge(quest, gameStore.getState(), stage) : questSceneBridge(quest, gameStore.getState(), stage)}${choice ? `${pre.narrationPrompt}（玩家的选择：${choiceDisplayLabel(choice)}）` : pre.narrationPrompt}`,
        forcedEventNpc: (choice?.deliverTo || delivery?.to) || quest.giver,
        forceAction: true,
        keepUndo: true,
        deliveredItems: delivery ? [delivery.item] : undefined,
      });
      return isCancelled() || result?.stale ? { drop: true } : result;
    },
    failText: `  天机暂阻——「${quest.title}」这一步没有推进，东西还在身上，等天时好转再试。`,
    notYetText: questNotYetReason(gameStore.getState(), quest, stage, choice?.flag),
  });
}

// triggerQuestFromPanel 的主体（模块级，可直测）：叙事未落地不推进不发奖。
export async function execQuestTrigger({ act, apiCfg, addLog, captureUndo, forceAdvanceQuest }, entry) {
    const epoch = getGameEpoch();
    const trace = currentTurnContext();
    const isCancelled = () => !!trace?.cancelled || isGameEpochStale(epoch);
    const { quest, stage, isNewlyGiven } = entry;
    if (stage.choices?.length || quest.hintOnly) return;
    if (quest.localOnly) return narrateLocalStage({ act, addLog, captureUndo }, quest, null, stage);
    // 收件人在场而发布人不在 = 玩家站在交付点上——叙事/台词都应该写交付，
    // 不是又去问发布人（村2 在老孙饭馆点 ❢ 曾让旁白演才旦的戏）。
    const stateNow = gameStore.getState();
    const visibleHere = (name) => !!name && (stateNow.room?.npcs || []).some(
      (n) => n.name === name && isNpcVisibleInInnerRoom(stateNow.room?.name, stateNow.innerRoomName, n),
    );
    const delivery = stage.deliver;
    const hasItem = (wanted) => (stateNow.inv || []).some((entry) => {
      const n = typeof entry === "string" ? entry : entry?.name;
      return !!n && (n === wanted || n.includes(wanted) || wanted.includes(n));
    });
    // deliver 阶段空手：任何模式都只提示去备件——script 模式发出的台词会让
    // 叙事回执 flag 空推进（questFlagRule 不看背包）。
    if (delivery && !hasItem(delivery.item)) {
      addLog([{
        t: "sys",
        text: `  「${quest.title}」要把「${delivery.item}」亲手交给${delivery.to}——先去把东西备齐。`,
      }]);
      return;
    }
    const atRecipient = !!(delivery && visibleHere(delivery.to) && !visibleHere(quest.giver));
    if (apiCfg.questTriggerMode === "script") {
      const line = atRecipient
        ? `我把「${delivery.item}」交给${delivery.to}（「${quest.title}」的差事）`
        : isNewlyGiven
          ? `我想找${quest.giver}问问「${quest.title}」这件事`
          : `我继续跟${quest.giver}谈「${quest.title}」的事`;
      act(line);
      return;
    }
    // deliver/collect 闸与分支路共用一道（questAdvanceBlocker）——闸不过只提示，
    // 不落旗不写推进日志；forceAdvanceQuest 里还有一道同样的闸兜底。
    const targetFlag = Array.isArray(stage.completionFlag) ? stage.completionFlag[0] : stage.completionFlag;
    const blocker = questAdvanceBlocker(stateNow, quest, stage, targetFlag);
    if (blocker) {
      addLog([{ t: "sys", text: blocker.text }]);
      return;
    }
    // 叙事先行：AI 写成了才推进发奖——此前先置旗发奖再请 AI 写，天机暂阻时
    // 任务已推进、剧情文字永久丢失、「本轮未计入」与事实不符（用户实证 4 点 2 丢）。
    // undo 快照在叙事前捕获——act 走 keepUndo 不自捕，回滚点是点 ❢ 之前。
    const advanced = await narratePanelStage({ act, addLog, captureUndo, forceAdvanceQuest, isCancelled },
      {
        quest, stage, flag: targetFlag,
        // forcedEvent 必须带上 stage.description——交付戏的主体（巴桑讲税赋
        // 旧事）就在阶段描写里，只写"亲手交给"会把故事主体弄丢。
        // 衔接：这一段开头先接住上一段（docs/任务设计原则.md·衔接）
        forcedEvent: `${questSceneBridge(quest, stateNow, stage)}${atRecipient
          ? `${stage.description}（玩家亲手把「${delivery.item}」交给${delivery.to}）`
          : stage.description}`,
        recipient: delivery?.to || quest.giver,
      },
    );
    if (isCancelled() || !advanced) return;
    const nextHint = nextStageHintLine(quest, gameStore.getState().questProgress?.[quest.id]);
    addLog([
      { t: "quest", text: `  ❖ ${entry.isNewlyGiven ? "任务开启" : "任务推进"} 「${quest.title}」` },
      ...(nextHint ? [nextHint] : [{ t: "sys", text: `  〔详情可查任务面板〕` }]),
    ]);
}

export function useQuestPanel({
  act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc,
  setActivePersuasion, captureUndo, setPersuasionProgress, setChar,
}) {
  // 返回布尔：feature 真出了 changes 才落写入口并算「推进」——闸不过/空 changes
  // 时不写状态、调用方也不得写推进日志/act（审查实证：此前无条件写）。
  const forceAdvanceQuest = useCallback((quest, targetFlag, opts) => {
    const result = forceAdvanceQuestFeature(gameStore.getState(), quest, targetFlag);
    if (!Object.keys(result.changes || {}).length) return false;
    if (!opts?.skipCaptureUndo) captureUndo();
    applyResult(featureCtx(), result, { feature: "quest.advance" });
    return true;
  }, [captureUndo]);

  const triggerQuestFromPanel = useCallback((entry) => applyResult(featureCtx(), () =>
    withPendingPanelQuest(entry.quest.id, () => execQuestTrigger({ act, apiCfg, addLog, captureUndo, forceAdvanceQuest }, entry)),
  { feature: "quest.trigger" }), [act, apiCfg, forceAdvanceQuest, addLog, captureUndo]);

  const triggerQuestChoice = useCallback((entry, choice) => runQuestChoice({
    act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc,
    setActivePersuasion, captureUndo, forceAdvanceQuest,
  }, entry, choice), [
    act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc,
    setActivePersuasion, captureUndo, forceAdvanceQuest,
  ]);

  const savePersuasionProgress = useCallback((key, progress) => applyResult(featureCtx(), () => {
    setPersuasionProgress(m => ({ ...m, [key]: progress }));
  }, { feature: "quest.persuasionProgress" }), [setPersuasionProgress]);

  const finishPersuasion = useCallback((active, result) => settlePersuasion({
    setActivePersuasion, setPersuasionProgress, setChar, forceAdvanceQuest, addLog,
    getActivePersuasion: () => sessionUiStore.getState().activePersuasion,
  }, active, result), [setActivePersuasion, setPersuasionProgress, setChar, forceAdvanceQuest, addLog]);

  // 底栏「此间还有的事」：玩家点了才演的开场（一次进门只自动演一段）
  const playOpening = useCallback((entry) => applyResult(featureCtx(), () =>
    playOpeningOnce({ addLog }, entry.quest, entry.stage), { feature: "quest.openingClick" }), [addLog]);

  return { forceAdvanceQuest, triggerQuestFromPanel, triggerQuestChoice, savePersuasionProgress, finishPersuasion, playOpening };
}
