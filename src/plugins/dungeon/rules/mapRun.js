// 地宫内层地图 run 状态机（13×13 大平面迷雾 + 7 天周期 + 1 入口 6 出口 + 多势力遭遇）。
// 纯函数无 IO：每次调用吃上一份 runState、吐出新的不可变快照；
// 同 seed + 同操作序列 → 逐字节一致（不调全局 random）。

import { potWord } from "../../../domain/rules/combat/lifePractice.js";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { genDungeonMap } from "./genMap.js";
import { ENV_TAG_HANDLERS } from "./envTags.js";
import { COOKWARE, cookwareFoundFlag } from "../../../domain/rules/economy/cooking.js";
import { resolveNpcById } from "../../../domain/rules/npc/resolveNpcById.js";
import { rollDungeonDiveSquad, revalidateDungeonSquad, getAdventurerById } from "./dungeonPool.js";
import { positionsWithFallback } from "../../../domain/rules/npc/ocWander.js";
import { occupancyOf, pickLocalWandererNames } from "../../../domain/rules/npc/dungeonOccupancy.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { clamp, normalizeHp, mergeLoot, buildCombatNpc } from "./internal.js";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

const emptyLoot = () => ({ money: 0, exp: 0, pot: 0, items: [] });

// 钦定八宫名册（2026-11 名册归一）：district key 与 displayName 一致，名册外
// legacy（tangmen_poison_vault / gongcuo_submerged_vault / heifeng_wolf_cavern /
// jingguan_iron_dungeon）已全数清退，不再映射。
export const DUNGEON_ID_TO_DISTRICT = Object.freeze({
  white_pagoda_crypt: "白塔地宫",
  dacaodian_duanan_post: "断鞍古驿",
  yajiang_chensha_dock: "沉沙古坞",
  jingguan_ghost_market: "锦官鬼市",
  sanxing_bronze_abyss: "归墟青铜宫",
  tusi_inner_vault: "鱼定土司内府禁库",
  wuxian_centipede_den: "五仙百毒禁谷",
  tianlong_serpent_crypt: "摩呼罗迦蛇窟",
  jingguan_shuwang_crypt: "蜀王府地宫",
  tangmen_tianji_pavilion: "唐门天机阁",
  tiandu_jialuo_jade_mine: "伽罗香玉矿",
  yuding_market_fair: "村口大集",
});

// 存档迁移：名册归一前的旧 district key → 新 key。旧档里 worlds/active 带着
// 旧 key 的，normalizeDungeonStore 静默改写；key 不在册的（已清退地宫）整条丢弃，
// 不崩不报错——legacy run 自然消亡。
export const LEGACY_DISTRICT_KEY_MIGRATION = Object.freeze({
  大草甸子虚幻境: "断鞍古驿",
  雅江悬棺裂谷: "沉沙古坞",
  成都蜀王府地宫: "锦官鬼市",
  三星堆大墓: "归墟青铜宫",
  雾隐寨五仙秘洞: "五仙百毒禁谷",
  天龙营八部浮屠: "摩呼罗迦蛇窟",
});

function migrateDistrictKey(key) {
  return LEGACY_DISTRICT_KEY_MIGRATION[key] || key;
}

function settleLoot(loot, ratio) {
  return {
    money: Math.floor((loot?.money || 0) * ratio),
    exp: Math.floor((loot?.exp || 0) * ratio),
    pot: Math.floor((loot?.pot || 0) * ratio),
    items: [...(loot?.items || [])],
  };
}

export function getGameDayFromTime(time = 0) {
  return Math.floor((Number(time) || 0) / 24) + 1;
}

/**
 * 规范化 state.dungeonRun 存档包装：兼容老格式裸 runState 与新版 { active, worlds }。
 */
export function normalizeDungeonStore(raw) {
  if (!raw || typeof raw !== "object") return { active: null, worlds: {} };
  const migrateWorlds = (worlds) => {
    if (!worlds || typeof worlds !== "object") return {};
    const out = {};
    for (const [key, world] of Object.entries(worlds)) {
      const newKey = migrateDistrictKey(key);
      // key 不在册（已清退名册外地宫）→ 静默丢弃不崩
      if (!DUNGEON_DISTRICTS_ALL[newKey]) continue;
      out[newKey] = { ...world, districtKey: newKey };
    }
    return out;
  };
  const migrateActive = (active) => {
    if (!active) return null;
    // 无 districtKey 的上古裸 runState 原样兼容（无处可迁，本身也不属于任何清宫）
    if (!active.districtKey) return deserializeMapRun(active);
    const newKey = migrateDistrictKey(active.districtKey);
    if (!DUNGEON_DISTRICTS_ALL[newKey]) return null; // 清退宫进行中的 run 静默了结
    return deserializeMapRun({ ...active, districtKey: newKey });
  };
  if ("worlds" in raw || "active" in raw) {
    return {
      active: migrateActive(raw.active),
      worlds: migrateWorlds(raw.worlds),
    };
  }
  return {
    active: raw.map?.rooms ? migrateActive(raw) : null,
    worlds: {},
  };
}

/**
 * 7 天周期持久化世界：未到期复用同图、同出口与同下本冒险者；
 * 到期（或 forceReset）则按新 epoch/day 重生成 13×13 地宫与 ~8 名冒险者。
 */
// 生产入口只读上下文挂钩（由 app 层注册，纯规则层不反向依赖 store）
let _worldContextReader = null;
export function registerDungeonWorldContextReader(reader) {
  _worldContextReader = typeof reader === "function" ? reader : null;
}

function resolveEntryRosterInputs(districtKey, config, {
  time = 0,
  excludedNames = [],
  localWandererNames,
  occupiedNames,
  state,
} = {}) {
  const liveState = state ?? (_worldContextReader ? _worldContextReader() : null);
  const rawOcc = liveState ? occupancyOf(liveState) : {};
  const otherOcc = {};
  for (const [name, entry] of Object.entries(rawOcc)) {
    if (entry?.dungeonId !== districtKey) otherOcc[name] = entry;
  }
  const resolvedOccupied = Array.isArray(occupiedNames) ? occupiedNames : Object.keys(otherOcc);
  const occupiedLookup = Array.isArray(occupiedNames)
    ? Object.fromEntries(occupiedNames.map((n) => [n, true]))
    : otherOcc;
  const wanderRegistry = positionsWithFallback(liveState?.varTree?.世界?.游走册, time);
  const resolvedLocals = Array.isArray(localWandererNames)
    ? localWandererNames
    : pickLocalWandererNames(wanderRegistry, config.outerDistrict, {
        excludedNames,
        occupied: occupiedLookup,
      });
  return { localWandererNames: resolvedLocals, occupiedNames: resolvedOccupied };
}

export function ensureDungeonWorld(districtKey, prevWorld, {
  time = 0,
  excludedNames = [],
  localWandererNames,
  occupiedNames,
  state,
  forceReset = false,
} = {}) {
  const config = DUNGEON_DISTRICTS_ALL[districtKey];
  if (!config) throw new Error(`未知地宫：${districtKey}`);
  const day = getGameDayFromTime(time);
  const roster = resolveEntryRosterInputs(districtKey, config, {
    time,
    excludedNames,
    localWandererNames,
    occupiedNames,
    state,
  });
  if (prevWorld && !forceReset && prevWorld.map?.rooms && day < (prevWorld.expiresAtDay ?? 0)) {
    if (!config.gridSize || !Array.isArray(prevWorld.adventurers)) return prevWorld;
    const nextAdvs = revalidateDungeonSquad(prevWorld.adventurers, {
      districtKey,
      seed: prevWorld.seed,
      targetCount: config.targetAdventurers || 8,
      excludedNames,
      localWandererNames: roster.localWandererNames,
      occupiedNames: roster.occupiedNames,
      mapRooms: prevWorld.map.rooms,
      anchor: prevWorld.map.anchor,
      bossRoom: prevWorld.map.bossRoom,
    });
    return nextAdvs === prevWorld.adventurers ? prevWorld : { ...prevWorld, adventurers: nextAdvs };
  }
  const epoch = (prevWorld?.epoch || 0) + 1;
  const seed = `${districtKey}|e${epoch}|d${day}`;
  const map = genDungeonMap(seed, config);
  const adventurers = config.gridSize
    ? rollDungeonDiveSquad(districtKey, seed, {
        targetCount: config.targetAdventurers || 8,
        excludedNames,
        localWandererNames: roster.localWandererNames,
        occupiedNames: roster.occupiedNames,
        mapRooms: map.rooms,
        anchor: map.anchor,
        bossRoom: map.bossRoom,
      })
    : [];
  return {
    districtKey,
    epoch,
    seed,
    createdAtDay: day,
    lastExitDay: day,
    expiresAtDay: day + 7,
    bossClearedDay: null,
    bossDefeated: false,
    unlockedExits: [],
    unlockedEntries: [map.anchor],
    revealedExits: [],
    openedChests: [],
    solvedPuzzles: [],
    clearedRooms: [],
    marketBought: {},
    visitedEver: [map.anchor],
    adventurers,
    map,
  };
}

/**
 * 续上旧图那一趟（会场按日换代后）时不并图上进度，但会场「当天散集、次日换一张图」的到期仍要落到新图上：
 * 否则新图沿用开图时给的七天寿命，第二天进去还是昨天那张（Devin Review，PR 993）。非会场原样返回。
 */
export function stampFairExpiry(world, runState, { time = 0 } = {}) {
  if (!world || !runState) return world;
  const isFair = runState.districtKey && (DUNGEON_DISTRICTS_ALL[runState.districtKey]?.kind === "marketFair");
  if (!isFair) return world;
  const due = getGameDayFromTime(time) + 1;
  return (world.expiresAtDay ?? Infinity) <= due ? world : { ...world, expiresAtDay: due };
}

/**
 * 出宫/结算时把 runState 变更写回 7 天持久化世界，并顺延未通关周期至出宫后 7 天。
 */
export function syncDungeonWorld(world, runState, { time = 0 } = {}) {
  if (!world || !runState) return world;
  const day = getGameDayFromTime(time);
  const uniq = (a = [], b = []) => [...new Set([...a, ...b])];
  const isFair = runState.districtKey && (DUNGEON_DISTRICTS_ALL[runState.districtKey]?.kind === "marketFair");
  const bossDefeated = isFair ? false : Boolean(world.bossDefeated || runState.bossDefeated);
  const bossClearedDay = world.bossClearedDay || (runState.bossDefeated ? day : null);
  const expiresAtDay = isFair ? (day + 1) : (bossDefeated ? (bossClearedDay + 7) : (day + 7));
  return {
    ...world,
    lastExitDay: day,
    expiresAtDay,
    bossClearedDay,
    bossDefeated,
    unlockedExits: uniq(world.unlockedExits, runState.unlockedExits),
    unlockedEntries: uniq(world.unlockedEntries, runState.unlockedEntries),
    revealedExits: uniq(world.revealedExits, runState.revealedExits),
    openedChests: uniq(world.openedChests, runState.openedChests),
    solvedPuzzles: uniq(world.solvedPuzzles, runState.solvedPuzzles),
    clearedRooms: uniq(world.clearedRooms, runState.clearedRooms),
    marketBought: { ...(world.marketBought || {}), ...(runState.marketBought || {}) },
    visitedEver: uniq(world.visitedEver, runState.visited),
    adventurers: Array.isArray(runState.adventurers) ? runState.adventurers : world.adventurers,
  };
}

/**
 * 统一奖励箱抽取：产出银两、经验、潜能、装备、武学、队友引荐、色色卡、神兵双轨唯一校验。
 */
export function rollChestRewards(chestTier, config, {
  seed = "chest",
  roomName = "chest",
  playerFlags = [],
  playerSkills = [],
  playerInv = [],
  unlockedCards = [],
  learnedSkills = [],
  lootItems = [],
} = {}) {
  const pool = config?.chestPools?.[chestTier] || config?.chestPools?.wood;
  if (!pool) return { money: 25, exp: 5, pot: 5, items: [] };
  const rng = seededRand(0, `chest|${seed}|${roomName}|${chestTier}`);
  const randInt = ([lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));

  const out = {
    money: randInt(pool.moneyRange || [20, 40]),
    exp: randInt(pool.expRange || [4, 8]),
    pot: randInt(pool.potRange || [4, 10]),
    items: [],
    learnedSkill: null,
    cardUnlocked: null,
    divineDrop: null,
    notes: [],
  };

  // COOK-1：带 onceFlag 的全图唯一物（锅具）已得过、身上有或本趟已开出过，就从池里剔掉
  const heldItemNames = new Set([...(playerInv || []), ...(lootItems || [])].map((it) => (typeof it === "string" ? it : it?.name)).filter(Boolean));
  const itemPool = (pool.items || []).filter((it) => !it.onceFlag || !((playerFlags || []).includes(it.onceFlag) || heldItemNames.has(it.name)));
  if (itemPool.length) {
    const picked = itemPool[Math.floor(rng() * itemPool.length) % itemPool.length];
    const { onceFlag: _once, ...plain } = picked;
    out.items.push(plain);
  }

  // 武学槽：已学会自动折算潜能
  if (pool.skills?.length && (chestTier === "boss" ? rng() < (pool.skillChance || 0.35) : rng() < (pool.skillChance || 0.15))) {
    const sk = pool.skills[Math.floor(rng() * pool.skills.length) % pool.skills.length];
    const ownedNames = new Set([
      ...(playerSkills || []).map((s) => s?.name || s?.id),
      ...(learnedSkills || []).map((s) => s?.name || s?.id),
    ]);
    if (ownedNames.has(sk.name) || ownedNames.has(sk.id)) {
      const bonus = sk.dupPot || 25;
      out.pot += bonus;
      out.notes.push(`已习得《${sk.name}》，融会心得转化为${potWord()} +${bonus}`);
    } else {
      out.learnedSkill = { ...sk };
      out.notes.push(`领悟武学《${sk.name}》（${tierNameOf("martial", tierOfQuality(sk.quality))}）`);
    }
  }

  // 色色卡槽：已拥有自动折算银两与潜能
  if (pool.cards?.length && rng() < (pool.cardChance || 0.2)) {
    const flag = pool.cards[Math.floor(rng() * pool.cards.length) % pool.cards.length];
    const cardMeta = (config.cards || []).find((c) => c.flag === flag) || { flag, title: "秘藏画卷" };
    if ((playerFlags || []).includes(flag) || (unlockedCards || []).includes(flag)) {
      out.money += 40;
      out.pot += 10;
      out.notes.push(`已有珍藏「${cardMeta.title}」，改折银 40 两与${potWord()} 10`);
    } else {
      out.cardUnlocked = cardMeta;
      out.notes.push(`解锁珍藏画卷「${cardMeta.title}」`);
    }
  }

  // 神兵双轨唯一校验（仅 boss 档触发）
  if (chestTier === "boss" && config?.divineArm) {
    const da = config.divineArm;
    const hasWeapon = [
      ...(playerInv || []).map((i) => i?.name || i),
      ...(lootItems || []).map((i) => i?.name || i),
    ].includes(da.itemName);
    const obtained = (playerFlags || []).includes(da.flag) || hasWeapon;
    if (obtained) {
      out.money += 100;
      out.pot += 50;
      out.notes.push(`神兵「${da.itemName}」早已归你，石匣补赠 100 两与${potWord()} 50`);
    } else {
      const clueReady = (playerFlags || []).includes(da.clueFlag)
        || (playerInv || []).some((i) => (i?.name || i) === da.clueItem)
        || (playerFlags || []).includes(config.clearFlag);
      if (clueReady) {
        out.divineDrop = { itemName: da.itemName, flag: da.flag };
        out.items.push({ name: da.itemName, category: da.category || "weapon", quality: da.quality || "红" });
        out.notes.push(`★ 镇宫神兵「${da.itemName}」认主出鞘！`);
      } else {
        out.items.push({ name: da.clueItem, category: "misc", quality: "蓝" });
        // #668：名器是双轨设计——首通只出线索，凭线索/通关记录再打通一回才出名器。
        // 旧文案「循此可问神兵旧案」让人以为要去找人问，实际再闯一回即可，这里写明。
        out.notes.push(`暗匣留有线索信物「${da.clueItem}」——镇宫名器「${da.itemName}」尚未出世：再打通一回本宫（打通后可「重探新脉」换图再闯），首领宝匣便会交出它`);
      }
    }
  }

  return out;
}

// 按 npcId 反查显示名——转口唯一名册扫描 resolveNpcById（#768），本文件不再自扫。
export function lookupNpcDisplayName(npcId) {
  return resolveNpcById(npcId)?.name || null;
}

/**
 * 13×13 房间交互水合器：按 roomKind 挂载稳定按钮与事件数据。
 */
// 货郎阿牛本集货单：按 run seed+房名 seeded 从特产池抽 3 件——
// 水合、gate、settle 三处同源，伪造 option 买不到货单外的货。
export function peddlerGoods(config, seed, roomName) {
  const allGoods = (config?.specialtyStalls || []).flatMap((st) => st.items.map((it) => ({ ...it, region: st.region })));
  const goods = [];
  // seed 形参传 runId（每次进图唯一）——「每次进集随机挑 3 件」跨集重抽（Review 修）；
  // run 内 runId 恒定，水合/gate/settle 同源一致；读档 resume 保留 runId 货单不变。
  const grng = seededRand(0, `peddler|${seed}|${roomName}`);
  const poolCopy = [...allGoods];
  while (goods.length < 3 && poolCopy.length) {
    const idx = Math.floor(grng() * poolCopy.length) % poolCopy.length;
    goods.push(poolCopy.splice(idx, 1)[0]);
  }
  return goods;
}

export function hydrateGridRoomEvent(runState, roomName, room, config) {
  if (!room?.roomKind) return null;
  if (room.isAnchor || room.empty) return null;
  const rng = seededRand(0, `gridRoom|${runState.seed}|${roomName}`);
  const cleared = (runState.clearedRooms || []).includes(roomName);
  const opened = (runState.openedChests || []).includes(roomName);
  const solved = (runState.solvedPuzzles || []).includes(roomName);
  const unlocked = (runState.unlockedExits || []).includes(roomName) || room.exitUnlocked;

  if (room.roomKind === "boss") {
    // 村口大集珍珠终章（详设 3.5）：擂台已胜未喂珍珠时，首领房变成喂食闸——
    // 必须写在 bossDefeated 判空之前，否则胜利后回房看不到喂食选项。
    if (config.pearlFinale && runState.marketChampion && !runState.pearlFed) {
      const buzz = runState.envTags?.buzz?.level || 0;
      const invNames = (runState.playerInv || []).map((x) => (typeof x === "string" ? x : x?.name));
      const lootNames = (runState.loot?.items || []).map((x) => (typeof x === "string" ? x : x?.name));
      const food = (config.pearlFoods || []).find((n) => invNames.includes(n) || lootNames.includes(n));
      return {
        kind: "boss",
        desc: `〔擂台已胜〕热闹度 ${buzz}/5｜吃食：${food || "无"}`,
        resolved: false,
        options: buzz >= 3 && food
          ? [{ label: `拿${food}喂珍珠`, beatAction: "pearlFeed", food }]
          : [{ label: "先去集上转转", leaveBossRoom: true }],
      };
    }
    if (runState.bossDefeated) return null;
    const b = config.boss;
    return {
      kind: "boss",
      desc: b.desc,
      resolved: false,
      options: [{ label: `迎战镇宫首领·${b.name}`, isBossAction: true }],
    };
  }

  if (room.roomKind === "exit") {
    if (unlocked) return null;
    return {
      kind: "exit",
      desc: room.desc,
      resolved: false,
      options: [
        { label: room.exitUnlock?.label || "打通此出口", isExitUnlock: true },
        { label: "暂不动手" },
      ],
    };
  }

  if (room.roomKind === "chest") {
    if (opened) return null;
    const guard = (runState.adventurers || []).find((a) => a.alive && !a.met && a.currentRoom === roomName && a.identity === "treasureGuard");
    if (guard) {
      return {
        kind: "loot",
        chestTier: room.chestTier || "wood",
        desc: `${guard.name}横刀守在宝匣前，冷冷打量着你。`,
        advId: guard.advId,
        resolved: false,
        options: [
          { label: `夺匣：与${guard.name}切磋`, advAction: "battle", advId: guard.advId },
          { label: "退让离去", advAction: "leave" },
        ],
      };
    }
    return {
      kind: "loot",
      chestTier: room.chestTier || "wood",
      desc: config.texts?.chestDesc || "死路角落静静卧着一只封蜡宝匣。",
      check: "智谋",
      dc: room.tier === 3 ? 6 : 4,
      outcome: "秘藏宝匣",
      resolved: false,
      options: [
        { label: "开启奖励箱", chestAction: "open" },
        { label: "细查周边", chestAction: "inspect" },
      ],
    };
  }

  if (room.roomKind === "trap_chest") {
    if (opened) return null;
    const tc = (config.trapChests || [])[Math.floor(rng() * (config.trapChests?.length || 1))]
      || { title: "暗簧铁匣", desc: "铁匣锁孔隐约泛着乌光。", stat: "智谋", dc: 6, hpLoss: 15, successMoney: 35 };
    return {
      kind: "trap_chest",
      trapConfig: tc,
      desc: `${tc.title}：${tc.desc}`,
      resolved: false,
      options: [
        { label: `细察拆解（${tc.stat} DC${tc.dc}）`, trapAction: "disarm" },
        { label: "强行撬开", trapAction: "force" },
        { label: "留心绕开", trapAction: "skip" },
      ],
    };
  }

  // 村口大集女伴偶遇（详设 3.4）：只存 npcId，显示名运行期反查；选项走叙事先行 beat。
  if (room.roomKind === "wife_stall") {
    if (cleared) return null;
    const w = (config.wifeEncounters || []).find((x) => x.npcId === room.npcId);
    const npcName = w ? lookupNpcDisplayName(w.npcId) : null;
    if (!w || !npcName) return null;
    return {
      kind: "wife_stall", npcId: w.npcId, npcName,
      desc: `〔摊前〕${npcName}`,
      resolved: false,
      options: [
        { label: `请${npcName}吃点心（${w.treatCost}两）`, beatAction: "wifeTreat", npcId: w.npcId, npcName },
        { label: "上前搭话", beatAction: "wifeChat", npcId: w.npcId, npcName },
        { label: "点头走开", wifeAction: "leave" },
      ],
    };
  }

  // 村口大集全图特产摊（详设 3.4）：成交走叙事先行 beat，物品入 loot.items。
  if (room.roomKind === "specialty_trade") {
    if (cleared) return null;
    const st = (config.specialtyStalls || []).find((x) => x.region === room.specialtyRegion);
    if (!st) return null;
    return {
      kind: "specialty_trade", specialtyRegion: st.region,
      desc: `〔${st.region}特产摊〕`,
      resolved: false,
      options: st.items.map((it) => ({
        label: `买「${it.name}」（${it.price}两）`,
        beatAction: "stallBuy", itemName: it.name, price: it.price, region: st.region,
      })).concat([{ label: "看看不买", tradeAction: "decline" }]),
    };
  }

  if (room.roomKind === "merchant") {
    const m = config.merchant;
    if (!m) return null;
    const opts = m.goods.map((g) => ({
      label: `买${g.name}（${g.price}两）`,
      merchantBuy: g.id,
    }));
    opts.push({ label: "典售随身战利品换银两", merchantSell: true });
    if (m.goldenEgg) opts.push({ label: "找元朵朵讨今天的金蛋", goldenEggClaim: true });
    return {
      kind: "merchant",
      desc: `${m.name}：${m.desc}`,
      resolved: false,
      options: opts,
    };
  }

  if (room.roomKind === "trade") {
    if (cleared) return null;
    const trades = config.trades || [];
    const tr = trades[(room.tradeIndex ?? Math.floor(rng() * trades.length)) % Math.max(1, trades.length)];
    if (!tr) return null;
    return {
      kind: "trade",
      tradeConfig: tr,
      desc: tr.desc,
      resolved: false,
      options: [
        { label: `银两成交（${tr.cost}两）`, tradeAction: "buy" },
        { label: "摇头谢绝", tradeAction: "decline" },
      ],
    };
  }

  if (room.roomKind === "supply") {
    const ckDesc = config.texts?.supplyCheckpointDesc || "一处避风干燥的隐蔽石室，可供歇脚存下进度。";
    const normDesc = config.texts?.supplyNormalDesc || "一处僻静安全的落脚点，备有清水干粮，适合暂歇回气。";
    const ckLabel = config.texts?.supplyHealLabel || "歇脚包扎（回血35%并稳环境）";
    const normLabel = config.texts?.supplyNormalLabel || "饮水歇息回气";
    return {
      kind: "supply_station",
      desc: room.isCheckpoint ? ckDesc : normDesc,
      resolved: cleared,
      options: room.isCheckpoint
        ? [
            { label: ckLabel, supplyAction: "heal" },
            { label: "记录存档", supplyAction: "save" },
          ]
        : [{ label: normLabel, supplyAction: "heal" }],
    };
  }

  if (room.roomKind === "puzzle") {
    if (solved) return null;
    const puzzles = config.puzzles || (config.puzzle ? [config.puzzle] : []);
    const p = puzzles[(room.puzzleIndex ?? 0) % Math.max(1, puzzles.length)];
    if (!p) return null;
    return {
      kind: "puzzle",
      desc: p.desc || p.config?.prompt || "此处藏着一道古旧机括。",
      check: p.config?.stat || "悟性",
      dc: p.config?.dc || 6,
      outcome: "暗门开启",
      puzzleType: p.type,
      puzzleConfig: p.config,
      resolved: false,
      options: [{ label: "上前破解机关" }],
    };
  }

  if (room.roomKind === "combat") {
    if (cleared) return null;
    const tierPool = (config.enemies || []).filter((e) => (e.tier || 1) <= (room.tier || 2));
    const pool = tierPool.length ? tierPool : (config.enemies || []);
    const enemy = pool[Math.floor(rng() * pool.length) % pool.length];
    if (!enemy) return null;
    return {
      kind: "fight",
      desc: `[${enemy.camp || "江湖"}] ${enemy.name}挡在前方：${enemy.desc}`,
      check: "combat",
      dc: (enemy.levelCap || 2) + 4,
      outcome: "胜者拾利",
      enemy,
      resolved: false,
      options: [{ label: `亮刃迎战·${enemy.name}` }],
    };
  }

  if (room.roomKind === "neutral") {
    if (cleared) return null;
    // 村口大集市井三人（详设 5.6）：neutral 房按 run seed+房名 seeded 驻一位，
    // 算命/杂耍/货郎各有 beatAction 闸，先 AI 后落账。
    if (config.kind === "marketFair" && (config.neutralNpcs || []).length) {
      const npc = config.neutralNpcs[Math.floor(rng() * config.neutralNpcs.length * 1000) % config.neutralNpcs.length];
      const desc = `〔${npc.name}〕的摊子前围了几层人。`;
      if (npc.mechanic === "divine") {
        return { kind: "neutral", npcId: npc.id, desc, resolved: false, options: [
          { label: `求老胡算一签（${npc.cost}两）`, beatAction: "dajiDivine", npcId: npc.id },
          { label: "挤出去逛别处", neutralAction: "leave" },
        ] };
      }
      if (npc.mechanic === "tricks") {
        return { kind: "neutral", npcId: npc.id, desc, resolved: false, options: [
          { label: `捧场看场杂耍（${npc.cost}两）`, beatAction: "dajiTricks", npcId: npc.id },
          { label: "挤出去逛别处", neutralAction: "leave" },
        ] };
      }
      // 货郎：从特产池按房 seeded 抽 3 件（与 gate/settle 同源 peddlerGoods）
      const goods = peddlerGoods(config, runState.runId || runState.seed, roomName);
      const boughtHere = runState.peddlerBought?.[roomName] || [];
      const unsold = goods.filter((g) => !boughtHere.includes(g.name));
      if (!unsold.length) return null; // 三件全卖完——摊子收了
      return { kind: "neutral", npcId: npc.id, desc, resolved: false, options: [
        ...unsold.map((g) => ({ label: `买「${g.name}」（${g.price}两）`, beatAction: "dajiPeddlerBuy", npcId: npc.id, itemName: g.name, region: g.region })),
        { label: "看看不买", neutralAction: "leave" },
      ] };
    }
    const neutralSeeds = (config.eventSeeds || []).filter((s) => ["watch", "meet", "appraise", "nsfw"].includes(s.kind));
    if (!neutralSeeds.length) return null;
    const seedPick = neutralSeeds[Math.floor(rng() * neutralSeeds.length) % neutralSeeds.length];
    return { ...seedPick, resolved: false };
  }

  return null;
}

// 消耗账本是房间事件的唯一事实源（#669）：boss 击杀、开箱、拆机关、打通出口、
// 清房（战斗得胜/交易/中立事件了结）都记在 runState 的账本里，并随 syncDungeonWorld
// 落进 7 天世界。roomEvent 只是按账本水合出来的视图——任何时候视图与账本冲突，
// 以账本为准重新水合。补给点不算消耗（歇脚后仍留着「记录存档」入口），冒险者遭遇
// 由 adventurers[].met 自管，二者不进本判定。
const CONSUMED_BY_KIND = {
  boss: (rs) => Boolean(rs.bossDefeated),
  chest: (rs, name) => (rs.openedChests || []).includes(name),
  trap_chest: (rs, name) => (rs.openedChests || []).includes(name),
  puzzle: (rs, name) => (rs.solvedPuzzles || []).includes(name),
  exit: (rs, name, room) => Boolean(room?.exitUnlocked) || (rs.unlockedExits || []).includes(name),
  combat: (rs, name) => (rs.clearedRooms || []).includes(name),
  trade: (rs, name) => (rs.clearedRooms || []).includes(name),
  neutral: (rs, name) => (rs.clearedRooms || []).includes(name),
  wife_stall: (rs, name) => (rs.clearedRooms || []).includes(name),
  specialty_trade: (rs, name) => (rs.clearedRooms || []).includes(name),
};

export function isGridRoomConsumed(runState, roomName, room) {
  const check = CONSUMED_BY_KIND[room?.roomKind];
  return Boolean(check && check(runState || {}, roomName, room));
}

// 视图过期判定：账本已记消耗、视图却仍挂着未了结的事件（读档、检查点回滚、
// 旧档里先挂事件后记账等情形）。冒险者遭遇不在此列。
function isStaleGridEvent(runState, roomName, room) {
  const ev = room?.roomEvent;
  if (!ev || ev.resolved || ev.kind === "adv_encounter") return false;
  return isGridRoomConsumed(runState, roomName, room);
}

/**
 * 按账本校正整张 13×13 图上的房间事件视图：已消耗的房间重新水合（多半得到 null），
 * 其余原样保留。旧 10 区图（无 roomKind）不动。
 */
export function reconcileGridRoomEvents(runState) {
  if (!runState?.map?.rooms || !runState.map.gridSize) return runState;
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey];
  if (!config) return runState;
  let rooms = null;
  for (const [name, room] of Object.entries(runState.map.rooms)) {
    if (!room?.roomKind || !isStaleGridEvent(runState, name, room)) continue;
    rooms = rooms || { ...runState.map.rooms };
    rooms[name] = { ...room, roomEvent: hydrateGridRoomEvent(runState, name, room, config) };
  }
  return rooms ? { ...runState, map: { ...runState.map, rooms } } : runState;
}

/**
 * 开局：按 seed 生成本宫地图，人物落在入口（可指定已解锁的战术入口）。
 */
export function startMapRun(districtKey, seed, opts = {}) {
  const { char, world, entryRoom, flags = [], skills = [], inv = [], excludedNames = [], localWandererNames, occupiedNames, state, time = 0 } = opts;
  const config = DUNGEON_DISTRICTS_ALL[districtKey];
  if (!config) throw new Error(`未知地宫：${districtKey}`);

  const baseSeed = world?.seed || seed;
  const map = world?.map
    ? JSON.parse(JSON.stringify(world.map))
    : genDungeonMap(baseSeed, config);
  const hp = normalizeHp(char?.hp);
  const unlockedEntries = world?.unlockedEntries?.length ? [...world.unlockedEntries] : [map.anchor];
  const unlockedExits = world?.unlockedExits ? [...world.unlockedExits] : [];
  const startRoom = entryRoom && unlockedEntries.includes(entryRoom) ? entryRoom : map.anchor;

  // 把已解锁出口标回房间属性
  for (const exitRoomName of unlockedExits) {
    if (map.rooms[exitRoomName]) map.rooms[exitRoomName].exitUnlocked = true;
  }

  const visited = world?.visitedEver?.length
    ? [...new Set([...world.visitedEver, startRoom])]
    : [startRoom];

  const displayName = config.displayName || districtKey;
  const baseRun = {
    districtKey,
    displayName,
    seed: baseSeed,
    // 每次进图唯一的实例号——叙事先行 beat 的身份指纹凭它区分「同 seed 同房同步数
    // 但已是另一次进图」的陈旧回包（Review 修：退集重进后迟到的 AI 落账不再误中新 run）。
    runId: `${baseSeed}|${Date.now()}|${Math.floor(Math.random() * 1e9)}`,
    map,
    current: startRoom,
    visited,
    envTags: {},
    envState: {},
    hp,
    entryHp: hp[0],
    loot: emptyLoot(),
    status: "exploring",
    enteredAt: Number.isFinite(time) ? time : 0,
    step: 0,
    checkpoint: null,
    log: [`踏入${displayName}，落脚${startRoom}。`],
  };

  if (!config.gridSize && !world) {
    return baseRun;
  }

  const startRoster = world?.adventurers
    ? null
    : resolveEntryRosterInputs(districtKey, config, { time, excludedNames, localWandererNames, occupiedNames, state });
  const adventurers = world?.adventurers
    ? JSON.parse(JSON.stringify(world.adventurers))
    : rollDungeonDiveSquad(districtKey, baseSeed, {
        targetCount: config.targetAdventurers || 8,
        excludedNames,
        localWandererNames: startRoster.localWandererNames,
        occupiedNames: startRoster.occupiedNames,
        mapRooms: map.rooms,
        anchor: map.anchor,
        bossRoom: map.bossRoom,
      });

  const hydratedRun = {
    ...baseRun,
    prevRoom: startRoom,
    clearFlag: config.clearFlag || null,
    bossDefeated: Boolean(world?.bossDefeated),
    unlockedExits,
    unlockedEntries,
    revealedExits: [...(world?.revealedExits || [])],
    openedChests: [...(world?.openedChests || [])],
    solvedPuzzles: [...(world?.solvedPuzzles || [])],
    clearedRooms: [...(world?.clearedRooms || [])],
    marketBought: { ...(world?.marketBought || {}) },
    adventurers,
    charMoney: Number(char?.money) || 0,
    spentMoney: 0,
    playerFlags: [...flags],
    playerSkills: [...skills],
    playerInv: [...inv],
    learnedSkills: [],
    unlockedCards: [],
    divineFlags: [],
    recruitedAdvIds: [],
    usedItems: [],
  };

  // 若入口正好是可交互的战术出口或普通格，确保事件状态对齐
  const entryObj = hydratedRun.map.rooms[startRoom];
  if (entryObj && !entryObj.isAnchor) {
    const ev = hydrateGridRoomEvent(hydratedRun, startRoom, entryObj, config);
    if (ev) hydratedRun.map.rooms[startRoom] = { ...entryObj, roomEvent: ev };
  }
  return hydratedRun;
}

// 旧 10 区图事件落位（无 gridSize 时沿用原逻辑）
function seedLegacyRoomEvent(runState, roomName, room) {
  if (room.isAnchor || room.isBoss || room.empty) return null;
  const seeds = DUNGEON_DISTRICTS_ALL[runState.districtKey]?.eventSeeds || [];
  if (!seeds.length) return null;
  const rng = seededRand(0, `mapRoomEvent|${runState.seed}|${roomName}`);
  if (room.isTreasure) {
    const loot = seeds.find((s) => s.kind === "loot");
    if (loot) return { ...loot, resolved: false };
  }
  const pool = seeds.filter((s) => room.isTreasure || s.kind !== "loot");
  if (!pool.length) return null;
  const pick = pool[Math.floor(rng() * pool.length) % pool.length];
  return pick ? { ...pick, resolved: false } : null;
}

// 游荡冒险者每步按 30% 概率沿相邻通道挪一格，同房则挂载遭遇分支
function advanceAdventurersAndCheck(nextRun, targetRoom) {
  if (!Array.isArray(nextRun.adventurers) || !nextRun.adventurers.length) return [];
  const rng = seededRand(0, `advStep|${nextRun.seed}|${nextRun.step}`);
  const rooms = nextRun.map.rooms;
  const logs = [];
  let encountered = null;

  const updated = nextRun.adventurers.map((adv) => {
    if (!adv.alive || adv.recruited) return adv;
    let cur = adv.currentRoom;
    if (adv.identity === "roamer" && cur !== targetRoom && rng() < 0.3) {
      const exits = Object.values(rooms[cur]?.exits || {}).filter((n) => {
        const r = rooms[n];
        return r && !r.isAnchor && !r.isBoss && !r.isExit;
      });
      if (exits.length) {
        cur = exits[Math.floor(rng() * exits.length) % exits.length];
      }
    }
    const cooldownOk = (nextRun.step - (adv.cooldownStep || -10)) >= 2;
    if (!encountered && cur === targetRoom && !rooms[targetRoom]?.empty && !rooms[targetRoom]?.isAnchor && !rooms[targetRoom]?.isBoss && cooldownOk && !adv.met) {
      encountered = { ...adv, currentRoom: cur };
      return { ...adv, currentRoom: cur, cooldownStep: nextRun.step };
    }
    return { ...adv, currentRoom: cur };
  });

  nextRun.adventurers = updated;

  if (encountered && !rooms[targetRoom]?.roomEvent) {
    const advFull = getAdventurerById(encountered.advId);
    const titleStr = advFull ? `${advFull.name}（${advFull.title}）` : encountered.name;
    const isRecruitable = encountered.identity === "hiddenHireable";
    const options = isRecruitable
      ? [
          { label: `相邀结伴·${encountered.name}`, advAction: "recruit", advId: encountered.advId },
          { label: `切磋试招·${encountered.name}`, advAction: "battle", advId: encountered.advId, spar: true },
          { label: "抱拳别过", advAction: "leave", advId: encountered.advId },
        ]
      : [
          { label: `拔刀抢宝·${encountered.name}`, advAction: "battle", advId: encountered.advId },
          { label: `以银两买消息（20两）`, advAction: "bribe", advId: encountered.advId },
          { label: "拱手让路", advAction: "leave", advId: encountered.advId },
        ];
    nextRun.map = {
      ...nextRun.map,
      rooms: {
        ...nextRun.map.rooms,
        [targetRoom]: {
          ...rooms[targetRoom],
          residentNpcName: encountered.name,
          roomEvent: {
            kind: "adv_encounter",
            advId: encountered.advId,
            desc: isRecruitable
              ? `${titleStr}正靠墙包扎外伤，抬眼向你打了个招呼。`
              : `${titleStr}提着兵刃从转角走来，眼神扫过你腰间行囊。`,
            resolved: false,
            options,
          },
        },
      },
    };
    logs.push(`转角遇见同行下本的江湖客「${encountered.name}」。`);
  }
  return logs;
}

/**
 * 走一格：读 current 房的 exits[dir]，换房 → 挂事件 → onEnter 环境结算 → 检查点落地。
 */
export function moveRoom(runState, dir) {
  if (runState.status !== "exploring") return { runState, log: null };
  const room = runState.map.rooms[runState.current];
  const target = room?.exits?.[dir];
  if (!target || !runState.map.rooms[target]) return { runState, log: null };

  const firstVisit = !runState.visited.includes(target);
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey];
  const next = {
    ...runState,
    prevRoom: runState.current,
    current: target,
    step: runState.step + 1,
    visited: firstVisit ? [...runState.visited, target] : runState.visited,
    map: runState.map,
    log: [...runState.log],
  };

  // 首访或新入大平面房（尚未挂 roomEvent）水合房间交互
  const existingTarget = next.map.rooms[target];
  if (existingTarget.roomKind) {
    const stale = isStaleGridEvent(next, target, existingTarget);
    // 珍珠终章：擂台已胜未喂食时首领房须重水合出喂食闸——战斗后房内留着 resolved 事件，
    // 不重水合回房永远看不到喂珍珠选项（Review finding 修）。
    const pearlPending = config?.pearlFinale && next.marketChampion && !next.pearlFed && existingTarget.roomKind === "boss";
    if (!existingTarget.roomEvent || stale || pearlPending) {
      const ev = hydrateGridRoomEvent(next, target, existingTarget, config);
      if (ev || stale) {
        next.map = {
          ...next.map,
          rooms: { ...next.map.rooms, [target]: { ...existingTarget, roomEvent: ev } },
        };
      }
    }
  } else if (firstVisit) {
    const tRoom = { ...existingTarget };
    const ev = seedLegacyRoomEvent(next, target, tRoom);
    if (ev) {
      tRoom.roomEvent = ev;
      if (ev.kind === "checkpoint") tRoom.isCheckpoint = true;
      next.map = { ...next.map, rooms: { ...next.map.rooms, [target]: tRoom } };
    }
  }

  const tRoom = next.map.rooms[target];
  const logs = [tRoom.desc || `${target}。`];

  const advLogs = advanceAdventurersAndCheck(next, target);
  logs.push(...advLogs);

  const handler = ENV_TAG_HANDLERS[tRoom.envTag];
  if (handler?.onEnter) {
    next.envTags = Object.fromEntries(
      Object.entries(next.envTags || {}).map(([k, v]) => [k, { ...v }]),
    );
    const r = handler.onEnter(tRoom, next);
    if (r?.log) logs.push(r.log);
    next.envState = { ...(r?.effects || {}) };
  }

  if (tRoom.isCheckpoint) {
    next.checkpoint = {
      room: target,
      hp: [...next.hp],
      loot: { ...next.loot, items: [...next.loot.items] },
      step: next.step,
    };
    next.checkpointSnapshot = JSON.parse(JSON.stringify({
      seed: next.seed,
      map: next.map,
      current: target,
      visited: next.visited,
      envTags: next.envTags || {},
      envState: next.envState || {},
      hp: next.hp,
      loot: next.loot,
      step: next.step,
    }));
    logs.push("此处能歇脚避风——进度已记下。");
  }

  next.log = [...next.log, ...logs];
  return { runState: next, log: logs };
}

/**
 * 结算地图内遭遇战/BOSS战/守卫战结果：赢则入袋并解锁/通关，逃则退回上房，败则走 1 血保底与检查点重来。
 */
export function applyMapBattleResult(runState, {
  outcome,
  loot = null,
  playerHp,
  usedItems = [],
  dodgeStolenItems = [],
} = {}) {
  if (!runState || runState.status !== "combat" || !runState.activeBattle) return runState;

  const maxHp = runState.hp?.[1] ?? 100;
  const rawHp = Array.isArray(playerHp) ? playerHp[0] : playerHp;
  const syncedHp = [clamp(typeof rawHp === "number" ? rawHp : runState.hp[0], 0, maxHp), maxHp];
  const allUsed = [...(runState.usedItems || []), ...usedItems];

  const items = [];
  let dropMoney = 0;
  if (Array.isArray(loot)) {
    for (const x of loot) {
      const name = typeof x === "string" ? x : x?.name;
      if (name) items.push(name);
    }
  } else if (loot && typeof loot === "object") {
    if (typeof loot.droppedMoney === "number") dropMoney += loot.droppedMoney;
    // COOK-1 Review 修：首领必掉的唯一锅全图只发一次——重开地宫再战首领，
    // 已有发现旗（cookware_found_<id>）或本轮已捡/背包已有的锅不再入战利品。
    const heldNames = new Set((runState.loot?.items || []).map((x) => (typeof x === "string" ? x : x?.name)));
    const flags = runState.playerFlags || [];
    for (const x of [loot.droppedItem, ...(loot.guaranteedLoot || [])]) {
      const name = typeof x === "string" ? x : x?.name;
      if (!name) continue;
      const cw = COOKWARE.find((c) => c.name === name);
      if (cw && (heldNames.has(name) || flags.includes(cookwareFoundFlag(cw.id)))) continue;
      items.push(name);
    }
  }
  for (const x of dodgeStolenItems || []) {
    const name = typeof x === "string" ? x : x?.name;
    if (name) items.push(name);
  }

  const battle = runState.activeBattle;
  const roomName = battle.roomName || runState.current;
  const config = DUNGEON_DISTRICTS_ALL[runState.districtKey];

  if (outcome === "win") {
    const reward = battle.reward || {};
    // 打赢了总得有东西到手：切磋掉落按气运掷骰常常落空，地宫里赢下的对手至少交出随身一件
    if (!items.length && !(reward.items || []).length) {
      const carried = [...(battle.npc?.carry || []), ...(battle.npc?.carriedItems || [])]
        .map((x) => (typeof x === "string" ? x : x?.name)).filter(Boolean);
      if (carried.length) items.push(carried[0]);
    }
    const gotMoney = (reward.money || 0) + dropMoney;
    const gotItems = [...(reward.items || []), ...items].map((x) => (typeof x === "string" ? x : x?.name)).filter(Boolean);
    const gotText = [gotMoney ? `银 ${gotMoney} 两` : "", ...gotItems.map((n) => `「${n}」`)].filter(Boolean).join("、");
    let nextLoot = mergeLoot(runState.loot, {
      money: (reward.money || 0) + dropMoney,
      exp: reward.exp || 0,
      pot: reward.pot || 0,
      items: [...(reward.items || []), ...items],
    });
    let next = {
      ...runState,
      status: "exploring",
      hp: syncedHp,
      loot: nextLoot,
      usedItems: allUsed,
      activeBattle: null,
      clearedRooms: [...new Set([...(runState.clearedRooms || []), roomName])],
      log: [...runState.log, `击退「${battle.npc?.name || "强敌"}」，${gotText ? `得${gotText}` : "对手身上没摸出值钱东西"}${reward.exp || reward.pot ? `，阅历 +${reward.exp || 0}、${potWord()} +${reward.pot || 0}` : ""}。`],
    };
    // 详设 3.3：战斗胜利热闹度 +1（marketFair 环境槽显式递增，内联防循环依赖）
    if (config?.envMeter) {
      const em = config.envMeter;
      const cur = next.envTags?.[em.tagKey]?.[em.field] || 0;
      next = { ...next, envTags: { ...(next.envTags || {}), [em.tagKey]: { ...(next.envTags?.[em.tagKey] || {}), [em.field]: Math.max(0, Math.min(em.max ?? 3, cur + 1)) } } };
    }

    const room = next.map.rooms[roomName];
    if (room) {
      const nextEvent = (room.roomKind === "chest" && battle.advId)
        ? {
            kind: "loot",
            chestTier: room.chestTier || "wood",
            desc: "守宝的江湖客已被击退，封蜡宝匣就在眼前。",
            resolved: false,
            options: [{ label: "开启奖励箱", chestAction: "open" }],
          }
        : (room.roomEvent ? { ...room.roomEvent, resolved: true, options: undefined } : null);
      const nextRoom = {
        ...room,
        residentNpcName: undefined,
        roomEvent: nextEvent,
      };
      if (battle.unlockExitRoom) {
        nextRoom.exitUnlocked = true;
        next.unlockedExits = [...new Set([...(next.unlockedExits || []), roomName])];
        next.unlockedEntries = [...new Set([...(next.unlockedEntries || []), roomName])];
        next.log = [...next.log, `★ 战术出口「${roomName}」已打通！`];
      }
      next.map = { ...next.map, rooms: { ...next.map.rooms, [roomName]: nextRoom } };
    }

    if (battle.advId && Array.isArray(next.adventurers)) {
      next.adventurers = next.adventurers.map((a) =>
        a.advId === battle.advId ? { ...a, alive: false, met: true } : a);
    }

    if (battle.isBoss) {
      const chest = rollChestRewards("boss", config, {
        seed: next.seed,
        roomName,
        playerFlags: next.playerFlags,
        playerSkills: next.playerSkills,
        playerInv: next.playerInv,
        unlockedCards: next.unlockedCards,
        learnedSkills: next.learnedSkills,
        lootItems: next.loot.items,
      });
      next.loot = mergeLoot(next.loot, { money: chest.money, exp: chest.exp, pot: chest.pot, items: chest.items });
      if (chest.learnedSkill) next.learnedSkills = [...(next.learnedSkills || []), chest.learnedSkill];
      if (chest.cardUnlocked) next.unlockedCards = [...new Set([...(next.unlockedCards || []), chest.cardUnlocked.flag])];
      if (chest.divineDrop) next.divineFlags = [...new Set([...(next.divineFlags || []), chest.divineDrop.flag])];
      if (chest.notes?.length) next.log = [...next.log, ...chest.notes];
      // #667：通关画面要说清「首领已伏诛、地宫已打通、得了什么」，不能只剩件数。
      next.victoryNotes = [`镇宫首领「${battle.npc?.name || config?.boss?.name || "首领"}」伏诛，地宫已打通`, ...(chest.notes || [])];
      // 村口大集珍珠终章（详设 3.5）：擂台胜后置 marketChampion 不收束——
      // 回戏台喂过珍珠才 runEnd victory；bossDefeated 留 false 让首领房分支走喂食闸。
      if (config.pearlFinale) {
        next.marketChampion = true;
        next.log = [...next.log, "擂台头彩到手！戏台边草料棚里的小白马珍珠正盯着你看。"];
        return next;
      }
      return runEnd(next, "victory").runState;
    }

    return next;
  }

  if (outcome === "flee" || outcome === "retreat") {
    const backRoom = runState.prevRoom && runState.map.rooms[runState.prevRoom]
      ? runState.prevRoom
      : runState.map.anchor;
    return {
      ...runState,
      status: "exploring",
      current: backRoom,
      hp: syncedHp,
      usedItems: allUsed,
      activeBattle: null,
      log: [...runState.log, `脱出战圈，退回「${backRoom}」。`],
    };
  }

  // 村口大集 safeMode（详设 3.6）：战败不出局——与撤退同路的退回分支，
  // 气血抬到至少一半、战利品不动、状态保持 exploring；大本照旧 runEnd defeated。
  if (config?.safeMode) {
    const backRoom = runState.prevRoom && runState.map.rooms[runState.prevRoom]
      ? runState.prevRoom
      : runState.map.anchor;
    return {
      ...runState,
      status: "exploring",
      current: backRoom,
      hp: [Math.max(syncedHp[0], Math.floor(maxHp * 0.5)), maxHp],
      usedItems: allUsed,
      activeBattle: null,
      log: [...runState.log, `技不如人被扶出演武场——好心人把你搀回「${backRoom}」，塞了碗热茶。`],
    };
  }

  return runEnd({
    ...runState,
    hp: syncedHp,
    usedItems: allUsed,
    activeBattle: null,
  }, "defeated").runState;
}

export function restoreCheckpoint(runState) {
  const snap = runState?.checkpointSnapshot;
  if (!snap) return { runState: null, log: null };
  const restored = JSON.parse(JSON.stringify(snap));
  const next = {
    ...runState,
    map: restored.map,
    current: restored.current,
    visited: restored.visited,
    envTags: restored.envTags || {},
    envState: restored.envState || {},
    hp: restored.hp,
    loot: restored.loot,
    step: restored.step,
    status: "exploring",
  };
  const log = `退回${restored.current}，从头再来。`;
  next.log = [...(runState.log || []), log];
  // 检查点只回滚位置、气血与随身收获；开过的箱、打过的房仍记在账本上，
  // 快照里的旧事件视图按账本校正，免得同一只箱子回档后再开一次。
  return { runState: reconcileGridRoomEvents(next), log };
}

export function serializeMapRun(runState) {
  if (!runState) return null;
  return JSON.parse(JSON.stringify(runState));
}

const OPTIONAL_RUN_KEYS = [
  "displayName", "prevRoom", "clearFlag", "unlockedExits", "unlockedEntries", "revealedExits",
  "openedChests", "solvedPuzzles", "clearedRooms", "marketBought", "adventurers",
  "charMoney", "spentMoney", "playerFlags", "playerSkills", "playerInv",
  "learnedSkills", "unlockedCards", "divineFlags", "recruitedAdvIds", "usedItems",
  "activeBattle", "bossDefeated", "victoryNotes",
  "marketChampion", "pearlFed", "favorDeltas", "peddlerBought", "runId", "enteredAt", "worldSeed",
];

export function deserializeMapRun(data) {
  if (!data || typeof data !== "object" || !data.map?.rooms) return null;
  const base = {
    districtKey: data.districtKey,
    seed: data.seed,
    map: data.map,
    current: data.current || data.map.anchor,
    visited: Array.isArray(data.visited) ? data.visited : [data.map.anchor],
    envTags: data.envTags || {},
    envState: data.envState || {},
    hp: data.hp,
    entryHp: data.entryHp ?? data.hp?.[0],
    loot: data.loot || emptyLoot(),
    status: data.status || "exploring",
    step: data.step || 0,
    checkpoint: data.checkpoint || null,
    checkpointSnapshot: data.checkpointSnapshot || null,
    log: Array.isArray(data.log) ? data.log : [],
  };
  for (const key of OPTIONAL_RUN_KEYS) {
    if (data[key] !== undefined) base[key] = data[key];
  }
  return reconcileGridRoomEvents(base);
}

// 大集金蛋落账回调的热闹度递增（Review 修）：只在「此刻的 run 还是领奖那条 run」时生效——
// 玩家退集换了别的宫（或撤退重进 runId 变了），迟到的 +1 不得砸进新宫/新集。
export function buzzBumpIfSameRun(claimRun, currentRun) {
  if (!claimRun?.runId || !currentRun || currentRun.runId !== claimRun.runId) return null;
  if (!currentRun.map?.gridSize) return null;
  const cur = currentRun.envTags?.buzz?.level || 0;
  return {
    ...currentRun,
    envTags: { ...(currentRun.envTags || {}), buzz: { ...(currentRun.envTags?.buzz || {}), level: Math.min(5, cur + 1) } },
  };
}

export function retreatRun(runState) {
  if (runState.status !== "exploring") return { runState, settledLoot: null, log: null };
  const next = { ...runState, status: "retreated" };
  return {
    runState: next,
    settledLoot: settleLoot(next.loot, 1),
    log: "见好就收，顺着来路稳稳撤出了地宫。",
  };
}

export function runEnd(runState, outcome) {
  if (outcome === "victory") {
    const next = { ...runState, status: "victory", bossDefeated: true };
    return {
      runState: next,
      settledLoot: settleLoot(next.loot, 1),
      log: "镇宫首领已倒，打通地宫，战利品尽数带回！",
    };
  }
  const next = {
    ...runState,
    status: "defeated",
    hp: [Math.min(1, runState.hp[0]), runState.hp[1]],
  };
  return {
    runState: next,
    settledLoot: settleLoot(next.loot, 0.5),
    canRestore: Boolean(next.checkpointSnapshot),
    log: "不敌倒地，负伤被逐出地宫，摸到的东西丢了大半……",
  };
}
