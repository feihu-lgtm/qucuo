// ARC-5：走廊局势枢纽确定性推演与四路线玩家介入内核（纯函数，零 Date.now / Math.random）。
// 状态唯一落账点：varTree.世界.局势枢纽[hubId]。
// 支持：
//   1. 确定性阶段状态机（dormant → friction → chokepoint → flashpoint → resolved）与到期自动收敛；
//   2. 死亡 / 离线 / 不在籍 NPC 严格过滤（联动生死簿 lethal.js + 人物动态 + 名册校核）；
//   3. 四条玩家介入路线（三条常规 + 第四条野路子 o_player_broker 两头搭桥/暗吃抽水）；
//   4. 幂等防重复触发（同周期复点不重复发银两、不重复改声誉、不重复写事件录）。

import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { NPC_POOL } from "../../data/npc/npcPool.js";
import { adjustTension, getTension } from "../conflict/tension.js";
import { slainNames } from "../combat/lethal.js";
import { evalWhen, evalWorldStates } from "./evalWorld.js";

export const HUB_LEDGER_KEY = "局势枢纽";
export const HUB_EVENT_CAP = 80;
export const DEFAULT_HUB_THRESHOLDS = Object.freeze({
  tensionFriction: 45,
  tensionChokepoint: 65,
  tensionFlashpoint: 80,
  blockageFriction: 30,
  blockageChokepoint: 55,
  blockageFlashpoint: 75,
  durationDays: 10,
  cooldownDays: 5,
});

const UNAVAILABLE_STATUSES = new Set([
  "dead",
  "dying",
  "offline",
  "absent",
  "missing",
  "recruited",
  "imprisoned",
]);

const ROSTER_BY_ID = new Map(
  [...Object.values(RESIDENT_NPCS).flat(), ...(Array.isArray(NPC_POOL) ? NPC_POOL : Object.values(NPC_POOL || {}))]
    .filter((n) => n && typeof n.id === "string")
    .map((n) => [n.id, n]),
);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function worldOf(state) {
  return state?.varTree?.世界 || {};
}

function dayOf(state) {
  return Math.floor((Number(state?.time) || 0) / 24);
}

function hourBucketOf(state) {
  return Math.floor((Number(state?.time) || 0) / 2);
}

function statOf(state, stat) {
  const v = state?.char?.special?.[stat];
  return Number.isFinite(v) ? v : 5;
}

function repOf(world, faction) {
  const v = world?.势力声誉?.[faction];
  return Number.isFinite(v) ? v : 0;
}

function powerOf(world, faction) {
  const v = world?.势力战力?.[faction];
  return Number.isFinite(v) ? v : 100;
}

function isMarkedOffline(collection, npcId, name) {
  if (!collection) return false;
  if (Array.isArray(collection)) return collection.includes(npcId) || (name && collection.includes(name));
  if (collection instanceof Set) return collection.has(npcId) || (name && collection.has(name));
  if (typeof collection === "object") {
    return Boolean(collection[npcId] || (name && collection[name]));
  }
  return false;
}

// ── 1. 死亡 / 离线 / 不在籍 NPC 过滤 ─────────────────────────────────────

export function inspectActorAvailability(state, actor) {
  if (!actor || typeof actor.npcId !== "string" || !actor.npcId) {
    return { available: false, reason: "out_of_roster", detail: "人物编号缺失" };
  }
  const rosterNpc = ROSTER_BY_ID.get(actor.npcId);
  if (!rosterNpc) {
    return { available: false, reason: "out_of_roster", detail: `${actor.name || actor.npcId}不在曲措在籍名册中` };
  }
  const name = actor.name || rosterNpc.name;
  const world = worldOf(state);

  // ① 生死簿（lethal.js 权威真账）
  const slain = slainNames(state?.varTree);
  if (slain.has(name) || slain.has(rosterNpc.name)) {
    return { available: false, reason: "dead", detail: `${name}已列入生死簿，无法出面` };
  }

  // ② 活世界人物动态（hpRatio <= 0 或明确状态不可用）
  const dyn = world.人物动态?.[actor.npcId] || world.人物动态?.[`pool_${actor.npcId}`] || null;
  if (dyn) {
    if (typeof dyn.hpRatio === "number" && dyn.hpRatio <= 0) {
      return { available: false, reason: "dead", detail: `${name}气绝身亡，无法出面` };
    }
    if (typeof dyn.status === "string" && UNAVAILABLE_STATUSES.has(dyn.status)) {
      const label = dyn.status === "dead" || dyn.status === "dying" ? "已身故或垂危" : "已离线或不在籍";
      return { available: false, reason: dyn.status, detail: `${name}${label}，无法出面` };
    }
  }

  // ③ 显式离线/不在籍名单（防御性兼容）
  if (
    isMarkedOffline(world.离线人物, actor.npcId, name)
    || isMarkedOffline(world.不在籍, actor.npcId, name)
    || isMarkedOffline(world.离境人物, actor.npcId, name)
  ) {
    return { available: false, reason: "offline", detail: `${name}暂离本境，无法联络` };
  }

  return { available: true, reason: null, detail: null };
}

export function isActorAvailable(state, actor) {
  return inspectActorAvailability(state, actor).available;
}

export function resolveHubActors(state, hubDecl) {
  const activeActors = [];
  const unavailableActors = [];
  for (const actor of hubDecl?.actors || []) {
    const check = inspectActorAvailability(state, actor);
    const enriched = { ...actor, available: check.available, unavailableReason: check.reason, unavailableDetail: check.detail };
    if (check.available) activeActors.push(enriched);
    else unavailableActors.push(enriched);
  }
  return { activeActors, unavailableActors };
}

// ── 2. 张力与商路通阻评分 + 阶段状态机 ───────────────────────────────────

export function computeCorridorMetrics(state, hubDecl) {
  const world = worldOf(state);
  const tensionMap = world.tension || {};
  const pairs = hubDecl?.rivalPairs || [];
  let tensionScore = 0;
  for (const [a, b] of pairs) {
    tensionScore = Math.max(tensionScore, getTension(tensionMap, a, b));
  }
  tensionScore = clamp(Math.round(tensionScore), 0, 100);

  const boards = world.据点局势 || {};
  const corridorSet = new Set(hubDecl?.corridorDistricts || []);
  const blockageSitSet = new Set(hubDecl?.blockageSituations || []);
  const activeBlockageSits = new Set();
  let hasBrokerTruce = false;

  for (const [district, cards] of Object.entries(boards)) {
    if (!corridorSet.has(district)) continue;
    for (const card of cards || []) {
      if (card?.id && blockageSitSet.has(card.id)) activeBlockageSits.add(card.id);
      if (card?.id === "sit_broker_truce") hasBrokerTruce = true;
    }
  }

  let blockageScore = Math.min(60, activeBlockageSits.size * 25);
  const caravanEntry = hubDecl?.caravanSquadId ? world.编队册?.[hubDecl.caravanSquadId] : null;
  if (caravanEntry && caravanEntry.active === false) blockageScore += 15;
  if (activeBlockageSits.has("sit_road_blockade")) blockageScore += 15;
  blockageScore += Math.round(Math.max(0, tensionScore - 40) * 0.6);
  if (hasBrokerTruce) blockageScore -= 30;
  blockageScore = clamp(Math.round(blockageScore), 0, 100);

  return {
    tensionScore,
    blockageScore,
    activeBlockageSituations: [...activeBlockageSits],
    hasBrokerTruce,
  };
}

function stageByThresholds(tensionScore, blockageScore, th) {
  if (tensionScore >= th.tensionFlashpoint || blockageScore >= th.blockageFlashpoint) return "flashpoint";
  if (tensionScore >= th.tensionChokepoint || blockageScore >= th.blockageChokepoint) return "chokepoint";
  if (tensionScore >= th.tensionFriction || blockageScore >= th.blockageFriction) return "friction";
  return "dormant";
}

function getStageDecl(hubDecl, stageId) {
  return (hubDecl?.stages || []).find((s) => s.id === stageId)
    || { id: stageId, label: stageId, severity: "calm", summary: "" };
}

function pickAutoExpiryResolution(state, hubDecl, activeActors) {
  const world = worldOf(state);
  const tusiPower = powerOf(world, "鱼定土司府");
  const heifengPower = powerOf(world, "黑风寨");
  const luoAlive = activeActors.some((a) => a.npcId === "resident_luofusheng");
  if (luoAlive && tusiPower >= heifengPower + 10) {
    return {
      resolutionId: "auto_tusi_grip",
      resolutionLabel: "土司府强行封卡定局",
      text: `${hubDecl.name}久拖未决，鱼定土司府借兵力优势强压熊山口，走廊改由官道单方抽厘。`,
      addSituation: "sit_corridor_toll",
    };
  }
  return {
    resolutionId: "auto_langqu_stalemate",
    resolutionLabel: "走廊僵持私市分流",
    text: `${hubDecl.name}僵持多日无人居中拍板，过路商旅只得改走偏道，熊山口与狼曲各自收紧盘查。`,
    addSituation: "sit_road_blockade",
  };
}

// 纯函数评估单个枢纽当前运行时状态（不改原 state，返回 { hubState, autoEvent, addSituation }）。
export function evaluateCorridorHub(state, hubDecl) {
  if (!hubDecl || !hubDecl.id) return { hubState: null, autoEvent: null, addSituation: null };
  const world = worldOf(state);
  const day = dayOf(state);
  const hourBucket = hourBucketOf(state);
  const th = { ...DEFAULT_HUB_THRESHOLDS, ...(hubDecl.thresholds || {}) };
  const prev = world[HUB_LEDGER_KEY]?.[hubDecl.id] || null;
  const { tensionScore, blockageScore } = computeCorridorMetrics(state, hubDecl);
  const { activeActors } = resolveHubActors(state, hubDecl);

  const naturalStage = stageByThresholds(tensionScore, blockageScore, th);

  let next = prev
    ? { ...prev, interventions: { ...(prev.interventions || {}) } }
    : {
      id: hubDecl.id,
      stage: naturalStage,
      sinceDay: day,
      activatedDay: naturalStage === "dormant" ? null : day,
      expireDay: naturalStage === "dormant" ? null : day + th.durationDays,
      cooldownUntilDay: null,
      tensionScore,
      blockageScore,
      resolutionId: null,
      resolutionLabel: null,
      resolutionDay: null,
      brokerCutSilver: 0,
      brokerMode: null,
      brokerParties: [],
      interventions: {},
      history: [],
      lastEvalDay: day,
      lastEvalHour: hourBucket,
      revision: 0,
    };

  let autoEvent = null;
  let addSituation = null;

  if (next.stage === "resolved") {
    // 冷静期内保持已收敛态（幂等防震荡）
    const inCooldown = Number.isFinite(next.cooldownUntilDay) && day < next.cooldownUntilDay;
    if (!inCooldown && (naturalStage === "chokepoint" || naturalStage === "flashpoint")) {
      // 冷静期满且张力/通阻再度突破高位 → 新周期重开
      next = {
        ...next,
        stage: "friction",
        sinceDay: day,
        activatedDay: day,
        expireDay: day + th.durationDays,
        cooldownUntilDay: null,
        resolutionId: null,
        resolutionLabel: null,
        resolutionDay: null,
        interventions: {},
        revision: (next.revision || 0) + 1,
      };
    }
  } else {
    // 活跃期检查是否到期自动收敛
    const isActive = next.stage !== "dormant";
    if (isActive && Number.isFinite(next.expireDay) && day >= next.expireDay) {
      const auto = pickAutoExpiryResolution(state, hubDecl, activeActors);
      next = {
        ...next,
        stage: "resolved",
        sinceDay: day,
        resolutionId: auto.resolutionId,
        resolutionLabel: auto.resolutionLabel,
        resolutionDay: day,
        cooldownUntilDay: day + th.cooldownDays,
        history: [...(next.history || []), { day, resolutionId: auto.resolutionId, resolutionLabel: auto.resolutionLabel }].slice(-12),
        revision: (next.revision || 0) + 1,
      };
      addSituation = auto.addSituation;
      autoEvent = {
        id: `hub_auto_${hubDecl.id}_${auto.resolutionId}_d${day}`,
        day,
        turn: Math.floor(Number(state?.time) || 0),
        kind: "局势枢纽",
        hubId: hubDecl.id,
        resolutionId: auto.resolutionId,
        text: auto.text,
        district: hubDecl.anchorDistrict,
        knownDistricts: [...(hubDecl.corridorDistricts || [hubDecl.anchorDistrict])],
        // 自动收敛属地区传闻而非角色亲历：留空 npcs，避免重逢叙事将其当成个人核实经历
        npcs: [],
      };
    } else if (naturalStage !== next.stage) {
      const enteringActive = next.stage === "dormant" && naturalStage !== "dormant";
      const returningDormant = naturalStage === "dormant";
      next = {
        ...next,
        stage: naturalStage,
        sinceDay: day,
        activatedDay: returningDormant ? null : (enteringActive ? day : (next.activatedDay ?? day)),
        expireDay: returningDormant ? null : (enteringActive ? day + th.durationDays : (next.expireDay ?? day + th.durationDays)),
        revision: (next.revision || 0) + 1,
      };
    }
  }

  next.tensionScore = tensionScore;
  next.blockageScore = blockageScore;
  next.lastEvalDay = day;
  next.lastEvalHour = hourBucket;

  return { hubState: next, autoEvent, addSituation };
}

// 供 worldPulse 在时辰/跨日拍调用：推进全部已注册局势枢纽，返回 { hubBook, events, addSituations }。
export function stepHubsInWorld(state, registry) {
  const hubs = registry?.situationHubs || [];
  if (hubs.length === 0) return null;
  const world = worldOf(state);
  const hubBook = { ...(world[HUB_LEDGER_KEY] || {}) };
  const events = [];
  const addSituations = [];

  for (const hubDecl of hubs) {
    const { hubState, autoEvent, addSituation } = evaluateCorridorHub(state, hubDecl);
    if (hubState) hubBook[hubDecl.id] = hubState;
    if (autoEvent) events.push(autoEvent);
    if (addSituation) addSituations.push({ district: hubDecl.anchorDistrict, sitId: addSituation, day: dayOf(state), sourceEventId: autoEvent?.id || `hub_${hubDecl.id}` });
  }

  return { hubBook, events, addSituations };
}

// ── 3. 四路线可行性评估与玩家介入结算（含 o_player_broker）───────────────

export function evaluateHubOptions(state, hubDecl, hubRuntime = null, registry = null) {
  if (!hubDecl) return [];
  const world = worldOf(state);
  const rt = hubRuntime || evaluateCorridorHub(state, hubDecl).hubState;
  const { activeActors, unavailableActors } = resolveHubActors(state, hubDecl);
  const activeById = new Map(activeActors.map((a) => [a.npcId, a]));
  const unavailById = new Map(unavailableActors.map((a) => [a.npcId, a]));
  const activeStates = registry ? evalWorldStates(registry, state) : new Set();

  return (hubDecl.options || []).map((opt) => {
    const done = Boolean(rt?.interventions?.[opt.id]) || (rt?.stage === "resolved" && rt?.resolutionId === opt.id);
    const unmetRequirements = [];
    const reqActors = opt.requiredActors || [];
    const optActors = opt.optionalActors || [];
    const optAvailableActors = [...reqActors, ...optActors]
      .map((id) => activeById.get(id))
      .filter(Boolean);
    const optUnavailableActors = [...reqActors, ...optActors]
      .map((id) => unavailById.get(id))
      .filter(Boolean);
    const missingRequiredActors = reqActors
      .filter((id) => !activeById.has(id))
      .map((id) => unavailById.get(id) || { npcId: id, name: id, unavailableReason: "out_of_roster", unavailableDetail: `${id}不在籍` });

    if (rt?.stage === "dormant") {
      unmetRequirements.push("走廊眼下尚未成局，暂无须强行介入");
    } else if (rt?.stage === "resolved" && !done) {
      unmetRequirements.push(`本轮走廊已定局（${rt.resolutionLabel || rt.resolutionId}），需待冷静期过后再议`);
    }

    for (const ma of missingRequiredActors) {
      unmetRequirements.push(ma.unavailableDetail || `关键人物「${ma.name}」已身故或不在籍`);
    }

    if (opt.when && !evalWhen(opt.when, state, { activeStates })) {
      unmetRequirements.push("当前世界条件尚未齐备");
    }

    const req = opt.requirements || {};
    for (const [stat, minVal] of Object.entries(req.minStat || {})) {
      const cur = statOf(state, stat);
      if (cur < minVal) unmetRequirements.push(`需${stat} ≥ ${minVal}（当前 ${cur}）`);
    }
    for (const [faction, minRep] of Object.entries(req.minFactionRep || {})) {
      const cur = repOf(world, faction);
      if (cur < minRep) unmetRequirements.push(`需${faction}声誉 ≥ ${minRep}（当前 ${cur}）`);
    }
    if (Array.isArray(req.minEitherRep) && req.minEitherRep.length > 0) {
      const anyOk = req.minEitherRep.some((r) => repOf(world, r.faction) >= r.value);
      if (!anyOk) {
        const desc = req.minEitherRep.map((r) => `${r.faction}声誉≥${r.value}`).join("或");
        unmetRequirements.push(`至少需${desc}`);
      }
    }
    if (typeof req.minSilver === "number" && req.minSilver > 0) {
      const money = Number.isFinite(state?.char?.money) ? state.char.money : 0;
      if (money < req.minSilver) unmetRequirements.push(`需银两 ≥ ${req.minSilver}（当前 ${money}）`);
    }

    // 计算 o_player_broker 预估抽水银两（按存活可选保人加成）：逐模式给精确报价，与 applyHubIntervention 入账同一公式
    let cutEstimate = opt.effects?.silverDelta ?? 0;
    let modeEstimates = null;
    if (opt.kind === "broker" && opt.brokerConfig) {
      const aliveOptionalCount = optActors.filter((id) => activeById.has(id)).length;
      modeEstimates = Object.fromEntries(Object.entries(opt.brokerConfig.modes || {}).map(([k, m]) => [k, brokerModeCut(m, aliveOptionalCount)]));
      const defKey = opt.brokerConfig.defaultMode || "dual_cut";
      if (modeEstimates[defKey] != null) cutEstimate = modeEstimates[defKey];
    }

    const available = !done && unmetRequirements.length === 0;
    const blockedReason = done ? "本轮已由该路线落锤" : (unmetRequirements[0] || null);

    return {
      id: opt.id,
      label: opt.label,
      kind: opt.kind || "regular",
      category: opt.category || "faction",
      factions: [...(opt.factions || [])],
      available,
      done,
      blockedReason,
      unmetRequirements,
      availableActors: optAvailableActors.map((a) => ({ npcId: a.npcId, name: a.name, faction: a.faction, role: a.role })),
      unavailableActors: optUnavailableActors.map((a) => ({ npcId: a.npcId, name: a.name, reason: a.unavailableReason, detail: a.unavailableDetail })),
      summary: opt.summary || "",
      cutEstimate,
      ...(modeEstimates ? { modeEstimates } : {}),
    };
  });
}

// 野路子某一斡旋模式的抽水：底数 + 每位在籍可选保人的加成。报价（evaluateHubOptions）与入账（applyHubIntervention）共用。
export function brokerModeCut(modeCfg, aliveOptionalCount = 0) {
  return (modeCfg?.baseCutSilver || 45) + Math.max(0, aliveOptionalCount) * (modeCfg?.optionalActorBonusSilver || 0);
}

// 玩家执行走廊枢纽介入（确定性、幂等、过滤死人/离线人、写世界账本与事件录）。
export function applyHubIntervention(state, registry, { hubId, optionId, brokerMode = null } = {}) {
  const hubDecl = (registry?.situationHubs || []).find((h) => h.id === hubId);
  if (!hubDecl) {
    return { ok: false, idempotent: false, reason: "hub_not_found", changes: null };
  }
  const optDecl = (hubDecl.options || []).find((o) => o.id === optionId);
  if (!optDecl) {
    return { ok: false, idempotent: false, reason: "option_not_found", changes: null };
  }

  const { hubState: rt } = evaluateCorridorHub(state, hubDecl);
  const day = dayOf(state);
  const turn = Math.floor(Number(state?.time) || 0);
  const th = { ...DEFAULT_HUB_THRESHOLDS, ...(hubDecl.thresholds || {}) };

  // 幂等防重复触发：同周期已执行过同一 optionId → 直接返回 idempotent: true，不重复扣/发银两或声誉
  if (rt.interventions?.[optionId] || (rt.stage === "resolved" && rt.resolutionId === optionId)) {
    return {
      ok: true,
      idempotent: true,
      reason: "already_resolved",
      hubState: rt,
      worldEvent: null,
      changes: null,
      silverDelta: 0,
    };
  }

  if (rt.stage === "resolved") {
    return { ok: false, idempotent: false, reason: "hub_already_resolved", hubState: rt, changes: null };
  }
  if (rt.stage === "dormant") {
    return { ok: false, idempotent: false, reason: "hub_dormant", hubState: rt, changes: null };
  }

  // 检查全部介入前提（含关键 NPC 存活/在籍过滤）
  const evaluated = evaluateHubOptions(state, hubDecl, rt, registry).find((o) => o.id === optionId);
  if (!evaluated?.available) {
    const missingActors = (optDecl.requiredActors || [])
      .map((id) => (hubDecl.actors || []).find((a) => a.npcId === id) || { npcId: id, name: id })
      .filter((a) => !isActorAvailable(state, a));
    return {
      ok: false,
      idempotent: false,
      reason: missingActors.length > 0 ? "actor_unavailable" : "requirements_unmet",
      unavailableActors: missingActors,
      unmetRequirements: evaluated?.unmetRequirements || [],
      hubState: rt,
      changes: null,
    };
  }

  const { activeActors } = resolveHubActors(state, hubDecl);
  const activeById = new Map(activeActors.map((a) => [a.npcId, a]));

  // 解析效果（第四野路子 o_player_broker 支持 dual_cut / bridge_truce 双模式）
  const baseEffects = optDecl.effects || {};
  let repChanges = { ...(baseEffects.rep || {}) };
  const powerChanges = { ...(baseEffects.power || {}) };
  let tensionChanges = [...(baseEffects.tension || [])];
  let silverDelta = Number.isFinite(baseEffects.silverDelta) ? baseEffects.silverDelta : 0;
  let chosenBrokerMode = null;
  let brokerCutSilver = 0;
  let brokerParties = [];
  let resolutionLabel = baseEffects.resolutionLabel || optDecl.label;
  let eventText = baseEffects.eventTemplate || `少侠在${hubDecl.name}落子「${optDecl.label}」，走廊局势暂定。`;

  if (optDecl.kind === "broker" && optDecl.brokerConfig) {
    const modeKey = (brokerMode && optDecl.brokerConfig.modes?.[brokerMode])
      ? brokerMode
      : (optDecl.brokerConfig.defaultMode || "dual_cut");
    const modeCfg = optDecl.brokerConfig.modes[modeKey];
    chosenBrokerMode = modeKey;
    const aliveOptional = (optDecl.optionalActors || []).filter((id) => activeById.has(id));
    brokerCutSilver = brokerModeCut(modeCfg, aliveOptional.length);
    silverDelta = brokerCutSilver;
    if (modeCfg?.rep) repChanges = { ...modeCfg.rep };
    if (typeof modeCfg?.tensionDelta === "number") {
      tensionChanges = [
        ["鱼定土司府", "黑风寨", modeCfg.tensionDelta],
        ["鱼定土司府", "玉泉寨", Math.round(modeCfg.tensionDelta * 0.65)],
      ];
    }
    resolutionLabel = modeCfg?.label || resolutionLabel;
    const partyActors = [...(optDecl.requiredActors || []), ...aliveOptional]
      .map((id) => activeById.get(id))
      .filter(Boolean);
    brokerParties = partyActors.map((a) => ({ npcId: a.npcId, name: a.name, faction: a.faction }));
    const brokerNames = partyActors.map((a) => a.name).join("、");
    eventText = `少侠在${hubDecl.name}以「${resolutionLabel}」居中搭桥（牵线${brokerNames}），熊山口与狼曲暗道按暗账分利放行，少侠居中落袋抽水${brokerCutSilver}两。`;
  }

  // 只把存活且在籍的涉事人物记入世界事件 npcs
  const eventNpcNames = [...(optDecl.requiredActors || []), ...(optDecl.optionalActors || [])]
    .map((id) => activeById.get(id)?.name)
    .filter(Boolean);

  const worldEvent = {
    id: `hub_resolve_${hubDecl.id}_${optionId}_d${day}`,
    day,
    turn,
    kind: "局势枢纽",
    hubId: hubDecl.id,
    optionId,
    resolutionId: optionId,
    tone: "direct",
    text: eventText,
    district: hubDecl.anchorDistrict,
    knownDistricts: [...(hubDecl.corridorDistricts || [hubDecl.anchorDistrict])],
    npcs: eventNpcNames,
  };

  const nextHubState = {
    ...rt,
    stage: "resolved",
    sinceDay: day,
    resolutionId: optionId,
    resolutionLabel,
    resolutionDay: day,
    cooldownUntilDay: day + th.cooldownDays,
    brokerCutSilver: optDecl.kind === "broker" ? (rt.brokerCutSilver || 0) + brokerCutSilver : (rt.brokerCutSilver || 0),
    brokerMode: chosenBrokerMode || rt.brokerMode || null,
    brokerParties: optDecl.kind === "broker" ? brokerParties : (rt.brokerParties || []),
    interventions: {
      ...(rt.interventions || {}),
      [optionId]: { day, turn, mode: chosenBrokerMode, silverDelta },
    },
    history: [...(rt.history || []), { day, turn, resolutionId: optionId, resolutionLabel, mode: chosenBrokerMode, silverDelta }].slice(-12),
    lastEvalDay: day,
    lastEvalHour: hourBucketOf(state),
    revision: (rt.revision || 0) + 1,
  };

  const flagName = `hub_${hubDecl.id}_${optionId}`;

  const changes = {
    varTree: (prev) => {
      const pw = prev?.世界 || {};
      const w = { ...pw };

      // 1. 局势枢纽账本
      w[HUB_LEDGER_KEY] = {
        ...(w[HUB_LEDGER_KEY] || {}),
        [hubDecl.id]: nextHubState,
      };

      // 2. 势力声誉（钳制 [-100, 100]）
      if (Object.keys(repChanges).length > 0) {
        const rep = { ...(w.势力声誉 || {}) };
        for (const [faction, delta] of Object.entries(repChanges)) {
          rep[faction] = clamp((Number.isFinite(rep[faction]) ? rep[faction] : 0) + delta, -100, 100);
        }
        w.势力声誉 = rep;
      }

      // 3. 势力战力（钳制 [0, 100]，满血 100 销账）
      if (Object.keys(powerChanges).length > 0) {
        const power = { ...(w.势力战力 || {}) };
        for (const [faction, delta] of Object.entries(powerChanges)) {
          const cur = Number.isFinite(power[faction]) ? power[faction] : 100;
          const nv = clamp(cur + delta, 0, 100);
          if (nv >= 100) delete power[faction];
          else power[faction] = nv;
        }
        w.势力战力 = power;
      }

      // 4. 势力张力
      if (tensionChanges.length > 0) {
        let tension = w.tension || {};
        for (const [a, b, delta] of tensionChanges) {
          tension = adjustTension(tension, a, b, delta);
        }
        w.tension = tension;
      }

      // 5. 走廊沿线据点局势卡清理与挂载
      const clearSits = new Set(baseEffects.clearSituations || []);
      const addSits = baseEffects.addSituations || [];
      if (clearSits.size > 0 || addSits.length > 0) {
        const boards = { ...(w.据点局势 || {}) };
        for (const d of hubDecl.corridorDistricts || []) {
          if (clearSits.size > 0 && boards[d]) {
            const kept = (boards[d] || []).filter((c) => !clearSits.has(c.id));
            if (kept.length > 0) boards[d] = kept;
            else delete boards[d];
          }
        }
        for (const sitId of addSits) {
          const sitDecl = (registry?.situations || []).find((s) => s.id === sitId);
          const dur = sitDecl?.durationDays || 4;
          const anchor = hubDecl.anchorDistrict;
          const cards = [...(boards[anchor] || [])];
          if (!cards.some((c) => c.id === sitId)) {
            cards.push({ id: sitId, sinceDay: day, expireDay: day + dur, sourceEventId: worldEvent.id });
            boards[anchor] = cards;
          }
        }
        w.据点局势 = boards;
      }

      // 6. 世界事件录（按 event.id 幂等去重）
      const prevEvents = Array.isArray(w.事件录) ? w.事件录 : [];
      if (!prevEvents.some((e) => e?.id === worldEvent.id)) {
        w.事件录 = [...prevEvents, worldEvent].slice(-HUB_EVENT_CAP);
      }

      return { ...(prev || {}), 世界: w };
    },
    ...(silverDelta !== 0 ? {
      char: (prevChar) => ({
        ...(prevChar || {}),
        money: Math.max(0, (Number.isFinite(prevChar?.money) ? prevChar.money : 0) + silverDelta),
      }),
    } : {}),
    flags: (prevFlags) => {
      const list = Array.isArray(prevFlags) ? prevFlags : [];
      return list.includes(flagName) ? list : [...list, flagName];
    },
  };

  return {
    ok: true,
    idempotent: false,
    reason: null,
    hubState: nextHubState,
    worldEvent,
    silverDelta,
    brokerMode: chosenBrokerMode,
    brokerParties,
    changes,
    summary: eventText,
  };
}

// ── 4. 供投影层读取的标准化枢纽视图对象 ───────────────────────────────────

export function projectHubState(state, hubDecl, registry = null) {
  if (!hubDecl) return null;
  const world = worldOf(state);
  const { hubState } = evaluateCorridorHub(state, hubDecl);
  const stageDecl = getStageDecl(hubDecl, hubState.stage);
  const { activeActors, unavailableActors } = resolveHubActors(state, hubDecl);
  const options = evaluateHubOptions(state, hubDecl, hubState, registry);
  const day = dayOf(state);
  const daysRemaining = hubState.stage !== "dormant" && hubState.stage !== "resolved" && Number.isFinite(hubState.expireDay)
    ? Math.max(0, hubState.expireDay - day)
    : null;

  const sides = (hubDecl.sides || []).map((side) => {
    const factions = side.factions || [];
    const avgPower = factions.length > 0
      ? Math.round(factions.reduce((acc, f) => acc + powerOf(world, f), 0) / factions.length)
      : 100;
    const avgRep = factions.length > 0
      ? Math.round(factions.reduce((acc, f) => acc + repOf(world, f), 0) / factions.length)
      : 0;
    const sideActors = activeActors.filter((a) => factions.includes(a.faction));
    return {
      id: side.id,
      label: side.label,
      factions: [...factions],
      stance: side.stance || "",
      avgPower,
      avgRep,
      activeActors: sideActors.map((a) => ({ npcId: a.npcId, name: a.name, faction: a.faction, role: a.role })),
    };
  });

  const brokerOpt = options.find((o) => o.id === "o_player_broker") || options.find((o) => o.kind === "broker") || null;

  return {
    id: hubDecl.id,
    name: hubDecl.name,
    shortName: hubDecl.shortName || hubDecl.name,
    anchorDistrict: hubDecl.anchorDistrict,
    corridorDistricts: [...(hubDecl.corridorDistricts || [])],
    badgeDistricts: [...(hubDecl.badgeDistricts || hubDecl.corridorDistricts || [])],
    factions: [...(hubDecl.factions || [])],
    stage: hubState.stage,
    stageLabel: stageDecl.label,
    severity: stageDecl.severity || "calm",
    stageSummary: stageDecl.summary || "",
    isActive: hubState.stage !== "dormant" && hubState.stage !== "resolved",
    isResolved: hubState.stage === "resolved",
    tensionScore: hubState.tensionScore,
    blockageScore: hubState.blockageScore,
    daysRemaining,
    resolutionId: hubState.resolutionId || null,
    resolutionLabel: hubState.resolutionLabel || null,
    brokerCutSilver: hubState.brokerCutSilver || 0,
    brokerMode: hubState.brokerMode || null,
    sides,
    options,
    brokerOption: brokerOpt,
    activeActors: activeActors.map((a) => ({ npcId: a.npcId, name: a.name, faction: a.faction, district: a.district, role: a.role })),
    unavailableActors: unavailableActors.map((a) => ({ npcId: a.npcId, name: a.name, reason: a.unavailableReason, detail: a.unavailableDetail })),
  };
}
