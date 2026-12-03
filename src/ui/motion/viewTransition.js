// View Transitions 契约（本批无调用方）。
// 准入：低频显式导航，共享元素在新旧两侧各有一个节点，且两侧源码都在审查范围内。
// 禁入：NarrativeLogFeed 的 log 驱动更新与流式吐字、TurnStatusPill 的 250ms 计时、NoticeToast 计时、
//       DungeonMapPanel 每步移动、战斗回合推进。
// flushSync 只能作为 flush 参数传进来、在 startViewTransition 回调里调用；不得在 effect、计时器或流式回调里调用。
import { reducedMotion } from "./prefs.js";

let busy = false;

export function isViewTransitionBusy() {
  return busy;
}

export function canUseViewTransition(doc = typeof document === "undefined" ? undefined : document, win) {
  return Boolean(doc && typeof doc.startViewTransition === "function") && !busy && !reducedMotion(win);
}

// commit：同步提交状态的函数；flush：调用方传入 react-dom 的 flushSync（不传则直接调用 commit）。
// 任一条件不满足（无能力、忙、减少动态效果、出错）都直接提交，即降级为直切。
export function withViewTransition(commit, { flush, doc = typeof document === "undefined" ? undefined : document, win } = {}) {
  const run = () => (typeof flush === "function" ? flush(commit) : commit());
  if (!canUseViewTransition(doc, win)) {
    run();
    return Promise.resolve(false);
  }
  busy = true;
  let transition;
  try {
    transition = doc.startViewTransition(run);
  } catch {
    busy = false;
    run();
    return Promise.resolve(false);
  }
  const done = transition?.finished ?? Promise.resolve();
  return Promise.resolve(done).then(
    () => { busy = false; return true; },
    () => { busy = false; return false; },
  );
}
