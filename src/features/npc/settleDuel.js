import { potWord } from "../../domain/rules/combat/martialScale.js";
import { tierNameOf } from "../../domain/data/items/tierNames.js";
import { makeItem } from "../../domain/rules/economy/equipment.js";
import { makeItemSmart } from "../../domain/data/items/catalog.js";
import { markNpcAsKnown as markNpcKnown } from "../../domain/rules/npc/npcAwareness.js";
import { isLootableCarried, markCarriedLost, respawnNpc } from "../../domain/rules/npc/roomNpcs.js";
import { duelAffGain, duelDropChance, duelPotGain, TEAMWORK_GAIN } from "../../domain/rules/combat/duelSettleMath.js";
import { random } from "../../utils/rng.js";
import { buildDuelReportRounds } from "../../domain/rules/combat/duelReport.js";
import { QUEST_TYPE } from "../../domain/data/quests/questTypes.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { BOUNTY_QUESTS, bountyMatchesFoe } from "../../domain/data/quests/bountyQuests.js";
import { createQuestProgress, getCurrentStage, advanceQuestStages, lockExclusiveSiblings } from "../../domain/rules/quests/questEngine.js";
import { resolveStageRewards } from "../../domain/rules/quests/questRewards.js";
import { nextStageHintLine } from "../../domain/rules/quests/stageBrief.js";
import { duelAllies } from "../../domain/rules/companion/companion.js";
import { snowQuestActive } from "../../domain/rules/quests/snowLeopardQuest.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { add, applyWrite, set, updateField } from "../../domain/rules/state/applyWrite.js";
import { forceAdvanceQuest } from "../quest/logic.js";
import { sectSparRepGain, SECT_SPARS } from "../../domain/rules/economy/sectSpar.js";
import { settleArenaBout, settleArenaBoss, arenaLossPatch, arenaMonthIndex } from "../../domain/rules/festival/huanxiArena.js";
import { factionRepDeltas } from "../../domain/rules/economy/factionRep.js";
import { recordNemesisDuel, scarFromBattleLog, nemesisFactionOf, findNemesisEntry } from "../../domain/rules/nemesis/nemesisEngine.js";
import { settleTomeDefeat, advanceTomeAmbush } from "../../domain/rules/lore/tomeAmbush.js";
import { recordWeaponVictory } from "../../domain/rules/items/itemAwaken.js";
import { lethalVerdict, recordLethalOutcome } from "../../domain/rules/combat/lethal.js";
import { isOutlawName } from "../../domain/data/livingWorld/outlawGroups.js";
import { isBeast } from "../../domain/data/npc/beastNames.js";
import { duelSpoilsAllowed } from "../../domain/rules/combat/duelSpoils.js";
import { mergeSeenMoves, seenMovesFromLog } from "../../domain/rules/combat/seenMoves.js";
import { duelLootProvenance } from "../../domain/rules/economy/itemProvenance.js";
import { rollFakeDead, markNemesisStatus } from "../../domain/rules/nemesis/fakeDead.js";
import { FESTIVAL_CONTESTS } from "../../domain/data/festival/festivalData.js";
import { itemTier } from "../../domain/data/items/tierNames.js";
import { martialV2On } from "../../domain/rules/combat/martialScale.js";
import { applyBattlePractice } from "../../domain/rules/combat/martialBattlePractice.js";

const makeGameItem = (spec) => makeItemSmart(spec, makeItem);
// 一场切磋占用的游戏时间（time 一格 = 一小时），由系统直接加，不经过 AI
export const DUEL_HOURS = 1;
const RECAP_NOTE_MAX = 60;

function addChange(changes, state, key, update) {
  const previous = changes[key];
  changes[key] = previous
    ? (value) => {
      const afterPrevious = previous(value);
      return typeof update === "function" ? update(afterPrevious) : update;
    }
    : (value) => typeof update === "function" ? update(value) : update;
  state[key] = typeof update === "function" ? update(state[key]) : update;
}

function appendQuestAdvancement(state, changes, quest, flag, now) {
  const advancement = forceAdvanceQuest(state, quest, flag, now);
  for (const [key, update] of Object.entries(advancement.changes)) {
    addChange(changes, state, key, update);
  }
}

// 连胜类战斗分支（choice.streakFrom 指向连胜起点阶段）：输一场，连胜作废，
// 任务退回起点阶段，期间各阶段的 completionFlag 一并收回，免得引擎又顺着 flag 推回去。
function breakQuestStreak(state, changes, logs, branch) {
  const quest = QUCUO_QUESTS.find((entry) => entry.id === branch.questId);
  const choice = quest?.stages?.flatMap((stage) => stage.choices || []).find((entry) => entry.flag === branch.flag);
  const from = choice?.streakFrom ? quest.stages.findIndex((stage) => stage.id === choice.streakFrom) : -1;
  const progress = state.questProgress?.[quest?.id];
  if (from < 0 || progress?.status !== "active" || (progress.currentStageIndex ?? 0) <= from) return;
  const dropped = quest.stages.slice(from, progress.currentStageIndex).flatMap((stage) => [].concat(stage.completionFlag));
  addChange(changes, state, "flags", (flags) => (flags || []).filter((flag) => !dropped.includes(flag)));
  addChange(changes, state, "questProgress", (all) => ({ ...all, [quest.id]: { ...all[quest.id], currentStageIndex: from } }));
  logs.push({ t: "sys", text: `  连胜断了，「${quest.title}」得从头再打起。` });
}

function invHasNamedItem(inv, name) {
  return (inv || []).some((item) => (typeof item === "string" ? item : item?.name) === name);
}

function recapBattleLog(battleLog) {
  return (battleLog || []).map((row) => {
    if (row.teamText) return `第${row.round}回合，${row.teamText}`;
    const result = row.result || {};
    const bits = [`第${row.round}回合你使「${row.playerMove?.name || "未明招式"}」`];
    if (row.npcMove) bits.push(`对方使「${row.npcMove.name}」`);
    if (result.damageToB > 0) bits.push(`对方受创${result.damageToB}`);
    if (result.damageToA > 0) bits.push(`你受创${result.damageToA}`);
    if (row.narration) bits.push(`（说书：${row.narration}）`);
    return bits.join("，");
  }).join("；");
}

// BATTLE-2 战斗性质语义锁：spar 点到为止切磋；hostile 敌对强战（伏击、寻仇、敌对者）；lethal 生死相搏。
export const FIGHT_WORD = Object.freeze({ spar: "切磋", hostile: "恶战", lethal: "生死相搏" });
export function fightKindOf(npc, { lethal = false } = {}) {
  if (lethal || npc?.lethal) return "lethal";
  if (npc?.forcedHostile || (npc?.hostile && !npc?.spar)) return "hostile";
  return "spar";
}
export function duelOutcomeText(outcome, name, fightKind = "spar") {
  // BATTLE-3 抽身：退成了，不分胜负、不得战利品
  if (outcome === "withdraw") return `你抽身而去，${name}没能追上`;
  if (fightKind === "lethal") {
    return outcome === "win" ? `你取胜，${name}气绝身亡` : outcome === "lose" ? `你落败，重伤倒地` : "这场生死相搏未分胜负";
  }
  if (fightKind === "hostile") {
    return outcome === "win" ? `你取胜，${name}重伤倒地` : outcome === "lose" ? `你落败，重伤倒地` : "这场恶战未分胜负，各自退避";
  }
  return outcome === "win" ? `你技高一筹，${name}抱拳认输` : outcome === "lose" ? `你技逊一筹，向${name}抱拳致意` : "这场切磋不了了之，收招罢手";
}

export function settleNpcDuel(state, npc, {
  outcome, loot, battleLog, grownMoveset, usedItems, remainingHp, dodgeStolenItems, pendingQuestBranch,
  lethal = false, spare = false,
  reportFollows = false, now = Date.now(), rng = random, createRespawnNpc,
} = {}) {
  if (!npc) return {};
  const fightKind = fightKindOf(npc, { lethal });
  const working = {
    ...state,
    char: state.char || {},
    room: state.room || {},
    inv: state.inv || [],
    skills: state.skills || [],
    flags: state.flags || [],
    questProgress: state.questProgress || {},
    varTree: state.varTree || {},
    pot: state.pot || 0,
  };
  const changes = {};
  const logs = [];
  // 内部掷出的战利品（必掉单件/气运掉落）——loot 入参只含开战前预掷的部分，
  // 这两路在结算里才开奖，收成名册返回给 useDuel 喂交接白描，免得旁白漏报。
  const grantedLoot = [];
  const reportRounds = buildDuelReportRounds(battleLog);
  // 识招：这场里对手用过的招记到各自名下，下次交手开场即可察看
  const seenMoves = seenMovesFromLog(battleLog, npc.name);
  if (seenMoves.size) addChange(changes, working, "varTree", (prev) => mergeSeenMoves(prev, seenMoves));
  // B16：普通切磋不夺物夺钱——预掷 loot 与随身物随机掉落都只发生在
  // 生死战/宿敌战/敌对战斗；guaranteedDrop 是剧情信物，不在此闸内。
  const spoilsOk = outcome === "win" && duelSpoilsAllowed(working, npc, { lethal }); // 只有赢家拿战利品

  if (outcome === "win" && (npc.hostile || npc.tag === "黑风寨山贼" || state.varTree?.角色?.[npc.name]?.生气状态?.escalated) && snowQuestActive(state)) {
    addChange(changes, working, "flags", updateField("flags", (f) => set("flags", [...new Set([...f, "snow_spirit_duel"])])));
  }
  if (Array.isArray(battleLog) && battleLog.length) {
    const foe = npc.name || "对手";
    const battleLogs = [{ t: "sys", text: `　── 与${foe}${FIGHT_WORD[fightKind]} ──` }];
    if (!reportFollows) {
      battleLogs.push(...reportRounds.map((entry) => ({ t: "desc", text: `  第${entry.round}回合 ${entry.text}` })));
    }
    logs.push(...battleLogs);
  }
  const narrativeLogCount = logs.length; // B17：此后所有结算效果行一律落结算组

  if (working.char.pendingCombatBuff) {
    addChange(changes, working, "char", (prev) => {
      const { pendingCombatBuff, ...rest } = prev;
      return rest;
    });
  }
  if (remainingHp) {
    addChange(changes, working, "char", updateField("char", (prev) => set("char.hp", [Math.max(0, Math.min(remainingHp[0], prev.hp[1])), prev.hp[1]])));
  }
  if (grownMoveset) addChange(changes, working, "char", updateField("char", set("char.moveset", grownMoveset)));

  if (pendingQuestBranch?.mode === "combat" && npc.questBranchFlag === pendingQuestBranch.flag) {
    if (outcome === "win") {
      const quest = QUCUO_QUESTS.find((entry) => entry.id === pendingQuestBranch.questId);
      const wubi = FESTIVAL_CONTESTS.wubi;
      // 跑马大会·擂台夺彩：首胜走任务 onReach 奖励（80 两+仪卫戟）；战前任务已完成则二刷只发 wubi.purse（40 两），
      // 与跑马/射箭同口径不叠加，且因教头带 spar:true 继续抑制个人随身掉落。
      const isWubiRepeat = pendingQuestBranch.questId === "paoma_wubi"
        && pendingQuestBranch.flag === wubi?.questFlag
        && (state.questProgress?.paoma_wubi?.status === "completed" || (state.flags || []).includes(wubi.questFlag));
      if (isWubiRepeat) {
        if (wubi.purse > 0) {
          addChange(changes, working, "char", updateField("char", add("char.money", wubi.purse)));
          logs.push({ t: "sys", text: `  【跑马大会·${wubi.title}】再夺魁首，赏银 ${wubi.purse} 两。` });
        }
      } else if (quest) {
        appendQuestAdvancement(working, changes, quest, pendingQuestBranch.flag, now);
        logs.push({ t: "affection", text: `  ✓ 你打退了他们，「${quest.title}」推进。` });
        const nextHint = nextStageHintLine(quest, working.questProgress?.[quest.id]);
        if (nextHint) logs.push(nextHint);
      }
    } else if (pendingQuestBranch.loseFlag) {
      const quest = QUCUO_QUESTS.find((entry) => entry.id === pendingQuestBranch.questId);
      if (pendingQuestBranch.noLosePenalty && working.char?.hp?.[0] <= 0) {
        const floorHp = Math.max(1, Math.round((working.char.hp[1] || 100) * 0.25));
        addChange(changes, working, "char", updateField("char", (prev) => set("char.hp", [Math.max(floorHp, prev.hp?.[0] || 0), prev.hp?.[1] || 100])));
      }
      if (quest) {
        appendQuestAdvancement(working, changes, quest, pendingQuestBranch.loseFlag, now);
        logs.push({ t: "affection", text: `  ✓ 虽未占到上风，但你硬替对方挡下了这一劫，「${quest.title}」推进。` });
        const nextHint = nextStageHintLine(quest, working.questProgress?.[quest.id]);
        if (nextHint) logs.push(nextHint);
      }
    } else {
      logs.push({ t: "sys", text: `  你没能打赢——这条路没走通，可换个法子再试。` });
      breakQuestStreak(working, changes, logs, pendingQuestBranch);
    }
  }

  if (usedItems?.length) {
    addChange(changes, working, "inv", updateField("inv", (prev) => {
      const next = [...prev];
      for (const name of usedItems) {
        const index = next.findIndex((item) => (typeof item === "object" ? item.name : item) === name);
        if (index !== -1) next.splice(index, 1);
      }
      return set("inv", next);
    }));
    const tally = usedItems.reduce((counts, name) => (counts[name] = (counts[name] || 0) + 1, counts), {});
    logs.push({ t: "item", text: `  ⊙ ${FIGHT_WORD[fightKind] || "切磋"}中服用 ${Object.entries(tally).map(([name, count]) => `${name}×${count}`).join("、")}` });
  }

  for (const stolen of dodgeStolenItems || []) {
    const item = {
      ...makeGameItem({ name: stolen.name, category: stolen.category || "misc", quality: stolen.quality || "白" }),
      id: `duel_stolen_${stolen.id || stolen.name}_${now}`,
    };
    addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, item])));
    addChange(changes, working, "room", (prev) => ({
      ...prev,
      npcs: markCarriedLost(prev.npcs, npc.name, stolen, "stolen"),
    }));
    logs.push({ t: "loot", text: `  🤫 顺手摸走了「${stolen.name}」`, item, source: "steal", fromNpc: npc.name, settlePart: "loot" });
  }

  // PR B4 十七功战斗收尾练功：开关开时按本场战报统计一次（日硬顶由 applyPractice 管）
  if (martialV2On()) {
    const practiced = applyBattlePractice(working, battleLog, { outcome, fallbackMoves: working.char?.moveset });
    if (practiced && (practiced.logs.length || practiced.char !== working.char)) {
      addChange(changes, working, "char", practiced.char);
      const ledger = practiced.varTree?.世界?.练功日志;
      if (ledger && practiced.varTree !== working.varTree) {
        addChange(changes, working, "varTree", (prev) => ({ ...(prev || {}), 世界: { ...(prev?.世界 || {}), 练功日志: ledger } }));
      }
      if (practiced.skills !== working.skills) addChange(changes, working, "skills", practiced.skills);
      logs.push(...practiced.logs);
    }
  }
  const { potGain, cap } = duelPotGain(npc.levelCap, outcome);
  addChange(changes, working, "pot", updateField("pot", add("pot", potGain)));
  // 性质照实写（切磋、恶战、生死相搏），对手档位用人物品阶名，不再写「绿袍」之类的颜色
  const fightWord = FIGHT_WORD[fightKind] || "切磋";
  const rankName = tierNameOf("person", cap);
  logs.push({ t: "item", text: `  ✦ 与${rankName}之流${fightWord}${outcome === "win" ? "获胜" : outcome === "lose" ? "落败" : "罢手"}，长了见识，${potWord()} +${potGain}`, settlePart: "pot" });

  // 气头上切磋定案（用户亲定产品逻辑）：不论胜负，一场打过气就消了——
  // 清除生气状态，积怒不再递减升级为强制恶斗（「打两次」根因：旧账不清，3 回合后 escalated 又触发一场）。
  if (npc.name && state.varTree?.角色?.[npc.name]?.生气状态?.active) {
    addChange(changes, working, "varTree", (prev) => {
      const chars = { ...(prev?.角色 || {}) };
      const attrs = chars[npc.name] || {};
      chars[npc.name] = { ...attrs, 生气状态: { ...attrs.生气状态, active: false, resolvedBy: "combat" } };
      return { ...(prev || {}), 角色: chars };
    });
    logs.push({ t: "sys", text: `  一场打过，${npc.name}胸口的恶气也撒了出去，不再与你计较。` });
  }

  // BATTLE-2 语义锁：只有点到为止的切磋涨交情；恶战与生死相搏不涨。
  if (npc.name && !npc.tag && fightKind === "spar") {
    const affGain = duelAffGain(outcome);
    addChange(changes, working, "varTree", (prev) => applyWrite(
      { varTree: markNpcKnown(prev || {}, npc.name) }, add(["角色", npc.name, "好感度"], affGain),
    ).state.varTree);
    logs.push({ t: "affection", text: `  💗 与${npc.name}切磋一场，交情 +${affGain}`, settlePart: "affection" });
  } else if (npc.name && !npc.tag) {
    addChange(changes, working, "varTree", (prev) => markNpcKnown(prev || {}, npc.name));
  }

  // WO-23A 宿敌谱结算钩子（系统账本直写，无 AI）：五势力门人切磋——
  // 玩家落败入谱/晋升 cap4（同场幂等不连升），敌方落败且 battleLog 能明确推出
  // 最后有效伤害招式属性才追加持久伤痕（看不出不记）。友好师父（门派试剑榜）
  // 与非五势力/无 outcome 绝不入谱。
  if ((outcome === "lose" || outcome === "win") && npc.name) {
    const sparMaster = SECT_SPARS.some((entry) => entry.npcs.some((who) => who.id === npc.id || who.name === npc.name));
    if (!sparMaster) {
      const scar = outcome === "win" ? scarFromBattleLog(battleLog) : null;
      const rosterNow = working.varTree?.世界?.宿敌谱 || {};
      const rosterNext = recordNemesisDuel(rosterNow, npc, outcome, { turn: state.time || 0, scar, place: state.room?.name || "" });
      if (rosterNext) {
        addChange(changes, working, "varTree", (prev) => ({
          ...(prev || {}),
          世界: { ...(prev?.世界 || {}), 宿敌谱: rosterNext },
        }));
        if (outcome === "lose") {
          logs.push({ t: "sys", text: `  ${npc.name}赢了你——${nemesisFactionOf(npc) || ""}上下，有人记住你这张脸了。` });
        } else if (scar) {
          logs.push({ t: "sys", text: `  ${npc.name}身上添了道${scar.kind}伤——这账，江湖记着。` });
        }
      }
    }
  }

  // LORE-1c 怀璧其罪：夺卷队击败玩家→卷册经 L1-a transferScroll 合法转手落 patron（真实 NPC），
  // 账本背包严格守恒；无卷/账实不符/非夺卷队零状态。结算为纯函数确定性结果，AI 只叙事。
  if (outcome === "lose" && npc.tomeGauntlet) {
    const tomeHit = settleTomeDefeat(working, npc);
    if (tomeHit?.changes) {
      for (const [key, fn] of Object.entries(tomeHit.changes)) {
        addChange(changes, working, key, fn);
      }
      for (const line of tomeHit.logs || []) logs.push(line);
    }
  }
  // 本波取胜→怀璧账进位：下一波野外确定性续打（chance 1），波尽结案
  if (outcome === "win" && npc.tomeGauntlet) {
    const adv = advanceTomeAmbush(working, npc);
    if (adv?.changes) {
      for (const [key, fn] of Object.entries(adv.changes)) {
        addChange(changes, working, key, fn);
      }
      for (const line of adv.logs || []) logs.push(line);
    }
  }

  // WO-23D1 器物觉醒战绩账本（系统账直写无 AI）：胜场按已装备武器 id 记账，
  // 同场 battleKey 幂等；斩宿敌谱 active entry 额外计 nemesisKills。
  if (outcome === "win" && Array.isArray(state.inv)) {
    const faction = nemesisFactionOf(npc);
    // 必须读战前谱（state 而非 working）——本回合 win+疤可能刚把对方建档入谱，
    // 用战后谱会把「首胜」误算成斩宿敌，一场普通胜利直接 ready。
    const rosterNow = state.varTree?.世界?.宿敌谱 || {};
    const nemesisHit = !!(faction && npc.name && findNemesisEntry(rosterNow, faction, npc.name)?.status === "active");
    const battleKey = `${state.time || 0}:${npc.id || npc.name || ""}`;
    let ledger = working.varTree?.世界?.器物谱 || {};
    let ledgerChanged = false;
    for (const it of state.inv) {
      if (!it?.id || it.category !== "weapon" || !it.equipped) continue;
      const next = recordWeaponVictory(ledger, it, { turn: state.time || 0, battleKey, nemesisKill: nemesisHit });
      if (next) { ledger = next; ledgerChanged = true; }
      break;
    }
    if (ledgerChanged) {
      const ledgerFinal = ledger;
      addChange(changes, working, "varTree", (prev) => ({
        ...(prev || {}),
        世界: { ...(prev?.世界 || {}), 器物谱: ledgerFinal },
      }));
    }
  }

  // WO-23C2a 生死战 lethal 边界：仅显式 lethal 入口（本单规则/API，无自然入口）
  // 且 win 才签生死事实——切磋 spar（lethal=false）绝不产生 dying/spared/假死候选。
  // 生死判定在 lethalVerdict 纯函数，AI 不得决定生死。
  if (lethal && outcome === "win" && npc.name) {
    const faction0 = nemesisFactionOf(npc);
    const rosterPre = state.varTree?.世界?.宿敌谱 || {};
    const nemesisActive = !!(faction0 && findNemesisEntry(rosterPre, faction0, npc.name)?.status === "active");
    const verdict = lethalVerdict({ outcome, lethal, spare, nemesisActive });
    const villainFoe = Boolean(npc.villain || npc.outlawGroup || npc.transientOutlaw || npc.hostile || isOutlawName(npc.name));
    const bookNow = working.varTree?.世界?.生死 || {};
    let bookNext = recordLethalOutcome(bookNow, npc, verdict, { turn: state.time || 0, place: state.room?.name || "", killer: verdict?.status === "dying" ? "玩家" : "" });
    if (villainFoe && bookNext?.[npc.name]) {
      bookNext = { ...bookNext, [npc.name]: { ...bookNext[npc.name], villain: true } };
    }
    // 禽畜横死入簿时带上 beast 标记：白事与丧讯据此跳过（临时生成、不在名册里的兽类也认）
    if (isBeast(npc) && bookNext?.[npc.name]) {
      bookNext = { ...bookNext, [npc.name]: { ...bookNext[npc.name], beast: true } };
    }
    // WO-23C2b 假死池：dying+候选才掷签（seeded 可复现，AI 无票）——
    // 进池：谱 status=fakeDead+池账 returnAfterDay；不进：status=dead 真死。
    // 玩家文案只有死亡表象，fakeDead 真相绝不进 logs。
    let deathMark = null;
    if (verdict?.status === "dying" && verdict.fakeDeadCandidate && bookNext?.[npc.name] && faction0) {
      const roll = rollFakeDead({ turn: state.time || 0, npcName: npc.name, faction: faction0 });
      deathMark = roll.entersPool ? "fakeDead" : "dead";
      if (roll.entersPool) {
        // 重逢账身份：faction+entryId 入簿，dueReturns 按势力+entry 精确重逢不串同名
        const activeEntry = findNemesisEntry(rosterPre, faction0, npc.name);
        bookNext = {
          ...bookNext,
          [npc.name]: {
            ...bookNext[npc.name], fakeDead: true, fakeDeadAt: state.time || 0,
            returnAfterDay: roll.returnAfterDay, faction: faction0, entryId: activeEntry?.id || "",
          },
        };
      } else {
        // dead 同样带身份（账实一致，重逢池只认 fakeDead 但簿上留精确身份）
        const activeEntry = findNemesisEntry(rosterPre, faction0, npc.name);
        bookNext = { ...bookNext, [npc.name]: { ...bookNext[npc.name], faction: faction0, entryId: activeEntry?.id || "" } };
      }
    }
    if (verdict && bookNext) {
      const bookFinal = bookNext;
      const markTo = deathMark;
      addChange(changes, working, "varTree", (prev) => {
        const world = { ...(prev?.世界 || {}), 生死: bookFinal };
        // 状态置位对最新谱惰性变换——同回合 win+疤的谱更新不被覆盖丢账
        if (markTo) {
          const marked = markNemesisStatus(world.宿敌谱 || {}, faction0, npc.name, markTo);
          if (marked) world.宿敌谱 = marked;
        }
        return { ...(prev || {}), 世界: world };
      });
      // 死亡表象口径：置谱（fakeDead/dead）后玩家看到的必须是「死了」——
      // 气绝/一动不动，假死前提才成立；非候选普通 dying 仍是气若游丝（或可救治）。
      // 「假死」二字绝不进文案。
      const facade = deathMark
        ? `  ${npc.name}倒在血泊里，一动不动——气绝了。`
        : `  ${npc.name}倒在血泊里，气若游丝——生死战的账，不是切磋能比的。`;
      logs.push({
        t: "sys",
        text: verdict.status === "spared"
          ? `  你收住杀招——${npc.name}捡回一条命，踉跄退开。`
          : facade,
      });
      if (villainFoe && verdict.status === "dying") {
        const prestigeGain = Math.max(2, Math.min(8, (Number(npc.levelCap) || 1) * 2));
        addChange(changes, working, "varTree", (prev) => applyWrite(
          { varTree: prev || {} }, add(["世界", "威望"], prestigeGain),
        ).state.varTree);
        logs.push({ t: "stat", text: `  ✦ 除暴安良！江湖威望（侠名）+${prestigeGain}`, settlePart: "fame" });
      }
      // 世界版撤下：置谱（fakeDead/dead）的同名 NPC 当场退出房间，不能活人说笑
      if (deathMark && Array.isArray(working.room?.npcs)) {
        addChange(changes, working, "room", (prev) => ({
          ...(prev || {}),
          npcs: (prev?.npcs || []).filter((n) => n?.name !== npc.name),
        }));
      }
    }
  }

  // P2-8 初五擂台：打擂者（arenaBout 戳）与圣女罗琦的 boss 战走系统账——
  // 彩头银两/声誉/首胜大奖在此落账；连胜三场后罗琦才认账（bossOpen 闸门在域内）。
  if (outcome === "lose" && npc?.arenaBout) {
    const loss = arenaLossPatch(state.time || 0, working.varTree, npc);
    if (loss) {
      addChange(changes, working, "varTree", (prev) => {
        const tree = prev || {};
        return {
          ...tree,
          世界: {
            ...(tree.世界 || {}),
            欢喜擂: { ...(tree.世界?.欢喜擂 || {}), [loss.key]: { wins: loss.wins, paid: loss.paid || [], bossWon: loss.bossWon } },
          },
        };
      });
      logs.push({ t: "sys", text: "  【初五擂】落败——本月连胜清零，想挑战罗琦得从头连赢三场。", settlePart: "arena" });
    }
  }
  if (outcome === "win" && npc?.arenaBout) {
    const bout = settleArenaBout(state.time || 0, working.varTree, npc, { outcome });
    if (bout && !bout.repeat) {
      if (bout.repGain) {
        for (const [faction, delta] of Object.entries(factionRepDeltas({ 欢喜教: bout.repGain }, working.varTree))) {
          addChange(changes, working, "varTree", (prev) => applyWrite(
            { varTree: prev || {} }, add(["世界", "势力声誉", faction], delta),
          ).state.varTree);
        }
      }
      if (bout.money) {
        addChange(changes, working, "char", updateField("char", add("char.money", bout.money)));
      }
      if (bout.ledgerPatch) {
        addChange(changes, working, "varTree", (prev) => {
          const tree = prev || {};
          return {
            ...tree,
            世界: {
              ...(tree.世界 || {}),
              欢喜擂: { ...(tree.世界?.欢喜擂 || {}), [bout.ledgerPatch.key]: { wins: bout.ledgerPatch.wins, paid: bout.ledgerPatch.paid || [], bossWon: bout.ledgerPatch.bossWon } },
            },
          };
        });
      }
      logs.push(...bout.logs.map((l) => ({ ...l, settlePart: "arena" })));
      // 打擂者胜负即离场：胜过的不再上台，名册重建自然清走；当场也撤下避免再战
      if (Array.isArray(working.room?.npcs)) {
        addChange(changes, working, "room", (prev) => ({
          ...(prev || {}),
          npcs: (prev?.npcs || []).filter((n) => n?.name !== npc.name),
        }));
      }
    }
  }
  if (outcome === "win" && npc && npc.name === "罗琦") {
    const boss = settleArenaBoss(state.time || 0, working.varTree, working.flags || state.flags || [], npc, { outcome });
    if (boss) {
      if (boss.repGain) {
        for (const [faction, delta] of Object.entries(factionRepDeltas({ 欢喜教: boss.repGain }, working.varTree))) {
          addChange(changes, working, "varTree", (prev) => applyWrite(
            { varTree: prev || {} }, add(["世界", "势力声誉", faction], delta),
          ).state.varTree);
        }
      }
      if (boss.money) {
        addChange(changes, working, "char", updateField("char", add("char.money", boss.money)));
      }
      if (boss.items.length) {
        addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...(Array.isArray(prev) ? prev : []), ...boss.items])));
      }
      if (boss.firstFlag) {
        addChange(changes, working, "flags", updateField("flags", set("flags", [...(working.flags || []), boss.firstFlag])));
      }
      // 当月 boss 账已结：写 bossWon 进连胜账，本月再挑战零发（每月只结一次）
      const bossKey = `m${arenaMonthIndex(state.time || 0)}`;
      addChange(changes, working, "varTree", (prev) => {
        const tree = prev || {};
        const cur = tree.世界?.欢喜擂?.[bossKey] || {};
        return {
          ...tree,
          世界: {
            ...(tree.世界 || {}),
            欢喜擂: { ...(tree.世界?.欢喜擂 || {}), [bossKey]: { wins: cur.wins || [], paid: cur.paid || [], bossWon: true } },
          },
        };
      });
      logs.push(...boss.logs.map((l) => ({ ...l, settlePart: "arena" })));
    }
  }

  // 任务带动的切磋战不算日常切磋档：战报只有文本不带毒伤，也不该吃掉当日刷声誉额度。
  // 但胜的是门派切磋榜上的试剑对手时，首胜旗与首胜声誉照发——拜师试炼认的是
  // 「堂堂正正胜过此人」，不认入口；从任务选项赢下青玄的玩家不该卡在山门。
  let sparRep = sectSparRepGain(working, npc, { outcome, battleLog });
  if (sparRep && pendingQuestBranch?.mode === "combat" && !sparRep.poison) {
    const grantsFirstWin = (sparRep.flags || []).some((f) => f.endsWith("_first") && !working.flags.includes(f));
    // 任务战只发首胜试炼旗与声誉：剥掉本规则新加的当日切磋档（不动身上已有的其他日旗），
    // 免得吃掉玩家今天应得的日常声誉
    sparRep = grantsFirstWin
      ? { ...sparRep, flags: sparRep.flags.filter((f) => !(/_day_\d+$/.test(f) && !working.flags.includes(f))) }
      : null;
  }
  if (sparRep?.poison) {
    logs.push({ t: "sys", text: `  ${npc.name}瞥了眼身上的毒伤：「赢是赢了，${sparRep.faction}不认这一场。」` });
  } else if (sparRep?.delta) {
    const repDeltas = factionRepDeltas({ [sparRep.faction]: sparRep.delta }, working.varTree);
    for (const [faction, delta] of Object.entries(repDeltas)) {
      addChange(changes, working, "varTree", (prev) => applyWrite(
        { varTree: prev || {} }, add(["世界", "势力声誉", faction], delta),
      ).state.varTree);
    }
    addChange(changes, working, "flags", updateField("flags", set("flags", sparRep.flags)));
    logs.push({ t: "affection", text: `  ✦ 堂堂正正赢了${npc.name}，${sparRep.faction}声誉 +${sparRep.delta}` });
    const foeLoss = Object.entries(repDeltas).filter(([faction, delta]) => faction !== sparRep.faction && delta < 0);
    if (foeLoss.length) {
      logs.push({ t: "sys", text: `  消息传开，${foeLoss.map(([faction, delta]) => `${faction}声誉 ${delta}`).join("，")}` });
    }
  }

  if (outcome === "win") {
    // 并肩破敌：好感记给真正上场的己方伙伴（duelAllies：出战伙伴 + 同组随从）。
    // 机关人偶铁伯这类 mute 随从没有"好感"可言（intimacy forbidden、不开口），跳过；
    // 对手本人不算（duelAllies 已排除）。
    const activeAllies = npc?.questAlly ? [] : duelAllies(state.companionState, npc);
    for (const ally of activeAllies.filter((a) => !a.mute)) {
      const name = ally.label || ally.data?.name;
      if (!name) continue;
      addChange(changes, working, "varTree", (prev) => applyWrite(
        { varTree: markNpcKnown(prev || {}, name) }, add(["角色", name, "好感度"], TEAMWORK_GAIN),
      ).state.varTree);
      logs.push({ t: "affection", text: `  💗 与${name}并肩破敌，默契渐深，好感 +${TEAMWORK_GAIN}` });
    }
  }

  let note = null;
  if (outcome === "win" && npc.guaranteedDrop && !invHasNamedItem(working.inv, npc.guaranteedDrop.name)) {
    const drop = npc.guaranteedDrop;
    const item = makeGameItem({
      name: drop.name,
      category: drop.category || "misc",
      quality: drop.quality || "白",
      desc: drop.desc,
    });
    addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, item])));
    logs.push({ t: "loot", text: `✦ ${npc.name}倒地时，那件${drop.name}从他身上滑落——你捡了起来。`, item, source: "duel", fromNpc: npc.name, settlePart: "loot" });
    grantedLoot.push({ name: item.name, quality: item.quality });
    note = {
      text: `打赢${npc.name}，从他身上得了「${drop.name}」。`,
      owner: [{ name: npc.name, via: VIA.FIRSTHAND }],
      source: NOTE_SOURCE.NARRATIVE,
    };
  }

  if (outcome === "win" && npc.name && !npc.tag && spoilsOk) {
    const villainLootFoe = Boolean(npc.villain || npc.outlawGroup || npc.transientOutlaw || isOutlawName(npc.name) || (lethal && npc.hostile));
    const pool = (npc.carriedItems || []).filter((item) => isLootableCarried(item) && !(dodgeStolenItems || []).some((stolen) => stolen.id ? item.id === stolen.id || (!item.id && item.name === stolen.name) : item.name === stolen.name));
    if (pool.length) {
      const dropChance = duelDropChance(working.char.special?.气运 ?? 5);
      if (rng() < dropChance) {
        const dropped = pool[Math.floor(rng() * pool.length)];
        const item = { ...makeGameItem({ name: dropped.name, category: dropped.category || "misc", quality: dropped.quality || "白" }), provenance: duelLootProvenance(npc, state) };
        addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, item])));
        addChange(changes, working, "room", (prev) => ({
          ...prev,
          npcs: markCarriedLost(prev.npcs, npc.name, dropped, "dropped"),
        }));
        logs.push({ t: "loot", text: `✦ 一番切磋，${npc.name}的「${dropped.name}」竟落入你手（福缘所致）`, item, source: "duel", fromNpc: npc.name, settlePart: "loot" });
        grantedLoot.push({ name: item.name, quality: item.quality });
      }
    }
    // 击败恶徒/敌对高手（levelCap >= 2）时，若尚未掉出绿品及以上战利品，按实力档补发一件对应品阶战利品，避免全白杂物
    const foeTier = Number(npc.levelCap) || 0;
    const hasQualityLoot = grantedLoot.some((g) => g?.quality && g.quality !== "白");
    if (villainLootFoe && foeTier >= 2 && !hasQualityLoot) {
      const bonusTable = foeTier >= 4
        ? [{ name: "寒铁护心镜", category: "armor", quality: "紫" }, { name: "百炼玄铁刃", category: "weapon", quality: "紫" }, { name: "雪参回春丹", category: "consumable", quality: "紫" }]
        : foeTier >= 3
          ? [{ name: "精钢短刀", category: "weapon", quality: "蓝" }, { name: "嵌银皮甲", category: "armor", quality: "蓝" }, { name: "九花玉露丸", category: "consumable", quality: "蓝" }]
          : [{ name: "淬火匕首", category: "weapon", quality: "绿" }, { name: "牛皮护腕", category: "armor", quality: "绿" }, { name: "金疮药膏", category: "consumable", quality: "绿" }];
      const pick = bonusTable[Math.floor(rng() * bonusTable.length)];
      const bonusItem = makeGameItem(pick);
      addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, bonusItem])));
      logs.push({ t: "loot", text: `✦ 搜检${npc.name}随身行囊，得了「${bonusItem.name}」（${itemTier(bonusItem).name}）`, item: bonusItem, source: "duel", fromNpc: npc.name, settlePart: "loot" });
      grantedLoot.push({ name: bonusItem.name, quality: bonusItem.quality });
    }
  }

  if (outcome === "win" && npc.respawn) {
    const fresh = createRespawnNpc?.(
      {
        name: npc.name,
        id: npc.id,
        brief: npc.brief,
        beast: true,
        respawn: true,
        cannotSpeak: true,
        personality: npc.personality,
        carry: [{ name: "金蛋", category: "misc", quality: "绿" }],
      },
      { luck: working.char.special?.气运 ?? 5, levelCap: npc.levelCap ?? 0 },
    );
    if (fresh) {
      addChange(changes, working, "room", (prev) => ({ ...prev, npcs: respawnNpc(prev.npcs, fresh) }));
      logs.push({ t: "sys", text: `  那大公鸡扑棱着翅膀又蹦了回来，梗着脖子冲你叫，似乎还想再斗一场。` });
    }
  }

  if (outcome === "win" && npc.tag) {
    const quest = QUCUO_QUESTS.find((entry) => entry.type === QUEST_TYPE.KILL && entry.targetTag === npc.tag);
    if (quest) {
      const current = state.questProgress?.[quest.id]?.count || 0;
      const nextCount = current + 1;
      const done = nextCount >= quest.requiredCount;
      addChange(changes, working, "questProgress", (prev) => ({
        ...prev,
        [quest.id]: { count: (prev[quest.id]?.count || 0) + 1 },
      }));
      if (done && current < quest.requiredCount) {
        logs.push({ t: "affection", text: `  ✓ 任务「${quest.title}」达成 ${quest.rewardText}` });
        addChange(changes, working, "flags", updateField("flags", (prev) => set("flags", prev.includes(`quest_done_${quest.id}`) ? prev : [...prev, `quest_done_${quest.id}`])));
      } else {
        logs.push({ t: "sys", text: `  任务「${quest.title}」进度 ${nextCount}/${quest.requiredCount}` });
      }
    }
  }

  if (outcome === "win") {
    // 悬赏榜：击杀目标名（档案名或 tag 皆可）计入已接悬赏的进度，攒够回镖局领赏。
    for (const bounty of BOUNTY_QUESTS) {
      if (!bountyMatchesFoe(bounty, npc)) continue;
      const progress = state.questProgress?.[bounty.id];
      if (!progress?.active) continue;
      const need = bounty.requiredCount || 1;
      const nextCount = Math.min((progress.count || 0) + 1, need);
      addChange(changes, working, "questProgress", (prev) => ({
        ...prev,
        [bounty.id]: { ...prev[bounty.id], count: nextCount },
      }));
      logs.push({ t: "sys", text: `  悬赏「${bounty.title}」进度 ${nextCount}/${need}${nextCount >= need ? "，可回镖局领赏" : ""}` });
    }
    // 民间委托·惩戒 / 切磋：赢下快照里点名的那个人即算办妥（只记一次）
    for (const [id, prog] of Object.entries(state.questProgress || {})) {
      const snap = prog?.snapshot;
      if (!prog?.active || !snap?.radiant || !["punish", "spar", "brawl", "collect_debt"].includes(snap.kind) || (prog.count || 0) >= 1) continue;
      if (snap.target?.name !== npc.name) continue;
      // 教训一只畜生是把它打服，不是打死：生死战杀了禽畜，这张委托作废，不算办妥
      if (lethal && !spare && isBeast(npc)) {
        addChange(changes, working, "questProgress", (prev) => ({ ...prev, [id]: { ...prev[id], active: false, failed: "slain" } }));
        logs.push({ t: "sys", text: `  委托「${snap.title}」作废：${npc.name}被打死了` });
        continue;
      }
      addChange(changes, working, "questProgress", (prev) => ({ ...prev, [id]: { ...prev[id], count: 1 } }));
      logs.push({ t: "sys", text: `  委托「${snap.title}」办妥，可回告示栏交差` });
    }
  }

  if (spoilsOk && loot?.droppedItem) {
    const droppedItem = loot.droppedItem;
    // 来历随件走：日后送礼/端详时说书人知道这是切磋时从谁身上赢来的（物归原主据此认）
    const item = { ...droppedItem, equipped: false, provenance: duelLootProvenance(npc, state) };
    addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, item])));
    logs.push({ t: "loot", text: `⚔ 战利品 获得「${droppedItem.name}」`, item, source: "duel", fromNpc: npc.name, settlePart: "loot" });
    addChange(changes, working, "room", (prev) => ({
      ...prev,
      npcs: markCarriedLost(prev.npcs, npc.name, droppedItem, "stolen"),
    }));
  }
  if (spoilsOk && loot?.droppedMoney > 0) {
    addChange(changes, working, "char", updateField("char", add("char.money", loot.droppedMoney)));
    logs.push({ t: "item", text: `  💰 战利品 获得银两 ${loot.droppedMoney} 两`, settlePart: "money", moneyAmount: loot.droppedMoney });
  }
  if (spoilsOk && loot?.guaranteedLoot?.length) {
    addChange(changes, working, "inv", updateField("inv", (prev) => set("inv", [...prev, ...loot.guaranteedLoot])));
    for (const item of loot.guaranteedLoot) {
      logs.push({ t: "item", text: `  ⚔ 战利品 取得「${item.name}」（${itemTier(item).name}）`, settlePart: "loot", item });
    }
  }

  if (outcome) addChange(changes, working, "time", updateField("time", add("time", DUEL_HOURS)));

  const recap = recapBattleLog(battleLog);
  const outcomeText = duelOutcomeText(outcome, npc.name, fightKind);
  const factId = outcome ? `duel_${npc.name}_${state.time}` : null;
  const cue = outcome
    ? `主角与${npc.name}${FIGHT_WORD[fightKind]}，结果主角${outcome === "win" ? "技高一筹取胜" : "落于下风告负"}`
    : null;
  const witnesses = [
    npc.name,
    ...(state.room?.npcs || []).filter((entry) => entry.name !== npc.name).map((entry) => entry.name),
  ].map((name) => ({ name, 途径: "目击" }));
  if (factId) {
    logs.push({ t: "affection", text: `　◈ 你 ${FIGHT_WORD[fightKind]} ${npc.name} · 战斗结算`, settlePart: "title" });
  }
  // B17：一场结算一张卡——叙事块之后所有结算效果行（潜能/交情/银两/战利品/任务推进/
  // 消气/悬赏进度）统一打 settleId 落组，免非组行夹在中间把卡截成两段；
  // 末条战利品账行记 lootSlot 待 useDuel 挂回填 key（交接白描与战报同批产出，原位插其下）。
  if (factId) {
    let lastLootIdx = -1;
    logs.forEach((entry, i) => {
      if (i < narrativeLogCount) return;
      entry.settleId = factId;
      if (entry.settlePart === "loot" || entry.settlePart === "money") lastLootIdx = i;
    });
    if (lastLootIdx >= 0) logs[lastLootIdx].lootSlot = true;
  }
  // 小纸条与日总结原料只给 60 字：逐回合明细放得下才带上，放不下就只记几回合与胜负，
  // 绝不按字数硬截（硬截会把句子切在半截、把最要紧的胜负一起截掉）。
  const verdict = outcome === "win" ? "终获胜" : outcome === "lose" ? "落败" : "未分胜负";
  const roundCount = reportRounds.length ? `${reportRounds.length}回合` : "";
  const detailedNote = recap ? `在${state.room?.name}与${npc.name}切磋，${recap.replace(/；/g, "、")}，${verdict}。` : "";
  const recapNote = detailedNote && detailedNote.length <= RECAP_NOTE_MAX
    ? detailedNote
    : `在${state.room?.name}与${npc.name}切磋${roundCount}，${verdict}。`;

  return {
    changes,
    logs,
    ...(note ? { note } : {}),
    ...(factId ? { fact: { id: factId, 摘要: cue, 标签: "切磋", 知晓者: witnesses, currentTurn: state.time } } : {}),
    factId,
    grantedLoot,
    cue,
    recap,
    reportRounds,
    outcomeText,
    recapNote,
  };
}
