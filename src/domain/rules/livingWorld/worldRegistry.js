// WO-25C：活世界 6 张开放数据表的注册底座（纯函数、零副作用、不接运行时）。
// 表：worldStates 世界状态断言 / districtOverrides 据点覆写(Kenshi) /
//     situations 短期局势卡 / roamingSquads 游走编队(A-Life) / aiPackages 人物行为包 /
//     situationHubs 走廊局势枢纽(ARC-5)。
// 扩展包（pack）是声明式纯数据：{ id, worldStates?, districtOverrides?, situations?, roamingSquads?, aiPackages?, situationHubs? }。
// 未来加新势力/商队/据点结局/局势枢纽只加数据包，不改引擎。

import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { FACTION_NAMES } from "../../data/map/factions.js";

export const LIVING_TABLES = [
  "worldStates",
  "districtOverrides",
  "situations",
  "roamingSquads",
  "aiPackages",
  "situationHubs",
];

export function createLivingWorldRegistry() {
  const registry = { packs: [] };
  for (const table of LIVING_TABLES) registry[table] = [];
  return registry;
}

// 注册一个扩展包：幂等（同 pack.id 重复注册是 no-op）；
// 表内条目 id 重名且内容不同即报错（同名同内容容忍——同一对象被两个包引用不算冲突）。
export function registerWorldPack(registry, pack) {
  if (!registry || !pack || typeof pack.id !== "string" || !pack.id) {
    throw new Error("registerWorldPack: pack 缺 id 或 registry 非法");
  }
  if (registry.packs.includes(pack.id)) return registry; // 幂等
  // 第一阶段全量校验：任一冲突即整包拒收，绝不留下半截注册。
  const toInsert = [];
  const inPack = new Map(); // `${table}/${id}` -> canonicalJson，包内同表重名同样要卡
  for (const table of LIVING_TABLES) {
    for (const entry of pack[table] || []) {
      if (!entry || typeof entry.id !== "string" || !entry.id) {
        throw new Error(`registerWorldPack: ${pack.id}.${table} 有条目缺 id`);
      }
      const dup = registry[table].find((existing) => existing.id === entry.id);
      if (dup) {
        if (canonicalJson(dup) === canonicalJson(entry)) continue; // 同名同内容容忍
        throw new Error(`registerWorldPack: ${table} 重名 id「${entry.id}」（${pack.id} 与已注册包冲突）`);
      }
      const key = `${table}/${entry.id}`;
      const canon = canonicalJson(entry);
      if (inPack.has(key)) {
        if (inPack.get(key) === canon) continue; // 包内重复声明同内容，幂等去重
        throw new Error(`registerWorldPack: ${pack.id} 包内 ${table} 重名 id「${entry.id}」且内容冲突`);
      }
      inPack.set(key, canon);
      toInsert.push([table, entry]);
    }
  }
  // 第二阶段写入（此时已无失败路径）
  for (const [table, entry] of toInsert) registry[table].push({ ...entry });
  registry.packs.push(pack.id);
  return registry;
}

// 键序无关的规范化序列化：两个包各自声明同一条目时，属性书写顺序不同不算冲突。
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

// ── 静态校验 ─────────────────────────────────────────────────────────────

const VALID_PREDICATES = new Set([
  "npcStatus", "factionTensionGte", "factionPowerLte", "factionRepGte",
  "districtOwner", "flag", "questDone", "season", "situationActive", "worldState",
  // WO-25N 路遇扩展谓词（docs/_archive/路遇随机事件设计.md §九）
  "statGte", "rumorKnown", "knownEventsHere",
  // ARC-5 局势枢纽谓词
  "hubStage", "hubOptionDone",
]);

// 收集 when 树（支持 all/any/not 嵌套与数组简写）里全部谓词节点。
function walkPredicates(node, visit) {
  if (node === null || node === undefined) return;
  if (Array.isArray(node)) {
    for (const child of node) walkPredicates(child, visit);
    return;
  }
  if (typeof node === "string") {
    visit({ type: "worldState", id: node }); // 简写："ws_x" 等价于 { type: "worldState", id: "ws_x" }
    return;
  }
  if (typeof node !== "object") return;
  if (typeof node.type === "string") {
    visit(node);
    return;
  }
  for (const key of ["all", "any", "not"]) {
    if (node[key]) walkPredicates(node[key], visit);
  }
}

function collectFactions(entry, out) {
  for (const key of ["faction", "ownerFaction"]) {
    if (typeof entry?.[key] === "string") out.add(entry[key]);
  }
  walkPredicates(entry?.when, (pred) => {
    if (typeof pred.faction === "string") out.add(pred.faction);
    if (typeof pred.b === "string") out.add(pred.b);
  });
  if (entry?.patch && typeof entry.patch.ownerFaction === "string") out.add(entry.patch.ownerFaction);
}

// 校验已注册全部扩展包的一致性。返回错误字符串数组（空数组 = 全通过）。
export function validateWorldPacks(registry) {
  const errors = [];
  if (!registry) return ["validateWorldPacks: registry 为空"];
  const districtNames = new Set(Object.keys(QUCUO_MAP));
  const factionNames = new Set(FACTION_NAMES);
  const wsIds = new Set((registry.worldStates || []).map((w) => w.id));
  const sitIds = new Set((registry.situations || []).map((s) => s.id));
  const hubIds = new Set((registry.situationHubs || []).map((h) => h.id));

  // worldStates：谓词合法、worldState/situationActive/hub 引用已声明
  const wsRefs = new Map(); // id -> [referenced worldState ids]（环检测用）
  for (const ws of registry.worldStates || []) {
    if (!ws.label) errors.push(`worldStates「${ws.id}」缺 label`);
    const refs = [];
    walkPredicates(ws.when, (pred) => {
      if (!VALID_PREDICATES.has(pred.type)) errors.push(`worldStates「${ws.id}」含未知谓词「${pred.type}」`);
      if (pred.type === "worldState") {
        if (!wsIds.has(pred.id)) errors.push(`worldStates「${ws.id}」引用未声明的 worldState「${pred.id}」`);
        else refs.push(pred.id);
      }
      if (pred.type === "situationActive" && pred.id && !sitIds.has(pred.id)) {
        errors.push(`worldStates「${ws.id}」引用未声明的 situation「${pred.id}」`);
      }
      if ((pred.type === "hubStage" || pred.type === "hubOptionDone") && (!pred.hubId || !hubIds.has(pred.hubId))) {
        errors.push(`worldStates「${ws.id}」引用未声明的 situationHub「${pred.hubId || "(缺 hubId)"}」`);
      }
      if (pred.type === "factionTensionGte" || pred.type === "factionPowerLte" || pred.type === "factionRepGte") {
        if (typeof pred.value !== "number") errors.push(`worldStates「${ws.id}」谓词 ${pred.type} 缺数值 value`);
      }
    });
    wsRefs.set(ws.id, refs);
    const factions = new Set();
    collectFactions(ws, factions);
    for (const f of factions) if (!factionNames.has(f)) errors.push(`worldStates「${ws.id}」引用未知势力「${f}」`);
  }

  // 循环依赖检测（worldState 谓词互引）
  {
    const state = new Map(); // id -> 0 unvisited / 1 in-stack / 2 done
    const visit = (id, path) => {
      if (state.get(id) === 2) return;
      if (state.get(id) === 1) {
        errors.push(`worldStates 存在循环依赖：${[...path, id].join(" → ")}`);
        return;
      }
      state.set(id, 1);
      for (const next of wsRefs.get(id) || []) visit(next, [...path, id]);
      state.set(id, 2);
    };
    for (const id of wsRefs.keys()) visit(id, []);
  }

  // districtOverrides：据点存在、when 引用已声明、势力合法
  for (const ovr of registry.districtOverrides || []) {
    if (!districtNames.has(ovr.district)) errors.push(`districtOverrides「${ovr.id}」据点「${ovr.district}」不在 QUCUO_MAP`);
    for (const wsId of [].concat(ovr.when || [])) {
      if (!wsIds.has(wsId)) errors.push(`districtOverrides「${ovr.id}」引用未声明的 worldState「${wsId}」`);
    }
    const factions = new Set();
    collectFactions(ovr, factions);
    for (const f of factions) if (!factionNames.has(f)) errors.push(`districtOverrides「${ovr.id}」引用未知势力「${f}」`);
  }

  // situations：durationDays > 0
  for (const sit of registry.situations || []) {
    if (!(typeof sit.durationDays === "number" && sit.durationDays > 0)) {
      errors.push(`situations「${sit.id}」durationDays 必须为正数`);
    }
    if (!sit.label) errors.push(`situations「${sit.id}」缺 label`);
  }

  // roamingSquads：route 边在 QUCUO_MAP 连通、节点存在、势力合法、引用已声明
  for (const sq of registry.roamingSquads || []) {
    const route = sq.route || [];
    if (route.length < 2) errors.push(`roamingSquads「${sq.id}」route 至少需要两个节点`);
    for (const node of route) {
      if (!districtNames.has(node)) errors.push(`roamingSquads「${sq.id}」route 节点「${node}」不在 QUCUO_MAP`);
    }
    for (let i = 0; i < route.length - 1; i += 1) {
      const exits = QUCUO_MAP[route[i]]?.exits || {};
      if (!Object.values(exits).includes(route[i + 1])) {
        errors.push(`roamingSquads「${sq.id}」route 边「${route[i]} → ${route[i + 1]}」不连通`);
      }
    }
    const factions = new Set();
    collectFactions(sq, factions);
    for (const f of factions) if (!factionNames.has(f)) errors.push(`roamingSquads「${sq.id}」引用未知势力「${f}」`);
    walkPredicates(sq.when, (pred) => {
      if (pred.type === "worldState" && !wsIds.has(pred.id)) {
        errors.push(`roamingSquads「${sq.id}」引用未声明的 worldState「${pred.id === undefined ? "(缺 id)" : pred.id}」`);
      }
    });
    for (const key of ["clearSituation", "addTargetSituation"]) {
      for (const ref of [].concat(sq.onArrive?.[key] || [], sq.onDefeated?.[key] || []).filter(Boolean)) {
        if (!sitIds.has(ref)) errors.push(`roamingSquads「${sq.id}」${key} 引用未声明的 situation「${ref}」`);
      }
    }
  }

  // aiPackages：只查必填形状
  for (const pkg of registry.aiPackages || []) {
    if (!pkg.prototype) errors.push(`aiPackages「${pkg.id}」缺 prototype`);
  }

  // situationHubs（ARC-5）：据点/势力/阶段/路线/引用静态门禁
  for (const hub of registry.situationHubs || []) {
    if (!hub.name) errors.push(`situationHubs「${hub.id}」缺 name`);
    const corridor = hub.corridorDistricts || [];
    if (corridor.length < 2) errors.push(`situationHubs「${hub.id}」corridorDistricts 至少需要两个据点`);
    for (const d of corridor) {
      if (!districtNames.has(d)) errors.push(`situationHubs「${hub.id}」corridorDistricts 据点「${d}」不在 QUCUO_MAP`);
    }
    if (!hub.anchorDistrict || !districtNames.has(hub.anchorDistrict)) {
      errors.push(`situationHubs「${hub.id}」anchorDistrict「${hub.anchorDistrict || "(空)"}」不在 QUCUO_MAP`);
    } else if (!corridor.includes(hub.anchorDistrict)) {
      errors.push(`situationHubs「${hub.id}」anchorDistrict「${hub.anchorDistrict}」未包含在 corridorDistricts`);
    }
    for (const d of hub.badgeDistricts || []) {
      if (!districtNames.has(d)) errors.push(`situationHubs「${hub.id}」badgeDistricts 据点「${d}」不在 QUCUO_MAP`);
    }
    for (const f of hub.factions || []) {
      if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」factions 引用未知势力「${f}」`);
    }
    for (const side of hub.sides || []) {
      for (const f of side?.factions || []) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」sides「${side.id}」引用未知势力「${f}」`);
      }
    }
    for (const pair of hub.rivalPairs || []) {
      if (!Array.isArray(pair) || pair.length !== 2) {
        errors.push(`situationHubs「${hub.id}」rivalPairs 存在非法对子`);
        continue;
      }
      for (const f of pair) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」rivalPairs 引用未知势力「${f}」`);
      }
    }
    for (const actor of hub.actors || []) {
      if (actor?.faction && !factionNames.has(actor.faction)) {
        errors.push(`situationHubs「${hub.id}」actors「${actor.npcId}」引用未知势力「${actor.faction}」`);
      }
      if (actor?.district && !districtNames.has(actor.district)) {
        errors.push(`situationHubs「${hub.id}」actors「${actor.npcId}」据点「${actor.district}」不在 QUCUO_MAP`);
      }
    }
    for (const sitId of hub.blockageSituations || []) {
      if (!sitIds.has(sitId)) errors.push(`situationHubs「${hub.id}」blockageSituations 引用未声明的 situation「${sitId}」`);
    }
    const stages = hub.stages || [];
    if (stages.length === 0) errors.push(`situationHubs「${hub.id}」缺 stages 阶段定义`);
    const stageIds = new Set();
    for (const st of stages) {
      if (!st?.id || !st?.label) errors.push(`situationHubs「${hub.id}」stages 有条目缺 id 或 label`);
      else if (stageIds.has(st.id)) errors.push(`situationHubs「${hub.id}」stages 重名 id「${st.id}」`);
      else stageIds.add(st.id);
    }
    const options = hub.options || [];
    if (options.length === 0) errors.push(`situationHubs「${hub.id}」缺 options 介入路线定义`);
    const optIds = new Set();
    for (const opt of options) {
      if (!opt?.id || !opt?.label) errors.push(`situationHubs「${hub.id}」options 有条目缺 id 或 label`);
      else if (optIds.has(opt.id)) errors.push(`situationHubs「${hub.id}」options 重名 id「${opt.id}」`);
      else optIds.add(opt.id);
      for (const f of opt?.factions || []) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」引用未知势力「${f}」`);
      }
      for (const f of Object.keys(opt?.effects?.rep || {})) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」effects.rep 引用未知势力「${f}」`);
      }
      for (const f of Object.keys(opt?.effects?.power || {})) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」effects.power 引用未知势力「${f}」`);
      }
      for (const [a, b] of opt?.effects?.tension || []) {
        if (!factionNames.has(a)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」effects.tension 引用未知势力「${a}」`);
        if (!factionNames.has(b)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」effects.tension 引用未知势力「${b}」`);
      }
      for (const sitId of [].concat(opt?.effects?.addSituations || [], opt?.effects?.clearSituations || []).filter(Boolean)) {
        if (!sitIds.has(sitId)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」引用未声明的 situation「${sitId}」`);
      }
      for (const f of Object.keys(opt?.requirements?.minFactionRep || {})) {
        if (!factionNames.has(f)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」minFactionRep 引用未知势力「${f}」`);
      }
      for (const req of opt?.requirements?.minEitherRep || []) {
        if (req?.faction && !factionNames.has(req.faction)) {
          errors.push(`situationHubs「${hub.id}」option「${opt.id}」minEitherRep 引用未知势力「${req.faction}」`);
        }
      }
      walkPredicates(opt?.when, (pred) => {
        if (!VALID_PREDICATES.has(pred.type)) errors.push(`situationHubs「${hub.id}」option「${opt.id}」含未知谓词「${pred.type}」`);
        if (pred.type === "worldState" && !wsIds.has(pred.id)) {
          errors.push(`situationHubs「${hub.id}」option「${opt.id}」引用未声明的 worldState「${pred.id}」`);
        }
      });
    }
  }

  return errors;
}
