import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore } from "../../store/gameStore.js";
import { applyResult } from "../../features/run.js";
import { forceAdvanceQuest as forceAdvanceQuestFeature, playLocalQuestStage } from "../../features/quest/logic.js";
import { buildQuestFoe } from "../../features/quest/combatChoice.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { getCurrentStage, isQuestChoiceOpen } from "../../domain/rules/quests/questEngine.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { questAdvanceBlocker, questNotYetReason } from "../../domain/rules/quests/legworkGate.js";
import { nextStageHintLine } from "../../domain/rules/quests/stageBrief.js";
import { narrateBeat } from "./narrativeBeat.js";
import { choiceDisplayLabel } from "../../domain/rules/quests/immersionText.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";

export function settlePersuasion({ setActivePersuasion, setPersuasionProgress, setChar, forceAdvanceQuest, addLog }, { questId, flag }, result) {
  return applyResult(null, () => {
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
  return applyResult(null, () => resolveQuestChoice(ctx, entry, choice), { feature: "quest.choose" });
}

export async function resolveQuestChoice({
  act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc,
  setActivePersuasion, captureUndo, forceAdvanceQuest,
  
}, entry, pickedChoice) {
  const { quest, stage } = entry;
  let choice = pickedChoice;
  if (quest.localOnly) {
    const state = gameStore.getState();
    choice = getLocalQuestStage(quest, state)?.choices?.find((entry) => entry.flag === pickedChoice.flag);
    if (!choice || !isQuestChoiceOpen(choice, state)) return;
    if (choice.resolve !== "combat") return narrateLocalStage({ act, addLog, captureUndo }, quest, choice);
  }
  captureUndo();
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
    addLog([{ t: "cmd", text: `> ❢ ${quest.title}：${choiceDisplayLabel(choice)}` }]);
    await narratePreBattle({ act, addLog }, quest, stage, choice);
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
    addLog([{ t: "cmd", text: `> ❢ ${quest.title}：${choiceDisplayLabel(choice)}` }]);
    setActivePersuasion({ persuade: choice.persuade, questId: quest.id, flag: choice.flag });
    return;
  }

  const choiceActResult = await act(`❢ ${quest.title}：${choiceDisplayLabel(choice)}`, [], { forcedEvent: `${stage.description}${choice.narration ? `（情节要点：${choice.narration}）` : ""}（玩家的选择：${choiceDisplayLabel(choice)}）`, forcedEventNpc: choice.deliverTo || quest.giver, keepUndo: true });
  if (!choiceActResult?.ok || choiceActResult.narrated === false) {
    addLog([{ t: "sys", text: `  天机暂阻——「${quest.title}」这一步没有推进，等天时好转再试。` }]);
    return;
  }
  // 若本轮 act 内的判官/规则已写入该 flag 并推进了这一步，不再重复报错「还没到时候」。
  if ((gameStore.getState().flags || []).includes(choice.flag)) return;
  const choiceAdvanced = forceAdvanceQuest(quest, choice.flag, { skipCaptureUndo: true });
  if (!choiceAdvanced) {
    const latest = gameStore.getState();
    const curStage = latest.questProgress?.[quest.id] ? getCurrentStage(quest, latest.questProgress[quest.id]) : stage;
    addLog([{ t: "sys", text: questNotYetReason(latest, quest, curStage || stage, choice.flag) }]);
    return;
  }
  const nextHint = nextStageHintLine(quest, gameStore.getState().questProgress?.[quest.id]);
  addLog([
    { t: "quest", text: `  ❖ 任务推进 「${quest.title}」——你选择：${choiceDisplayLabel(choice)}` },
    ...(nextHint ? [nextHint] : [{ t: "sys", text: `  〔详情可查任务面板〕` }]),
  ]);
}

// 任务战斗抉择的开战前过场：拉起切磋界面之前先写一段紧凑过场——主角挺身亮明立场、盟友又惊又喜、
// 对手恼羞成怒扑上，画面定格在一触即发；不写战斗过程与胜负，也不推进任务旗标。
// 走结算轮叙事（settle：跳过判官，不落旗标），提示词优先读 choice.preBattle；没配 AI 或写失败时
// 只落一行简短过场，绝不卡住开打。
export function preBattlePrompt(quest, stage, choice) {
  if (typeof choice?.preBattle === "string" && choice.preBattle.trim()) return choice.preBattle.trim();
  const foe = choice?.combatNpc?.name || "对手";
  const ally = choice?.allyName || stage?.giver || quest?.giver || "";
  return [
    `开战前的过场：${stage?.description || ""}`,
    `玩家的选择：${choiceDisplayLabel(choice)}。`,
    `写一段紧凑的开战前过场：你挺身而出、亮明立场（比如喊一声「我来助你」）${ally ? `，${ally}又惊又喜` : ""}，${foe}恼羞成怒扑了上来，画面定格在一触即发的那一刻。`,
    "只写到开打之前：不写任何招式交锋与胜负结果，不替任务下结论。",
  ].join("");
}

export function preBattleFallback(choice) {
  const foe = choice?.combatNpc?.name || "对手";
  return { t: "desc", text: `  你一步跨上前去，亮明了立场。${foe}脸色一沉，转身朝你扑来，一场恶斗一触即发。` };
}

export async function narratePreBattle({ act, addLog }, quest, stage, choice) {
  let r = null;
  if (hasApiKey()) {
    try {
      r = await act(`❢ ${quest.title}：${choiceDisplayLabel(choice)}`, [], {
        settle: true, keepUndo: true, silentCmd: true,
        forcedEvent: preBattlePrompt(quest, stage, choice),
        forcedEventNpc: choice.combatNpc?.name || quest.giver,
      });
    } catch { r = null; }
  }
  if (!r?.ok || r.narrated === false) addLog([preBattleFallback(choice)]);
}

// 本地任务同守「叙事先行」：系统先裁决能否推进，预制 narration/description
// 只作提示词交 AI 写正文；AI 没写成就不推进不发奖，写成后按最新状态重裁再落账。
// 编排走公共通道 narrativeBeat.narrateBeat——与地宫/节日/风月同一套，不另起炉灶。
export async function narrateLocalStage({ act, addLog, captureUndo }, quest, choice) {
  const stage = getLocalQuestStage(quest, gameStore.getState());
  const delivery = stage?.deliver;
  return narrateBeat({
    addLog,
    captureUndo,
    adjudicate: () => playLocalQuestStage(gameStore.getState(), quest, choice?.label),
    narrate: (pre) => act(`❢ ${quest.title}${choice ? `：${choiceDisplayLabel(choice)}` : ""}`, [], {
      forcedEvent: choice ? `${pre.narrationPrompt}（玩家的选择：${choiceDisplayLabel(choice)}）` : pre.narrationPrompt,
      forcedEventNpc: (choice?.deliverTo || delivery?.to) || quest.giver,
      keepUndo: true,
      deliveredItems: delivery ? [delivery.item] : undefined,
    }),
    failText: `  天机暂阻——「${quest.title}」这一步没有推进，东西还在身上，等天时好转再试。`,
    notYetText: questNotYetReason(gameStore.getState(), quest, stage, choice?.flag),
  });
}

// triggerQuestFromPanel 的主体（模块级，可直测）：叙事未落地不推进不发奖。
export async function execQuestTrigger({ act, apiCfg, addLog, captureUndo, forceAdvanceQuest }, entry) {
    const { quest, stage, isNewlyGiven } = entry;
    if (quest.localOnly) return narrateLocalStage({ act, addLog, captureUndo }, quest, null);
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
    captureUndo();
    const actResult = await act(
      `❢ ${quest.title}`,
      [],
      {
        // forcedEvent 必须带上 stage.description——交付戏的主体（巴桑讲税赋
        // 旧事）就在阶段描写里，只写"亲手交给"会把故事主体弄丢。
        forcedEvent: atRecipient
          ? `${stage.description}（玩家亲手把「${delivery.item}」交给${delivery.to}）`
          : stage.description,
        forcedEventNpc: atRecipient ? delivery.to : quest.giver,
        keepUndo: true,
        // 交付件本轮已由 forceAdvanceQuest 结算——叙事回执的 items_rm 不得
        // 再扣一次（重复扣件、或把剧情还回的 keep 件误删）。
        deliveredItems: delivery ? [delivery.item] : undefined,
      },
    );
    if (!actResult?.ok || actResult.narrated === false) {
      addLog([{ t: "sys", text: `  天机暂阻——「${quest.title}」这一步没有推进，东西还在身上，等天时好转再试。` }]);
      return;
    }
    // 若本轮 act 内判官已经 ADVANCE_QUEST 落旗并由 questFlagRule 推进了本步，直接视为已推进，
    // 不再重复调用 forceAdvanceQuest 失败后误报「这一步还没到时候」。
    if (targetFlag && (gameStore.getState().flags || []).includes(targetFlag)) return;
    const advanced = forceAdvanceQuest(quest, targetFlag, { skipCaptureUndo: true });
    if (!advanced) {
      const latest = gameStore.getState();
      const curStage = latest.questProgress?.[quest.id] ? getCurrentStage(quest, latest.questProgress[quest.id]) : stage;
      addLog([{ t: "sys", text: questNotYetReason(latest, quest, curStage || stage, targetFlag) }]);
      return;
    }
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

  const triggerQuestFromPanel = useCallback((entry) => applyResult(featureCtx(), () => execQuestTrigger({ act, apiCfg, addLog, captureUndo, forceAdvanceQuest }, entry), { feature: "quest.trigger" }), [act, apiCfg, forceAdvanceQuest, addLog, captureUndo]);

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
  }, active, result), [setActivePersuasion, setPersuasionProgress, setChar, forceAdvanceQuest, addLog]);

  return { forceAdvanceQuest, triggerQuestFromPanel, triggerQuestChoice, savePersuasionProgress, finishPersuasion };
}
