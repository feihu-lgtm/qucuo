import { isCompanionUnlockedByName, companionKeyByName } from "../companion/companion.js";
import { OC_BY_NAME, carryDefSig, reconcileCarrySnapshot } from "./npcCarry.js";
import { hasInnerMap, getInnerRoomNames, getPublicInnerRoomNames, getResidentRoomForNpc } from "../map/innerMap.js";
import { ensureNpcCombatData } from "./npcGeneration.js";
import { npcTradeOf } from "./npcTrade.js";
import { mapDescriptionToGenParams } from "../../data/npc/npcDescriptionMapping.js";
import { NPC_POOL, getScheduledNpcs, toRoomNpc } from "../../data/npc/npcPool.js";
import { getCrowd, getRandomPassers } from "../../data/npc/randomPassers.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";
import { positionsWithFallback } from "./ocWander.js";
import { occupancyOf } from "./dungeonOccupancy.js";
import { keepGiftsAcrossRotation } from "./itemDelivery.js";
import { injectNpcs } from "./roomNpcs.js";
import { getResidentNpcs, RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { festivalGuestRoom, PAOMA_FESTIVAL_GUEST_NAMES } from "../festival/paomaSchedule.js";
import { arenaRoster, isArenaDay, ARENA_DISTRICT, ARENA_INNER } from "../festival/huanxiArena.js";
import { getDistrictSnapshot } from "../livingWorld/projectWorld.js";
import { ESCORT_QUESTS } from "../../data/quests/escortQuests.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { slainNames } from "../combat/lethal.js";
import { parseQuestPlace, questPlaceDistrict } from "../quests/questPlace.js";
import { questVisitorsOf } from "../quests/questVisitors.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { isEmergedImpostor } from "./npcEmergence.js";

// 已入队的驻场人不再重复注入房间：companionCandidate（雪豹）、OC 驻场（homeDistrict 出身，
// 如元朵朵）、与 OC 同名的驻场条目（姬无双/樊未离——数据里同一人被收编后驻场壳也要撤）都算。
// WO-23C4：已被招抚的宿敌（谱中 status==="recruited"）世界版不再注入——
// 人已是 companion，驻场/游走池再刷会分身。按名字唯一惯例匹配，与 removeNpc 同口径。
// WO-23C2b 泛化：recruited/fakeDead/dead 不刷世界版（招抚分身/假死复活前活人站位都防）。
// settled（恩怨已了结）不在过滤之列——了结后回归常人，驻场/游走池照常。
export function recruitedNemesisNames(varTree) {
  const out = new Set();
  for (const group of Object.values(varTree?.世界?.宿敌谱 || {})) {
    for (const e of Object.values(group?.entries || {})) {
      if (e && e.name && ["recruited", "fakeDead", "dead"].includes(e.status)) out.add(e.name);
    }
  }
  return out;
}

export function isResidentJoinedCompanion(npc, companionState) {
  if (!(npc?.companionCandidate || npc?.homeDistrict || OC_BY_NAME[npc?.name])) return false;
  return isCompanionUnlockedByName(companionState, npc.name);
}

const NPC_FIELDS = [
  "levelCap", "special", "beast", "unlearnable", "cannotSpeak", "affectionable",
  "fullBio", "personality", "burdenMoveIds", "carry", "gambleBidder",
  "lockInnerRoom", "bidderKind", "companionCandidate", "guaranteedDrop",
  "portrait", "neigong", "waigong", "imported", "hostile", "faction", "gender", "randomPasser",
  "adventurer", "adventurerDay", "ocWanderer", "rainbow", "rainbowStyle", "archetype", "archetypeLabel", "title", "intimacy",
  "ocAdventurer", "npcRef", "tradeStyle", "kungfu",
  // 字段对齐批一增量：stealables 必须随房间副本走——所见即所得落地（npcGeneration
  // 把它并进 carriedItems）读的是房间 NPC；likes/hobby/lifeHistory/homeResident 刻意不抄
  // （驻场重建/inferQuirks 牵连超本批范围），AI 上下文消费走池档案直读。
  "stealables",
  // 贴身随从（如苏酥·薇薇）与体貌/私密摘要随房间 NPC 走，供切磋组阵与亲密门控直读
  "follower", "nsfw", "bodyProfile", "nsfwProfile",
  // 时段表跟人走：npc.roam 要靠它判断"此刻该去哪"，innerMap 的可见性也认它（见 isNpcVisibleInInnerRoom）
  "schedule",
  // W-ROAM 最小步距节流时间戳：驻场重刷时不能丢，丢了等于每刻都重新计步距
  "lastRoamTurn",
];

export function buildRoomNpcWithCombat(poolNpc, { existingNpc, luck = 5, trade } = {}) {
  // B13 水合：slim 缓存副本（引用+本地差异）缺池子档案键——**先以池子打底补回再判完备**。
  // 关键：special 等键与池子相同会被 diff 剥掉，直接对 existingNpc 判四键会把战斗完备的
  // slim 副本误判为不完备，触发重随 combatData——气血/招式/随身物痕迹全丢（Review 实证）。
  let cached = existingNpc;
  if (cached) {
    const base0 = toRoomNpc(poolNpc);
    for (const key of NPC_FIELDS) {
      if (poolNpc[key] !== undefined) base0[key] = poolNpc[key];
    }
    cached = { ...base0, ...existingNpc };
  }
  if (cached?.moveset && cached?.carriedItems && cached?.special && cached?.combatStats) {
    return { ...cached };
  }
  // B13 水合读取：slim 缓存副本（引用+本地差异，无档案/战斗字段）——
  // 池子重建打底后把 slim 里的差异键全覆盖回去，语义与原全量副本等价。
  const isSlimRef = existingNpc && !existingNpc.moveset && !existingNpc.combatStats;
  const base = toRoomNpc(poolNpc);
  for (const key of NPC_FIELDS) {
    if (poolNpc[key] !== undefined) base[key] = poolNpc[key];
  }
  const inferred = mapDescriptionToGenParams(
    `${poolNpc.name || ""} ${poolNpc.brief || ""} ${poolNpc.personality || ""}`,
  );
  const levelCap = poolNpc.levelCap ?? inferred.levelCap;
  const built = ensureNpcCombatData(base, { luck, levelCap, trade });
  if (isSlimRef) return { ...built, ...existingNpc };
  return built;
}

// 迁过据点的常驻 → 原据点。旧存档还把人缓存在原据点：进新据点照样请到，回原据点把人清掉
const RELOCATED_RESIDENTS = { 唐老太: "锦官城", 说书人陈七: "天都镇" };

// WO-25H 内容索引：覆写增员/编队成员按 id 查实（查无实据不投放，绝不编造）
const CONTENT_LOOKUP_BY_ID = new Map(
  [...Object.values(RESIDENT_NPCS).flat(), ...NPC_POOL].filter((n) => n?.id).map((n) => [n.id, n]),
);

export const residentNpcRule = {
  id: "npc.residents",
  deps: (state) => [
    state.room?.name,
    Math.floor(state.time / 24),
    state.questProgress,
    state.flags,
    state.importedVer,
    // 过滤所读状态必须进 deps：companion 解锁/宿敌招抚后不重刷就滤不掉
    state.companionState,
    state.varTree?.世界?.宿敌谱,
    // W-ROAM：驻足锁本身也是名单过滤输入——锁过期后下一次重建（任何交互写锁都会
    // 触发 deps 变化）把身份到期的昨日过客清走，不会赖到子夜。
    state.varTree?.世界?.驻足锁,
    // 游走册即 OC 冒险者位置真源：有人挪窝/进出本据点都要触发重建
    state.varTree?.世界?.游走册,
    // X4 副本人物占用锁：签入副本时外层立刻隐去、离场后原地恢复
    state.varTree?.世界?.副本占用,
    state.dungeonShell?.id ?? null,
    state.varTree?.世界?.编队册, // WO-25H 活世界：编队册/据点局势/tension/势力战力/势力声誉/人物动态/生死簿变动都可能改写驻场
    state.varTree?.世界?.据点局势,
    state.varTree?.世界?.tension,
    state.varTree?.世界?.势力战力,
    state.varTree?.世界?.势力声誉,
    state.varTree?.世界?.人物动态,
    // P2-8：欢喜擂连胜账也是注入名册输入——胜过的人下次重建不再上台
    state.varTree?.世界?.欢喜擂,
    state.varTree?.世界?.生死,
  ],
  run(state, { importedRegistry, roomMap, companionState = state.companionState, livingWorldRegistry = null }) {
    const { room, time, questProgress = {}, flags = [], char } = state;
    if (!room?.name) return null;
    const dayIdx = Math.floor(time / 24);
    // 游走册即 OC 冒险者位置真源：有人挪窝/进出本据点都要触发重建
    const varTree = state.varTree || {};
    const wanderPositions = positionsWithFallback(state.varTree?.世界?.游走册, time);
    const luck = char?.special?.气运 ?? 5;
    const parkedByName = room.parkedDungeonNpcs && typeof room.parkedDungeonNpcs === "object"
      ? room.parkedDungeonNpcs
      : {};
    const currentNpcNames = new Set((room.npcs || []).map((npc) => npc.name));
    const existingByName = new Map([
      ...Object.entries(parkedByName),
      ...(room.npcs || []).map((npc) => [npc.name, npc]),
    ]);
    const cachedNpcNames = new Set(
      Object.entries(roomMap || {})
        .filter(([roomName]) => roomName !== room.name)
        .flatMap(([roomName, cached]) => (cached?.npcs || [])
          .filter((npc) => RELOCATED_RESIDENTS[npc.name] !== roomName)
          // #764 Review R1 实证：节期已过的会场副本是陈旧缓存——不挡老家重建，
          // 否则玩家离开会场后陈七们永远回不了天都行脚楼。
          .filter((npc) => !(roomName === "后山平台" && PAOMA_FESTIVAL_GUEST_NAMES.has(npc.name) && !festivalGuestRoom(npc.name, time)))
          .map((npc) => npc.name)),
    );
    // 常驻写了 goneFlags（被处决、囚禁等）任一已立，或生死簿记了死（见义勇为击杀等），就不再出现，旧缓存也清掉
    const slain = slainNames(state.varTree), isGoneResident = (npc) => slain.has(npc.name) || (npc.goneFlags || []).some((flag) => flags.includes(flag));
    const goneResidentNames = new Set(getResidentNpcs(room.name).filter(isGoneResident).map((npc) => npc.name));
    const recruitedInRoom = recruitedNemesisNames(state.varTree);
    const occupiedNames = new Set(Object.keys(occupancyOf(state)));
    // 任务到场者（questVisitors.js）：被请到别处的人在原驻地隐去，请到此地的人注入（下方 questVisitorNpcs）
    const questVisitors = questVisitorsOf(state, QUCUO_QUESTS);
    const visitingElsewhere = new Set(questVisitors.filter((v) => v.district !== room.name).map((v) => v.name));
    const visitingHere = new Set(questVisitors.filter((v) => v.district === room.name).map((v) => v.name));
    const staleNames = new Set((room.npcs || [])
      .filter((npc) => isEmergedImpostor(npc) || (npc.questVisitor && !visitingHere.has(npc.name)) || (!npc.questVisitor && visitingElsewhere.has(npc.name)) || occupiedNames.has(npc.name) || (!npc.imported && (RELOCATED_RESIDENTS[npc.name] === room.name || goneResidentNames.has(npc.name) || recruitedInRoom.has(npc.name))))
      .map((npc) => npc.name));
    const toRoomNpcWithCombat = (poolNpc) => buildRoomNpcWithCombat(poolNpc, {
      existingNpc: existingByName.get(poolNpc.name),
      luck,
      trade: npcTradeOf(state.npcState, poolNpc),
    });

    const recruitedNames = recruitedNemesisNames(state.varTree);
    const notRecruited = (npc) => !recruitedNames.has(npc?.name) && !slain.has(npc?.name);
    // 赴约在外不重建：人钉在约会地（rendezvous arrived/met），游走池/老家日更名单再注入一个
    // 就是两地双身（Review 实证）。信号直接读约会单，与 rendezvous.js 同源不造平行机制。
    const rdvAwayNames = new Set((state.varTree?.世界?.约会 || [])
      .filter((r) => r.status === "arrived" || r.status === "met")
      .map((r) => r.npcName));
    const poolNpcs = getScheduledNpcs(room.name, time).filter(notRecruited).filter((npc) => !rdvAwayNames.has(npc.name)).map(toRoomNpcWithCombat);
    const residentNpcs = getResidentNpcs(room.name)
      .filter((npc) => !visitingElsewhere.has(npc.name))
      // #752 U8 节期驻场：phase 命中时此人在会场，原驻地隐去（与约会 rdvAway 同一路数，
      // 信号直读 paomaSchedule 同源判定，不造平行机制）。
      .filter((npc) => !festivalGuestRoom(npc.name, time))
      .filter(notRecruited)
      .filter((npc) => !isResidentJoinedCompanion(npc, companionState))
      .filter((npc) => !isGoneResident(npc))
      .filter((npc) => !rdvAwayNames.has(npc.name))
      .filter((npc) => currentNpcNames.has(npc.name) || !cachedNpcNames.has(npc.name))
      .map(toRoomNpcWithCombat)
      // v0.24.16 晋升常驻交接：游走册里冻结的 carrySnapshot（偷/卖/扔痕迹）随迁身物
      // 带入驻场身，否则晋升即洗白、被扒过的固定物重复再生（Review 实证）。
      .map((npc) => {
        if (npc?.homeResident && wanderPositions[npc.name]?.carrySnapshot && !existingByName.get(npc.name)?.carriedItems) {
          return { ...npc, carriedItems: snapshotCarryFor(npc, wanderPositions[npc.name], npcTradeOf(state.npcState, npc)) };
        }
        return npc;
      });
    // #752 U8 节期驻场注入：后山平台各房按 PAOMA_FESTIVAL_GUESTS 会场房间请人。
    // 数据源是原驻地 resident 档案（人名逐字对齐），innerRoom 覆写为会场房间——
    // 在场判定 isNpcVisibleInInnerRoom 认 npc.innerRoom，天然同源。
    const festivalGuests = room.name === "后山平台"
      ? Object.values(RESIDENT_NPCS).flat()
          .filter((npc) => festivalGuestRoom(npc?.name, time))
          .filter(notRecruited)
          .filter((npc) => !rdvAwayNames.has(npc.name))
          // #764 Review R2 实证：在家被偷过/收过礼的人赴会不能满血出厂——
          // 全 roomMap 找同名缓存副本当 existingNpc，差异（carriedItems 等）随行。
          .map((poolNpc) => {
            const cachedCopy = Object.values(roomMap || {})
              .flatMap((cached) => cached?.npcs || [])
              .find((npc) => npc.name === poolNpc.name);
            return buildRoomNpcWithCombat(poolNpc, {
              existingNpc: existingByName.get(poolNpc.name) || cachedCopy,
              luck,
              trade: npcTradeOf(state.npcState, poolNpc),
            });
          })
          .map((npc) => ({ ...npc, innerRoom: festivalGuestRoom(npc.name, time) }))
      : [];
    const questVisitorNpcs = questVisitors
      .filter((v) => v.district === room.name)
      .map((v) => {
        const base = Object.values(RESIDENT_NPCS).flat().find((npc) => npc?.name === v.name)
          || NPC_POOL.find((npc) => npc.name === v.name);
        if (!base || !notRecruited(base)) return null;
        const cachedCopy = Object.values(roomMap || {}).flatMap((cached) => cached?.npcs || []).find((npc) => npc.name === v.name);
        const npc = buildRoomNpcWithCombat(base, { existingNpc: existingByName.get(v.name) || cachedCopy, luck, trade: npcTradeOf(state.npcState, base) });
        return v.inner ? { ...npc, innerRoom: v.inner, questVisitor: v.questId } : { ...npc, questVisitor: v.questId };
      })
      .filter(Boolean);
    const activeEscortTargets = ESCORT_QUESTS
      .filter((quest) => (
        questProgress[quest.id]?.active
        && questPlaceDistrict(quest.targetLocation) === room.name
        && !flags.includes(`quest_done_${quest.id}`)
      ))
      // 收货人可能是游走池的人，也可能是常驻（李掌柜）；常驻的那位若被旧存档缓存在别处，
      // residentNpcs 会滤掉他，这里照样把人请到，免得镖送到了没人收
      .map((quest) => NPC_POOL.find((npc) => npc.name === quest.targetNpc)
        // 收货人若是常驻且住在别的据点（卓玛住玉泉寨、镖送到贡措海），只查本据点常驻永远找不到人。
        || Object.values(RESIDENT_NPCS).flat().find((npc) => npc.name === quest.targetNpc))
      .filter(Boolean)
      .filter(notRecruited)
      .map(toRoomNpcWithCombat)
      .map((npc) => {
        // 收货人站在护送目的地写明的那间内层房间（驻场的人按其驻场绑定）
        const quest = ESCORT_QUESTS.find((q) => q.targetNpc === npc.name && questPlaceDistrict(q.targetLocation) === room.name);
        const inner = quest && parseQuestPlace(quest.targetLocation)?.inner;
        return inner ? { ...npc, innerRoom: inner } : npc;
      });
    const hourNow = ((time % 24) + 24) % 24;
    // WO-23C7：竞价/游走/护送/导入/过路所有真实世界 NPC 投放入口统一过滤宿敌谱
    // inactive（fakeDead/dead/recruited——notRecruited 即此口径），死人不进竞价池。
    const gambleBidders = hasInnerMap(room.name) && getInnerRoomNames(room.name).includes("玉石料场")
      ? [
          ...NPC_POOL
            .filter((npc) => npc.gambleBidder && npc.lockInnerRoom === "玉石料场")
            .filter(notRecruited)
            .map(toRoomNpcWithCombat),
          ...NPC_POOL
            .filter(notRecruited)
            .filter((npc) => Array.isArray(npc.schedule)
              && npc.schedule.some((slot) => (
                hourNow >= slot.slot[0]
                && hourNow < slot.slot[1]
                && slot.lockInnerRoom === "玉石料场"
              )))
            .map((npc) => {
              const resident = toRoomNpcWithCombat(npc);
              resident.lockInnerRoom = "玉石料场";
              return resident;
            }),
        ]
      : [];
    // 时段表里标了 homeGuaranteed 的游走池人物（苏宛），此刻该回本据点自家房间（房间 residentNpcName 指名）时保底出场，不吃当日抽样——她是茶货铺的主人。
    const scheduledHomeNpcs = NPC_POOL
      .filter((npc) => npc.homeGuaranteed && Array.isArray(npc.schedule))
      .filter(notRecruited)
      .filter((npc) => !rdvAwayNames.has(npc.name))
      .flatMap((npc) => {
        const seg = npc.schedule.find((slot) => hourNow >= slot.slot[0] && hourNow < slot.slot[1]);
        if (!seg?.weights?.[room.name] || !seg.lockInnerRoom || seg.lockInnerRoom !== getResidentRoomForNpc(room.name, npc.name)) return [];
        const resident = toRoomNpcWithCombat(npc);
        resident.lockInnerRoom = seg.lockInnerRoom;
        return [resident];
      });
    const importedNpcs = importedRegistry.getImportedForDistrict(
      room.name,
      time,
      (name) => seededRand(dayIdx, `imported_${room.name}_${name}`),
    )
      .filter((npc) => !isCompanionUnlockedByName(companionState, npc.name))
      .filter(notRecruited)
      .map(toRoomNpcWithCombat);
    // 名字避开玩家认识的人和导入角色卡；认识的人里，今天已经刷出来的那批（本地或别处缓存里）不算撞名，保证同日重进结果不变。
    const todaysPassers = new Set([room.npcs || [], ...Object.values(roomMap || {}).map((cached) => cached?.npcs || [])]
      .flat()
      .filter((npc) => npc?.randomPasser === dayIdx)
      .map((npc) => npc.name));
    // 已入队/留守的冒险者不再刷世界版（跟 importedNpcs 同一道闸）：
    // 招募后房间里会同时存在"世界版陌生人"和"留守队友"两个同名身。
    // 名册归一（大肥鱼跑路案）：游走 OC 位置以持久游走册为唯一真源，
    // 不再按日种子重掷——子夜更替不会让人凭空蒸发。
    const worldAdventurers = ADVENTURER_POOL
      .filter((adv) => !adv.homeResident && wanderPositions[adv.name]?.at === room.name)
      .map((adv) => ({ ...adv, adventurer: true, adventurerDay: dayIdx }))
      .filter(notRecruited)
      .filter((adv) => !isCompanionUnlockedByName(companionState, adv.name))
      .map((adv) => {
        const existing = existingByName.get(adv.name);
        const npc = buildRoomNpcWithCombat(adv, { existingNpc: existing, luck, trade: npcTradeOf(state.npcState, adv) });
        // 新来者按册落座；已在房的老人保留 roam 走出来的实际座次（册子由 ocWander 回写同步）
        if (!existing && wanderPositions[adv.name]?.inner) npc.innerRoom = wanderPositions[adv.name].inner;
        // 无活副本时按册上随身物快照补回——偷/卖/扔痕迹跨据点不重置（防重复扒窃）
        if (!existing && wanderPositions[adv.name]?.carrySnapshot) npc.carriedItems = snapshotCarryFor(adv, wanderPositions[adv.name], npcTradeOf(state.npcState, adv));
        return npc;
      });
    const advRosterNames = new Set(worldAdventurers.map((npc) => npc.name));
    // 名册时代：冒险者不随子夜换班——只有册子上人已不在本据点（roster 除名）才算离场
    const isStaleAdventurer = (npc) => npc?.adventurerDay != null && !advRosterNames.has(npc.name);
    const hasStaleAdventurers = (room.npcs || []).some(isStaleAdventurer);

    const passerReserved = new Set([
      ...[...(varTree.世界?.已认识人物 || []), ...Object.keys(varTree.角色 || {})]
        .filter((name) => !todaysPassers.has(name)),
      ...importedRegistry.getImportedResidentNames(),
      ...importedNpcs.map((npc) => npc.name),
      ...advRosterNames,
    ]);
    const passers = getRandomPassers(room.name, time, passerReserved, wanderPositions)
      .filter(notRecruited)
      // 名册 OC 是本尊、不再吃撞名回避——已入队/留守的同伴必须显式滤掉，
      // 不然房间里同时存在「世界版陌生人」和「留守队友」两个同名身（与冒险者层同一道闸）
      .filter((passer) => !isCompanionUnlockedByName(companionState, passer.name))
      .map((passer) => {
        const existing = existingByName.get(passer.name);
        const reuse = existing && (existing.randomPasser === dayIdx || existing.ocWanderer) ? existing : undefined;
        const npc = buildRoomNpcWithCombat(passer, { existingNpc: reuse, luck, trade: npcTradeOf(state.npcState, passer) });
        if (passer.passerArt) npc.passerArt = passer.passerArt;
        // OC 游走者无活副本时按册上随身物快照补回（与冒险者层同一防扒口径）
        if (!reuse && passer.ocWanderer && wanderPositions[passer.name]?.carrySnapshot) {
          npc.carriedItems = snapshotCarryFor(passer, wanderPositions[passer.name], npcTradeOf(state.npcState, passer));
        }
        return npc;
      });
    // 不在今天这份名单里的过路人一律清掉：隔天的，或名额被新导入角色卡顶替、重抽后换下的
    const rosterNames = new Set(passers.map((npc) => npc.name));
    const isStalePasser = (npc) => npc?.randomPasser != null && (npc.randomPasser !== dayIdx || !rosterNames.has(npc.name));
    // 名册 OC 游走者：不认日子夜签，只认册子除名
    const isStaleOcWanderer = (npc) => npc?.ocWanderer && !rosterNames.has(npc.name);
    const hasStalePassers = (room.npcs || []).some((npc) => isStalePasser(npc) || isStaleOcWanderer(npc));
    // v0.24.19 Review 0002：快照与池定义对账——指纹相符照用快照（偷/卖/扔痕迹不动），
// 指纹不符（定义换代或旧档无指纹）按物品名对账：剔除换代旧件、补入新增、stolen 痕迹保留不复活。
function snapshotCarryFor(advLike, wanderEntry, trade) {
  const snap = (wanderEntry?.carrySnapshot || []).map((item) => ({ ...item }));
  const oc = OC_BY_NAME[advLike?.name];
  if (!oc) return snap;
  if (carryDefSig(oc) === wanderEntry?.carrySnapshotSig) return snap;
  const boughtKeys = Object.fromEntries((Array.isArray(trade?.bought) ? trade.bought : []).filter((b) => b?.id).map((b) => [b.id, true]));
  return reconcileCarrySnapshot(oc, snap, { soldKeys: trade?.sold || {}, boughtKeys, npcId: advLike?.id });
}

// ── WO-25H 活世界驻场层：据点覆写增删 + 离线编队代表上线（ Kenshi 式：
    // 只在离境重返/跨日重建时切换，绝不当着玩家面闪变——本规则恰好在那些时刻重建）。
    let livingToInject = [];
    const livingStaleIds = new Set(); // 覆写 removeResidents 要清的名字
    const activeSquadIdsHere = new Set(); // 本据点在场编队（修：提升作用域供过滤器闭包用）
    if (livingWorldRegistry) {
      const snap = getDistrictSnapshot(state, room.name, livingWorldRegistry);
      const removedIds = new Set((snap.override?.removeResidents || []));
      // 覆写剔除：按 id 或名字命中都要清（覆盖在册/已在房两路）
      for (const npc of [...poolNpcs, ...residentNpcs]) {
        if (removedIds.has(npc.id) || removedIds.has(npc.poolId)) {
          livingStaleIds.add(npc.name);
        }
      }
      for (const npc of room.npcs || []) {
        if (removedIds.has(npc.id) || removedIds.has(npc.poolId)) livingStaleIds.add(npc.name);
      }
      // 覆写新增驻场
      for (const addId of snap.override?.addResidents || []) {
        const found = CONTENT_LOOKUP_BY_ID.get(addId);
        if (!found) continue;
        const existing = existingByName.get(found.name);
        const built = buildRoomNpcWithCombat(found, { existingNpc: existing, luck, trade: npcTradeOf(state.npcState, found) });
        built.livingOverride = snap.override.overrideId;
        livingToInject.push(built);
      }
      // 离线编队代表上线：编队正经过本据点 → 首位成员实体化（带 squadId 账，
      // 编队挪窝后下一拍重建即清走；玩家与该编队同处一内层房时本拍不清——驻足锁同口径）。
      for (const sq of snap.squads || []) {
        activeSquadIdsHere.add(sq.id);
        const decl = livingWorldRegistry.roamingSquads.find((x) => x.id === sq.id);
        const memberId = decl?.members?.[0];
        const found = memberId && CONTENT_LOOKUP_BY_ID.get(memberId);
        if (!found) continue;
        // Review 修：代表仍锁在上一个据点（房间缓存里有他）时本拍不在新驻地投放——
        // 否则同一 NPC 同时站在两个据点（锁期副本+新驻地副本）。锁过期后旧身清走、
        // 下一拍重建自然补上，玩家无感。
        // 只有锁影真被驻足锁钉着才跳过——房间缓存只刷玩家到访的据点，无锁的
        // 陈影不该拦住编队在新驻地上线（Review 修，不然商队永远搁浅在路上）
        if (cachedNpcNames.has(found.name) && (state.varTree?.世界?.驻足锁?.[found.name] ?? -1) > time) continue;
        // Review 修：跨据点挪窝要接住旧身的随身物账——缓存里的 sold/stolen/dropped
        // 痕迹是已扒事实，newbuild 重掷会让同一批货被重复扒第二次
        let existing = existingByName.get(found.name);
        let cachedCrossDistrict = false;
        if (!existing) {
          for (const [cachedName, cached] of Object.entries(roomMap || {})) {
            if (cachedName === room.name) continue;
            const hit = (cached?.npcs || []).find((n) => n.name === found.name);
            if (hit) { existing = hit; cachedCrossDistrict = true; break; }
          }
        }
        const built = buildRoomNpcWithCombat(found, { existingNpc: existing, luck, trade: npcTradeOf(state.npcState, found) });
        // Review 修：跨据点接旧身时 innerRoom 是旧据点的房名——新据点没这间房
        // 的话人在每一间都不可见。剥掉让后段 seeded 分房重新派位。
        if (cachedCrossDistrict) delete built.innerRoom;
        built.squadId = sq.id;
        built.squadName = sq.name;
        livingToInject.push(built);
      }
    }
    if (livingStaleIds.size > 0) {
      for (const name of livingStaleIds) staleNames.add(name);
    }
    // P2-8 欢喜教每月初五擂台：初五当天把未过手的对手注入天都镇（落座香行前院），
    // 非初五或已胜过的不再上台——副本有 arenaBout 戳即按名册清场。
    const arenaNpcs = (room.name === ARENA_DISTRICT ? arenaRoster(time, state.varTree) : [])
      .map((o) => {
        const existing = existingByName.get(o.name);
        const npc = buildRoomNpcWithCombat(o, { existingNpc: existing, luck });
        // buildRoomNpcWithCombat 只过 NPC_FIELDS——擂台戳与切磋口径须补回，不然结算认不出
        npc.arenaBout = o.arenaBout;
        npc.spar = true;
        npc.hostile = false;
        npc.innerRoom = ARENA_INNER;
        return npc;
      });
    const arenaRosterNames = new Set(arenaNpcs.map((npc) => npc.name));
    const isStaleArenaNpc = (npc) => npc?.arenaBout != null && !arenaRosterNames.has(npc.name);
    const toInjectRaw = [...poolNpcs, ...residentNpcs, ...festivalGuests, ...questVisitorNpcs, ...activeEscortTargets, ...gambleBidders, ...scheduledHomeNpcs, ...importedNpcs, ...worldAdventurers, ...passers, ...livingToInject, ...arenaNpcs]
      .filter((npc) => !livingStaleIds.has(npc.name) && !occupiedNames.has(npc.name));
    // 编队代表/覆写新增可能与既有层撞名（同池客多路投放）——先到先得去重；
    // 但编队账（squadId/squadName）必须并到保留份上，不然领队恰好在本地班表时
    // 留住的是无账版，编队挪窝后离场清理认不出他（Review 修）
    const seenNames = new Set();
    const toInject = [];
    for (const npc of toInjectRaw) {
      if (seenNames.has(npc.name)) {
        if (npc.squadId) {
          const kept = toInject.find((x) => x.name === npc.name);
          if (kept && !kept.squadId) {
            kept.squadId = npc.squadId;
            kept.squadName = npc.squadName;
          }
        }
        continue;
      }
      seenNames.add(npc.name);
      toInject.push(npc);
    }
    const injectNameSet = new Set(toInject.map((npc) => npc.name));
    // 不具名群众：按天固定，有内层地图的分散到各公共房间
    const crowdRooms = hasInnerMap(room.name) ? getPublicInnerRoomNames(room.name) : [];
    const crowd = getCrowd(room.name, time).map((label) => {
      if (!crowdRooms.length) return { label };
      const rng = seededRand(dayIdx, `crowd|${room.name}|${label}`);
      return { label, innerRoom: crowdRooms[Math.floor(rng() * crowdRooms.length)] };
    });
    const crowdChanged = JSON.stringify(room.crowd || []) !== JSON.stringify(crowd);
    const hasStaleArena = (room.npcs || []).some(isStaleArenaNpc);
    const hasReleasedParked = Object.keys(parkedByName).some((name) => !occupiedNames.has(name));
    if (!toInject.length && !staleNames.size && !hasStalePassers && !hasStaleAdventurers && !crowdChanged && !hasStaleArena && !hasReleasedParked) return null;

    if (hasInnerMap(room.name)) {
      const rooms = getPublicInnerRoomNames(room.name);
      const residentNames = new Set([
        ...residentNpcs.map((npc) => npc.name),
        ...importedRegistry.getImportedResidentNames(),
      ]);
      for (const npc of toInject) {
        if (residentNames.has(npc.name)) continue;
        if (npc.innerRoom) continue;
        if (npc.lockInnerRoom) {
          npc.innerRoom = npc.lockInnerRoom;
          continue;
        }
        if (!rooms.length) continue;
        const rng = seededRand(dayIdx, `${room.name}|${npc.name}`);
        npc.innerRoom = rooms[Math.floor(rng() * rooms.length)];
      }
    }

    // 换班时谁的旧副本留下：
    // W-ROAM Review 修：子夜换名单不清驻足锁未过期的过路人——玩家正找着他办事说话，
    // 身份到期也留到锁过期后的下一次重建再离场。冒险者不保：他们按日在据点间
    // 换防，保留旧 copy 会与新驻地的当日新身撞出同名双身——换人比锁更硬。
    // Review 三轮修：游走池按时辰抽样——已不在当前时辰样本里的池客（非时段表
    // 走班的）同样算离场，不然名单只进不出、越聊越膨胀；锁未过期者同例保留。
    const keepsCopy = (npc) => {
      // X4 副本占用锁：签入副本期间外层绝不留分身（哪怕原带驻足锁）
      if (occupiedNames.has(npc.name)) return false;
      // #764 Review 四轮实证：节期已过的驻场副本就算带行窃/礼物痕迹也不赖在会场——
      // 人回原处是设计本意；痕迹随副本寄存在会场缓存无碍（真身不再上场），
      // 行窃防二刷由 R2 的跨房缓存继承兜底。
      // 例外：被约信钉在会场的人（rendezvous arrived/met）不逐——约会未见面，
      // 人得等玩家，与 rdvAway 同源同一信号（Review 五轮实证）。
      if (room.name === "后山平台" && PAOMA_FESTIVAL_GUEST_NAMES.has(npc.name) && !festivalGuestRoom(npc.name, time) && !rdvAwayNames.has(npc.name)) return false;
      if (!(npc.imported || !staleNames.has(npc.name))) return false;
      const injectedNames = injectNameSet;
      // Review 四轮修：随身物带 sold/stolen/dropped 痕迹的池客不按样本轮替清——
      // 清掉重建会洗掉偷卖痕迹，同一件固定物能被重复扒第二次。
      const hasLootHistory = Array.isArray(npc.carriedItems)
        && npc.carriedItems.some((e) => e?.sold || e?.stolen || e?.dropped);
      const isStalePool = npc.isPoolNpc && !Array.isArray(npc.schedule) && !hasLootHistory
        && typeof npc.pursuitInnerRoom !== "string" && !injectedNames.has(npc.name);
      // WO-25H Review 修：编队挪窝清代表走锁感知链——玩家正与其同屋交互
      // （驻足锁未过期）时本拍不离场，与过路人/冒险者同一口径
      const isDepartedSquadRep = npc.squadId && !activeSquadIdsHere.has(npc.squadId);
      if (!isStalePasser(npc) && !isStaleAdventurer(npc) && !isStaleOcWanderer(npc) && !isStalePool && !isDepartedSquadRep && !isStaleArenaNpc(npc)) return true;
      // 名册时代位置唯一持久，无双身风险——驻足锁对冒险者/OC 一视同仁：
      // 锁期内就算册子挪了窝，人也留到锁过期后的下一次重建再离场。
      return (state.varTree?.世界?.驻足锁?.[npc.name] ?? -1) > time;
    };
    // 换班不丢礼：离场者身上收的礼寄存到 角色[名].收到的礼，人再出现时还到身上。
    const livesElsewhere = (name) => Object.entries(roomMap || {})
      .some(([district, cached]) => district !== room.name && (cached?.npcs || []).some((n) => n?.name === name));
    const giftLedger = state.varTree?.角色 || {};
    const settleGifts = (prevNpcs) => keepGiftsAcrossRotation({
      // 别处缓存里已有同名副本的不寄存：编队挪窝时新驻地的副本已接走旧身随身物账，
      // 再寄存一遍会让同一件礼（哪怕已被买回）回来时多出一份。
      departing: (prevNpcs || []).filter((npc) => !keepsCopy(npc) && !occupiedNames.has(npc.name) && !livesElsewhere(npc.name)),
      present: injectNpcs((prevNpcs || []).filter(keepsCopy), toInject),
      ledger: giftLedger,
    });
    const settled = settleGifts(room.npcs);
    const ledgerNames = new Set([...Object.keys(settled.pending), ...settled.restored]);
    const ledgerChanged = [...ledgerNames].some((name) =>
      JSON.stringify(settled.pending[name] || []) !== JSON.stringify(giftLedger[name]?.收到的礼 || []));

    return {
      changes: {
        room: (previous) => {
          const prevParked = previous.parkedDungeonNpcs && typeof previous.parkedDungeonNpcs === "object"
            ? previous.parkedDungeonNpcs
            : {};
          const nextParked = {};
          for (const [name, rec] of Object.entries(prevParked)) {
            if (occupiedNames.has(name)) nextParked[name] = rec;
          }
          for (const npc of previous.npcs || []) {
            if (occupiedNames.has(npc.name)) nextParked[npc.name] = npc;
          }
          const nextRoom = {
            ...previous,
            npcs: settleGifts(previous.npcs).npcs,
            crowd,
          };
          if (Object.keys(nextParked).length) nextRoom.parkedDungeonNpcs = nextParked;
          else delete nextRoom.parkedDungeonNpcs;
          return nextRoom;
        },
        ...(ledgerChanged ? {
          varTree: (prev) => {
            const chars = { ...(prev?.角色 || {}) };
            for (const name of ledgerNames) {
              const { 收到的礼: _old, ...rest } = chars[name] || {};
              const owed = settled.pending[name];
              if (owed?.length) chars[name] = { ...rest, 收到的礼: owed };
              else if (Object.keys(rest).length) chars[name] = rest;
              else delete chars[name];
            }
            return { ...prev, 角色: chars };
          },
        } : {}),
      },
    };
  },
};
