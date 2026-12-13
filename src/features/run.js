import { registerFact } from "../domain/rules/prompt/knowledge.js";
import { canBackfillSettle } from "../domain/rules/settle/settleBrief.js";
import { turnRuntime } from "./turnRuntime.js";

// 状态写入口由调用方经 ctx.gameActions 注入（features 不反依赖 store，同
// intentPendingStore 的参数注入约定）。
function actionForKey(ctx, key) {
  const actionName = `set${key[0].toUpperCase()}${key.slice(1)}`;
  return ctx?.gameActions?.[actionName];
}

export function applyResult(ctx, result, { turn, feature, background = false } = {}) {
  const { getTurnContext, PHASE, turnMonitor, withTurnContext } = turnRuntime();
  const action = typeof result === "function";
  feature ||= result.feature || result.settle || result.kind || "本地操作";
  if (turn === undefined) turn = getTurnContext();
  const trace = turn || turnMonitor.start(feature, {
    source: background ? "background" : "button", background,
    commandId: background ? "pigeonReply" : "actLocal",
  });
  const inRules = getTurnContext() === trace && trace.inRules;
  if (!inRules) {
    if (action || !trace.nodes.some((node) => node.layer === "feature")) turnMonitor.add(trace, "feature", feature);
    if (!action) turnMonitor.add(trace, "domain", "裁决结果", {
      detail: Object.keys(result.changes || {}).join("、") || result.logs?.map(({ text }) => text).join("\n"),
    });
  }
  try {
    const applied = withTurnContext(trace, () => action ? result() : writeResult(ctx, result, trace));
    if (!turn && !trace.awaitingSettlement) turnMonitor.finish(trace);
    return applied;
  } catch (error) {
    if (!turn) turnMonitor.transition(trace, PHASE.ERROR, String(error));
    throw error;
  }
}

function writeResult(ctx, result, trace) {
  if (result.squareOps?.length) ctx.applySquareOps?.(result.squareOps);

  // pot 排在最后写：潜能折算（gameStore.setPot）要读到本批已写入的最新 char；
  // 而且排在本批结果行之后——「历练所得化入修为」要跟在结算行（历练 +N）后面，不能抢到战报前头。
  // result.potAt 可把它插进结果行中间（第 potAt 行之前），如切磋收尾压在【战果】行之前；缺省为全部结果行之后。
  const potEntry = Object.entries(result.changes || {}).find(([key]) => key === "pot");
  for (const [key, value] of Object.entries(result.changes || {})) {
    if (key === "pot") continue;
    if (key === "varTree") {
      if (typeof ctx.setVarTree !== "function") {
        throw new Error("Feature result changes.varTree requires ctx.setVarTree");
      }
      ctx.setVarTree(value);
      continue;
    }

    const action = actionForKey(ctx, key);
    if (!action) throw new Error(`Unknown game state key: ${key}`);
    action(value);
  }

  // 5.20 顺序：带结算叙事的结果，先回显玩家这一步（> 指令），再落系统结果行，最后才是描写——
  // 不再出现「系统结果行跑到指令前面」。后台补写自带回显锚点，先发它再落结果行。
  const nsfwOn = result.nsfwOn ?? (typeof ctx.nsfwOn === "function" ? ctx.nsfwOn() : false);
  const settleText = (nsfwOn && result.innerSettle) ? result.innerSettle : result.settle;
  const settleOptions = result.settleOptions || {};
  const background = !!(settleText && ctx.settleInBackground && canBackfillSettle(settleOptions));
  const echoFirst = !!(settleText && !background && ctx.act && !settleOptions.silentCmd);
  if (background) ctx.settleInBackground(settleText, settleOptions);
  if (echoFirst) ctx.addLog?.([{ t: "cmd", text: `> ${settleOptions.displayCmd || settleText}` }]);
  const logs = Array.isArray(result.logs) ? result.logs : [];
  const potAt = Number.isInteger(result.potAt) ? Math.max(0, Math.min(logs.length, result.potAt)) : logs.length;
  if (potAt > 0) ctx.addLog?.(logs.slice(0, potAt));
  if (potEntry) {
    const potAction = actionForKey(ctx, "pot");
    if (!potAction) throw new Error("Unknown game state key: pot");
    potAction(potEntry[1]);
  }
  if (potAt < logs.length) ctx.addLog?.(logs.slice(potAt));
  if (result.note) ctx.jotNote?.(result.note);
  if (result.fact) {
    const { currentTurn, ...fact } = result.fact;
    ctx.setVarTree?.((prev) => registerFact(prev, fact, currentTurn));
  }
  // 表里双轨结算（WO-27A）：result 同时带 settle/innerSettle 时按 nsfwOn 选层（上方已算）——
  // 里世界用 innerSettle（无 innerSettle 回退 settle），表世界恒用 settle。
  if (settleText && !background && ctx.act) {
    const { PHASE, withTurnContext } = turnRuntime();
    const join = trace.phase === PHASE.MACHINE;
    withTurnContext(join ? trace : undefined, () =>
      ctx.act(settleText, [], { ...settleOptions, ...(echoFirst ? { silentCmd: true } : {}), settle: settleOptions.settle ?? true, keepUndo: true }));
  }
  return result;
}
