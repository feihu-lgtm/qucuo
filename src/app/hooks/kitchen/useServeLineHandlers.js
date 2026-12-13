// 上菜线处理器（起灶统一 W2-2 · QZ-3.2 + QZ-3.4）：
//   handleServeDishes     按上菜去处校验 maxFood/wineRule，调用 serveRules 结算上菜与 ⟦心愿⟧ 销账
//   handleRecordGuestWish 提取 ⟦心愿⟧ 原话并落账到 世界.驻灶.wishes
//   handleDuelConcede     踢馆认栽确定性结算（赔银、看家料、常客好感）
//   handleYuweiGrandServe 余味 3+1 开席与鱼尾银簪定星（对接 yuweiPin.js）
// 纯结果构造器同步导出供单测直接验证；hook 内所有状态写入均经 applyResult(featureCtx(), ...) 派发。
import { useCallback, useMemo } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameActions, gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { tagBackfill } from "../../../domain/rules/log/backfill.js";
import { backfillInBackground, newBackfillKey } from "../../../engine/ports/backfill.js";
import { askStoryteller, hasApiKey } from "../../../engine/ports/storyteller.js";
import { parseTasteScene, tasteSceneMessages } from "../../../domain/rules/kitchen/tasteScene.js";
import { applyResult } from "../../../features/run.js";
import { validateServeSelection } from "../../../store/kitchen/serveView.js";
import { isServeDestination, readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import {
  STOVE_SERVE_DESTINATION, extractWishes, settleDuelConcede, wishWritePatch,
} from "../../../domain/rules/kitchen/serveRules.js";
import { isWineItem } from "../../../domain/rules/kitchen/chefErrand.js";
import {
  composeGrandLines, yuweiGrandStarChanges, yuweiGrandVerdict,
} from "../../../domain/rules/kitchen/yuweiPin.js";

const itemNameOf = (it) => (typeof it === "object" ? it?.name : it) || "";

/** 按上菜去处校验后调用 destination.settle 结算上菜（默认营业上席 STOVE_SERVE_DESTINATION） */
export function serveDishesResult(state, picks, destination = STOVE_SERVE_DESTINATION) {
  const dest = isServeDestination(destination) ? destination : STOVE_SERVE_DESTINATION;
  const check = validateServeSelection(dest, picks, state);
  if (!check.ok) {
    return { changes: {}, logs: [{ t: "err", text: `  ${check.reason}。` }] };
  }
  return dest.settle(state, picks);
}

/** 提取 ⟦心愿⟧ 标记（或直接记原话）并生成驻灶.wishes 补丁 */
export function recordWishResult(state, guest, rawText) {
  const name = String(guest || "").trim();
  if (!name) return { changes: {}, logs: [{ t: "err", text: "  未指明哪位客人。" }] };
  const extracted = extractWishes(rawText);
  const wish = extracted.length ? extracted[extracted.length - 1] : String(rawText || "").trim();
  if (!wish) return { changes: {}, logs: [{ t: "err", text: "  心愿原话是空的。" }] };
  return {
    changes: { varTree: wishWritePatch(name, wish) },
    logs: [{ t: "sys", text: `  记下${name}的心愿：${wish}` }],
    wish: { guest: name, text: wish },
  };
}

/** 踢馆认栽纯结果包装 */
export function duelConcedeResult(state, chef) {
  return settleDuelConcede(state, chef);
}

/** 余味 3+1 开席与银簪定星纯结果构造：从菜库取最多 3 道菜 + 背包 1 壶酒，四线齐且达档则落星并消耗份数与酒 */
export function yuweiGrandServeResult(state, { dishSeqs = [], wineIndex = null } = {}) {
  const stove = readStove(state?.varTree);
  if (!stove.atStove) {
    return { changes: {}, logs: [{ t: "err", text: "  人不在灶前，没法开余味席。" }], verdict: null };
  }
  const seqs = [...new Set((Array.isArray(dishSeqs) ? dishSeqs : []).map(Number).filter(Number.isFinite))];
  if (!seqs.length) {
    return { changes: {}, logs: [{ t: "err", text: "  先从菜库选菜凑齐主菜、汤、小吃三线。" }], verdict: null };
  }
  if (seqs.length > 3) {
    return { changes: {}, logs: [{ t: "err", text: "  余味 3+1 开席至多呈三道菜。" }], verdict: null };
  }

  const pickedDishes = [];
  for (const seq of seqs) {
    const dish = stove.dishStore.find((d) => d.seq === seq);
    if (!dish || (dish.portions || 1) < 1) {
      return { changes: {}, logs: [{ t: "err", text: "  所选菜品已不在菜库或份数已尽。" }], verdict: null };
    }
    pickedDishes.push(dish);
  }

  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const idx = Number.isInteger(wineIndex) ? wineIndex : -1;
  const wine = idx >= 0 && idx < inv.length ? inv[idx] : null;
  if (!wine || !isWineItem(wine)) {
    return { changes: {}, logs: [{ t: "err", text: "  余味 3+1 开席须配一壶背包里的酒水。" }], verdict: null };
  }

  const scoredDishes = pickedDishes.map((d) => ({ ...d, score: Number(d.base) || 0 }));
  const composed = composeGrandLines(scoredDishes, wine);
  const verdict = yuweiGrandVerdict(composed.lines, composed);
  const starRes = yuweiGrandStarChanges(state, composed.lines, composed);
  if (!verdict || !starRes) {
    const missing = ["主菜", "汤", "小吃", "酒水"].filter((k) => !Number.isFinite(composed.lines[k]));
    const msg = missing.length
      ? `  余味大阵仗缺${missing.join("、")}，四线凑齐才能开席定星。`
      : "  四线均分未到 75 分线，余味未予簪星。";
    return { changes: {}, logs: [{ t: "err", text: msg }], verdict: null };
  }

  const usedSeqs = new Set(seqs);
  const dishNames = pickedDishes.map((d) => `「${d.name}」`).join("、");
  const wineName = itemNameOf(wine);
  return {
    changes: {
      varTree: (prev) => {
        const cur = readStove(prev);
        const dishStore = cur.dishStore
          .map((d) => (usedSeqs.has(d.seq) ? { ...d, portions: Math.max(0, (d.portions || 1) - 1) } : d))
          .filter((d) => d.portions > 0);
        const withDishes = {
          ...(prev || {}),
          世界: {
            ...((prev || {}).世界 || {}),
            驻灶: { ...((prev || {}).世界?.驻灶 || {}), dishStore },
          },
        };
        return starRes.changes.varTree(withDishes);
      },
      inv: (prev) => {
        const next = [...(prev || [])];
        if (idx >= 0 && idx < next.length) next.splice(idx, 1);
        return next;
      },
    },
    logs: [
      { t: "stat", text: `  余味 3+1 开席：呈${dishNames}配「${wineName}」。` },
      ...starRes.logs,
    ],
    verdict,
  };
}

// 上菜之后的品尝戏（西蜀豆花庄口径：做一道、吃一道、看一道评价）：账行先落，
// 品尝场景在后台请说书人写，写成插在最后一行账下面；没配 AI 或没写成只留账行。
// 把最后一行账打上回填 key，返回 key 供调起后台补写。
export function withTasteSceneSlot(settled) {
  if (!settled?.served?.length || !settled.logs?.length) return { settled, key: null };
  const key = newBackfillKey("taste");
  return { settled: { ...settled, logs: [...settled.logs.slice(0, -1), ...tagBackfill(settled.logs.slice(-1), key)] }, key };
}

export function tasteSceneInBackground(key, served, {
  getState = () => gameStore.getState(), ask = askStoryteller, canAsk = hasApiKey, setLog = gameActions.setLog,
} = {}) {
  if (!key) return Promise.resolve(false);
  const epoch = getGameEpoch();
  const state = getState();
  const place = state.innerRoomName ? `${state.room?.name || ""}·${state.innerRoomName}` : (state.room?.name || "");
  const msgs = tasteSceneMessages(served, { place, state });
  if (!msgs) return Promise.resolve(false);
  return backfillInBackground(key, {
    canAsk,
    isStale: () => isGameEpochStale(epoch),
    setLog,
    ask: () => ask(msgs.sys, msgs.user, { callLabel: "品尝场景", maxTokens: 1600, warmth: 0.2 }),
    parse: parseTasteScene,
  });
}

export function useServeLineHandlers() {
  const handleServeDishes = useCallback((picks, destination = STOVE_SERVE_DESTINATION) => {
    let settled = null;
    let tasteKey = null;
    applyResult(featureCtx(), () => {
      ({ settled, key: tasteKey } = withTasteSceneSlot(serveDishesResult(gameStore.getState(), picks, destination)));
      applyResult(featureCtx(), settled, { feature: "kitchen.serveDishes" });
    }, { feature: "kitchen.serveDishesClick" });
    if (tasteKey) tasteSceneInBackground(tasteKey, settled.served);
    return settled;
  }, []);

  const handleRecordGuestWish = useCallback((guest, rawText) => {
    let recorded = null;
    applyResult(featureCtx(), () => {
      recorded = recordWishResult(gameStore.getState(), guest, rawText);
      applyResult(featureCtx(), recorded, { feature: "kitchen.recordWish" });
    }, { feature: "kitchen.recordWishClick" });
    return recorded;
  }, []);

  const handleDuelConcede = useCallback((chef) => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = duelConcedeResult(gameStore.getState(), chef);
      applyResult(featureCtx(), settled, { feature: "kitchen.duelConcede" });
    }, { feature: "kitchen.duelConcedeClick" });
    return settled;
  }, []);

  const handleYuweiGrandServe = useCallback((payload) => {
    let settled = null;
    applyResult(featureCtx(), () => {
      settled = yuweiGrandServeResult(gameStore.getState(), payload);
      applyResult(featureCtx(), settled, { feature: "kitchen.yuweiGrandServe" });
    }, { feature: "kitchen.yuweiGrandServeClick" });
    return settled;
  }, []);

  return useMemo(() => ({
    handleServeDishes,
    handleRecordGuestWish,
    handleDuelConcede,
    handleYuweiGrandServe,
  }), [handleServeDishes, handleRecordGuestWish, handleDuelConcede, handleYuweiGrandServe]);
}
