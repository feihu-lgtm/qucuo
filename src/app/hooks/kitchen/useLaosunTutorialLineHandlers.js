// 起灶统一 · 线 6（W3-5 · QZ-6.4）老孙饭馆教学线处理器。由 useKitchenLineHandlers 的 import.meta.glob 自动发现并合并。
//   handleLaosunTutorialAccept  拜灶学艺 / 接着学：落教学账、顺带借下老孙的灶
//   handleLaosunTutorialSkip    暂且搁下：保留走到的那一步，回头从原处接上
//   推进：订阅 gameStore，状态一变就在微任务里按事实推进一次（纯规则幂等，没得推就不写）；
//         两处调用总装 hook 的订阅共用一个排程，同一刻只跑一次。
// 落账在前、叙事在后：老孙的话由说书人现写（withAI "kitchen.laosunTutorial"），失败或没配 API 只少一段正文；
// await 之后先核对存档纪元与教学账还在，再写日志。代码只写事实行。
import { useCallback, useEffect, useMemo } from "react";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { hasApiKey } from "../../../engine/ports/storyteller.js";
import {
  GRADUATE_FAVOR, LAOSUN, TUTORIAL_STATUS, acceptLaosunTutorial, advanceLaosunTutorial,
  readLaosunTutorial, skipLaosunTutorial, tutorialStepOf,
} from "../../../domain/rules/kitchen/laosunTutorial.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import "../../../domain/rules/prompt/calls/laosunTutorialCalls.js";

const webAi = createWebAi();
const labelOf = (key) => tutorialStepOf(key)?.label || key;
const nextLine = (key) => {
  const s = tutorialStepOf(key);
  return s ? `${s.label}（${s.hint}）` : "";
};

/** 拜灶学艺 / 接着学 的结果构造（纯） */
export function laosunTutorialAcceptResult(state) {
  const res = acceptLaosunTutorial(state);
  if (!res.ok) return { ok: false, changes: {}, logs: [{ t: "err", text: `  ${res.reason}，这会儿学不了灶。` }] };
  const lent = res.lent ? "，老孙这口灶往后借你使" : "";
  return {
    ok: true,
    resumed: res.resumed,
    step: res.step,
    changes: { varTree: res.write },
    logs: [{ t: "sys", text: `  ${res.resumed ? "接着跟老孙学灶" : "跟老孙学灶"}${lent}。眼下这一步：${labelOf(res.step)}。` }],
  };
}

/** 暂且搁下 的结果构造（纯） */
export function laosunTutorialSkipResult(state) {
  const res = skipLaosunTutorial(state);
  if (!res.ok) return { ok: false, changes: {}, logs: [{ t: "err", text: `  ${res.reason}。` }] };
  return {
    ok: true,
    step: res.step,
    changes: { varTree: res.write },
    logs: [{ t: "sys", text: `  学灶暂且搁下，停在「${labelOf(res.step)}」，回老孙饭馆可接着学。` }],
  };
}

/** 推进一次的结果构造（纯）：没得推返回 null */
export function laosunTutorialAdvanceResult(state) {
  const res = advanceLaosunTutorial(state);
  if (!res) return null;
  const logs = res.reached.length
    ? [{
      t: "sys",
      text: res.graduated
        ? `  学灶四步走完：${res.reached.map(labelOf).join("、")}。老孙这口灶往后随你借，老孙好感 +${GRADUATE_FAVOR}。`
        : `  学灶：${res.reached.map(labelOf).join("、")}这一步过了，下一步${labelOf(res.tutorial.step)}。`,
    }]
    : [];
  return { reached: res.reached, graduated: res.graduated, step: res.tutorial.step, changes: { varTree: res.write }, logs };
}

/** 拼说书人要的 beat：只给事实，不给正文 */
export function laosunTutorialBeat(state, { phase, reached = [], step = null } = {}) {
  const stove = readStove(state?.varTree);
  const last = stove.dishStore[stove.dishStore.length - 1];
  const place = [state?.room?.name, state?.innerRoomName].filter(Boolean).join("·");
  const playerName = state?.char?.name || "主角";
  return {
    phase,
    place,
    reached: reached.map(labelOf).join("、"),
    next: phase === "graduate" || phase === "skip" ? "" : nextLine(step),
    dish: reached.includes("cook") && last?.name ? last.name : "",
    facts: `${playerName}在${place || LAOSUN.front}跟${LAOSUN.npc}学灶。`,
  };
}

/** 老孙这一段的叙事（可测入口）：落账之后调用，失败零状态变化 */
export async function narrateLaosunTutorial(beat, {
  ai = webAi, apiCfg = sessionUiStore.getState().apiCfg, call = withAI, canAsk = hasApiKey,
  getState = () => gameStore.getState(), dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  getEpoch = getGameEpoch, isEpochStale = isGameEpochStale,
} = {}) {
  let allowed = false;
  try { allowed = Boolean(typeof canAsk === "function" ? canAsk() : canAsk); } catch { allowed = false; }
  if (!allowed) return null;
  const epoch = getEpoch();
  let out = null;
  try {
    out = await call("kitchen.laosunTutorial", { beat }, { ai, apiCfg, isStale: () => isEpochStale(epoch), throwOnError: false });
  } catch {
    out = null;
  }
  if (isEpochStale(epoch)) return null;
  if (readLaosunTutorial(getState()?.varTree).status === TUTORIAL_STATUS.NONE) return null;
  const text = String(out?.ok ? out.text || "" : "").trim();
  if (!text) return null;
  dispatch({ logs: [{ t: "narrator", text: `  ${text}` }] }, { feature: "kitchen.laosunTutorial.narrate" });
  return text;
}

const narrateBeatOf = (state, adv) => laosunTutorialBeat(state, {
  phase: adv.graduated ? "graduate" : "step", reached: adv.reached, step: adv.step,
});

/** 按最新状态推进一次并落账；有步子走完就叫说书人写老孙。返回推进结果或 null */
export function runLaosunTutorialTick({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  narrate = (beat) => narrateLaosunTutorial(beat).catch(() => null),
} = {}) {
  const adv = laosunTutorialAdvanceResult(getState());
  if (!adv) return null;
  dispatch(adv, { feature: "kitchen.laosunTutorial.advance" });
  if (adv.reached.length && narrate) narrate(narrateBeatOf(getState(), adv));
  return adv;
}

let tickScheduled = false;
/** 订阅回调：同一刻多次变更只排一次推进，在微任务里读最新状态 */
export function scheduleLaosunTutorialTick(run = runLaosunTutorialTick) {
  if (tickScheduled) return false;
  tickScheduled = true;
  queueMicrotask(() => {
    tickScheduled = false;
    try { run(); } catch { /* 推进出错不拖垮别的订阅者，下次变更再试 */ }
  });
  return true;
}

export function createLaosunTutorialLineHandlers({
  getState = () => gameStore.getState(),
  dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  narrate = (beat) => narrateLaosunTutorial(beat).catch(() => null),
} = {}) {
  const handleLaosunTutorialAccept = () => {
    const result = laosunTutorialAcceptResult(getState());
    dispatch(result, { feature: "kitchen.laosunTutorial.accept" });
    if (!result.ok) return result;
    // 人已站在老孙灶前时，起灶这一步当场勾掉，与拜灶合成一段叙事，不多叫一次说书人
    const adv = runLaosunTutorialTick({ getState, dispatch, narrate: null });
    const reached = adv?.reached || [];
    narrate?.(laosunTutorialBeat(getState(), {
      phase: adv?.graduated ? "graduate" : (result.resumed ? "resume" : "accept"),
      reached,
      step: adv?.step || result.step,
    }));
    return { ...result, reached };
  };

  const handleLaosunTutorialSkip = () => {
    const result = laosunTutorialSkipResult(getState());
    dispatch(result, { feature: "kitchen.laosunTutorial.skip" });
    if (result.ok) narrate?.(laosunTutorialBeat(getState(), { phase: "skip", step: result.step }));
    return result;
  };

  return { handleLaosunTutorialAccept, handleLaosunTutorialSkip };
}

export function useLaosunTutorialLineHandlers() {
  useEffect(() => gameStore.subscribe(() => { scheduleLaosunTutorialTick(); }), []);
  const api = useMemo(() => createLaosunTutorialLineHandlers(), []);
  const handleLaosunTutorialAccept = useCallback(() => api.handleLaosunTutorialAccept(), [api]);
  const handleLaosunTutorialSkip = useCallback(() => api.handleLaosunTutorialSkip(), [api]);
  return useMemo(() => ({ handleLaosunTutorialAccept, handleLaosunTutorialSkip }), [handleLaosunTutorialAccept, handleLaosunTutorialSkip]);
}
