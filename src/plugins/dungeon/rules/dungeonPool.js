// OC 入宫挂接（docs/_archive/设计_地宫内层地图.md §A-2「OC 冒险者三种身份」）
// 游荡同房触发 snatch 25-35% / 守死路宝箱 / 藏隐藏房可雇佣，
// 按各宫 adventurerFactions 加权抽池，seeded 可重放；纯函数无 IO。

import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { ADVENTURER_POOL } from "../../../domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../../../domain/data/adventurers/adventurersIP.js";
import { seededRand } from "../../../utils/seededRandom.js";

import { QUCUO_MAP } from "../../../domain/data/map/qucuoMap.js";

const FULL_POOL = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
const ADV_BY_ID = new Map(FULL_POOL.map((a) => [a.id, a]));

export function getAdventurerById(advId) {
  return ADV_BY_ID.get(advId) || null;
}

// 双向包含匹配：district 写"天山"，池子写"天山派"也算命中
const factionHit = (adv, factions) =>
  factions.some((f) => adv.faction.includes(f) || f.includes(adv.faction));

// 身份 roll 权重：游荡 50% / 守宝 30% / 隐藏房雇佣 20%
const rollIdentity = (r) => (r < 0.5 ? "roamer" : r < 0.8 ? "treasureGuard" : "hiddenHireable");

// 身份 → 落位房间要求（由生成器消费：treasureGuard 进 isTreasure 房并写
// residentNpcName；hiddenHireable 进 unlockCondition 隐藏房）
const ROOM_ROLE = {
  roamer: "any",
  treasureGuard: "isTreasure",
  hiddenHireable: "hidden",
};

/**
 * 按宫抽 n 名冒险者挂身份。
 * @param {string} districtKey DUNGEON_DISTRICTS_ALL 键
 * @param {number} n 抽取人数
 * @param {() => number} rng 外部传入的 seeded rng（如 seededRand 返回值）
 * @returns {Array<{adventurer, identity, roomRole}>} 不重复
 */
export function pickDungeonAdventurers(districtKey, n, rng) {
  const factions = DUNGEON_DISTRICTS_ALL[districtKey]?.adventurerFactions || [];
  const weighted = FULL_POOL.map((adv) => ({ adv, w: factionHit(adv, factions) ? 3 : 1 }));
  const picked = [];
  const pool = weighted.slice();
  while (picked.length < n && pool.length) {
    const total = pool.reduce((s, x) => s + x.w, 0);
    let roll = rng() * total;
    let idx = 0;
    for (; idx < pool.length; idx++) { roll -= pool[idx].w; if (roll <= 0) break; }
    idx = Math.min(idx, pool.length - 1);
    const adv = pool.splice(idx, 1)[0].adv;
    const identity = rollIdentity(rng());
    picked.push({ adventurer: adv, identity, roomRole: ROOM_ROLE[identity] });
  }
  return picked;
}

/**
 * 生成一次遭遇的确定性骨架（narrative 留白给 AI 润色）。
 * @returns {{npcRef, triggerLines, options: Array<{label,check,dc,effect}>}}
 */
export function genAdventurerEncounter(adventurer, identity, seed) {
  const rng = seededRand(0, `advEnc|${seed}|${adventurer.id}|${identity}`);
  const base = { npcRef: adventurer.id };
  if (identity === "roamer") {
    const snatch = 0.25 + Math.floor(rng() * 11) / 100; // 25-35%
    return {
      ...base,
      triggerLines: [`${adventurer.name}抱着兵刃斜倚在门洞里，目光在你行囊上打了个转。`],
      options: [
        { label: "拔刀相向", check: null, dc: null, effect: { battle: true } },
        { label: "拱手让路，快步离开", check: "身法", dc: 45, effect: { snatch } },
        { label: "主动搭话攀交情", check: "口才", dc: 55, effect: { snatch: 0, affinity: 5 } },
      ],
    };
  }
  if (identity === "treasureGuard") {
    return {
      ...base,
      triggerLines: [`${adventurer.name}横刀守在一口描金匣前，听见脚步声头也不回。`],
      options: [
        { label: "亮兵刃硬夺宝匣", check: null, dc: null, effect: { battle: true, treasure: true } },
        { label: "屏息绕到侧后偷袭", check: "隐蔽", dc: 55, effect: { firstStrike: true } },
        { label: "不作无谓之争，退走", check: null, dc: null, effect: { retreat: true } },
      ],
    };
  }
  // hiddenHireable：藏隐藏房，unlockCondition 满足才现身；招募走对话层
  return {
    ...base,
    triggerLines: [`阴影里先传来一声轻笑，${adventurer.name}抱着包袱从暗格后探出身来。`],
    options: [
      { label: "以江湖规矩相邀同行", check: "口才", dc: 55, effect: { recruitHook: true } },
      { label: "话不投机先下手为强", check: null, dc: null, effect: { battle: true } },
      { label: "点头致意，各走各路", check: null, dc: null, effect: { farewell: true } },
    ],
  };
}

function getNearbyDistricts(outerDistrict) {
  const node = QUCUO_MAP[outerDistrict];
  if (!node) return outerDistrict ? [outerDistrict] : [];
  return [outerDistrict, ...Object.values(node.exits || {})];
}

/**
 * 计算单个 OC 冒险者在当前周期下本的概率：
 * 综合门派倾向、外层据点邻近度、贪财投机倾向、实力档位匹配。
 */
export function calcAdventurerDiveProb(adv, config = {}, { nearbyDistricts } = {}) {
  const factions = config.adventurerFactions || [];
  const near = nearbyDistricts || getNearbyDistricts(config.outerDistrict);
  const base = 0.04;
  const factionMul = factions.length && factionHit(adv, factions) ? 2.8 : 1.0;
  const bio = `${adv.faction || ""} ${adv.brief || ""} ${adv.lifeHistory || ""}`;
  const nearbyBonus = near.some((d) => d && bio.includes(d)) ? 0.08 : 0;
  const greedBonus = (Number(adv.stealBias) >= 0.6 || adv.archetype === "opportunist") ? 0.04 : 0;
  const tierDiff = Math.abs((adv.levelCap ?? 2) - (config.baseTier ?? 2));
  const tierMul = tierDiff <= 1 ? 1.2 : 0.5;
  return Math.min(0.35, Math.max(0.02, (base * factionMul + nearbyBonus + greedBonus) * tierMul));
}

function pickWeightedOne(items, rng) {
  const total = items.reduce((s, x) => s + x.prob, 0);
  if (total <= 0) return items.splice(0, 1)[0];
  let r = rng() * total;
  let idx = 0;
  for (; idx < items.length; idx++) {
    r -= items[idx].prob;
    if (r <= 0) break;
  }
  idx = Math.min(idx, items.length - 1);
  return items.splice(idx, 1)[0];
}

const SQUAD_IDENTITY = (r) => (r < 0.5 ? "roamer" : r < 0.75 ? "treasureGuard" : r < 0.9 ? "hiddenHireable" : "trader");

/**
 * 按概率抽取约 8 名（钳制在 targetCount-1 .. targetCount+1）冒险者在本 7 天周期下本，
 * 并分配身份与落脚房间。纯函数，同 seed 确定性一致。
 */
export function rollDungeonDiveSquad(districtKey, seed, {
  targetCount = 8,
  excludedNames = [],
  localWandererNames = [],
  occupiedNames = [],
  mapRooms = {},
  anchor,
  bossRoom,
} = {}) {
  const config = DUNGEON_DISTRICTS_ALL[districtKey] || {};
  const rng = seededRand(0, `diveSquad|${districtKey}|${seed}`);
  const excluded = new Set([...excludedNames, ...occupiedNames]);
  const localSet = new Set(localWandererNames);
  const near = getNearbyDistricts(config.outerDistrict);
  const minCount = Math.max(1, targetCount - 1);
  const maxCount = Math.max(minCount, targetCount + 1);

  const candidates = FULL_POOL
    .filter((adv) => !excluded.has(adv.name) && !excluded.has(adv.id))
    .map((adv) => ({
      adv,
      prob: calcAdventurerDiveProb(adv, config, { nearbyDistricts: near }),
      checkedIn: localSet.has(adv.name),
    }));

  // X4：游走侠客正好在本据点的优先就地签入（上限 maxCount），剩余名额按原概率池补齐
  const localChosen = candidates.filter((item) => item.checkedIn).slice(0, maxCount);
  const chosen = [...localChosen];
  const rest = [];
  for (const item of candidates) {
    if (item.checkedIn) continue;
    if (rng() < item.prob) chosen.push(item);
    else rest.push(item);
  }
  while (chosen.length < minCount && rest.length) {
    chosen.push(pickWeightedOne(rest, rng));
  }
  if (chosen.length > maxCount) {
    const trimmed = [...localChosen];
    const nonLocal = chosen.filter((item) => !item.checkedIn);
    while (trimmed.length < maxCount && nonLocal.length) {
      trimmed.push(pickWeightedOne(nonLocal, rng));
    }
    chosen.length = 0;
    chosen.push(...trimmed);
  }

  const allRoomNames = Object.keys(mapRooms).filter((n) => n !== anchor && n !== bossRoom);
  const pickRoomFor = (identity, usedRooms) => {
    const filterBy = (fn) => allRoomNames.filter((n) => !usedRooms.has(n) && fn(mapRooms[n]));
    let pool = [];
    if (identity === "treasureGuard") pool = filterBy((r) => r.roomKind === "chest" || r.isTreasure);
    else if (identity === "trader") pool = filterBy((r) => r.roomKind === "merchant" || r.roomKind === "trade");
    else if (identity === "hiddenHireable") pool = filterBy((r) => (r.roomKind === "neutral" && !r.empty) || r.roomKind === "supply");
    else pool = filterBy((r) => !r.isExit && r.roomKind !== "chest");
    if (!pool.length) pool = allRoomNames.filter((n) => !usedRooms.has(n));
    if (!pool.length) pool = allRoomNames;
    if (!pool.length) return anchor || "";
    const chosenRoom = pool[Math.floor(rng() * pool.length) % pool.length];
    usedRooms.add(chosenRoom);
    return chosenRoom;
  };

  const usedRooms = new Set();
  return chosen.map(({ adv, checkedIn }, i) => {
    const identity = i === 0 ? "roamer" : i === 1 ? "hiddenHireable" : SQUAD_IDENTITY(rng());
    return {
      advId: adv.id,
      name: adv.name,
      title: adv.title,
      faction: adv.faction,
      levelCap: adv.levelCap ?? 2,
      identity,
      roomRole: ROOM_ROLE[identity] || "any",
      currentRoom: pickRoomFor(identity, usedRooms),
      alive: true,
      recruited: false,
      met: false,
      cooldownStep: 0,
      checkedIn: Boolean(checkedIn),
    };
  });
}

/**
 * 复用 7 天地宫世界时重校验冒险者名单：
 * - 剔除已入队（excludedNames）或已被他处副本占用（occupiedNames）的成员；
 * - 已在名单中的本地游走侠客补标 checkedIn: true；
 * - 新抵达本据点的本地游走侠客就地签入（优先补空位，满员时仅替换未照面且非本地的非入队成员），
 *   完整保留既有成员的 currentRoom / met / alive / recruited 与地图探索进度。
 * 无变更时原样返回 prevAdventurers 引用。
 */
export function revalidateDungeonSquad(prevAdventurers, {
  districtKey = "",
  seed = "",
  targetCount = 8,
  excludedNames = [],
  localWandererNames = [],
  occupiedNames = [],
  mapRooms = {},
  anchor,
  bossRoom,
} = {}) {
  if (!Array.isArray(prevAdventurers)) return prevAdventurers;
  const blocked = new Set([...excludedNames, ...occupiedNames]);
  const localSet = new Set(localWandererNames);
  const maxCount = Math.max(1, targetCount + 1);
  let changed = false;

  const kept = [];
  for (const member of prevAdventurers) {
    if (blocked.has(member.name) || blocked.has(member.advId)) {
      changed = true;
      continue;
    }
    const shouldCheckIn = localSet.has(member.name);
    if (shouldCheckIn && !member.checkedIn) {
      kept.push({ ...member, checkedIn: true });
      changed = true;
    } else {
      kept.push(member);
    }
  }

  const presentNames = new Set(kept.map((m) => m.name));
  const missingLocals = localWandererNames
    .filter((name) => !presentNames.has(name) && !blocked.has(name))
    .map((name) => FULL_POOL.find((adv) => adv.name === name))
    .filter(Boolean);

  if (missingLocals.length) {
    const rng = seededRand(0, `revalidateSquad|${districtKey}|${seed}`);
    const allRoomNames = Object.keys(mapRooms).filter((n) => n !== anchor && n !== bossRoom);
    const usedRooms = new Set(kept.map((m) => m.currentRoom).filter(Boolean));
    const pickRoom = () => {
      const free = allRoomNames.filter((n) => !usedRooms.has(n));
      const pool = free.length ? free : (allRoomNames.length ? allRoomNames : [anchor || ""]);
      const chosen = pool[Math.floor(rng() * pool.length) % pool.length];
      usedRooms.add(chosen);
      return chosen;
    };
    for (const adv of missingLocals) {
      let replaceIdx = -1;
      if (kept.length >= maxCount) {
        replaceIdx = kept.findIndex((m) => !m.checkedIn && !m.met && !m.recruited && m.alive !== false);
        if (replaceIdx === -1) break;
      }
      const identity = SQUAD_IDENTITY(rng());
      const entry = {
        advId: adv.id,
        name: adv.name,
        title: adv.title,
        faction: adv.faction,
        levelCap: adv.levelCap ?? 2,
        identity,
        roomRole: ROOM_ROLE[identity] || "any",
        currentRoom: replaceIdx !== -1 ? kept[replaceIdx].currentRoom : pickRoom(),
        alive: true,
        recruited: false,
        met: false,
        cooldownStep: 0,
        checkedIn: true,
      };
      if (replaceIdx !== -1) kept[replaceIdx] = entry;
      else kept.push(entry);
      changed = true;
    }
  }

  return changed ? kept : prevAdventurers;
}
