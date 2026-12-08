import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore } from "../../store/gameStore.js";
import { applyResult } from "../../features/run.js";
import {
  buyPigeon as buyPigeonLogic,
  collectPigeons as collectPigeonsLogic,
  pigeonDelayShichen as pigeonDelayShichenLogic,
  sendPigeonLetter as sendPigeonLetterLogic,
  claimLetterGift as claimLetterGiftLogic,
  resolveLetterAction as resolveLetterActionLogic,
  markLettersReadFrom as markLettersReadFromLogic,
} from "../../features/pigeon/logic.js";
import { sendRendezvousLetter } from "../../features/pigeon/rendezvous.js";
import { answerInvite as answerInviteLogic } from "../../domain/rules/letters/questInvite.js";

export function usePigeonHandlers({
  aiSummarizeFact, setInput, setPigeonTarget,
  setInteractMode, setActiveBuilding, captureUndo,
}) {
  const pigeonDelayShichen = useCallback(
    (npcName) => pigeonDelayShichenLogic(gameStore.getState(), npcName),
    [],
  );

  const applyPigeonResult = useCallback((result, options) => {
    applyResult(featureCtx(), result, options);
    if (result.factSummary) aiSummarizeFact(result.factSummary.id, result.factSummary.cue);
    return result;
  }, [aiSummarizeFact]);

  const sendPigeonLetter = useCallback((npcName, content, opts = {}) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = sendPigeonLetterLogic(gameStore.getState(), npcName, content, opts);
    applyPigeonResult(result);
    // 从中栏「书信」写信时有自己的写信栏，不去清主输入栏和寄信模式
    if (result.sent && !opts.fromLetters) {
      setInput("");
      setPigeonTarget(null);
      setInteractMode("action");
    }
    return result;
  }, { feature: "pigeon.sendLetter" }), [applyPigeonResult, captureUndo]);

  const buyPigeon = useCallback((qty, price) => applyResult(featureCtx(), () => {
    captureUndo();
    applyPigeonResult(buyPigeonLogic(gameStore.getState(), qty, price));
  }, { feature: "pigeon.buy" }), [applyPigeonResult, captureUndo]);

  const handleCollectPigeons = useCallback(({ qty, dayIdx }) => applyResult(featureCtx(), () => {
    captureUndo();
    applyPigeonResult(collectPigeonsLogic(gameStore.getState(), { qty, dayIdx }));
  }, { feature: "pigeon.collect" }), [applyPigeonResult, captureUndo]);

  const claimLetterGift = useCallback((npcName, index) => applyResult(featureCtx(), () => {
    captureUndo();
    applyPigeonResult(claimLetterGiftLogic(gameStore.getState(), npcName, index));
  }, { feature: "pigeon.claimGift" }), [applyPigeonResult, captureUndo]);

  const resolveLetterAction = useCallback((npcName, index, actionId) => applyResult(featureCtx(), () => {
    captureUndo();
    applyPigeonResult(resolveLetterActionLogic(gameStore.getState(), npcName, index, actionId));
  }, { feature: "pigeon.letterAction" }), [applyPigeonResult, captureUndo]);

  const markLettersRead = useCallback((npcName) => applyResult(featureCtx(), () => {
    const res = markLettersReadFromLogic(gameStore.getState(), npcName);
    if (res.changes) applyResult(featureCtx(), res, { feature: "pigeon.lettersRead", background: true });
  }, { feature: "pigeon.lettersRead", background: true }), []);

  const sendRendezvous = useCallback((npcName, place) => applyResult(featureCtx(), () => {
    captureUndo();
    const result = sendRendezvousLetter(gameStore.getState(), npcName, place);
    applyPigeonResult(result);
    return result;
  }, { feature: "pigeon.rendezvous" }), [applyPigeonResult, captureUndo]);

  // MAIL-4 邀约信三按钮：应下 / 婉拒 / 回头再说（纯本地零 AI，后端 answerInvite 重验能否作答）
  const answerInvite = useCallback((letterId, answer) => applyResult(featureCtx(), () => {
    captureUndo();
    applyPigeonResult(answerInviteLogic(gameStore.getState(), letterId, answer));
  }, { feature: "pigeon.answerInvite" }), [applyPigeonResult, captureUndo]);

  const handlePostSend = useCallback(({ npcName, content, channel, gift }) => {
    setActiveBuilding(null);
    sendPigeonLetter(npcName, content, { channel, gift });
  }, [sendPigeonLetter]);

  return {
    pigeonDelayShichen,
    applyPigeonResult,
    sendPigeonLetter,
    buyPigeon,
    handleCollectPigeons,
    handlePostSend,
    claimLetterGift,
    resolveLetterAction,
    markLettersRead,
    sendRendezvous,
    answerInvite,
  };
}
