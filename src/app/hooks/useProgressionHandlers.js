import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { applyResult } from "../../features/run.js";
import { confessToNarrator as confessLogic } from "../../features/narrator/logic.js";
import {
  breakthroughSkill as breakthroughSkillLogic,
  meditate as meditateLogic,
  trainNeigong as trainNeigongLogic,
  trainWaigong as trainWaigongLogic,
} from "../../features/cultivation/logic.js";

export function useProgressionHandlers({ loading, noteAction, setJustMeditated, captureUndo, maybePrep }) {
  const confessToNarrator = useCallback(() => applyResult(featureCtx(), () => {
    captureUndo();
    applyResult(featureCtx(), confessLogic(gameStore.getState()));
  }, { feature: "narrator.confess" }), [captureUndo]);

  const meditate = useCallback(() => applyResult(featureCtx(), () => {
    if (loading) return;
    setJustMeditated(true);
    setTimeout(() => setJustMeditated(false), 350);
    // 人在地宫里：打坐回的是本趟地宫的气血（地宫屏登记的输入路由认「打坐运功」，一趟限次、预制文案）。
    // 旧版这里只看外城气血，外城满血就报「已无进益余地」，地宫里 39/147 怎么点都回不了。
    const router = sessionUiStore.getState().dungeonTextRouter;
    if (typeof router === "function") {
      let routed = null;
      try { routed = router("打坐运功"); } catch { routed = null; }
      if (routed?.handled) { noteAction("meditate"); return; }
    }
    captureUndo();
    const result = meditateLogic(gameStore.getState());
    applyResult(featureCtx(), result);
    noteAction("meditate");
    if (result?.changes) maybePrep?.("meditate"); // WO-24C：打坐成功才备料
  }, { feature: "cultivation.meditate" }), [loading, noteAction, captureUndo, maybePrep]);

  const trainNeigong = useCallback(() => applyResult(featureCtx(), () => {
    if (loading) return;
    captureUndo();
    applyResult(featureCtx(), trainNeigongLogic(gameStore.getState()));
  }, { feature: "cultivation.trainNeigong" }), [loading, captureUndo]);

  const trainWaigong = useCallback(() => applyResult(featureCtx(), () => {
    if (loading) return;
    captureUndo();
    applyResult(featureCtx(), trainWaigongLogic(gameStore.getState()));
  }, { feature: "cultivation.trainWaigong" }), [loading, captureUndo]);

  const breakthroughSkill = useCallback((skillId) => applyResult(featureCtx(), () => {
    if (loading) return;
    captureUndo();
    applyResult(featureCtx(), breakthroughSkillLogic(gameStore.getState(), skillId));
  }, { feature: "cultivation.breakthroughSkill" }), [loading, captureUndo]);

  return { confessToNarrator, meditate, trainNeigong, trainWaigong, breakthroughSkill };
}
