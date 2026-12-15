// 起灶统一·线 2（W2-1 · QZ-2.3 + QZ-2.4）主厨处理器：开火与菜库四用法。独立 hook，在 useKitchenLineHandlers 合并。
// 开火走公共「叙事先行」通道 narrateBeat：
//   预裁（cookFirePlan，不过就把原因交回面板，面板不关）→ 主栏系统行：用到的手艺、食材配合、基础分
//   → withAI("kitchen.cook") 说书人写出菜；自由组合以 ⟦菜名⟧ 交回菜名，苏唐在灶边时 ⟦苏唐批⟧ 写进苏唐栏
//   → 切档/换房守卫 → 用最新状态与最新库房重裁 cookDish → 落账（先扣背包再扣库房、灶艺账、菜入库，份数按地点时辰菜名散列）→ 出锅行。
// AI 失败或空正文零落账：料不扣（背包与库房均不动）、菜不入库，只记一行系统提示。代码只写事实行，正文一律由说书人现写。
import { useCallback, useMemo } from "react";
import { applyResult } from "../../../features/run.js";
import { featureCtx } from "../../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../../store/gameStore.js";
import { sessionUiStore } from "../../../store/sessionUiStore.js";
import { withAI } from "../../../engine/ports/withAI.js";
import { createWebAi } from "../../../engine/ports/ai.js";
import { narrateBeat } from "../narrativeBeat.js";
import { cookDish, useStoredDish as storedDishUse } from "../../../domain/rules/kitchen/cookDish.js";
import { pantryForState, saveKitchenPantry } from "../../../domain/rules/kitchen/kitchenPantry.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { campCookDish } from "../../../domain/rules/kitchen/campCooking.js";
import {
  cookDoneLine, cookPortionsOf, cookPracticeLine, extractCookMarks,
} from "../../../domain/rules/kitchen/cookFire.js";
import { cookFirePlan } from "../../../store/kitchen/cookPanelView.js";
import { DISH_TIERS } from "../../../domain/data/items/tierNames.js";
import { cookDimsOf, techniquePracticeKeys } from "../../../domain/rules/kitchen/kitchenMartial.js";
import { INTAKE_NOTE_MAX, intakePracticeKeys, judgeKitchenIntake, kitchenIntakeFeed } from "../../../domain/rules/kitchen/kitchenIntake.js";
import "../../../domain/rules/prompt/calls/cookCalls.js";

const webAi = createWebAi();
const SUTANG_CHANNEL = "sutang";
export const COOK_FAIL_TEXT = "  灶火一跳一暗，这一锅没能成菜——料都还在。";
const COOK_NOT_YET_TEXT = "  灶上情形变了，这一锅没开成——料都还在。";
let firing = false;
const XIAN_MIN = DISH_TIERS[0].min; // 仙品分界

// 仙品菜把说书人交回的流光四个数记到菜库这一条上（只改这一条的 glow 键）
export function withDishGlow(changes, seq, glow) {
  if (!glow || typeof changes?.varTree !== "function") return changes;
  const inner = changes.varTree;
  return {
    ...changes,
    varTree: (prev) => {
      const vt = inner(prev);
      const stove = vt?.世界?.驻灶 || {};
      const dishStore = (stove.dishStore || []).map((d) => (d?.seq === seq ? { ...d, glow: { ...glow } } : d));
      return { ...vt, 世界: { ...vt.世界, 驻灶: { ...stove, dishStore } } };
    },
  };
}

const logTo = (addLog) => addLog || ((lines) => applyResult(featureCtx(), { logs: lines }));
const roomKeyOf = (s) => `${s?.room?.name || ""}|${s?.innerRoomName ?? ""}`;

// PR C3 厨艺前哨：十七功开启、判官管线开着、玩家写了做法备注才问小模型；失败或没写一律退回技法映射 + 内功
async function intakeOf({ state, plan, note, ai, apiCfg, epoch }) {
  if (!cookDimsOf(state.char)) return null;
  const base = techniquePracticeKeys(plan.args.techniqueId);
  if (!note || apiCfg?.judgePipelineEnabled === false) return { keys: base, verdict: null };
  const feed = kitchenIntakeFeed({
    materials: plan.args.materials, technique: plan.args.techniqueId, cookware: plan.potName,
    flavor: plan.flavorName, recipe: plan.recipeName || "", note,
  });
  const res = await withAI("kitchen.intake", { feed }, { ai, apiCfg, isStale: () => isGameEpochStale(epoch), throwOnError: false });
  const verdict = res?.ok ? judgeKitchenIntake(res.data, { note: feed.note }) : null;
  return { keys: verdict ? intakePracticeKeys(base, verdict) : base, verdict };
}

// 最终入库：菜名定了以后按菜名散列份数，再用最新状态与最新库房做一次 cookDish
// 野炊（plan.camp）改走 campCookDish：它自带出锅事实行，不再另加出锅行
const cookerOf = (plan) => (plan.camp ? campCookDish : cookDish);

function cookArgsOf(state, plan, extra) {
  if (plan.camp) return { ...plan.args, ...extra };
  const pantry = pantryForState(state);
  return pantry ? { ...plan.args, ...extra, pantry } : { ...plan.args, ...extra };
}

function pantryDrawLine(pantryLabel, fromPantry) {
  if (!Array.isArray(fromPantry) || !fromPantry.length) return null;
  const counts = new Map();
  for (const it of fromPantry) {
    const name = typeof it === "string" ? it : it?.name;
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  if (!counts.size) return null;
  const text = [...counts.entries()].map(([n, c]) => (c > 1 ? `${n}×${c}` : n)).join("、");
  return `  从${pantryLabel || "库房"}取用：${text}。`;
}

function settleCook(state, plan, dishName) {
  const cook = cookerOf(plan);
  const baseArgs = cookArgsOf(state, plan, { dishName });
  const named = cook(state, baseArgs);
  if (named.refuse) return named;
  const name = named.dish.name;
  const portions = cookPortionsOf({ place: plan.place, time: state.time, name });
  const res = portions === 1 ? named : cook(state, { ...baseArgs, dishName: name, portions });
  if (res.refuse) return res;
  if (plan.camp) return { ...res, doneLine: null, drawLine: null };
  const stacked = readStove(state.varTree).dishStore.some((d) => d.name === name && d.by === plan.args.by);
  const drawLine = pantryDrawLine(res.pantry?.label, res.fromPantry);
  return { ...res, doneLine: cookDoneLine({ name, portions, stacked }), drawLine };
}

/**
 * 开火（可测入口）。draft 是面板草稿；narrateOverride(beat) 测试替身。
 * 返回 Promise<{ ok, refuse?, dish? }>：预裁不过立刻返回 refuse，不调 AI、不写日志。
 */
export async function narrateCookFire({
  draft, addLog, captureUndo, ai = webAi, apiCfg = sessionUiStore.getState().apiCfg, narrateOverride,
} = {}) {
  let plan = cookFirePlan(gameStore.getState(), draft);
  if (!plan.ok) return { ok: false, refuse: plan.refuse };
  if (firing) return { ok: false, refuse: "灶上这一锅还没出锅。" };
  firing = true;
  const log = logTo(addLog);
  const epoch = getGameEpoch();
  const roomKey = roomKeyOf(gameStore.getState());
  let dishName = plan.recipeName;
  let glow = null;
  let settled = null;
  try {
    await narrateBeat({
      addLog: log,
      captureUndo,
      pureNarration: true,
      adjudicate: () => {
        const cur = gameStore.getState();
        const res = cookerOf(plan)(cur, cookArgsOf(cur, plan, { dishName }));
        return res.refuse ? { changes: {} } : { changes: res.changes };
      },
      narrate: async () => {
        const note = String(draft?.intent || "").trim().slice(0, INTAKE_NOTE_MAX);
        const intake = await intakeOf({ state: gameStore.getState(), plan, note, ai, apiCfg, epoch });
        if (isGameEpochStale(epoch) || roomKeyOf(gameStore.getState()) !== roomKey) return { drop: true };
        if (intake) {
          // 前哨回来后先复验存档与房间，再按合并后的练功键重算预裁（外功评分与仙品判定随之对齐）
          const replanned = cookFirePlan(gameStore.getState(), draft, { practiceKeys: intake.keys });
          if (!replanned.ok) return { drop: true };
          plan = replanned;
        }
        const gongKeys = intake ? Object.keys(intake.keys) : null;
        log([{ t: "sys", text: cookPracticeLine({ techniqueId: plan.args.techniqueId, synergy: plan.synergy, base: plan.base, gongKeys }) }]);
        const method = intake?.verdict?.method;
        const beat = {
          place: plan.placeLabel, materials: plan.materialsLabel, technique: plan.args.techniqueId, cookware: plan.potName,
          flavor: plan.flavorName, dishName: plan.recipeName, recipeNames: plan.recipeNames, suTang: plan.suTang,
          diners: plan.diners.join("、"), intent: note, glowAsk: plan.base >= XIAN_MIN,
          facts: `主角在${plan.placeLabel || "灶前"}用${plan.potName}以「${plan.args.techniqueId}」做菜，下料${plan.materialsLabel}。`
            + (method ? `做法：${method}。` : "") + (gongKeys ? `这一锅练到${gongKeys.join("、")}。` : ""),
        };
        const out = narrateOverride
          ? await narrateOverride(beat)
          : await withAI("kitchen.cook", { beat }, { ai, apiCfg, isStale: () => isGameEpochStale(epoch), throwOnError: false });
        if (isGameEpochStale(epoch) || roomKeyOf(gameStore.getState()) !== roomKey) return { drop: true };
        const marks = extractCookMarks(out?.text);
        if (!out?.ok || !marks.prose) return { ok: false };
        if (!plan.recipeName && marks.dishName) dishName = marks.dishName;
        if (plan.base >= XIAN_MIN) glow = marks.glow;
        const lines = [{ t: "narrator", text: `  ${marks.prose}` }];
        if (plan.suTang && marks.suTangNote) lines.push({ t: "narrator", text: `  苏唐批：${marks.suTangNote}`, channel: SUTANG_CHANNEL });
        log(lines);
        return { ok: true };
      },
      failText: COOK_FAIL_TEXT,
      notYetText: COOK_NOT_YET_TEXT,
      apply: () => {
        const res = settleCook(gameStore.getState(), plan, dishName);
        if (res.refuse) { log([{ t: "sys", text: COOK_NOT_YET_TEXT }]); return; }
        if (res.pantry && res.fromPantry?.length) {
          saveKitchenPantry(res.pantry, res.nextPantry, res.day);
        }
        const changes = res.dish?.base >= XIAN_MIN ? withDishGlow(res.changes, res.dish.seq, glow) : res.changes;
        const extraLogs = [
          ...(res.logs || []),
          ...(res.drawLine ? [{ t: "sys", text: res.drawLine }] : []),
          ...(res.doneLine ? [{ t: "sys", text: res.doneLine }] : []),
        ];
        applyResult(featureCtx(), { changes, logs: extraLogs }, { feature: "kitchen.cookFire" });
        settled = res.dish;
      },
    });
  } finally {
    firing = false;
  }
  return settled ? { ok: true, dish: settled } : { ok: false };
}

const USE_LABEL = { eat: "吃一份", gift: "分赠", pack: "打包" };

/** 菜库已入库的菜：吃一份、分赠、打包（上菜走备餐面板）。同步落账，返回 { ok, refuse? } */
export function applyStoredDishUse(seq, use, { target = null } = {}) {
  const state = gameStore.getState();
  const res = storedDishUse(state, seq, use, { target });
  if (res.refuse) return { ok: false, refuse: res.refuse };
  const name = res.entry.name;
  let line = `  ${name}打包了一份，收进行囊。`;
  if (use === "eat") {
    const before = Array.isArray(state.char?.hp) ? state.char.hp[0] : 0;
    const after = res.changes.char?.hp?.[0] ?? before;
    line = `  吃了一份${name}，气血回了 ${Math.max(0, after - before)}。`;
  } else if (use === "gift") {
    line = `  把一份${name}送给了${target}。`;
  }
  applyResult(featureCtx(), { changes: res.changes, logs: [{ t: "sys", text: line }] }, { feature: `kitchen.dish.${use}` });
  return { ok: true, label: USE_LABEL[use] };
}

export function useCookLineHandlers() {
  const handleCookFire = useCallback((draft) => {
    if (firing) return { ok: false, refuse: "灶上这一锅还没出锅。" };
    const plan = cookFirePlan(gameStore.getState(), draft);
    if (!plan.ok) return { ok: false, refuse: plan.refuse };
    const epoch = getGameEpoch();
    const roomKey = roomKeyOf(gameStore.getState());
    const completion = narrateCookFire({ draft }).catch(() => {
      if (!isGameEpochStale(epoch) && roomKeyOf(gameStore.getState()) === roomKey) logTo(null)([{ t: "sys", text: COOK_FAIL_TEXT }]);
      return { ok: false };
    });
    return { ok: true, completion };
  }, []);
  const handleCookDishUse = useCallback((seq, use, opts) => applyStoredDishUse(seq, use, opts), []);
  return useMemo(() => ({ handleCookFire, handleCookDishUse }), [handleCookFire, handleCookDishUse]);
}
