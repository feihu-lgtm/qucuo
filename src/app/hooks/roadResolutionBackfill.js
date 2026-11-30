// WO-25Q · 路遇第二段说书人演绎异步通道（road.resolution）。
// 抉择拦截处（resolveIntent）已把确定性事实同步落账并挂起天机券；
// 这里异步请说书人把【已定事实】演绎成收束叙事上屏，解析尾章 SEAL 的
// fills，用 compileEmergentItem/compileEmergentSkill 把券编译成实体，
// 再经 materializeFacts + applyResult 单一写边界落账。
// 护栏：isGameEpochStale 读档护栏；AI 失败/无填空/编译失败一律回退
// 暂定名确定性授予——路遇答应过的东西绝不因模型掉链子而蒸发。
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { withAI } from "../../engine/ports/withAI.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { parseSealJson } from "../../domain/rules/effects/sealVerifier.js";
import { compileEmergentItem } from "../../domain/rules/effects/compileEmergentItem.js";
import { compileEmergentSkill } from "../../domain/rules/effects/compileEmergentSkill.js";
import { materializeFacts } from "../../domain/rules/effects/materializeFacts.js";
import { nameWarrantFacts, patchesToChanges, composeVarTreeUpdaters } from "../../features/roadevent/settle.js";
import "../calls/registerAllPrompts.js";

const webAi = createWebAi();
const SEAL_MARK = "---SEAL---";

function splitNarrativeAndSeal(text) {
  const raw = String(text || "");
  const idx = raw.indexOf(SEAL_MARK);
  if (idx < 0) return { narrative: raw.trim(), sealText: "" };
  return { narrative: raw.slice(0, idx).trim(), sealText: raw.slice(idx + SEAL_MARK.length).trim() };
}

const QUALITY_ORDER = ["白", "绿", "蓝", "紫", "橙", "红"];
const qRank = (q) => Math.max(0, QUALITY_ORDER.indexOf(q));

// Review 修：编译产物两道验收——
// ①品阶/品类必须是掷出的那一张（图鉴 substitution 会拿低品真品顶替高品授信、
//   武学图鉴命中甚至无品阶闸，超品/降品/错类都回退暂定名按授信新铸）；
// ②玩家已持有同 id 物/武学时再授会被 materializeFacts 幂等静默跳过——
//   买货的钱已扣，货不能蒸发，回退暂定名另铸一件。
function compiledMatchesWarrant(compiled, warrant) {
  if (!compiled) return false;
  if (qRank(compiled.quality) !== qRank(warrant.quality)) return false;
  if (warrant.op === "GRANT_ITEM" && warrant.category && compiled.category !== warrant.category) return false;
  return true;
}

function alreadyOwned(compiled, warrant, state) {
  if (!compiled?.id) return false;
  if (warrant.op === "GRANT_ITEM") {
    return (state?.inv || []).some((e) => e && e.id === compiled.id);
  }
  return [...(state?.kungfu || []), ...(state?.skills || [])].some((e) => e && e.id === compiled.id);
}

// 券编译：fill 到位编译实体；缺 fill 或编译失败回退暂定名（与 WO-25O 同步段同口径）。
function compileHeldWarrants(heldWarrants, fills, luck, idSeed, state) {
  const compiledWarrants = {};
  const facts = [];
  const fallbackFacts = [];
  heldWarrants.forEach(({ warrant, fact }, i) => {
    const fill = fills?.[warrant.warrantId];
    let compiled = null;
    if (fill && typeof fill.name === "string" && fill.name.trim()) {
      try {
        compiled = warrant.op === "GRANT_ITEM"
          ? compileEmergentItem(warrant, fill, { luck })
          : compileEmergentSkill(warrant, fill);
      } catch { compiled = null; }
    }
    if (compiled && (!compiledMatchesWarrant(compiled, warrant) || alreadyOwned(compiled, warrant, state))) {
      compiled = null; // 品阶/品类/持有三道验收不过——回退 provisional 新铸
    }
    if (compiled) {
      compiledWarrants[warrant.warrantId] = compiled;
      compiledWarrants[fact.id || warrant.factId] = compiled;
      facts.push(fact);
    } else {
      fallbackFacts.push({ ...fact, _fbIndex: i });
    }
  });
  // 回退：暂定名照常落账（nameWarrantFacts 按 品阶+品类 确定性起名）。
  // Review 修：materializeFacts 的 BESTOW_SKILL 按名幂等去重——回退名「昆仑流紫品武学」
  // 跨回合必撞，重复购买会被静默吞掉（银两已扣）。撞名则按 idSeed 加确定性后缀
  // 另铸一门，保证玩家买到的东西一定到手。
  if (fallbackFacts.length) {
    const named = nameWarrantFacts(fallbackFacts.map(({ _fbIndex, ...f }) => f), idSeed);
    const ownedSkillNames = new Set(
      [...(state?.kungfu || []), ...(state?.skills || [])].map((e) => e?.name).filter(Boolean),
    );
    for (const f of named) {
      if (f.op === "BESTOW_SKILL" && f.skillName && ownedSkillNames.has(f.skillName)) {
        const suffix = String(idSeed).replace(/\D/g, "") || "0";
        f.skillName = `${f.skillName}·${suffix}`;
      }
    }
    facts.push(...named);
  }
  return { facts, compiledWarrants };
}

// 券账落盘钥匙：varTree.roadPendingWarrants[idSeed]——结算同步段写入（随存档），
// 授予时同一把 changes 清账。授予与清账原子进出同一次 apply，恰好一次：
// 存档快照要么两者都没带（读档补结重授）、要么都带了（无 pending 不重授）。
// 授予+清账一体化落地：materializeFacts → patches 折叠 → 复合清账更新器 →
// 单一 apply。正常演绎路径与读档补结共用；编译（fills 缺位回退暂定名）归调用方，
// 多笔 pending 券可合并成单次落盘——整表 changes 只 apply 一次，互不覆盖。
function applyWarrantSettlement({ facts, compiledWarrants, state, apply, clearIds = [] }) {
  const matResult = facts.length ? materializeFacts(state, facts, compiledWarrants) : null;
  if (!matResult) return false;
  const patchChanges = patchesToChanges(matResult.patches);
  const changes = { ...(matResult.changes || {}) };
  for (const [root, updater] of Object.entries(patchChanges)) {
    changes[root] = typeof changes[root] === "function"
      ? composeVarTreeUpdaters(updater, changes[root])
      : updater;
  }
  const clearRecord = (prev) => {
    if (!prev?.roadPendingWarrants) return prev;
    const rest = { ...prev.roadPendingWarrants };
    for (const id of clearIds) delete rest[id];
    if (Object.keys(rest).length === Object.keys(prev.roadPendingWarrants).length) return prev;
    const next = { ...prev, roadPendingWarrants: rest };
    if (!Object.keys(rest).length) delete next.roadPendingWarrants;
    return next;
  };
  changes.varTree = typeof changes.varTree === "function"
    ? composeVarTreeUpdaters(changes.varTree, clearRecord)
    : clearRecord;
  const logs = (matResult.logs || []).map((l) => (l?.text ? l : { t: "sys", text: String(l) }));
  if (matResult.receipts?.length && logs.length) {
    logs[logs.length - 1] = { ...logs[logs.length - 1], receipts: matResult.receipts };
  }
  if (Object.keys(changes).length || logs.length) {
    apply({ feature: "roadEvent.resolution", changes, logs });
    return true;
  }
  return false;
}

// 读档补结：varTree 里挂着未结的券（存档窗口丢奖修复）——保底确定性授予
// （fills=null 回退暂定名，AI 演绎早已散场，绝不白扣钱），同一把 changes 清账。
// 同步在 restoreSnapshot 事务内跑完，无异步缝隙，无需 epoch 守卫。
export function settlePendingWarrantsAfterLoad({
  getState = () => gameStore.getState(),
  apply = (result) => applyResult(featureCtx(), result, { background: true, feature: "roadEvent.resolution" }),
} = {}) {
  const state = getState();
  const pending = state?.varTree?.roadPendingWarrants;
  if (!pending || typeof pending !== "object") return false;
  const luck = state?.char?.special?.气运 ?? 5;
  // 多笔 pending 合并单次落盘：materializeFacts 的 inv/kungfu/skills 是整表
  // changes——逐笔 apply 会互相覆盖，先各按 idSeed 编译再一把落账一次清账。
  const allFacts = [];
  const mergedCompiled = {};
  const clearIds = [];
  for (const [idSeed, rec] of Object.entries(pending)) {
    const held = Array.isArray(rec?.heldWarrants) ? rec.heldWarrants : [];
    if (!held.length) continue;
    const { facts, compiledWarrants } = compileHeldWarrants(held, null, luck, idSeed, state);
    allFacts.push(...facts);
    Object.assign(mergedCompiled, compiledWarrants);
    clearIds.push(idSeed);
  }
  // 跨条目武学名撞：compileHeldWarrants 的后缀闸只看授予前的持有表——同一批
  // 多笔同品同窗兜底武学撞名，materializeFacts 按名幂等会吞掉后一笔（钱已扣）。
  // 落盘前再走一遍名撞后缀（沿用 idSeed 数字口径，批次内确定性）。
  const ownedSkillNames = new Set(
    [...(state?.kungfu || []), ...(state?.skills || [])].map((e) => e?.name).filter(Boolean),
  );
  allFacts.forEach((f, fi) => {
    if (f.op === "BESTOW_SKILL" && f.skillName) {
      if (ownedSkillNames.has(f.skillName)) f.skillName = `${f.skillName}·${fi}`;
      ownedSkillNames.add(f.skillName);
    }
  });
  if (!clearIds.length) return false;
  return applyWarrantSettlement({ facts: allFacts, compiledWarrants: mergedCompiled, state, apply, clearIds });
}

export function startRoadResolution({ roll, outcome, heldWarrants = [] }, {
  getState = () => gameStore.getState(),
  canAsk = hasApiKey,
  getApiCfg = () => sessionUiStore.getState().apiCfg,
  ask = null, // 测试注入桩；(ctx) => Promise<{text}>
  apply = (result) => applyResult(featureCtx(), result, { background: true, feature: "roadEvent.resolution" }),
} = {}) {
  if (!roll?.eventId) return false;
  const epoch = getGameEpoch();
  const isStale = () => isGameEpochStale(epoch);
  const luck = getState()?.char?.special?.气运 ?? 5;
  const idSeed = `${roll.eventId}_${roll.turn}`;
  const ctx = {
    roll, outcome,
    warrants: heldWarrants.map((h) => h.warrant),
    cfg: getApiCfg(),
  };

  // 叙事上屏 + 券落账共用一个落地函数，成败路径都走它，保证恰好一次授予。
  const settleWarrants = (fills) => {
    if (!heldWarrants.length) return;
    if (isStale()) return;
    const state = getState();
    const { facts, compiledWarrants } = compileHeldWarrants(heldWarrants, fills, luck, idSeed, state);
    applyWarrantSettlement({ facts, compiledWarrants, state, apply, clearIds: [idSeed] });
  };

  (async () => {
    try {
      if (!canAsk()) { settleWarrants(null); return false; }
      const { text } = ask
        ? await ask(ctx)
        : await withAI("road.resolution", ctx, {
          ai: webAi,
          apiCfg: ctx.cfg,
          modelOptions: { disableThinking: true },
        });
      if (isStale()) return false;
      const { narrative, sealText } = splitNarrativeAndSeal(text);
      const sealData = sealText ? parseSealJson(sealText) : null;
      if (narrative) {
        apply({
          feature: "roadEvent.resolution",
          changes: {},
          logs: [{ t: "desc", text: narrative }],
        });
      }
      settleWarrants(sealData?.fills || null);
      return true;
    } catch {
      // 模型掉链：叙事降级无妨，券面器物必须保底落账。
      try { settleWarrants(null); } catch { /*  stale 后状态已换账，放弃 */ }
      return false;
    }
  })();
  return true;
}
