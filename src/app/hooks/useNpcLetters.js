// 主动来信的后台半：到点的在途信生成正文落地（AI 现写，失败/无 API 按人设兜底），
// 鸽子落下一声响铃；「信」面板开着就把未读清零。
import { useCallback, useEffect, useRef } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale, useGameStore } from "../../store/gameStore.js";
import { applyResult } from "../../features/run.js";
import { dropPendingLetter, dueInboundLetters, findNpcObject, inboundLetterResult, isMootLetter } from "../../features/pigeon/inbound.js";
import { random } from "../../utils/rng.js";
import { pactLetterView } from "../../features/pigeon/pactLetter.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { withAI } from "../../engine/ports/withAI.js";
import "../../domain/rules/prompt/calls/sideCalls.js";
import "../../domain/rules/prompt/calls/beatCalls.js";
import { foodLetterFacts, foodLetterResult } from "../../features/buildings/foodNetwork.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";
import { turnMonitor } from "../../infra/turnMonitor.js";
import { playLetterChime } from "../../infra/sfx.js";

const webAi = createWebAi();
// AI 现写一封信要几秒，玩家这几秒里连点修炼能把时辰推过一整天：信里的「今日」「约在今日酉初」就全错了。
// 落地时与开写时不在同一日、或已差两个时辰以上，就丢掉这版重写（至多两回），第三回照收、约定按落地时刻顺延。
export const LETTER_DRIFT_TICKS = 4;
export const LETTER_REWRITE_MAX = 2;
export function letterDrifted(genTime, landTime) {
  const a = Number(genTime) || 0;
  const b = Number(landTime) || 0;
  return b - a >= LETTER_DRIFT_TICKS || Math.floor(a / 24) !== Math.floor(b / 24);
}

export function useNpcLetters({ apiCfg }) {
  const processing = useRef(new Set());
  const foodFailedAt = useRef(new Map());
  const rewrites = useRef(new Map());
  const deliverRef = useRef(null);
  const time = useGameStore((s) => s.time);
  const varTree = useGameStore((s) => s.varTree);

  const deliverLetter = useCallback(async (letter) => {
    const epoch = getGameEpoch();
    const isStale = () => isGameEpochStale(epoch);
    const state = gameStore.getState();
    // 寄信人此刻已随你同行：信作废，不请 AI 代笔、不进来信箱
    if (isMootLetter(state, letter)) {
      processing.current.delete(letter.id);
      applyResult(featureCtx(), dropPendingLetter(letter), { feature: "pigeon.inbound", background: true });
      return;
    }
    if (letter.foodMeta) {
      // COOK-9b 掌柜急报：AI 只写信，失败/空正文零状态，信留待发，同一时辰不重试。
      let out = null;
      try {
        out = await withAI("food.letter", { beat: { scene: "分号掌柜飞鸽急报", prompt: foodLetterFacts(letter) } }, { ai: webAi, apiCfg, isStale, throwOnError: false });
      } catch { out = null; }
      finally { processing.current.delete(letter.id); }
      if (isStale()) return;
      const res = out?.ok ? foodLetterResult(gameStore.getState(), letter, out.text) : null;
      if (!res) { foodFailedAt.current.set(letter.id, gameStore.getState().time); return; }
      applyResult(featureCtx(), res, { feature: "pigeon.inbound", background: true });
      playLetterChime();
      return;
    }
    const npc = findNpcObject(state, letter.npcName, importedRegistry);
    let text = null;
    try {
      const { ok, text: aiText } = await withAI("pigeon.inbound", {
        state,
        letter: { ...letter, npc, pactView: pactLetterView(state, letter, npc) },
        preset: state.preset,
        trace: (paths) => {
          const turn = turnMonitor.start("NPC 来信", { background: true, source: "background-ai" });
          turnMonitor.add(turn, "domain", "提示词引用缺失", { status: "warn", detail: paths.join("、") });
          turnMonitor.finish(turn);
        },
      }, { ai: webAi, apiCfg, isStale });
      if (ok) text = aiText;
      // 思考型模型（Gemini Pro 档等）常把输出额度整个花在思考上，回包空白，信就成了「没能誊出」。
      // 空白时关思考、放宽额度重写一次；仍失败才落事实兜底行。
      if (!text && !isStale()) {
        const retry = await withAI("pigeon.inbound", {
          state,
          letter: { ...letter, npc, pactView: pactLetterView(state, letter, npc) },
          preset: state.preset,
        }, { ai: webAi, apiCfg, isStale, maxTokens: 4000, modelOptions: { disableThinking: true } });
        if (retry?.ok && String(retry.text || "").trim()) text = retry.text;
      }
    } catch { /* 无 API/失败 → 人设兜底句 */ }
    finally {
      processing.current.delete(letter.id);
    }
    if (isStale()) return;
    // 生成期间玩家可能读/换档：待发名单里已没有这封信，就不许落进新档。
    const latestState = gameStore.getState();
    const stillPending = (latestState.varTree?.世界?.来信待发 || []).some((l) => l.id === letter.id);
    if (!stillPending) return;
    const tries = rewrites.current.get(letter.id) || 0;
    if (text && tries < LETTER_REWRITE_MAX && letterDrifted(state.time, latestState.time)) {
      rewrites.current.set(letter.id, tries + 1);
      processing.current.add(letter.id);
      setTimeout(() => deliverRef.current?.(letter), 0);
      return;
    }
    rewrites.current.delete(letter.id);
    applyResult(featureCtx(), inboundLetterResult(latestState, letter, text, random), { feature: "pigeon.inbound", background: true });
    playLetterChime();
  }, [apiCfg]);
  deliverRef.current = deliverLetter;

  useEffect(() => {
    const now = gameStore.getState().time;
    const due = dueInboundLetters(gameStore.getState())
      .filter((l) => !processing.current.has(l.id) && foodFailedAt.current.get(l.id) !== now);
    if (!due.length) return;
    due.forEach((l) => { processing.current.add(l.id); deliverLetter(l); });
  }, [time, varTree, deliverLetter]);

  // 已读改为按联系人：在中栏「书信」里点开谁，谁的来信才记已读（LettersView → markLettersReadFrom）。
}
