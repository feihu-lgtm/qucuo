// COMBAT-3 车轮战（Gauntlet）引擎：场上恒 ≤ FIELD_MAX 对 FIELD_MAX，倒下的人原位由队列替补，
// 一方场上与队列全倒即败；分波战打完一波进喘息段，可续战（carryHp 时气血、内力原样带入下一波）或突围。
// 单回合结算原样交给 teamBattleEngine.runTeamTurn，本层只管换人、换波与胜负，不另算伤害。
import { createRng, getRngState, setRngState, setSeed } from "../../../utils/rng.js";
import { attributeCheck, checkSeed } from "../checks/attributeCheck.js";
import { factionOfDistrict, factionRepOf } from "../economy/factionRep.js";
import { makeTransientOutlaw } from "../livingWorld/streetCrime.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";
import { FACTION_EDGES, factionRippleDeltas, isFactionNode, isOutlawNode } from "../../data/factions/factionWeb.js";
import { OUTLAW_BY_ID, outlawGroupsAt } from "../../data/livingWorld/outlawGroups.js";
import { runTeamTurn, decideUnitMove, decideUnitTarget } from "./teamBattleEngine.js";
import { resolveItemIntents } from "./battleItems.js";
import { buildEnemyUnit } from "./teamUnits.js";
import { formatClashFact } from "./clashFact.js";
import { vitalityTier } from "./vitalityScale.js";

export const FIELD_MAX = 2;
export const GAUNTLET_PHASE = Object.freeze({ FIGHT: "fight", BREATHER: "breather", OVER: "over" });

const alive = (u) => !!u?.alive;
const lastId = (units) => units.map((u) => u.id);

// 原位替补：倒下的人被队列头顶替时退场进 fallen；队列空了倒下者留场。场上不足 fieldMax 时也从队列补满。
export function refillField(field, queue, fieldMax = FIELD_MAX) {
  const pending = [...queue];
  const fallen = [];
  const entered = [];
  const next = field.map((u) => {
    if (alive(u) || !pending.length) return u;
    const sub = pending.shift();
    fallen.push(u);
    entered.push(sub.id);
    return sub;
  });
  while (next.filter(alive).length < fieldMax && pending.length) {
    const sub = pending.shift();
    const hole = next.findIndex((u) => !alive(u));
    if (hole >= 0) next[hole] = sub; else next.push(sub);
    entered.push(sub.id);
  }
  return { field: next, queue: pending, fallen, entered };
}

// 己方替补（COMP-1 团战，Review 修）：玩家单位（id = "player"）永远钉在原位——倒了也留着倒地态，
// 绝不让替补顶进玩家那一格（否则结算时把替补的招式与余血当成玩家的）。只有同伴的空位由队列补，
// 同伴最多占 fieldMax - 1 格。没有玩家单位（纯同伴阵）时照常 refillField。
export const PLAYER_UNIT_ID = "player";
export function refillAllyField(field, queue, fieldMax = FIELD_MAX) {
  const list = Array.isArray(field) ? field : [];
  const player = list.find((u) => u?.id === PLAYER_UNIT_ID);
  if (!player) return refillField(list, queue, fieldMax);
  const others = list.filter((u) => u?.id !== PLAYER_UNIT_ID);
  const res = refillField(others, queue, Math.max(0, fieldMax - 1));
  return { ...res, field: [player, ...res.field] };
}

const sumMaxHp = (units) => units.reduce((s, u) => s + (u.hp?.[1] || 0), 0);
const splitField = (units, fieldMax) => ({ field: units.slice(0, fieldMax), queue: units.slice(fieldMax) });

// waves：敌方分波数组；缺省则 enemies 整体一波（车轮：上两人，其余排队）。
export function createGauntlet({ allies = [], enemies = [], waves = null, carryHp = true, fieldMax = FIELD_MAX } = {}) {
  const waveList = (waves && waves.length ? waves : [enemies]).map((w) => [...w]);
  const ally = splitField(allies, fieldMax);
  const enemy = splitField(waveList[0] || [], fieldMax);
  return {
    fieldMax, carryHp,
    allyField: ally.field, allyQueue: ally.queue,
    enemyField: enemy.field, enemyQueue: enemy.queue,
    waves: waveList.slice(1), waveIndex: 0,
    maxHp: { ally: sumMaxHp(allies), enemy: sumMaxHp(waveList.flat()) },
    fallen: [], lootPool: [], usedItems: [],
    round: 0, phase: GAUNTLET_PHASE.FIGHT, outcome: null,
  };
}

// 与 TeamDuelScreen 同口径：本回合登记了招的单位把招式类型追加进 history（avoidRepeat 依据）。
export function appendMoveHistory(units, intents) {
  return units.map((u) => (intents[u.id]?.move ? { ...u, history: [...(u.history || []), intents[u.id].move.type] } : u));
}

const sideDown = (field, queue) => !field.some(alive) && !queue.some(alive);

function judge(state) {
  const allyDown = sideDown(state.allyField, state.allyQueue);
  const enemyDown = sideDown(state.enemyField, state.enemyQueue);
  if (allyDown && enemyDown) return { ...state, phase: GAUNTLET_PHASE.OVER, outcome: "draw" };
  if (allyDown) return { ...state, phase: GAUNTLET_PHASE.OVER, outcome: "lose" };
  if (!enemyDown) return state;
  if (state.waves.length) return { ...state, phase: GAUNTLET_PHASE.BREATHER };
  return { ...state, phase: GAUNTLET_PHASE.OVER, outcome: "win" };
}

// 一回合：场上单位交 runTeamTurn 结算，记招式历史，倒下者原位替补，再判胜负/换波。
export function stepGauntlet(state, intents) {
  if (state.phase !== GAUNTLET_PHASE.FIGHT) return { state, turnLog: [], entered: [] };
  const pre = resolveItemIntents({ allyField: state.allyField, enemyField: state.enemyField, intents });
  intents = pre.intents;
  const { updatedAlly, updatedEnemy, turnLog } = runTeamTurn(pre.allyField, pre.enemyField, intents);
  turnLog.unshift(...pre.itemLogs);
  const a = refillField(appendMoveHistory(updatedAlly, intents), state.allyQueue, state.fieldMax);
  const e = refillField(appendMoveHistory(updatedEnemy, intents), state.enemyQueue, state.fieldMax);
  const next = judge({
    ...state,
    allyField: a.field, allyQueue: a.queue, enemyField: e.field, enemyQueue: e.queue,
    fallen: [...state.fallen, ...a.fallen, ...e.fallen],
    round: state.round + 1,
    usedItems: pre.usedItemNames.length ? [...state.usedItems, ...pre.usedItemNames] : state.usedItems,
  });
  return { state: next, turnLog, entered: [...a.entered, ...e.entered] };
}

// 喘息段用掉的药酒/干粮：只回气血不过上限，并记进 usedItems（跨波继承）。
export function breatherHeal(state, unitId, amount, itemName) {
  if (state.phase !== GAUNTLET_PHASE.BREATHER || !(amount > 0)) return state;
  let hit = false;
  const heal = (u) => {
    if (u.id !== unitId || !alive(u)) return u;
    hit = true;
    return { ...u, hp: [Math.min(u.hp[1], u.hp[0] + amount), u.hp[1]] };
  };
  const allyField = state.allyField.map(heal);
  const allyQueue = state.allyQueue.map(heal);
  if (!hit) return state;
  return { ...state, allyField, allyQueue, usedItems: itemName ? [...state.usedItems, itemName] : state.usedItems };
}

const restore = (u) => (alive(u) ? { ...u, hp: [u.hp[1], u.hp[1]], energy: [u.energy[1], u.energy[1]] } : u);

// 喘息抉择：press 迎下一波，retreat 见好就收（outcome=retreat，lootPool 保留）。
export function nextWave(state, choice = "press") {
  if (state.phase !== GAUNTLET_PHASE.BREATHER) return state;
  if (choice === "retreat") return { ...state, phase: GAUNTLET_PHASE.OVER, outcome: "retreat" };
  const [wave, ...rest] = state.waves;
  const allies = [...state.allyField, ...state.allyQueue].filter(alive).map(state.carryHp ? (u) => u : restore);
  const ally = splitField(allies, state.fieldMax);
  const enemy = splitField(wave, state.fieldMax);
  return {
    ...state,
    allyField: ally.field, allyQueue: ally.queue,
    enemyField: enemy.field, enemyQueue: enemy.queue,
    fallen: [...state.fallen, ...[...state.allyField, ...state.enemyField].filter((u) => !alive(u))],
    waves: rest, waveIndex: state.waveIndex + 1, phase: GAUNTLET_PHASE.FIGHT,
  };
}

export const addLoot = (state, items = []) => (items.length ? { ...state, lootPool: [...state.lootPool, ...items] } : state);

// 一方剩余气血占开局总气血的比例（已退场的倒下者也算在分母里），供回合上限判胜负与 C 判残血。
export function sideVitality(state, side) {
  const units = survivorsOf(state, side);
  const max = state.maxHp?.[side] ?? sumMaxHp(units);
  if (!max) return 0;
  return units.reduce((s, u) => s + (alive(u) ? Math.max(0, u.hp[0]) : 0), 0) / max;
}

function autoIntents(actors, opponents) {
  const intents = {};
  const targets = opponents.filter(alive);
  for (const u of actors.filter(alive)) {
    const move = decideUnitMove(u, { npcHistory: u.history, npcEnergy: u.energy[0], forbidDefense: u.defenseBroken });
    if (move) intents[u.id] = { move, targetId: decideUnitTarget(targets) };
  }
  return intents;
}

// 双方全托管跑完整场（NPC 对 NPC，或 C 选项先算战况）。用给定种子跑共享 RNG，结束后恢复，
// 不改变玩家后续的随机序列。到回合上限按剩余气血占比判胜负；喘息段一律续战。
export function autoRunGauntlet(state, { seed, maxRounds = 40 } = {}) {
  if (!Number.isInteger(seed) || seed !== (seed >>> 0)) throw new RangeError("车轮战种子须为 32 位无符号整数");
  const previous = getRngState();
  setSeed(seed);
  try {
    let s = state;
    const log = [];
    while (s.phase !== GAUNTLET_PHASE.OVER && s.round < maxRounds) {
      if (s.phase === GAUNTLET_PHASE.BREATHER) { s = nextWave(s, "press"); continue; }
      const intents = { ...autoIntents(s.allyField, s.enemyField), ...autoIntents(s.enemyField, s.allyField) };
      const step = stepGauntlet(s, intents);
      log.push({ round: step.state.round, turnLog: step.turnLog, entered: step.entered, ally: lastId(step.state.allyField), enemy: lastId(step.state.enemyField) });
      s = step.state;
    }
    if (s.phase !== GAUNTLET_PHASE.OVER) {
      const a = sideVitality(s, "ally");
      const b = sideVitality(s, "enemy");
      s = { ...s, phase: GAUNTLET_PHASE.OVER, outcome: a === b ? "draw" : a > b ? "win" : "lose" };
    }
    return { state: s, log };
  } finally {
    setRngState(previous);
  }
}

export const survivorsOf = (state, side) => (side === "ally" ? [...state.allyField, ...state.allyQueue] : [...state.enemyField, ...state.enemyQueue, ...state.waves.flat()]).filter(alive);

// ── 大世界随机冲突 + A/B/C/D 四路站队（确定性）。
// 冲突双方取自 factionWeb 的 foe 关系边（势力或暗流），站队结算按 factionRippleDeltas 走声誉涟漪：
// 帮谁打赢，就等于给落败一方记 -STANCE_REP 的涟漪（其盟友连带受损、其仇家连带记好）。
// 结算只认这里的纯函数；AI 只按 gauntletReportSkeleton 的六段事实写叙事，失败不影响结算。
// perSide × waves = 每方总人数；场上恒 ≤2，其余排队或分波上。
export const CONFLICT_KINDS = Object.freeze({
  treasure: Object.freeze({ label: "夺宝混战", perSide: 2, waves: 1, prizes: Object.freeze(["传世锅具", "奇珍", "《三江天烹录》残页"]) }),
  arena: Object.freeze({ label: "摆擂踢馆", perSide: 1, waves: 3, prizes: Object.freeze(["擂台彩头"]) }),
  feud: Object.freeze({ label: "势力火并", perSide: 3, waves: 1, prizes: Object.freeze([]) }),
  ambush: Object.freeze({ label: "劫镖截杀", perSide: 2, waves: 2, prizes: Object.freeze(["镖货", "花轿嫁妆", "怀中秘本"]) }),
});
export const CONFLICT_KIND_IDS = Object.freeze(Object.keys(CONFLICT_KINDS));
export const STANCE_IDS = Object.freeze(["A", "B", "C", "D"]);
export const STANCE_REP = 10;
export const MEDIATE_REP = 5;
export const HOSTILE_REP = -60;
export const LOOT_DC = 6;
export const MEDIATE_DC = 7;

const pick = (list, rng) => (list.length ? list[Math.floor(rng() * list.length)] : null);
export const nodeLabel = (node) => (isOutlawNode(node) ? OUTLAW_BY_ID[node].label : node);
const foeEdges = FACTION_EDGES.filter((e) => e.kind === "foe");
const bothFactions = (e) => isFactionNode(e.from) && isFactionNode(e.to);
const touches = (e, nodes) => nodes.has(e.from) || nodes.has(e.to);

function pickPair(kind, local, rng) {
  const near = foeEdges.filter((e) => touches(e, local));
  const prefer = {
    feud: near.filter(bothFactions),
    treasure: near.filter((e) => isOutlawNode(e.from) || isOutlawNode(e.to)),
  }[kind] || near;
  const edge = pick(prefer.length ? prefer : near.length ? near : foeEdges, rng);
  return local.has(edge.to) && !local.has(edge.from) ? [edge.to, edge.from] : [edge.from, edge.to];
}

// 擂主/镖主是本地势力，对家取其仇敌；没有本地势力时退回 foe 边。
function hostPair(kind, local, localFaction, rng) {
  if (kind === "ambush") {
    const host = localFaction || "康巴马帮";
    const robbers = [...local].filter(isOutlawNode);
    const robber = pick(robbers.length ? robbers : foeEdges.map((e) => e.from).filter(isOutlawNode), rng);
    return [host, robber];
  }
  if (!localFaction) return pickPair(kind, local, rng);
  const rivals = foeEdges.filter((e) => touches(e, new Set([localFaction]))).map((e) => (e.from === localFaction ? e.to : e.from));
  return rivals.length ? [localFaction, pick(rivals, rng)] : pickPair(kind, local, rng);
}

export function rollWorldConflict({ district, seed, kind = null } = {}) {
  if (!district) throw new TypeError("冲突须指明据点");
  const rng = createRng(checkSeed(`conflict|${district}|${seed}`)).random;
  const kindId = CONFLICT_KINDS[kind] ? kind : pick(CONFLICT_KIND_IDS, rng);
  const def = CONFLICT_KINDS[kindId];
  const localFaction = factionOfDistrict(district);
  const local = new Set([...outlawGroupsAt(district).map((g) => g.id), ...(localFaction ? [localFaction] : [])]);
  const [a, b] = kindId === "arena" || kindId === "ambush" ? hostPair(kindId, local, localFaction, rng) : pickPair(kindId, local, rng);
  return {
    id: `conflict_${district}_${seed}`,
    kind: kindId, label: def.label, district, seed: String(seed),
    sideA: { node: a, label: nodeLabel(a) },
    sideB: { node: b, label: nodeLabel(b) },
    prize: pick(def.prizes, rng),
    perSide: def.perSide, waves: def.waves,
  };
}

const SEATS = ["甲", "乙", "丙", "丁", "戊", "己"];

// 一方参战者（NPC 数据，按波分组）。战斗数据按冲突种子固化，跑完恢复共享 RNG。
export function conflictWaves(conflict, sideKey) {
  const side = sideKey === "A" ? conflict.sideA : conflict.sideB;
  const seed = checkSeed(`${conflict.id}|${sideKey}`);
  const rng = createRng(seed).random;
  const previous = getRngState();
  setSeed(seed);
  try {
    const taken = new Set();
    const total = conflict.perSide * conflict.waves;
    const people = Array.from({ length: total }, (_, i) => {
      const base = isOutlawNode(side.node)
        ? makeTransientOutlaw(OUTLAW_BY_ID[side.node], { rng, district: conflict.district, time: `${conflict.seed}_${sideKey}${i}`, taken })
        : { id: `${conflict.id}_${sideKey}${i}`, name: `${side.label}门人·${SEATS[i]}`, brief: `${side.label}门下`, levelCap: 2, faction: side.node, carry: [] };
      taken.add(base.name);
      return ensureNpcCombatData({ ...base, id: `${conflict.id}_${sideKey}${i}` }, { levelCap: base.levelCap });
    });
    return Array.from({ length: conflict.waves }, (_, w) => people.slice(w * conflict.perSide, (w + 1) * conflict.perSide));
  } finally {
    setRngState(previous);
  }
}

const sideOf = (conflict, key) => (key === "A" ? conflict.sideA : conflict.sideB);
const other = (key) => (key === "A" ? "B" : "A");

export function stanceOptions(conflict, varTree) {
  const join = (key) => {
    const { node, label } = sideOf(conflict, key);
    const hostile = isFactionNode(node) && factionRepOf(varTree, node) <= HOSTILE_REP;
    return {
      id: key, label: `帮${label}`, enabled: !hostile,
      reason: hostile ? `${label}视你为仇，不肯收你帮手` : "",
      preview: factionRippleDeltas(sideOf(conflict, other(key)).node, -STANCE_REP),
    };
  };
  return [
    join("A"), join("B"),
    { id: "C", label: "坐山观虎斗", enabled: true, reason: "", preview: {} },
    { id: "D", label: "趁乱摸宝或出面劝和", enabled: true, reason: "", preview: {} },
  ];
}

const toUnits = (side) => (npcs) => npcs.map((n, i) => ({ ...buildEnemyUnit(n, i), side }));

// 站队结算方案（纯函数）。返回的 allyNpcs/enemyWaves 交给战斗界面或 createGauntlet；win 时按 ripples 记声誉。
// D 需带 intent："loot" 摸宝（智谋+身法两检都过才得手，否则遭双边围攻）、"mediate" 劝和（魅力检定，威望每 20 点 +1）。
export function resolveStance(conflict, stance, { varTree = {}, attrs = {}, intent = "loot" } = {}) {
  if (!STANCE_IDS.includes(stance)) throw new RangeError(`未知站队：${stance}`);
  const base = { conflictId: conflict.id, stance };
  if (stance === "A" || stance === "B") {
    const opt = stanceOptions(conflict, varTree).find((o) => o.id === stance);
    if (!opt.enabled) return { ...base, mode: "refused", reason: opt.reason };
    return {
      ...base, mode: "gauntlet",
      allyNpcs: conflictWaves(conflict, stance).flat(),
      enemyWaves: conflictWaves(conflict, other(stance)),
      ripplesOnWin: [{ target: sideOf(conflict, other(stance)).node, delta: -STANCE_REP }],
    };
  }
  if (stance === "C") return { ...base, ...watchFight(conflict) };
  const seed = `${conflict.id}|D|${intent}`;
  if (intent === "mediate") {
    const bonus = Math.floor((Number(varTree?.世界?.威望) || 0) / 20);
    const check = attributeCheck(attrs, "魅力", { dc: MEDIATE_DC, seed, bonus });
    if (!check.success) return { ...base, mode: "rebuffed", checks: [check] };
    return { ...base, mode: "mediate", checks: [check], ripples: [conflict.sideA.node, conflict.sideB.node].map((target) => ({ target, delta: MEDIATE_REP })) };
  }
  if (!conflict.prize) return { ...base, mode: "nothing", reason: "场上无宝可摸" };
  const checks = [attributeCheck(attrs, "智谋", { dc: LOOT_DC, seed }), attributeCheck(attrs, "身法", { dc: LOOT_DC, seed })];
  if (checks.every((c) => c.success)) return { ...base, mode: "loot", checks, prize: conflict.prize };
  const a = conflictWaves(conflict, "A");
  const b = conflictWaves(conflict, "B");
  return {
    ...base, mode: "gauntlet", checks, allyNpcs: [],
    enemyWaves: a.map((w, i) => [...w, ...(b[i] || [])]),
    ripplesOnWin: [],
  };
}

// C：先把甲乙两方托管打完（同冲突种子必同战况），再看是走人还是下场收割残血的胜方。
function watchFight(conflict) {
  const npcsA = conflictWaves(conflict, "A");
  const npcsB = conflictWaves(conflict, "B");
  const fieldMax = Math.min(FIELD_MAX, conflict.perSide);
  const g = createGauntlet({ allies: toUnits("ally")(npcsA.flat()), waves: npcsB.map(toUnits("enemy")), fieldMax });
  const { state, log } = autoRunGauntlet(g, { seed: checkSeed(`${conflict.id}|watch`) });
  const winner = state.outcome === "win" ? "A" : state.outcome === "lose" ? "B" : null;
  const sim = { outcome: state.outcome, rounds: log.length, winner };
  if (!winner) return { mode: "watch", sim, reap: null };
  const hpById = new Map(survivorsOf(state, winner === "A" ? "ally" : "enemy").map((u) => [u.id, u.hp[0]]));
  const survivors = (winner === "A" ? npcsA : npcsB).flat().filter((n) => hpById.has(n.id))
    .map((n) => ({ ...n, combatStats: { ...n.combatStats, hp: [hpById.get(n.id), n.combatStats.hp[1]] } }));
  return {
    mode: "watch", sim,
    reap: { allyNpcs: [], enemyWaves: [survivors], ripplesOnWin: [{ target: sideOf(conflict, winner).node, delta: -STANCE_REP }] },
  };
}

// 结算声誉：gauntlet/reap 只在 win 时记 ripplesOnWin；mediate 直接记 ripples。
// 多条涟漪先按 factionRippleDeltas 合并再一次夹取，免得先撞上限的加分被后一条的连带扣分吃掉。返回 { varTree, applied }。
const clampRep = (v) => Math.max(-100, Math.min(100, v));

export function settleStance(varTree, plan, outcome = null) {
  const ripples = plan?.mode === "mediate" ? plan.ripples
    : outcome === "win" ? (plan?.reap || plan)?.ripplesOnWin || [] : [];
  const total = {};
  for (const { target, delta } of ripples) {
    for (const [k, v] of Object.entries(factionRippleDeltas(target, delta))) total[k] = (total[k] || 0) + v;
  }
  const world = varTree?.世界 || {};
  const reps = { ...(world.势力声誉 || {}) };
  const applied = {};
  let prestige = Number(world.威望) || 0;
  for (const [k, change] of Object.entries(total)) {
    const before = k === "威望" ? prestige : Number(reps[k]) || 0;
    const next = clampRep(before + change);
    if (next === before) continue;
    applied[k] = next - before;
    if (k === "威望") prestige = next; else reps[k] = next;
  }
  if (!Object.keys(applied).length) return { varTree, applied };
  const nextWorld = { ...world, 势力声誉: reps };
  if ("威望" in applied) nextWorld.威望 = prestige;
  return { varTree: { ...(varTree || {}), 世界: nextWorld }, applied };
}

// BATTLE-2 六步铁序的事实骨架：开战抬头 → 各回合 → 收势 → 战果 → 系统结算账 → 事后余波。
export const REPORT_STEPS = Object.freeze(["opening", "rounds", "finish", "result", "settlement", "aftermath"]);

export function gauntletReportSkeleton({ conflict, plan, state, roundLines = [], resultLine = null, settlementLines = [], aftermath = [] }) {
  const opening = `【${conflict.label}】${conflict.district}，${conflict.sideA.label}对${conflict.sideB.label}${conflict.prize ? `，争「${conflict.prize}」` : ""}。`;
  const finish = state ? `车轮战共${state.waveIndex + 1}波、${state.round}回合，${{ win: "己方守住最后一人", lose: "己方尽数倒下", draw: "两边同时力竭", retreat: "你见好就收，抽身而退" }[state.outcome] || "胜负未分"}。` : `${plan?.mode === "loot" ? "你趁乱得手" : plan?.mode === "mediate" ? "双方被你喝止" : plan?.mode === "nothing" ? "场上无宝可摸，你未下场" : "你未下场"}。`;
  const parts = { opening: [opening], rounds: roundLines, finish: [finish], result: resultLine ? [resultLine] : [], settlement: settlementLines, aftermath };
  return REPORT_STEPS.map((step) => ({ step, lines: parts[step] }));
}

// 审计补链（BATTLE-2）：自动车轮战的逐回合真实交锋 → 去数事实行（交叉矩阵 promptFact），
// 供盛事武解等「不开战斗界面」的场合喂说书人。playerId 为玩家单位 id；超出 maxRounds 只记回合数。
export function gauntletBattleFacts(log, { fightKind = "hostile", playerId = "player", maxRounds = 10, deadNames = null } = {}) {
  const isPlayer = (u) => u?.id === playerId;
  const out = (log || []).slice(0, maxRounds).map((r) => {
    const lines = (r.turnLog || []).filter((e) => !e.skipped && e.result).map((e) => formatClashFact({
      a: { name: e.actor.name, isPlayer: isPlayer(e.actor), move: e.actor.move, hp: e.result.hpAfterA },
      b: { name: e.target.name, isPlayer: isPlayer(e.target), move: e.target.move, hp: e.result.hpAfterB },
      dmgToA: e.result.damageToA, dmgToB: e.result.damageToB, healA: e.result.hpRestoreA, healB: e.result.hpRestoreB,
      statusToA: e.result.statusAppliedToA, statusToB: e.result.statusAppliedToB, redirected: !!e.targetRedirected, fightKind,
      cancelledA: !!e.result.moveCancelledA, cancelledB: !!e.result.moveCancelledB, deadNames,
    }).promptFact);
    return lines.length ? `第${r.round}回合 ${lines.join("")}` : "";
  }).filter(Boolean);
  if ((log || []).length > maxRounds) out.push(`此后又鏖战${log.length - maxRounds}回合方见分晓。`);
  return out;
}

export const gauntletVitalityTag = (hp, { fightKind = "hostile" } = {}) => (Array.isArray(hp) ? vitalityTier(hp[0], hp[1], { isPlayer: true, fightKind })?.tag || "" : "");
