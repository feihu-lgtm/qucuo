// 起灶统一 · 线 5（W2-3）副厨小吃与苏唐全包处理器（独立 hook，合并进 useKitchenLineHandlers）。
// 铁律：只调既有 suTangRules.js 纯函数算账，经 applyResult(featureCtx(), ...) 落账，失败零状态变化。
import { cookDimsOf, kitchenArtToGong } from "../../../domain/rules/kitchen/kitchenMartial.js";
import { applyPractice } from "../../../domain/rules/combat/martialPractice.js";
import { useCallback, useMemo, useRef } from "react";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore } from "../../../store/gameStore.js";
import { applyResult } from "../../../features/run.js";
import {
  SNACK_STORE_ITEM_CAP,
  prepareSuTangSnack,
  resolveSuTangFullService,
  takeSnackFromStore,
  writeSnackStore,
} from "../../../domain/rules/kitchen/suTangRules.js";
import { readStove, normalizeDishEntry } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { addToDishStore, packedDishItem } from "../../../domain/rules/kitchen/cookDish.js";
import { cookLedgerOf, withCookLedger } from "../../../domain/rules/economy/cookArt.js";
import { readCulinaryArts } from "../../../domain/rules/kitchen/culinaryArts.js";

const SUTANG_CHANNEL = "sutang";

const PREPARE_REFUSE = {
  sutang_unavailable: "苏唐眼下不在灶边，没法备小吃。",
  unknown_snack: "名录里没有这道小吃。",
};

const FULL_SERVICE_REFUSE = {
  sutang_unavailable: "苏唐眼下不在灶边，没法启用苏唐全包。",
  insufficient_materials: "背包里凑不齐已解锁菜谱的食材，苏唐没法代劳备餐。",
  invalid_external_art: "苏唐全包只指点厨中十路外艺（不含内功）。",
  unknown_route: "未知的苏唐全包路线。",
};

function appendDishesToStore(prevVarTree, dishes) {
  const existing = readStove(prevVarTree).dishStore;
  let seq = existing.reduce((m, d) => Math.max(m, Number(d.seq) || 0), 0);
  let store = existing;
  const evictedAll = [];
  for (const raw of dishes) {
    seq += 1;
    const { store: nextStore, evicted } = addToDishStore(store, normalizeDishEntry({ ...raw, seq }));
    store = nextStore;
    if (evicted.length) evictedAll.push(...evicted);
  }
  const world = prevVarTree?.世界 && typeof prevVarTree.世界 === "object" ? prevVarTree.世界 : {};
  const stove = world.驻灶 && typeof world.驻灶 === "object" ? world.驻灶 : {};
  return {
    varTree: {
      ...(prevVarTree && typeof prevVarTree === "object" ? prevVarTree : {}),
      世界: { ...world, 驻灶: { ...stove, dishStore: store } },
    },
    evicted: evictedAll,
  };
}

export function useSnackLineHandlers() {
  const seqRef = useRef(0);

  const handleSnackPrepare = useCallback((opts = {}) => {
    let outcome = null;
    applyResult(featureCtx(), () => {
      const state = gameStore.getState();
      const seq = Number.isFinite(opts?.seq) ? opts.seq : ++seqRef.current;
      const res = prepareSuTangSnack(state, { snackName: opts?.snackName, rng: opts?.rng, seq });
      outcome = res;
      if (!res.ok) {
        const msg = res.reason === "snack_store_full"
          ? `小吃库里的「${res.snack?.name || opts?.snackName || "该小吃"}」已满 ${SNACK_STORE_ITEM_CAP} 份，不必再备。`
          : (PREPARE_REFUSE[res.reason] || "这回没能备出小吃。");
        applyResult(featureCtx(), { logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  ${msg}` }] }, { feature: "kitchen.snackPrepare" });
        return;
      }
      applyResult(featureCtx(), {
        changes: { varTree: res.writeVarTree },
        logs: [{
          t: "sys",
          channel: SUTANG_CHANNEL,
          text: `  副灶上，苏唐掷骰得 ${res.rolled}（1d4），备好「${res.snack.name}」×${res.added} 入小吃库（库存 ${res.total} / ${SNACK_STORE_ITEM_CAP} 份）。`,
        }],
      }, { feature: "kitchen.snackPrepare" });
    }, { feature: "kitchen.snackPrepareClick" });
    return outcome;
  }, []);

  const handleSnackDistribute = useCallback(({ snackName, count = 1, guestName } = {}) => {
    let outcome = null;
    applyResult(featureCtx(), () => {
      const state = gameStore.getState();
      const currentStore = readStove(state.varTree).snackStore;
      const res = takeSnackFromStore(currentStore, snackName, count);
      outcome = res;
      if (!res.ok) {
        const msg = res.reason === "insufficient_snack"
          ? `小吃库里「${snackName}」份数不足，没法分发。`
          : "请选择有效的小吃与份数。";
        applyResult(featureCtx(), { logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  ${msg}` }] }, { feature: "kitchen.snackDistribute" });
        return;
      }
      const target = guestName ? `在座的${guestName}` : "在座食客";
      applyResult(featureCtx(), {
        changes: { varTree: (prev) => writeSnackStore(prev, res.snackStore) },
        logs: [{
          t: "sys",
          channel: SUTANG_CHANNEL,
          text: `  苏唐端出「${snackName}」×${res.taken} 分给${target}（小吃库余 ${res.remaining} 份）。`,
        }],
      }, { feature: "kitchen.snackDistribute" });
    }, { feature: "kitchen.snackDistributeClick" });
    return outcome;
  }, []);

  const handleSnackConsume = useCallback(({ snackName, count = 1 } = {}) => {
    let outcome = null;
    applyResult(featureCtx(), () => {
      const state = gameStore.getState();
      const currentStore = readStove(state.varTree).snackStore;
      const res = takeSnackFromStore(currentStore, snackName, count);
      outcome = res;
      if (!res.ok) {
        const msg = res.reason === "insufficient_snack"
          ? `小吃库里「${snackName}」份数不足，没法消耗。`
          : "请选择有效的小吃与份数。";
        applyResult(featureCtx(), { logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  ${msg}` }] }, { feature: "kitchen.snackConsume" });
        return;
      }
      applyResult(featureCtx(), {
        changes: { varTree: (prev) => writeSnackStore(prev, res.snackStore) },
        logs: [{
          t: "sys",
          channel: SUTANG_CHANNEL,
          text: `  从副厨小吃库取用「${snackName}」×${res.taken}（余 ${res.remaining} 份）。`,
        }],
      }, { feature: "kitchen.snackConsume" });
    }, { feature: "kitchen.snackConsumeClick" });
    return outcome;
  }, []);

  const handleSuTangFullServicePrep = useCallback(({ maxDishes, strict = false } = {}) => {
    let outcome = null;
    applyResult(featureCtx(), () => {
      const state = gameStore.getState();
      const res = resolveSuTangFullService(state, { route: "prep", maxDishes, strict });
      outcome = res;
      if (!res.ok) {
        const msg = res.reason === "favor_too_low"
          ? `苏唐好感 ${res.favor} / ${res.required}，尚未解锁苏唐全包。`
          : (FULL_SERVICE_REFUSE[res.reason] || "苏唐全包备餐未成。");
        applyResult(featureCtx(), { logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  ${msg}` }] }, { feature: "kitchen.suTangFullServicePrep" });
        return;
      }
      const { varTree: nextVarTree, evicted } = appendDishesToStore(state.varTree, res.dishes);
      const nextInv = evicted.length
        ? [...res.nextInv, ...evicted.map(packedDishItem)]
        : res.nextInv;
      const names = res.dishes.map((d) => d.name).join("、");
      const evictHint = evicted.length ? `（菜库已满，${evicted.length} 道旧菜已打包入囊）` : "";
      applyResult(featureCtx(), {
        changes: {
          inv: nextInv,
          time: (Number.isFinite(state.time) ? state.time : 0) + res.hours,
          varTree: nextVarTree,
        },
        logs: [{
          t: "sys",
          channel: SUTANG_CHANNEL,
          text: `  苏唐全包代劳备餐（耗 ${res.hours} 时辰），做出「${names}」共 ${res.dishes.length} 道入菜库${evictHint}。`,
        }],
      }, { feature: "kitchen.suTangFullServicePrep" });
    }, { feature: "kitchen.suTangFullServicePrepClick" });
    return outcome;
  }, []);

  const handleSuTangFullServiceTrain = useCallback(({ artKey } = {}) => {
    let outcome = null;
    applyResult(featureCtx(), () => {
      const state = gameStore.getState();
      const res = resolveSuTangFullService(state, { route: "train", artKey });
      outcome = res;
      if (!res.ok) {
        const msg = res.reason === "favor_too_low"
          ? `苏唐好感 ${res.favor} / ${res.required}，尚未解锁苏唐全包。`
          : res.reason === "art_maxed"
            ? `厨中「${res.artKey}」已满 ${res.before}，不必再由苏唐指点。`
            : (FULL_SERVICE_REFUSE[res.reason] || "苏唐指点外功未成。");
        applyResult(featureCtx(), { logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  ${msg}` }] }, { feature: "kitchen.suTangFullServiceTrain" });
        return;
      }
      // PR C1：十八功开启后苏唐指点直接落十八功（拜师式 milestone，不计日硬顶），不再写厨中十一艺
      if (cookDimsOf(state.char)) {
        const keys = kitchenArtToGong(res.artKey, res.gain);
        const split = (pred) => Object.fromEntries(Object.entries(keys).filter(([k]) => pred(k)));
        const practiced = applyPractice(state, { dims: split((k) => k === "内功" || k === "轻功"), arts: split((k) => k !== "内功" && k !== "轻功"), source: "苏唐指点", milestone: true });
        applyResult(featureCtx(), {
          changes: { time: (Number.isFinite(state.time) ? state.time : 0) + res.hours, char: practiced.char, ...(practiced.skills !== state.skills ? { skills: practiced.skills } : {}) },
          logs: [{ t: "sys", channel: SUTANG_CHANNEL, text: `  苏唐在灶边指挥你演练「${res.artKey}」，耗 ${res.hours} 时辰。` }, ...practiced.logs],
        }, { feature: "kitchen.suTangFullServiceTrain" });
        return;
      }
      const ledger = cookLedgerOf(state);
      const nextArts = { ...readCulinaryArts(state.varTree), [res.artKey]: res.after };
      const nextLedger = {
        ...ledger,
        arts: nextArts,
        待反哺: [...(ledger.待反哺 || []), ...res.feedthrough].slice(-20),
      };
      const feedHint = res.feedthrough.length
        ? `，跨档反哺武学「${res.feedthrough.map((f) => `${f.key} +${f.amount}`).join("、")}」`
        : "";
      applyResult(featureCtx(), {
        changes: {
          time: (Number.isFinite(state.time) ? state.time : 0) + res.hours,
          varTree: (prev) => withCookLedger(nextLedger)(prev),
        },
        logs: [{
          t: "sys",
          channel: SUTANG_CHANNEL,
          text: `  苏唐在灶边指挥你演练「${res.artKey}」（${res.before} → ${res.after}，+${res.gain}，耗 ${res.hours} 时辰）${feedHint}。`,
        }],
      }, { feature: "kitchen.suTangFullServiceTrain" });
    }, { feature: "kitchen.suTangFullServiceTrainClick" });
    return outcome;
  }, []);

  return useMemo(() => ({
    handleSnackPrepare,
    handleSnackDistribute,
    handleSnackConsume,
    handleSuTangFullServicePrep,
    handleSuTangFullServiceTrain,
  }), [
    handleSnackPrepare,
    handleSnackDistribute,
    handleSnackConsume,
    handleSuTangFullServicePrep,
    handleSuTangFullServiceTrain,
  ]);
}
