// OC 冒险者跨据点游走（世界规则 npc.ocWander）——驻足锁与范围游走（大肥鱼跑路案）
// ============================================================================
// 【为什么要有这个文件】
// 旧制：OC 冒险者每天按日种子全图重掷落点（getWorldAdventurers/ocWanderersAt），
// 子夜一过人在玩家眼前凭空蒸发，没有离场叙事、没交代去向（鱼丽 t260 还在鱼定土司，
// 日签一换就没了）。用户钦定：「所有人，如果是游走的，那就随机走来走去，自己有自己
// 的范围，或者冒险者纯随机/有特定喜好，但总归一点，在和自己在一个内层房间的时候是固定的」。
//
// 【规则】
//   1. 每个无固定落脚据点（homeDistrict）的 OC 冒险者有一本持久位置册：
//      varTree.世界.游走册[name] = { at: 据点, inner: 内层房间|null, since: time }。
//      落盘后不再按日重掷——子夜更替不会让人蒸发。
//   2. 范围游走：势力就近的在自己的派系据点集合内走动（鱼丽→鱼定土司府权重落点），
//      无处落脚的散人纯随机全图走；wanderPrefs.districts 数据字段可显式钦定范围。
//      喜好偏向：档案带吃喝性情的（嘴馋/爱酒）偏向有饭馆酒楼茶棚的据点，权重 ×3。
//   3. 移动：每个时辰刻每人 5% 概率动身，seeded 可复现；目的地在范围内加权抽，
//      到达后在内层公共房间落座（一并落盘）。
//   4. 铁律钉死：与玩家在同一内层房间（无内层地图的据点=同据点）时绝不动身；
//      驻足锁（W-ROAM 十回合交互锁）未过期同样不动。
//   5. 离场/到场叙事：离开或进入玩家所在据点时上公屏短句并交代去向
//      （「XX收拾行囊，往『雅江』去了。」）。
//   6. 玩家视野内的房内位置以 room.npcs 实际为准回写册子——npc.roam 在据点内
//      挪过的人，册子跟着走，钉死判定才不会拿旧座次误事。
//   7. 日抛 randomPasser 合成龙套不受此限——他们本来就是过客（用户原话豁免）。

import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";
import { NODE_PASSERS, ocNearFaction } from "../../data/npc/randomPassers.js";
import { getAllResidentNpcNames } from "../../data/npc/residentNpcs.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { getBuildingsForLocation } from "../../data/buildings/qucuoBuildings.js";
import { getDistrictAnchor, getPublicInnerRoomNames, hasInnerMap } from "../map/innerMap.js";
import { isCompanionUnlockedByName } from "../companion/companion.js";
import { carryDefSig, reconcileCarrySnapshot } from "./npcCarry.js";
import { occupancyOf } from "./dungeonOccupancy.js";
import { seededRand } from "../../../utils/seededRandom.js";

// 玩家本人占用的侠客在游走册里的落点：不是任何据点，名册注入永远对不上，人就不会再出现
export const HERO_SELF_AT = "（玩家本人）";

const EXCLUDED_DISTRICTS = new Set(["心灵之海", "第三新东京市", "白塔", "山洞", "顶峰"]);

// 每个时辰刻每名游走 OC 动身跨据点的概率：均值约二十个时辰挪一次窝
export const OC_MOVE_CHANCE = 0.05;

// 吃喝性情的档案识别：这类人对有饭馆酒楼茶棚的据点格外偏爱
const FOODIE_RE = /吃|馋|酒|饭|肉|饕|食/;
const EATERY_RE = /楼|客栈|食|酒|茶|饭|厨|锅庄/;

// 全部游走 OC：两池合册。v0.24.16 起 homeDistrict 是「老家锚点」不再移出游走池——
// 游走者也有老家，游走以锚点为心；只有显式 homeResident:true 的常驻者不游走；
// 挂名驻场身份的（姬无双/樊未离——驻场表里的永久居民）也不是游走者，
// 否则驻所之外还会刷出第二个游走身（Review 实证：姬无双在大草甸分身）。
const RESIDENT_NAMES = new Set(getAllResidentNpcNames());
export const WANDERING_OCS = Object.freeze(
  [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].filter((adv) => !adv.homeResident && !RESIDENT_NAMES.has(adv.name)),
);

const ACTIVE_DISTRICTS = Object.freeze(
  Object.keys(QUCUO_MAP).filter((name) => !EXCLUDED_DISTRICTS.has(name) && NODE_PASSERS[name]),
);

// 据点有没有吃喝落脚处（饭馆/酒楼/茶棚/客栈）
function districtHasEatery(district) {
  return (getBuildingsForLocation(district) || []).some((b) => EATERY_RE.test(b?.name || b?.label || ""));
}

// 到场事实行：老家就在此地的（homeDistrict，如鱼丽之于鱼定村）写「回到」，不写「打外乡远路而来」
export function wanderArrivalLine(name, district) {
  const home = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].find((a) => a.name === name)?.homeDistrict;
  return home && home === district ? `${name}回到了${district}。` : `${name}打外乡远路而来，在此地落脚。`;
}

// 这名冒险者的活动范围（据点集合）：homeDistrict 锚点有效时锚点必在范围内
// （权重见 wanderWeightOf——锚点×4 偏心老家），其余按派系就近铺开；
// 锚点不可达/非活跃据点（白塔这类游走豁免区）时派系就近 fallback；
// 无处落脚的散人纯随机全图。
export function wanderRangeOf(adv) {
  if (Array.isArray(adv?.wanderPrefs?.districts) && adv.wanderPrefs.districts.length) {
    const chosen = adv.wanderPrefs.districts.filter((d) => ACTIVE_DISTRICTS.includes(d));
    if (chosen.length) return chosen;
  }
  const near = ocNearFaction(adv);
  const ranged = ACTIVE_DISTRICTS.filter((d) => NODE_PASSERS[d].factions.some(([f]) => f === near));
  const base = ranged.length ? [...ranged] : [...ACTIVE_DISTRICTS];
  const anchor = adv?.homeDistrict;
  if (anchor && ACTIVE_DISTRICTS.includes(anchor) && !base.includes(anchor)) base.unshift(anchor);
  return base;
}

// 目的地权重：老家锚点 ×4（游走以锚点为心），吃货偏爱有吃喝处的据点（×3），其余一律平等
const ANCHOR_WEIGHT = 4;
export function wanderWeightOf(adv, district) {
  let w = 1;
  if (adv?.homeDistrict && district === adv.homeDistrict) w *= ANCHOR_WEIGHT;
  const foodie = FOODIE_RE.test(`${adv?.brief || ""} ${adv?.personality || ""}`);
  if (foodie && districtHasEatery(district)) w *= 3;
  return w;
}

// 在据点内层公共房间里挑一间落座；无内层地图的据点返回 null（外层活动）
export function pickInnerRoomFor(district, rng) {
  if (!hasInnerMap(district)) return null;
  const rooms = getPublicInnerRoomNames(district);
  if (!rooms.length) return null;
  return rooms[Math.floor(rng() * rooms.length) % rooms.length];
}

// 有效位置册 = 持久册 ∪ 种子兜底初始化（没落盘的人按旧日种子口径给一个确定起点，
// 与存档新旧无关——新存档第一拍世界规则就会把这些起点正式落盘）。
export function positionsWithFallback(registry, time = 0) {
  const out = {};
  for (const adv of WANDERING_OCS) {
    const saved = registry?.[adv.name];
    if (saved?.at) {
      out[adv.name] = saved;
      continue;
    }
    // 起点就在自己的活动范围内加权抽（吃货偏爱吃喝处）——不在范围的乱点开局
    // 与「各人有自己的范围」相悖，旧日种子全图乱掷口径一并废止。
    // 种子零号恒定：兜底位置与时间无关，没落盘前也不会因子夜改主意。
    const rng = seededRand(0, `world_adv_${adv.id}`);
    const range = wanderRangeOf(adv);
    const weights = range.map((d) => wanderWeightOf(adv, d));
    const total = weights.reduce((sum, w) => sum + w, 0);
    let roll = rng() * total;
    let at = range[range.length - 1];
    for (let i = 0; i < range.length; i++) {
      roll -= weights[i];
      if (roll < 0) { at = range[i]; break; }
    }
    const innerRng = seededRand(0, `ocWanderInner|${adv.name}|${at}`);
    out[adv.name] = { at, inner: pickInnerRoomFor(at, innerRng), since: 0 };
  }
  return out;
}

// 加权抽一个目的地。v0.24.16 锚点语义：现址也入候选——重抽中现址即留步（返回 null），
// 否则双据点范围者被强制对半钟摆、锚点权重永远不生效（Review 实证：燕绾烟两处各半）。
// 锚点×4 在老家时 4/5 留步、在外时 4/5 归家——「游走以锚点为心」由此成立。
function pickDestination(adv, fromAt, rng) {
  const full = wanderRangeOf(adv);
  const range = full.filter((d) => d !== fromAt);
  if (!range.length) return null;
  // 现址在范围内才有留步资格（历史册子记位可能在范围外——那必须挪）
  const stayWeight = full.includes(fromAt) ? wanderWeightOf(adv, fromAt) : 0;
  const weights = range.map((d) => wanderWeightOf(adv, d));
  const total = weights.reduce((s, w) => s + w, 0) + stayWeight;
  let r = rng() * total;
  if (r < stayWeight) return null; // 留步
  r -= stayWeight;
  for (let i = 0; i < range.length; i++) {
    r -= weights[i];
    if (r < 0) return range[i];
  }
  return range[range.length - 1];
}

export const ocWanderRule = {
  id: "npc.ocWander",
  deps: (state) => [state.time],
  run(state, { companionState = state.companionState, roomMap = {}, firstRun, previousDeps }) {
    const { time, room } = state;
    if (firstRun || time == null) return null;
    if (Object.is(time, previousDeps?.[0])) return null;

    const district = room?.name;
    const playerSpot = state.innerRoomName || (district ? getDistrictAnchor(district) : null);
    const locks = state.varTree?.世界?.驻足锁 || {};
    const occupied = occupancyOf(state);
    const registry = state.varTree?.世界?.游走册 || {};
    const positions = positionsWithFallback(registry, time);
    const presentByName = new Map((room?.npcs || []).map((npc) => [npc.name, npc]));

    const next = {};
    const logs = [];
    const evictions = [];
    let changed = false;

    const heroSelf = state.char?.heroOrigin || null;
    for (const adv of WANDERING_OCS) {
      let entry = positions[adv.name];
      // 开局选的那位侠客就是玩家本人：名册里把他记到「本人」处，世上不再另有一个他游走、到场
      if (heroSelf && adv.name === heroSelf) {
        if (entry?.at !== HERO_SELF_AT) changed = true;
        next[adv.name] = { ...(entry || {}), at: HERO_SELF_AT, inner: null };
        continue;
      }

      // 玩家在册者若被 npc.roam 在据点内挪过房，以实际房间回写册子
      const present = presentByName.get(adv.name);
      if (present && entry.at === district && (present.innerRoom || null) !== (entry.inner || null)) {
        entry = { ...entry, inner: present.innerRoom || null };
        changed = true;
      }
      // 随身物快照入册：偷/卖/扔痕迹随人走——Reviewer 实证挪窝后新据点重建副本
      // 装备重置，同一件固定物能被重复扒。快照来源优先在场活副本，其次原地缓存。
      const carrier = present || (roomMap?.[entry.at]?.npcs || []).find((npc) => npc?.name === adv.name);
      if (carrier?.carriedItems?.length) {
        const snapshot = carrier.carriedItems.map((item) => ({ ...item }));
        const defSig = carryDefSig(adv);
        if (JSON.stringify(snapshot) !== JSON.stringify(entry.carrySnapshot || null) || entry.carrySnapshotSig !== defSig) {
          entry = { ...entry, carrySnapshot: snapshot, carrySnapshotSig: defSig };
          changed = true;
        }
      }
      // 没落盘过的起点正式落盘
      if (!registry[adv.name]?.at) changed = true;

      // 钉死判定（B15 修：玩家规则是「我在的据点只进不出」）：驻足锁未过期，
      // 或与玩家同据点即钉——不再要求同一内层房，同据点不同房照样不得离开。
      // 入队/留守同伴冻结，不再满世界跑。
      const sceneOf = (e) => (e.at === district ? (e.inner || getDistrictAnchor(e.at) || null) : null);
      const pinnedByPlayer = Boolean(district) && entry.at === district;
      const pinnedByLock = (locks[adv.name] ?? -1) > time;
      const pinnedByDungeon = Boolean(occupied[adv.name]);
      const frozen = isCompanionUnlockedByName(companionState, adv.name);

      if (!pinnedByPlayer && !pinnedByLock && !pinnedByDungeon && !frozen) {
        const rng = seededRand(time, `ocWanderStep|${adv.name}`);
        if (rng() < OC_MOVE_CHANCE) {
          const dest = pickDestination(adv, entry.at, rng);
          if (dest) {
            const wasHere = entry.at === district;
            const innerRng = seededRand(time, `ocWanderInner|${adv.name}`);
            const inner = pickInnerRoomFor(dest, innerRng);
            if (wasHere) {
              logs.push({ t: "sys", text: `  ${adv.name}收拾行囊，往「${dest}」去了。` });
            } else if (dest === district && (inner || getDistrictAnchor(dest) || null) === playerSpot) {
              logs.push({ t: "sys", text: `  ${wanderArrivalLine(adv.name, dest)}` });
            }
            // carrySnapshot 等已落账字段必须随迁——wholesale 替换会把偷/卖/扔痕迹抹掉
            entry = { ...entry, at: dest, inner, since: time };
            // B01：人走茶不凉是病——同步清掉旧据点房间缓存里的副本（分身根源）。
            // 锁影例外：被驻足锁钉着的旧身按锁机制寿终，不由这里抢跑。
            const fromAt = positions[adv.name]?.at;
            if (fromAt && fromAt !== dest && fromAt !== district) {
              const cached = roomMap?.[fromAt]?.npcs || [];
              if (cached.some((npc) => npc?.name === adv.name) && (locks[adv.name] ?? -1) <= time) {
                evictions.push([fromAt, adv.name]);
              }
            }
            changed = true;
          }
        }
      }
      next[adv.name] = entry;
    }

    // 册子瘦身：池子里已经没有的名字（改名/下架）不留在账上。
    // 例外：新晋常驻者（homeResident 晋升）的条目冻结保留——carrySnapshot 是偷/卖/扔
    // 痕迹唯一真源，驻场注入链凭它交接随身物，删了就是晋升即洗白（Review 实证）。
    const ocResidentNames = new Set(
      [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].filter((a) => a.homeResident).map((a) => a.name),
    );
    for (const name of Object.keys(registry)) {
      if (!WANDERING_OCS.some((adv) => adv.name === name) && !ocResidentNames.has(name)) changed = true;
    }
    // 常驻者冻结条目随迁：位置不再推进（不入游走循环），carrySnapshot 永驻供驻场链交接。
    // at 重写为老家——人如今驻场在老家，留旧游荡记位会让读档归一化把老家副本当分身清掉、
    // 搬家后的随身物变动全丢（Review 0003 实证）。
    for (const name of ocResidentNames) {
      if (registry[name]?.at && !next[name]) {
        const home = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].find((a) => a.name === name)?.homeDistrict;
        next[name] = { ...registry[name], at: home || registry[name].at };
      }
    }

    if (!changed && evictions.length === 0) return null;
    return {
      changes: {
        varTree: (prev) => ({
          ...prev,
          世界: { ...(prev?.世界 || {}), 游走册: next },
        }),
      },
      ...(evictions.length ? {
        roomMap: (prevCache) => {
          const out = { ...(prevCache || {}) };
          for (const [from, name] of evictions) {
            const entry0 = out[from];
            if (!entry0?.npcs) continue;
            out[from] = { ...entry0, npcs: entry0.npcs.filter((npc) => npc?.name !== name) };
          }
          return out;
        },
      } : {}),
      ...(logs.length ? { logs } : {}),
    };
  },
};
