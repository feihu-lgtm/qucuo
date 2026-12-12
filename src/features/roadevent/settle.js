// WO-25O：路遇可行之事结算——玩家点击按钮或照抄输入后，挂起的路遇在这里
// 确定性了结。产出 applyResult 形状（changes/logs），由 resolveIntent 经
// applyLocal 单一边界落账；materializeFacts 的 patches 按根切片折叠成
// 函数式更新器塞进 changes，不新增任何直写。天机券编译（warrant 具名）
// 归 WO-25Q，本通道传空券表——warrant 事实按 materializeFacts 既有兜底处理。
import { resolveRoadEvent, roadEventWrites, buildRoadEventWritesResult } from "../../domain/rules/livingWorld/roadEvents.js";
import { materializeFacts } from "../../domain/rules/effects/materializeFacts.js";
import { applyPatches } from "../../domain/rules/state/applyPatches.js";
import { statePath } from "../../domain/rules/state/paths.js";

// 输入匹配（B14 修：编号写法全谱系）。按钮照抄 label 直发；手敲认——
//   阿拉伯 1/2/3、全角１２３、中文 一二三、「选一/选1/选１」、「第一个/第二个/第三个」、
//   「1.」「1、」等带缀编号、选项原文（精确/双向包含）。
// 编号只取整句或前缀缀式——嵌在长句里的孤立数字不猜（「走1号栈道」不是选项）。
const ROAD_DIGIT_INDEX = {
  "1": 0, "2": 1, "3": 2,
  "１": 0, "２": 1, "３": 2,
  "一": 0, "二": 1, "三": 2,
};
// 前缀缀式：选/第/选第 + 编号 + 可选的 个/项/条/种/./、/。 收尾（全句须就此完结或仅余标点）
const ROAD_PREFIXED_RE = /^(?:选|第|选第)\s*([123１２３一二三])\s*[个项条种]?\s*[.、。．]?$/;
// 后缀缀式：编号 + ./、/。/个/项（全句须就此完结或仅余标点）
const ROAD_SUFFIXED_RE = /^([123１２３一二三])\s*[.、。．个项]\s*$/;

export function matchRoadEventChoice(roll, cmd) {
  if (!roll?.options?.length || !cmd) return null;
  const text = String(cmd).trim();
  if (!text) return null;
  // 编号谱系：整句直写 / 前缀缀式 / 后缀缀式
  let digitHit = ROAD_DIGIT_INDEX[text] ?? null;
  if (digitHit == null) {
    const m = ROAD_PREFIXED_RE.exec(text) || ROAD_SUFFIXED_RE.exec(text);
    if (m) digitHit = ROAD_DIGIT_INDEX[m[1]] ?? null;
  }
  if (digitHit != null && roll.options[digitHit]) return roll.options[digitHit].key;
  // 选项原文匹配（Review 七轮定论）：只认逐字精确照抄——label 原文或按钮上
  // 印的 displayLabel 原文（带检定/成数括注），一字不多一字不少。不做任何
  // 嵌句/截断/括注剥落猜测：嵌句在否定句式上颠倒志愿（前五轮实证），头部
  // 截断撞真实指令（「不动」撞「不动古物」），括注剥落给玩家自写的括注
  // 批注开门（「交买路钱（非我所愿）」）。玩家有按钮点击、编号谱系、
  // 照抄原文三条确定性通道，宽严之间取永不误判。
  for (const option of roll.options) {
    const label = String(option.label || "").trim();
    const display = String(option.displayLabel || "").trim();
    if (label && text === label) return option.key;
    if (display && text === display) return option.key;
  }
  return null;
}

export function composeVarTreeUpdaters(...updaters) {
  const list = updaters.filter((u) => typeof u === "function");
  if (!list.length) return null;
  return (prev) => list.reduce((tree, fn) => fn(tree), prev);
}

// patches → changes：按根切片分组，每根折成一个函数式更新器（与 commitPatches
// 同语义，但产物走 applyResult 的 changes 通道而不是直调 setter）。
export function patchesToChanges(patches) {
  const groups = new Map();
  for (const patch of patches || []) {
    const root = statePath(patch?.path)?.[0];
    if (!root) continue;
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(patch);
  }
  const changes = {};
  for (const [root, list] of groups) {
    changes[root] = (prev) => applyPatches({ [root]: prev }, list).state[root];
  }
  return changes;
}

// 天机券暂定名（WO-25Q 的 AI 尾章填名上线前的兜底）：warrant 事实只有
// category/quality/school 没有名字，materializeFacts 缺名即拒授——买货变
// 「扣了银两没交货」。这里按品阶+品类确定性起名，事实不再落空；名字是
// 通用档（「精铸兵刃」），Q 的两段式叙事会用 AI 具名顶替本通道。
const QUALITY_PREFIX = { 白: "粗制", 绿: "青钢", 蓝: "精铸", 紫: "名贵", 橙: "稀世", 红: "传世" };
const CATEGORY_NOUN = { weapon: "兵刃", armor: "护甲", accessory: "饰物", misc: "什物" };
export function nameWarrantFacts(facts, idSeed = "") {
  return (facts || []).map((fact, index) => {
    if (!fact?.op) return fact;
    // 路遇事实天生无 id——materializeFacts 的兜底武学 id 取 `kf_fallback_${fact.id||"x"}`，
    // 无 id 则件件同号「kf_fallback_x」，第二次奇遇武学被当已习得静默吞掉。
    // 按事件+回合+序号补确定性 id：同事实重放幂等，不同事实永不撞号。
    const withId = fact.id || !idSeed ? fact : { ...fact, id: `roadfact_${idSeed}_${index}` };
    if (withId.op === "GRANT_ITEM" && withId.warrant && !withId.itemName) {
      const prefix = QUALITY_PREFIX[withId.quality] || "粗制";
      const noun = CATEGORY_NOUN[withId.category] || "什物";
      return { ...withId, itemName: `${prefix}${noun}` };
    }
    if (withId.op === "BESTOW_SKILL" && withId.warrant && !withId.skillName) {
      const school = withId.school && withId.school !== "散人" ? `${withId.school}流` : "佚名";
      return { ...withId, skillName: `${school}${withId.quality || "白"}品武学` };
    }
    return withId;
  });
}

// 囊中羞涩护栏——按「同批代价+好处」辨交易，不按自愿/被迫也不按货品形状：
//   交易：银两负流水与任何非损失好处同批（买刀/学艺/香火换福报/讨价失败照价买——
//     失败档里也有交易）。付不起全价则整笔不成立，全部撤销（不付不得两讫），
//     落账重要度同步降级（见下 writes 处），不让被撤销的好处进编年史。
//   纯代价：银两负流水不带好处（劫匪罚没/买路钱/赔偿）——与购买力无关，
//     永远照扣钳到零：买路钱有多少被拿走多少，绝不因穷免罚。
//   纯好处：无银两代价，护栏不碰。
const LOSS_OPS = (f) => {
  if (!f?.op) return false;
  if (f.op === "CHANGE_VITALS_SILVER") return (f.moneyDelta || 0) < 0 || (f.hpDelta || 0) < 0 || (f.karmaDelta || 0) < 0 || (f.jieDelta || 0) < 0;
  if (f.op === "FACTION_REP") return (f.delta || 0) < 0;
  if (f.op === "MUTATE_SOCIAL") return (f.affectionDelta || 0) < 0;
  if (f.op === "SHIFT_SPECIAL_STAT") return (f.delta || 0) < 0;
  if (f.op === "APPLY_CONDITION") return !!f.negative;
  if (f.op === "FACTION_TENSION") return (f.delta || 0) > 0; // 张力升温是坏事
  return false;
};
function dropUnaffordablePurchase(facts, state) {
  const list = facts || [];
  const cost = list
    .filter((f) => f?.op === "CHANGE_VITALS_SILVER" && (f.moneyDelta || 0) < 0)
    .reduce((sum, f) => sum + Math.abs(f.moneyDelta), 0);
  if (!cost) return { facts: list, dropped: false };
  const hasBenefit = list.some((f) => f?.op && f.op !== "CHANGE_VITALS_SILVER" && !LOSS_OPS(f));
  if (!hasBenefit) return { facts: list, dropped: false }; // 纯代价：罚没/买路钱照扣
  const silver = state?.char?.money ?? 0;
  if (silver >= cost) return { facts: list, dropped: false };
  return { facts: [], dropped: true };
}

const WARRANT_OPS = new Set(["GRANT_ITEM", "BESTOW_SKILL"]);

// WO-25Q：warrant 事实合成天机券——同步段只落确定性事实，券面器物/武学等
// 第二段说书人尾章填名后编译落账（券 id 确定性：同事件同回合同序号重放幂等）。
export function synthesizeWarrants(facts, roll) {
  const held = [];
  const plain = [];
  let index = 0;
  for (const fact of facts || []) {
    if (fact?.op && WARRANT_OPS.has(fact.op) && fact.warrant) {
      const warrantId = `rdw_${roll.eventId}_${roll.turn}_${index}`;
      held.push({
        warrant: {
          warrantId, factId: fact.id || warrantId, op: fact.op,
          quality: fact.quality, category: fact.category, school: fact.school,
          growthMode: fact.growthMode,
          origin: { turn: roll.turn, source: "roadEvent", eventId: roll.eventId },
          conditional: false,
        },
        fact,
      });
      index += 1;
    } else {
      plain.push(fact);
    }
  }
  return { held, plain };
}

export function settleRoadEventChoice({ roll, optionKey, state, rng = Math.random, luck }) {
  const outcome = resolveRoadEvent(roll, optionKey, state, { rng, luck });
  const named = nameWarrantFacts(outcome.facts, `${roll.eventId}_${roll.turn}`);
  const { facts: affordableFacts, dropped } = dropUnaffordablePurchase(named, state);
  const { held, plain } = synthesizeWarrants(affordableFacts, roll);
  const facts = plain;
  const matResult = facts?.length ? materializeFacts(state, facts, {}) : null;
  // 交易被撤销的 outcome 对世界记账也得是撤销后的样子——否则 major 判定
  // 拿着已被丢弃的好处（同伴/高品武学）把一场没成交的买卖抬进编年史。
  const writesOutcome = dropped ? { ...outcome, facts: [] } : outcome;
  const writesResult = buildRoadEventWritesResult(roadEventWrites(roll, writesOutcome), state);

  const patchChanges = patchesToChanges(matResult?.patches);
  const changes = { ...(matResult?.changes || {}), ...(writesResult?.changes || {}) };
  // writesResult 的 flags 是按结算前快照拼好的整数组——落成函数式更新器，
  // 防跨回合 clobber，也好与 patches 折出的同根更新器复合。
  if (Array.isArray(changes.flags)) {
    const addFlags = changes.flags.filter((f) => !(state?.flags || []).includes(f));
    changes.flags = (prev) => [...new Set([...(Array.isArray(prev) ? prev : []), ...addFlags])];
  }
  for (const [root, updater] of Object.entries(patchChanges)) {
    changes[root] = typeof changes[root] === "function"
      ? composeVarTreeUpdaters(updater, changes[root])
      : updater;
  }

  // 券账持久化（存档窗口丢奖修复）：heldWarrants 随 varTree 落盘——
  // 演绎未完时存档读档，券账仍在，读档后补结保底授予；演绎正常完成则
  // 由 settleWarrants 同一把 changes 清账。授予与清账原子，恰好一次。
  if (!dropped && held.length) {
    const idSeed = `${roll.eventId}_${roll.turn}`;
    const persistWarrants = (prev) => ({
      ...(prev || {}),
      roadPendingWarrants: {
        ...(prev?.roadPendingWarrants || {}),
        [idSeed]: { roll: { eventId: roll.eventId, turn: roll.turn }, heldWarrants: held },
      },
    });
    changes.varTree = typeof changes.varTree === "function"
      ? composeVarTreeUpdaters(changes.varTree, persistWarrants)
      : persistWarrants;
  }

  const option = roll.options?.find((o) => o.key === optionKey);
  const verdict = outcome.success == null
    ? `你就此别过「${option?.label || "离开"}」，这段路遇翻篇了。`
    : option?.check
      ? `${option?.label || ""}：${option.check}检定${outcome.success ? "过了" : "没过"}。`
      : `${option?.label || ""}：${outcome.success ? "办成了" : "没办成"}。`;
  const logs = [{ t: "sys", text: `  ${verdict}` },
    ...(dropped ? [{ t: "sys", text: "  囊中羞涩，这笔交易终究没能谈成。" }] : []),
    ...(matResult?.logs || []).map((l) => (l?.text ? l : { t: "sys", text: String(l) }))];
  if (matResult?.receipts?.length) {
    logs[logs.length - 1] = { ...logs[logs.length - 1], receipts: matResult.receipts };
  }
  return {
    changes, logs, outcome,
    heldWarrants: dropped ? [] : held,
    resolutionOutcome: writesOutcome,
  };
}
