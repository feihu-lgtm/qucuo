import { snowLeopardNote } from "../../domain/rules/quests/snowLeopardQuest.js";
import { salientAbsentPeople } from "../../domain/rules/npc/presenceGuard.js";
import { collectPromptLines } from "../../domain/rules/quests/collect.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getCurrentStage, isQuestGateOpen, canBypassExclusive } from "../../domain/rules/quests/questEngine.js";
import { getBuildingsForLocation } from "../../domain/data/buildings/qucuoBuildings.js";
import { hasInnerMap, getDistrictAnchor, isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { isAtQuestPlace } from "../../domain/rules/quests/questPlace.js";
import { roadEncounterFor } from "../../domain/data/encounters/roadEncounters.js";
import { getPresentNpcs } from "../../domain/rules/prompt/promptRefs.js";
import { activeCompanionKey, COMPANION_LORE, unlockedCompanions, stationedCompanions, companionNpcEntry } from "../../domain/rules/companion/companion.js";
import { formatCompanionDossierBlock } from "../../domain/rules/companion/companionLore.js";
import { getPromptOverrides } from "../../domain/rules/prompt/registry.js";
import { getAllResidentNpcLore } from "../../domain/data/npc/residentNpcs.js";
import { matchNpcLore, buildNpcLoreBlock } from "../../domain/rules/prompt/worldbook.js";
import { detectReunions, buildReunionBlock, REUNION_GAP_THRESHOLD } from "../../domain/rules/npc/npcAwareness.js";
import { attireExposure } from "../../domain/rules/npc/npcCarry.js";
import { npcTradeOf } from "../../domain/rules/npc/npcTrade.js";

const atStagePlace = (stage, room, innerRoomName) => {
  const rl = stage?.requireLocation;
  if (!rl) return true;
  if (rl.district && room?.name !== rl.district) return false;
  if (rl.inner && innerRoomName !== rl.inner) return false;
  return true;
};
// 全是战斗分支的阶段：剧本模式下也由面板开打、打赢才推进，不给 AI 吐 flag。
const allCombat = (stage) => stage.choices.every((choice) => choice.resolve === "combat" && choice.combatNpc);
const combatChoiceFlags = (stage) => new Set(
  (stage?.choices || [])
    .filter((choice) => choice.resolve === "combat" && choice.combatNpc)
    .flatMap((choice) => [choice.flag, choice.loseFlag].filter(Boolean))
);
const nonCombatFlags = (stage) => {
  const combat = combatChoiceFlags(stage);
  const raw = Array.isArray(stage?.completionFlag) ? stage.completionFlag : [stage?.completionFlag];
  return raw.filter((f) => f && !combat.has(f));
};
const placeLabel = (stage) => {
  const rl = stage?.requireLocation || {};
  return rl.inner ? `${rl.district}/${rl.inner}` : (rl.district || "指定地点");
};

// 多阶段任务链（虎胆三重门等）：告诉AI当前哪些任务阶段可以推进/开启，
// 以及对应要在 delta.flags_add 里吐出的 flag 字符串——AI 只管在叙事到位
// 时触发这个 flag，阶段推进/互斥锁定/结局判定全部由系统状态机接管
// （见 quests/questEngine.js、quests/endingResolver.js），不需要 AI 自己
// 记住"现在第几阶段""这条线是否已经被另一条线锁死"。
// 末尾并接说服型任务分支的成功判定注入：玩家选了"周旋/说服"进对话，
// AI 要把这当成一场真交锋来演：只有玩家的话在理、把对方驳倒/说动时，
// 才在 flags_add 吐出成功 flag 推进；玩家词不达意、被反驳、气势输了，
// 就让对方继续刁难，不给过。
// 判官双调用下模型是否还承担任务旗举证：必须与 runTurn 判官真实激活闸同源——
// judgePipelineEnabled && extractionEnabled && 非 settle 回合。settle 回合不走判官，
// 若仍提示「系统自会判定」，任务旗/旧通道的提示与现实再次矛盾（终审 blocker）。
const QUEST_PROCESS_RULE = "【过程描写铁律】凡任务触发、阶段推进、道具转交、NPC托付与抉择收尾，须以具体的神态、动作、情绪转折、环境细节与江湖对白把过程铺陈出来，严禁写成干瘪的系统总结句（如「某人记起某事，当即摸出某物交给你，拜托你去某地」）；凡当前阶段存在待玩家抉择的分支，只写到局势悬停或对方开口询问、静候表态为止，绝不替玩家拍板，也不提前塞入交接道具。";

export function shouldSuppressModelFlags(apiCfg, settleish) {
  return !!(apiCfg?.judgePipelineEnabled && apiCfg?.extractionEnabled) && !settleish;
}

export function buildQuestStageNote({ questProgress, flags, varTree, char, room, inv, visibleNpcs, convo, settleNpc, cmd, innerRoomName, questTriggerMode, suppressModelFlags, time }) {
  const describeFlag = (f) => Array.isArray(f) ? f.map(x => `"${x}"`).join("/或") + "（按玩家实际选择的分支，只加其中一个）" : `"${f}"`;
  const noteLines = [];
  for (const quest of QUCUO_QUESTS) {
    if (!quest.stages?.length || quest.localOnly || quest.id === "snow_leopard_quest") continue;
    const prog = questProgress[quest.id];
    if (prog?.status === "locked_by_exclusive" || prog?.status === "completed") continue;
    if (!isQuestGateOpen(quest, questProgress, flags, varTree, time, char)) continue;
    if (quest.id === "hidden_all_collect_line" && !canBypassExclusive({ char, flags })) continue;
    if (prog?.status === "active") {
      const stage = getCurrentStage(quest, prog);
      // deliver 阶段的"其地"是收件人跟前、交付件还得真在玩家包里——两样不齐
      // 同样禁吐 flag，不然在发布人那边聊聊天、或两手空空就把交付白捡了
      // （questFlagRule 只看 flag；实物闸在 ❢/送礼等确定性通道里把着）。
      const deliver = stage?.deliver;
      const recipientHere = !deliver || room?.npcs?.some(
        (n) => n.name === deliver.to && isNpcVisibleInInnerRoom(room.name, innerRoomName, n),
      );
      const itemInHand = !deliver || (inv || []).some((e) => {
        const n = typeof e === "string" ? e : e?.name;
        return !!n && (n === deliver.item || n.includes(deliver.item) || deliver.item.includes(n));
      });
      const atStage = atStagePlace(stage, room, innerRoomName) && recipientHere && itemInHand;
      if (stage && !atStage) {
        const where = deliver && !recipientHere ? `${deliver.to}跟前`
          : deliver && !itemInHand ? `备好「${deliver.item}」之后`
          : placeLabel(stage);
        noteLines.push(`《${quest.title}》下一步要在${where}完成——当前不在其地，不要在 flags_add 加这一阶段的 flag`);
      }
      if (stage && atStage) {
        // 有 choices 的阶段，flag 由系统发（玩家在任务面板点选/打赢/说服），
        // AI 代吐会绕过真实战斗或分支——只给场景，明确别吐 flag。
        // 例外：questTriggerMode=script 时抉择本来就走叙事（点选只是发一句对白，
        // 推进完全靠 AI 吐 flag），这条提示仍是唯一的推进路径，照旧给。
        const scriptNonCombat = stage.choices?.length ? nonCombatFlags(stage) : [];
        if (stage.choices?.length && (questTriggerMode !== "script" || allCombat(stage) || !scriptNonCombat.length)) {
          noteLines.push(`《${quest.title}》当前阶段：${stage.description}——这一步的推进由玩家在任务面板抉择（${stage.choices.map(c => c.label).join("／")}），叙事最多写到撞见此景、局势悬停或对方开口询问等待表态，不要替玩家拍板、不要提前塞入交接道具，也不要在 flags_add 里加这一阶段的 flag`);
        } else if (stage.choices?.length) {
          const combatTip = combatChoiceFlags(stage).size ? "（战斗分支须由玩家在任务面板开打，严禁在 flags_add 吐出战斗结果旗）" : "";
          noteLines.push(suppressModelFlags
            ? `《${quest.title}》当前阶段：${stage.description}——玩家抉择后把情景自然写出即可，推进与否系统自会判定${combatTip}`
            : `《${quest.title}》当前阶段：${stage.description}——玩家抉择后，在 flags_add 加入${describeFlag(scriptNonCombat)}${combatTip}`);
        } else if (suppressModelFlags) {
          // 判官双调用：推进由 intake quest_advance 提议 + judgeTurn 白名单签发，
          // 模型不再需要（也不应）往 flags_add 吐任务旗——提示只剩场景上下文。
          noteLines.push(`《${quest.title}》当前阶段：${stage.description}——把这一步的到场情景自然写出即可，推进与否系统自会判定`);
        } else {
          noteLines.push(`《${quest.title}》当前阶段：${stage.description}——叙事推进到此处后，在 flags_add 加入${describeFlag(stage.completionFlag)}`);
        }
      }
    } else {
      // 「这里」判定与任务面板（useGameUi）同源：requireLocation 存在只看地点不看
      // giver——giver 不在场玩家也要能撞上该撞的事；无锚点有 giver 才要 giver 在场；
      // 无锚点无 giver 走 stage.at。旧 needsGiver/giverHere 口径（有 giver 就要在场）
      // 与面板矛盾——锚定任务在 panel 能开、叙事/判官候选却被误挡。
      const first = quest.stages[0];
      const needsGiver = first.giver !== null && quest.giver;
      const flagWorthy = (Array.isArray(first.completionFlag) ? first.completionFlag.length : !!first.completionFlag) || first.choices?.length;
      const rlFirst = first.requireLocation;
      // deliver 收件人在场也算「这里」（面板同口径）——真正该交付的地方不能没有入口
      const deliverHereFirst = !!first.deliver?.to && room.npcs.some(
        (n) => n.name === first.deliver.to && isNpcVisibleInInnerRoom(room.name, innerRoomName, n),
      );
      const hereFirst = rlFirst
        ? atStagePlace(first, room, innerRoomName)
        : quest.giver
          ? room.npcs.some(n => n.name === quest.giver && isNpcVisibleInInnerRoom(room.name, innerRoomName, n)) || deliverHereFirst
          : isAtQuestPlace(first.at, room.name, innerRoomName) || deliverHereFirst;
      if (flagWorthy && hereFirst) {
        const firstNonCombat = first.choices?.length ? nonCombatFlags(first) : [];
        if (first.choices?.length && (questTriggerMode !== "script" || allCombat(first) || !firstNonCombat.length)) {
          noteLines.push(`《${quest.title}》在此可开启——这一步的推进由玩家在任务面板抉择，叙事最多写到撞见此景、局势悬停或对方开口询问等待表态，不要替玩家拍板、不要提前塞入交接道具，不要在 flags_add 加这一阶段的 flag`);
        } else {
          noteLines.push(suppressModelFlags
            ? (needsGiver
              ? `${quest.giver}可引出《${quest.title}》——玩家与其互动触及此事时自然写出演进，开启与否系统自会判定`
              : `《${quest.title}》在此地可开启——玩家触及此事时自然写出演进，开启与否系统自会判定`)
            : (needsGiver
              ? `${quest.giver}可引出《${quest.title}》——若玩家与其互动触及此事，在 flags_add 加入${describeFlag(first.completionFlag)}`
              : `《${quest.title}》在此地可开启——玩家触及此事时，在 flags_add 加入${describeFlag(first.completionFlag)}`));
        }
      }
    }
  }
  let note = noteLines.length ? `\n[任务阶段] ${noteLines.join("；")}。\n${QUEST_PROCESS_RULE}` : "";
  // 本据点地上有哪些采集物在等着采（系统已注入到 room.items），提示 AI 心里有数：
  // 玩家若想采，直接顺势叙述（真正的入袋/推进由系统裁决，不劳 AI 动 items_add）。
  const cLines = collectPromptLines(room.name, { questProgress, quests: QUCUO_QUESTS, getCurrentStage, inv, innerRoomName });
  if (cLines.length) note += `\n[可采集] ${cLines.join("；")}。玩家表达采集意图时顺势叙述采集过程即可，系统自动结算入袋，不要写"采不到"。`;
  return note + snowLeopardNote({ questProgress, flags, room: { ...room, npcs: visibleNpcs ?? room.npcs }, convo, settleNpc, cmd, innerRoomName });
}

// 本步已定情节（原任务专属 harness 并入主叙事，取代单独一次 AI 调用）：
// 感叹号任务节点点击时，系统已用 forceAdvanceQuest 结算好这一步该产生的
// 效果（好感/道具/flag），这里只把"这件已确定发生的事"作为一段末尾强指令
// 追加进主叙事 prompt（酒馆 @Depth 0 位置，约束力最强），让主叙事把它自然
// 写进正文。把原 harness 的收窄约束一并搬来：只写这一件、别引入别的情节/
// 新角色、结果不可改写；且【奖励已由系统结算，AI 不要在 delta/items_add/
// flags_add 里重复结算任何奖励或状态】，避免双重发奖。
export function buildForcedEventNote(forcedEvent, forcedEventNpc, targetWordCount) {
  if (!forcedEvent) return "";
  return `\n[本步已定情节] 这一回合确定发生了下面这件事，请把它自然演绎进 output 正文（剧情/任务节点，篇幅给足，约 ${targetWordCount} 字，允许±15%浮动，须以具体的神态、动作、情绪转折、环境细节与江湖对白把过程铺陈出来，严禁写成干瘪的系统总结句如「某人记起某事，当即摸出某物交给你，拜托你去某地」）：${forcedEvent}${forcedEventNpc ? `（关键人物：${forcedEventNpc}）` : ""}。严格要求：只写这一件事，不引入别的情节、不让其他角色突然登场、不铺垫别的伏笔；结果已定，不可改写、不可让它"没发生"或变成别的事。奖励与状态变化已由系统结算，【不要】在 delta / items_add / flags_add 里重复结算任何奖励或状态，只管写成生动正文。`;
}

// 入场叙事：跨据点抵达新地点时，让本轮叙事先给一段"立此存照"的场景开场——
// 交代此地的地貌气候、建筑、在场之人、地上显眼之物，再承接玩家这一步的后续。
export function buildArrivalNote({ isTalk, movingDir, lockedDestName, outerDepart, room }) {
  if (isTalk || !movingDir || !lockedDestName) return "";
  const bld = getBuildingsForLocation(lockedDestName).map(b => b.name).join("、");
  const destAnchor = hasInnerMap(lockedDestName) ? getDistrictAnchor(lockedDestName) : null;
  const dep = outerDepart;
  // 若玩家是从本据点某个非锚点内层房间出发走的外层，描述要先交代"自内层某处
  // 归至本区门户（锚点），再离开本据点"，最后落到目标据点的锚点房间——不要让
  // 人物凭空从塔顶瞬移到别的据点。
  const transitNote = (dep && dep.fromInner)
    ? `玩家此前身处「${dep.fromDistrict}·${dep.fromInner}」，出发时先自内层行至本地门户「${dep.fromAnchor}」方才离境。开头用一两句自然交代这段折返归位（不必冗长），再承接下面的抵达。`
    : "";
  // 路途遭遇池：出发据点→目的据点命中遭遇表就注入条目清单，AI 至多挑一条
  // 演绎（也可不遇）。野兽入战挂 tag（清剿类任务按 tag 统计），山贼类遭遇
  // 态度由玩家与该势力的声誉定。
  const segment = roadEncounterFor(dep?.fromDistrict || room?.name, lockedDestName);
  const encounterNote = segment
    ? `\n[路途遭遇池] 此段路途为「${segment.name}」，可随机触发遭遇（至多挑一条，也可不遇，由叙事节奏与紧张度决定）：${segment.pool.map((e) => `「${e.name}」(${e.hint}${e.tag ? `，入战挂 tag「${e.tag}」` : ""})`).join("、")}。遭遇写进正文即可，不影响最终抵达的据点身份。`
    : "";
  // B15 修（I20 叙事层约束）：跨据点移动必须写明随行者仅限队伍成员——
  // 非队员一律留在原据点，同行须走「邀同行」；说书人凭记忆让非队员一路跟是穿帮。
  const escortNote = "\n[随行约束] 随玩家同行的只有队伍成员（已结伴的同伴与其随从）。出发地的其他人物——无论方才交情多深、聊得多投缘——不得写成跟随玩家同行、结伴同路、或在目的地又恰好出现；要同行须玩家正式邀同行。（此约束只管「跟随同行」：路途上的萍水遭遇——如遭遇池掷出的过客——是路上巧遇而非跟随，照遭遇池演绎不受此限。）";
  return `\n[入场叙事] 玩家刚抵达「${lockedDestName}」${destAnchor ? `，落脚在此地门户「${destAnchor}」` : ""}。${transitNote}请在 output 开头先给一段落地的场景速写：此地地貌气候、${bld ? `可见的建筑（如${bld}等）、` : ""}此刻在场的人物、地上有无显眼之物，让玩家一眼看清"到了什么地方、有谁、有什么"，再自然承接玩家这一步的动作。用说书人白话古文一段道来，不要罗列清单。${encounterNote}${escortNote}`;
}

// 在场名单（纯计算 + trace）：喂给 AI 的 NPC 名单必须按当前内层房间过滤——
// 否则 AI 会拿到整个据点 room.npcs（含在别的内层房间的人，如老猎户在猎户小屋、
// 行脚僧在别处），照着写进正文，造成"这个房间明明没人，描述里却冒出一堆人"。
// 移动那一轮（lockedDestName）目的地内层尚未确定、且 room.npcs 马上会被目的地
// 数据覆盖，故移动轮不过滤、用原名单，入场描述另由 arrivalNote 负责；只有非移动
// （原地互动/look）才按内层房间可见性过滤。
// 雪豹随行（与作者确认：跟随不设留守，形影不离，内层箱庭也跟进去，不需要单独
// 追踪位置——它的"坐标"恒等于玩家当前坐标）。雪豹不进 room.npcs；「此地」UI 列表
// 由 peopleRoster 按 companionState 另把随行队友并进去显示，但叙事要"看见"它
// 在场——所以只在这里、喂给AI的 visibleNpcsForAI 里追加它，其余下游
// （matchNpcLore 在场判定、NPC 认知隔离等）复用同一份列表，天然把雪豹当成
// 一个真实在场的角色对待，不用另开一条"伙伴专属"的叙事通道。
export function buildPresence({ isTalk, lockedDestName, room, innerRoomName, companionState }) {
  const { npcs } = room;
  const movingTurn = !isTalk && lockedDestName;
  const filtered = movingTurn ? npcs : getPresentNpcs({ room, innerRoomName });
  // 随行队友并入喂给AI的在场名单（room.npcs 只存本地人口，不写队友）。
  // 【D6 修：全部跟随同伴】此前只并入 activeCompanion 出战位一个——多同伴格局下
  // 未出战的跟随同伴明明形影不离，前哨/判官/主叙事却看不见，对账凭空失真。
  // 口径与 buildPartyListBlock/peopleRoster 一致：已解锁 + 非留守即随行。
  // 条目走 companionNpcEntry（自带 companion:true 旗标，与 D2 修同源），
  // 翻箱目击等「排除同伴」口径人机灵兽同源。
  const following = unlockedCompanions(companionState)
    .filter((slot) => !companionState?.[slot.key]?.stationed)
    .map((slot) => companionNpcEntry(companionState, slot.key, { party: true }));
  const followingNames = new Set(following.map((n) => n.name));
  // 同名本地条目以同伴条目为准，避免一个名字在名单里出现两次。
  const visibleNpcs = filtered.filter((n) => !followingNames.has(n?.name));
  const visibleNpcsForAI = following.length ? [...visibleNpcs, ...following] : visibleNpcs;
  // 【D6 修：附近组】同据点但不在当前内层房间的本地人单独成组——既不能让模型
  // 当他们不在场（人明明就在本据点），也不能和当前房间在场者混为一谈。
  // 移动轮（lockedDestName）目的地内层未定，不算附近组，入场描述由 arrivalNote 负责。
  const nearbyNpcs = movingTurn
    ? []
    : (npcs || []).filter((n) => n?.name && !followingNames.has(n.name)
        && !isNpcVisibleInInnerRoom(room.name, innerRoomName, n));
  return { visibleNpcs, visibleNpcsForAI, nearbyNpcs };
}

// W-ROAM 主叙事同源感知：roam.js 公屏去噪后，隔壁街动静不上公屏——但玩家眼前
// 的进出必须让说书人知道，否则人会「凭空消失/出现」。读 room.recentMovements
// （roam 世界规则写入的瞬态记录），本拍或紧邻上一拍有进出就拼一段钉进动态现场：
// 离场者本轮严禁再写其开口搭话或接物（人已不在屋内）。
export function buildRecentMovementNote(room, time, innerRoomName) {
  // Review 修：记录是「移动那一刻」的玩家视野——玩家随后跟过去，旧房间的离场
  // 不能算「离开此处」（人明明就在玩家新站的地方）。按此刻视野房再滤一遍：
  // 进场只认 to===playerSpot，离场只认 from===playerSpot。
  const playerSpot = innerRoomName || getDistrictAnchor(room?.name);
  const list = (room?.recentMovements || []).filter((m) => m && (m.turn === time || m.turn === time - 1));
  if (!list.length) return "";
  const arrivals = [...new Set(list.filter((m) => m.kind === "arrive" && m.to === playerSpot).map((m) => m.name))];
  const departs = [...new Set(list.filter((m) => m.kind === "depart" && m.from === playerSpot).map((m) => m.name))];
  if (!arrivals.length && !departs.length) return "";
  const parts = [];
  if (arrivals.length) parts.push(`刚走入此处：${arrivals.join("、")}`);
  if (departs.length) parts.push(`刚离开此处：${departs.join("、")}`);
  return `\n【方才人物进出】${parts.join("；")}（已离场者本轮不在屋内，严禁再写其开口搭话或接物）。`;
}

// 不在此地的熟人（presenceGuard）：近来常被提起、系统账上却在别处的人，点名告诉说书人
// 他们此刻不在这里——实证见 presenceGuard.js 顶部（李逍遥被写进雅江·熊猫谷）。
// 只点被未读来信、最近日总结、两日内同框或驻足锁提起的人，没有这样的人就不注入。
export function buildAbsentPeopleNote({ isTalk, lockedDestName, room, visibleNpcsForAI = [], varTree, time = 0 }) {
  const here = lockedDestName || room?.name || "";
  if (!here) return "";
  // 移动轮 visibleNpcsForAI 是出发地名单，只取其中的随行同伴（同伴恒在玩家身边，
  // 游走册里可能还挂着他入队前的旧落脚处，不能因此被当成不在场）。
  const movingTurn = !isTalk && !!lockedDestName;
  const presentNames = [
    ...visibleNpcsForAI.filter((n) => !movingTurn || n?.companion).map((n) => n?.name),
    ...((movingTurn ? [] : room?.npcs) || []).map((n) => n?.name),
  ].filter(Boolean);
  const absent = salientAbsentPeople({ varTree, here, presentNames, time });
  if (!absent.length) return "";
  const list = absent.map((a) => `${a.name}（眼下在${a.at}）`).join("、");
  return `\n【不在此地的熟人】${list}：此刻都不在${here}。他们可以被提起、被想起，出现在信里或传闻里，但不得写成站在眼前、开口、动手或被看见；玩家要见他们，得自己去他们所在之处。`;
}

// 随行/留守清单注入块：随行=非留守且已解锁（含出战位），留守=挂在某据点房间待唤回。
// 不会说话的队友（机关人偶、哑巴随从、灵兽）标「不能言」，主叙事写到他们只用动作、声响、手势。
const MUTE_NOTE = { mechanical: "不能言，只有机括声与动作", silent: "哑巴，只用手势神情", beast: "不说人话，只出声与动作" };
function speechNote(slot) {
  const note = MUTE_NOTE[slot?.voice] || (slot?.mute ? MUTE_NOTE.mechanical : "");
  return note ? `·${note}` : "";
}
export function buildPartyListBlock(companionState) {
  if (!companionState) return "";
  const following = unlockedCompanions(companionState)
    .filter(slot => !companionState[slot.key]?.stationed)
    .map(slot => `${slot.label}（${slot.key === activeCompanionKey(companionState) ? "出战随行" : "随行"}${speechNote(companionState[slot.key])}）`);
  const stationed = stationedCompanions(companionState)
    .map(c => `${c.label}（留守于${[c.stationed?.district, c.stationed?.roomName].filter(Boolean).join("·") || "不明处"}${speechNote(companionState[c.key])}）`);
  const lines = [];
  if (following.length) lines.push(`随行队友：${following.join("、")}`);
  if (stationed.length) lines.push(`留守队友：${stationed.join("、")}`);
  if (!lines.length) return "";
  return `\n\n【同伴去向】（叙事记得他们的存在与位置）\n${lines.join("\n")}`;
}

// 场景 NPC 世界书 + 在场任务状态 + 久别重逢，三块纯注入文本的汇总（无副作用）：
//
// 世界书——触发三源：当前 room.npcs（在场）+ 玩家本轮输入 + 上轮引擎回复。命中谁才注入谁的人设。
// 合并两处人设来源：preset.npcLore（旧的6个已建档角色+老猎户/行脚僧）
// + residentNpcs.js的24人固定驻场NPC（getAllResidentNpcLore转换成
// 兼容格式）——之前这24人写了fullBio却没接进这套注入机制，是死数据，
// 现在统一走同一条matchNpcLore判断逻辑，不用改matchNpcLore本身。
// 只有真正的对话场景才需要"上一轮回复提到谁"这个信号（NPC刚说"我那侄子
// 阿福在磨坊"，玩家紧接着追问阿福是谁）。查看/端详间隙的行动/移动/战斗/
// 结算/调查这些跟对话无关的动作，不该被上一轮叙事（尤其是篇幅长、人名多
// 的战斗战报）的用词殃及——否则会出现"上一轮切磋战报提过的人，这一轮
// 随便做点什么不相干的事都被拽出来插一脚"的串场穿帮。isTalk 已经区分了
// 对话/非对话两条路，这里直接复用。
//
// 在场NPC任务状态——之前questProgress只是个纯数值state，从未被拼进对话prompt——
// AI跟NPC对话时完全不知道玩家的任务进度，表现得好像"你刚接了他的任务，
// 回头跟他说话，他跟没事人一样"。这里反查当前在场每个NPC，看
// QUCUO_QUESTS里giver是他的任务，玩家目前是什么状态，拼成简短文字
// 注入prompt，AI才能据此调整台词（比如"任务进行中"该催问进度，
// "已完成"该表达感谢，而不是从头再问一遍）。
// 兼容两套历史遗留的状态字段命名：一部分任务用status:"active"/
// "completed"，另一部分（护镖/悬赏类）用active:true/false，两者
// 都要覆盖到，不能只认一种，否则会漏掉一半任务类型的进度信息。
//
// 久别重逢·记忆断层——本轮在场者里，凡已认识、且距上次同框超过阈值的，
// 提示 AI 补写这段时间的合理变化，免得人物像时间静止。纯本地时间戳判定。
export function buildNpcContext({ convo, preset, visibleNpcs, room, cmd, isTalk, lockedDestName, questProgress, varTree, time, companionState, nsfwOn, npcState, importedNpcLore = [], companionForms = {} }) {
  const lastAiText = [...convo].reverse().find(m => m.role === "assistant")?.content || "";
  // 三个来源合并：剧本预设手写的、据点驻场表的、玩家从角色卡入册的。
  // 入册的排最后——matchNpcLore 按数组顺序收集命中项，同名时两段人设都会注入，
  // 不会互相顶掉（一个是预设里的设定、一个是玩家自己导的，都算有效信息）。
  const combinedNpcLore = [
    ...(preset.npcLore || []),
    ...getAllResidentNpcLore(),
    ...importedNpcLore,
  ];
  const npcLoreBlock = buildNpcLoreBlock(
    matchNpcLore(combinedNpcLore, {
      roomNpcNames: visibleNpcs.map(n => n.name),
      userInput: cmd,
      lastReply: lastAiText,
      includeLastReply: isTalk,
    })
  );
  // 随行化形同伴（雪豹→白栖雪 / 珍珠→夏明珠）全档案：遍历所有已解锁且未留守的化形同伴，
  // 注入三字人名、当前形态、性格、武功及受 ■ 模式门控的体貌明细；接受总控台 companion_dossier 开关与文案覆盖。
  let companionLore = "";
  const activeKey = activeCompanionKey(companionState);
  const followingLoreSlots = unlockedCompanions(companionState)
    .filter((slot) => !companionState?.[slot.key]?.stationed && COMPANION_LORE[slot.key]);
  if (followingLoreSlots.length) {
    const overrides = getPromptOverrides();
    for (const slot of followingLoreSlots) {
      const entry = companionState[slot.key];
      // 存档里的形态（入队化形 / switchCompanionForm 写）为准；浏览器里的旧外貌偏好只给没有 form 字段的老档兜底。
      const form = entry?.form || companionForms?.[slot.key] || "human";
      companionLore += formatCompanionDossierBlock(slot.key, {
        active: slot.key === activeKey,
        form,
        nsfw: !!nsfwOn,
        overrides,
      });
    }
  }
  // 随行/留守队友清单：告诉 AI 谁跟在你身边、谁留在哪个房间等你——
  // 留守队友不在在场名单里（落在据点房间），不注入就会变成“凭空消失”。
  const partyListBlock = buildPartyListBlock(companionState);
  const roomNpcNamesForQuest = room.npcs.map(n => n.name);
  const questStatusLines = [];
  for (const quest of QUCUO_QUESTS) {
    if (!quest.giver || !roomNpcNamesForQuest.includes(quest.giver)) continue;
    const prog = questProgress[quest.id];
    if (!prog) continue; // 玩家还没接触过这个任务，没有状态可说
    const isDone = prog.status === "completed";
    const isActive = prog.status === "active" || prog.active === true;
    if (isDone) {
      questStatusLines.push(`${quest.giver}交代的「${quest.title}」玩家已经完成过`);
    } else if (isActive) {
      questStatusLines.push(`${quest.giver}交代的「${quest.title}」玩家正在进行中，尚未交付`);
    }
  }
  const questStatusBlock = questStatusLines.length
    ? `\n\n【在场人物与玩家的任务关系】（据此调整台词语气：完成的表达感谢/推进后续，进行中的关心进度而非从头重复交代）\n${questStatusLines.join("\n")}`
    : "";
  // 扒空外露度：在场 NPC 被买/偷/扒到只剩零星饰物或衣不蔽体时，主回合上下文
  // 也要照实告诉 AI（不止端详链路）。判定复用 attireExposure——甲刃被买空的
  // 证据在 npcState 台账 sold 快照里，经 npcTradeOf 取（id→name 回退照旧）。
  // 移动轮（!isTalk && lockedDestName）visibleNpcs 是出发地名单——人已被
  // 留在原地，把他们的扒空标成「在场」会误导 AI 写进到达叙事，该轮灭灯。
  const attireLines = (!isTalk && lockedDestName) ? [] : (visibleNpcs || [])
    .map((n) => {
      const exposure = attireExposure(n, npcTradeOf(npcState, n));
      return exposure ? `${n.name}：${exposure}` : null;
    })
    .filter(Boolean);
  const attireBlock = attireLines.length
    ? `\n\n【在场人物衣着状态】（这些人被扒得几乎不剩行头，叙事要照实反映）\n${attireLines.join("\n")}`
    : "";
  // B06 修（I11 人物有性别则叙事用对代词）：在场者性别成块注入——冒险者名册
  // 本有 gender 字段但从不喂给说书人，素商被写「他目光如冷电」实证穿帮。
  // 移动轮出发前名单同理灭灯（与衣着块同口径）。
  const genderLines = (!isTalk && lockedDestName) ? [] : (visibleNpcs || [])
    .filter((n) => n?.name && n?.gender)
    .map((n) => `${n.name}：${n.gender}`);
  const genderBlock = genderLines.length
    ? `\n\n【在场人物性别】（据此用对「他/她」与体态称呼，不许错称）\n${genderLines.join("\n")}`
    : "";
  // WO-27B：在场人物 voicePrompt 口吻档案 + 当前房间风月服务白名单注入——
  // 主叙事写台词按人物口吻，服务键供叙事对齐定案（判官已接管结算，此处只是语境）。
  const voiceLines = (visibleNpcs || [])
    .filter((n) => n?.name && n?.voicePrompt?.cadence)
    .map((n) => `${n.name}：${n.voicePrompt.cadence}`);
  const voiceBlock = voiceLines.length
    ? `\n\n【在场人物口吻】（写台词各自守住，不得千人一腔）\n${voiceLines.join("\n")}`
    : "";
  const reunionBlock = buildReunionBlock(
    detectReunions(varTree, room.npcs, time, REUNION_GAP_THRESHOLD),
    100,
    { varTree }, // WO-25J：重逢提示优先锚定 事件录 真实经历
  );
  return { lastAiText, npcLoreBlockWithQuest: npcLoreBlock + companionLore + questStatusBlock + partyListBlock + attireBlock + genderBlock + voiceBlock, reunionBlock };
}
