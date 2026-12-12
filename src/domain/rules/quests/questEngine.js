import { getPaomaCycleInfo } from "../festival/paomaSchedule.js";
// 任务追踪引擎
// 任务进度独立存储在自己的状态里（不塞进 flags 那个纯字符串数组），
// 因为任务需要结构化数据：当前进度数字、多阶段状态、完成时间等，
// flags 数组只适合"这件事发生没发生"的布尔判定，两者职责不同不该混用。

import { martialV2On, isV2Dims } from "../combat/martialScale.js";
import { QUEST_TYPE } from "../../data/quests/questTypes.js";
import { factionRepOf } from "../economy/factionRep.js";
import { isNpcKnown } from "../npc/npcAwareness.js";
import { readRenownLedger } from "../life/renown.js";
import { playerHoldsAllScrolls } from "../lore/heavenlyTome.js";
import { LIVELIHOOD_STAGES, livelihoodRank, readLivelihood } from "../life/livelihood.js";
import { artOf, dimOf } from "../combat/martialDims.js";

// 一个任务实例的完整结构（数据由预设/剧情作者手写，不是运行时生成）：
// {
//   id: "hunter_learn_quest",
//   type: QUEST_TYPE.LEARN_SKILL,
//   title: "老猎户的考验",
//   giver: "老猎户",           // 委托人NPC名
//   description: "...",
//   requiredCount: 3,          // KILL/COLLECT类用得上，其他类型可省略
//   targetTag: "熊山野兽",     // KILL类用
//   itemId: "...",             // FETCH/COLLECT类用
//   rewardSkillId: "...",      // LEARN_SKILL类：完成后解锁的技能
// }

export function createQuestProgress(questId, now = Date.now()) {
  return {
    questId,
    status: "active",  // 'active' | 'completed' | 'failed' | 'locked_by_exclusive'
    progress: 0,        // 数字型进度（击杀数/收集数），布尔型任务忽略这个字段
    currentStageIndex: 0, // 多阶段任务链（quest.stages）用，见 advanceQuestStages
    startedAt: now,
    completedAt: null,
  };
}

// 取当前所处的 stage 对象（仅多阶段任务用，quest.stages 不存在时返回 null）
export function getCurrentStage(quest, progress) {
  if (!quest?.stages?.length || !progress) return null;
  return quest.stages[progress.currentStageIndex ?? 0] ?? null;
}

// 多阶段任务链的核心推进函数：检查当前 stage 的 completionFlag 是否已经出现在
// gameState.flags 里，出现则 currentStageIndex 前进一位；一次调用只推进一格，
// 不会一次跳过多个 stage（即使 flags 里同时躺着好几个 stage 的 flag），
// 这样每个 stage 转换都能被外部调用方（比如 MudRPG.jsx 的 useEffect）单独感知到，
// 用来决定要不要在 log 里提示、要不要触发互斥锁定等后续动作。
// completionFlag 可以是单个字符串，也可以是字符串数组（分支点：玩家选了A/B/C
// 其中任意一支对应的 flag 出现即算这一步过关，具体选了哪支仍留在 flags 里，
// 供后续判断"是哪条分支"用，不会因为改用数组而丢失这个信息）。
// 返回 { progress, advanced, justCompleted, completedStage, hitFlags }：
//   advanced      —— 这次调用是否真的推进了一个 stage
//   justCompleted —— 推进后是否已经是最后一个 stage（即整个任务完成）
//   completedStage—— 刚刚推进过去的那个 stage 对象（供调用方读取 onReach 奖励数据）
//   hitFlags      —— 这次实际命中的 flag（数组，通常只有一个；分支点里是玩家
//                     实际选中的那一支），供 questRewards.js 按分支查具体奖励
export function advanceQuestStages(quest, progress, gameState, now = Date.now()) {
  if (!quest?.stages?.length || !progress || progress.status !== "active") {
    return { progress, advanced: false, justCompleted: false, completedStage: null, hitFlags: [] };
  }
  const stage = getCurrentStage(quest, progress);
  if (!stage) return { progress, advanced: false, justCompleted: false, completedStage: null, hitFlags: [] };
  const flags = gameState.flags || [];
  const candidateFlags = Array.isArray(stage.completionFlag) ? stage.completionFlag : [stage.completionFlag];
  // 分支自带的 flag 门槛不满足时，那个分支的 flag 不算数（AI 写了也不推进）
  const choiceFlags = gameState.choiceFlags || flags;
  // 钱闸口径（裁决D）：可用额 = 当前余额 + 本回合付给买断对象的叙述付款（即将退回部分），
  // 付给别人与未归因不计——等价回合初余额减去本回合其他支出。80~159 两玩家照样能买断。
  const factPay = gameState.char?._factPay;
  const sameRoundFactPay = (factPay && gameState.time != null && Math.abs((factPay.turn ?? -99) - gameState.time) <= 1) ? factPay : null;
  const availableFor = (choice) => {
    const target = choice.payTo ?? choice.deliverTo;
    const refundable = (sameRoundFactPay && target) ? (sameRoundFactPay.byPayee?.[target] || 0) : 0;
    return (gameState.char?.money ?? 0) + refundable;
  };
  const closedChoice = (f) => stage.choices?.some((choice) => choice.flag === f && (!isChoiceOpen(choice, choiceFlags)
    || (choice.requiresMoney != null && availableFor(choice) < choice.requiresMoney)));
  const hitFlags = candidateFlags.filter(f => flags.includes(f) && !closedChoice(f));
  if (!hitFlags.length) return { progress, advanced: false, justCompleted: false, completedStage: null, hitFlags: [] };

  const endStatus = stage.endByFlag && hitFlags.map(f => stage.endByFlag[f]).find(Boolean);
  const nextIndex = (progress.currentStageIndex ?? 0) + 1;
  const justCompleted = Boolean(endStatus) || nextIndex >= quest.stages.length;
  // 结局分支不总是"成功"——比如把线索埋回去、拒绝帮忙这类收尾，叙事上是
  // 任务的"落空"而不是"达成"。stage.endByFlag 可在中途阶段直接以 failed/completed
  // 结束支线（如袖手旁观关闭支线）；stage.outcomeByFlag 或 stage.outcome 声明结果口径。
  let outcome = "positive";
  if (justCompleted) {
    const byFlagOutcome = stage.outcomeByFlag && hitFlags.map(f => stage.outcomeByFlag[f]).find(Boolean);
    outcome = byFlagOutcome || stage.outcome || (endStatus === "failed" ? "negative" : "positive");
  }
  const finalStatus = endStatus || "completed";
  const nextProgress = {
    ...progress,
    currentStageIndex: endStatus ? (progress.currentStageIndex ?? 0) : nextIndex,
    status: justCompleted ? finalStatus : "active",
    outcome: justCompleted ? outcome : progress.outcome,
    completedAt: justCompleted ? now : progress.completedAt,
    // 段激活刻出菜流水单调序号：requiresCook 段只认 seq 大于这一刻的菜——
    // 不用时钟对表（任务戳是真钟毫秒、灶账是游戏时辰），dishSeq 只增不减、FIFO 挤位不改号。
    cookMark: gameState.varTree?.世界?.灶艺?.dishSeq || 0,
    // 段激活刻上菜流水条数：requiresServe 段只认这之后端上桌的菜（questServeGate.js）
    serveMark: Array.isArray(gameState.varTree?.世界?.驻灶?.roundLog) ? gameState.varTree.世界.驻灶.roundLog.length : 0,
  };
  return { progress: nextProgress, advanced: true, justCompleted, completedStage: stage, hitFlags };
}

// 任务开启前置条件的统一判断——鱼定村村1-村6这类有前后依赖/分支排斥的任务链
// 需要三种简单的门槛，字段全部可选：
//   requiresQuestCompleted: string | string[]  —— 列出的任务必须全部 completed（AND）
//   requiresAnyOf:          string[]           —— 列出的任务里至少一个 completed（OR）
//   blockedByFlags:         string[]           —— flags 里只要出现其中任意一个就锁死
//                                                （比如村2走了C分支，村6就再也开不了）
//   requiresFactionRep:     { [势力]: number }    —— 各势力声誉 ≥ 门槛
//   requiresPrestige:       number             —— 全局威望（世界.威望）≥ 门槛
//   requiresFavor:          { [人物]: number }    —— 人物好感（角色.<人物>.好感度，缺省 10）≥ 门槛
//   requiresKnownNpc:       string[]           —— 这些人物必须已结识（世界.已认识人物）
//   requiresKnownNpcAny:    string[]           —— 至少结识其中一位（OR，如花支2 梵衍那或罗琦）
//   requiresFlags:          string[]           —— flags 里必须全有（如花4 须已解锁雾隐寨）
//   requiresFlagsMin:       { flags, min }     —— 列出的旗至少持有 min 面（官2-A 有利选项 ≥2）
// 不涉及互斥锁（exclusiveGroup）那套逻辑，两者可以同时用在同一个任务上。
// 声誉/威望门槛要传 varTree 才卡；没传（只做展示的调用方）时不卡。
export function questGateReqs(quest, varTree, flags = [], char = null) {
  const reqs = Object.entries(quest.requiresFactionRep || {}).map(([faction, min]) => {
    const have = factionRepOf(varTree, faction);
    return { key: `rep:${faction}`, label: `${faction}声誉 ≥ ${min}`, have, ok: have >= min };
  });
  for (const [npc, min] of Object.entries(quest.requiresFavor || {})) {
    const have = Number(varTree?.角色?.[npc]?.好感度 ?? 10);
    reqs.push({ key: `favor:${npc}`, label: `${npc}好感 ≥ ${min}`, have, ok: have >= min });
  }
  if (quest.requiresPrestige != null) {
    const have = Number(varTree?.世界?.威望) || 0;
    reqs.push({ key: "prestige", label: `威望 ≥ ${quest.requiresPrestige}`, have, ok: have >= quest.requiresPrestige });
  }
  for (const [npc, min] of Object.entries(quest.requiresFavorability || {})) {
    const have = Number(varTree?.角色?.[npc]?.好感度) || 0;
    reqs.push({ key: `favor:${npc}`, label: `${npc}好感 ≥ ${min}`, have, ok: have >= min });
  }
  for (const name of quest.requiresKnownNpc || []) {
    const ok = isNpcKnown(varTree || {}, name);
    reqs.push({ key: `known:${name}`, label: `已结识${name}`, have: ok, ok });
  }
  if (quest.requiresKnownNpcAny?.length) {
    const ok = quest.requiresKnownNpcAny.some((name) => isNpcKnown(varTree || {}, name));
    reqs.push({ key: "knownAny", label: `已结识${quest.requiresKnownNpcAny.join("或")}`, have: ok, ok });
  }
  for (const f of quest.requiresFlags || []) {
    const ok = (flags || []).includes(f);
    reqs.push({ key: `flag:${f}`, label: `经历「${f}」`, have: ok, ok });
  }
  // COOK-13：名号（侠名/厨名/商名）与营生阶门槛——读既有名号账与营生账，玩家正常游玩可达
  for (const [kind, min] of Object.entries(quest.requiresRenown || {})) {
    const have = Number(readRenownLedger(varTree)?.[kind]) || 0;
    reqs.push({ key: `renown:${kind}`, label: `${kind} ≥ ${min}`, have, ok: have >= min });
  }
  // COOK-13：《三江天烹录》三卷真实归属（账本记玩家持有），终局 QST-036 用
  if (quest.requiresAllScrolls) {
    const ok = playerHoldsAllScrolls(varTree);
    reqs.push({ key: "tome", label: "手握《三江天烹录》蜀、藏、滇三卷", have: ok, ok });
  }
  if (quest.requiresLivelihood) {
    const need = LIVELIHOOD_STAGES.find((st) => st.label === quest.requiresLivelihood)?.rank ?? 1;
    const have = livelihoodRank(readLivelihood(varTree));
    reqs.push({ key: "livelihood", label: `营生达「${quest.requiresLivelihood}」`, have, ok: have >= need });
  }
  if (quest.requiresFlagsAny?.length) {
    const ok = quest.requiresFlagsAny.some((f) => (flags || []).includes(f));
    reqs.push({ key: "flagsAny", label: `已历「${quest.requiresFlagsAny.join("」或「")}」`, have: ok, ok });
  }
  if (quest.requiresFlagsMin?.flags?.length) {
    const have = quest.requiresFlagsMin.flags.filter((f) => (flags || []).includes(f)).length;
    const min = quest.requiresFlagsMin.min ?? 1;
    reqs.push({ key: "flagsMin", label: `已历「${quest.requiresFlagsMin.flags.join("」「")}」至少 ${min} 项`, have, ok: have >= min });
  }
  if (quest.requiresChefTier != null) {
    const have = livelihoodRank(readLivelihood(varTree));
    reqs.push({ key: "chefTier", label: `厨行阶位 ≥ ${quest.requiresChefTier}阶`, have, ok: have >= quest.requiresChefTier });
  }
  if (quest.requiresCellarBuilt) {
    const cellar = varTree?.世界?.酒窖;
    // 溪边小屋灶房自带石窖（HOMESTEAD_FEATURES.溪边小屋.features.wine），开局即建好可用；
    // 不要求先酿过酒才算「酒窖已建」，仅显式标记 built: false / locked: true 或 cellar_locked 时拦下。
    const ok = cellar?.built !== false && cellar?.locked !== true && !(flags || []).includes("cellar_locked");
    reqs.push({ key: "cellarBuilt", label: "溪边酒窖已建", have: ok, ok });
  }
  // PR D3：十八功开启后功法门槛只读角色十八功（绝对值），不再混读灶艺账与旁路键
  const v2 = martialV2On() && isV2Dims(char?.martialDims);
  const readMartialDim = (dim) => v2 ? dimOf(char, dim) : Math.max(
    dimOf(char, dim),
    Number(char?.martialDims?.basic?.[dim]) || 0,
    Number(varTree?.角色?.玩家?.martialDims?.dims?.[dim]) || 0,
    Number(varTree?.主角?.martialDims?.dims?.[dim]) || 0,
    Number(varTree?.世界?.灶艺?.arts?.[dim]) || 0,
  );
  const readMartialArt = (art) => v2 ? artOf(char, art) : Math.max(
    artOf(char, art),
    Number(char?.martialDims?.ext?.[art]) || 0,
    Number(varTree?.角色?.玩家?.martialDims?.arts?.[art]) || 0,
    Number(varTree?.主角?.martialDims?.arts?.[art]) || 0,
    Number(varTree?.世界?.灶艺?.arts?.[art]) || 0,
  );
  for (const [dim, min] of Object.entries(quest.requiresMartialDim || {})) {
    const have = readMartialDim(dim);
    reqs.push({ key: `dim:${dim}`, label: `${dim} ≥ ${min}`, have, ok: have >= min });
  }
  if (quest.requiresMartialArtAny?.arts?.length) {
    const { arts, min } = quest.requiresMartialArtAny;
    const have = Math.max(...arts.map(readMartialArt));
    reqs.push({ key: "artAny", label: `${arts.join("/")} ≥ ${min}`, have, ok: have >= min });
  }
  return reqs;
}

// 分支（stage.choices）的 flag 门槛：requiresFlags 全有、blockedByFlags 一个都没有才可选。
export function isChoiceOpen(choice, flags = []) {
  if (choice?.requiresFlags?.some((flag) => !(flags || []).includes(flag))) return false;
  if (choice?.blockedByFlags?.some((flag) => (flags || []).includes(flag))) return false;
  return true;
}

// 分支选项的门槛（字段全部可选）：requiresQuestCompleted / requiresAnyOf 同任务门槛；
// requiresFlag: string[] 全部持有；requiresFlagAny: string[] 至少持有一面（如花5 铁证或和解后盾二选一）；
// requiresFactionRep: { [势力]: number }；
// requiresFavor: { [人物]: number }（角色.<人物>.好感度，缺省 10）；
// blockedByFlags: string[] 持有任意一个即不可选；
// requiresItems: string[] 背包里全部要有（同名写几次就要几件；传 state.inv 才卡）。
export function isQuestChoiceOpen(choice, { questProgress, flags, varTree, inv, money, char } = {}) {
  const isDone = (qid) => questProgress?.[qid]?.status === "completed";
  if (choice.requiresQuestCompleted) {
    const need = Array.isArray(choice.requiresQuestCompleted) ? choice.requiresQuestCompleted : [choice.requiresQuestCompleted];
    if (!need.every(isDone)) return false;
  }
  if (choice.requiresAnyOf?.length && !choice.requiresAnyOf.some(isDone)) return false;
  if (choice.requiresFlag?.some((f) => !flags?.includes(f))) return false;
  if (choice.requiresFlagAny?.length && !choice.requiresFlagAny.some((f) => flags?.includes(f))) return false;
  if (choice.requiresFlagsMin?.flags?.length) {
    const have = choice.requiresFlagsMin.flags.filter((f) => flags?.includes(f)).length;
    if (have < (choice.requiresFlagsMin.min ?? 1)) return false;
  }
  if (choice.blockedByFlags?.some((f) => flags?.includes(f))) return false;
  if (Object.entries(choice.requiresFactionRep || {}).some(([faction, min]) => factionRepOf(varTree, faction) < min)) return false;
  if (!isChoiceOpen(choice, flags)) return false;
  if (Object.entries(choice.requiresFavor || {}).some(([npc, min]) => Number(varTree?.角色?.[npc]?.好感度 ?? 10) < min)) return false;
  // WO-27E 铁律6：买断分支钱闸——银两不足绝不零元买断（money 传入才卡，与 requiresItems 同口径）
  // money 未显式传时回退读 char.money——combatChoice/logic/useQuestPanel 等传整份 state 的
  // 调用方靠这一兜住（协调者核⑤：三条入口同闸，漏传即零元买断洞开）。
  const effectiveMoney = money ?? char?.money;
  if (choice.requiresMoney != null && effectiveMoney != null && Number(effectiveMoney) < choice.requiresMoney) return false;
  if (inv && choice.requiresItems?.length) {
    const need = {};
    for (const name of choice.requiresItems) need[name] = (need[name] || 0) + 1;
    if (Object.entries(need).some(([name, n]) => inv.filter((item) => item?.name === name).length < n)) return false;
  }
  return true;
}

export function isQuestGateOpen(quest, allProgress, flags, varTree, time, char = null) {
  const isDone = (qid) => allProgress?.[qid]?.status === "completed";
  // 门槛只管「能不能接」：已接下的任务不因后加的前置/声誉门槛中断，只认 blockedByFlags。
  if (allProgress?.[quest.id]) return !(quest.blockedByFlags?.length && quest.blockedByFlags.some(f => flags?.includes(f)));
  // #752 U7：跑马筹备任务只在 prep 相位可接；已接下的跨过正日照常进行（上行早退保证）。
  // 边界容差：筹备最后一小时发起接单、回合结算时钟翻过子夜才重裁——此刻 time 已进
  // active 但交互确在 prep 发起（Review 实证）。回合只推 1 小时，time 或 time-1 任一
  // 落在要求相位即认，更宽的洞没有开。
  if (quest.requiresPaomaPhase && time != null
      && getPaomaCycleInfo(time).phase !== quest.requiresPaomaPhase
      && getPaomaCycleInfo(time - 1).phase !== quest.requiresPaomaPhase) return false;
  if ((varTree || char) && !questGateReqs(quest, varTree, flags, char).every((r) => r.ok)) return false;
  if (quest.requiresQuestCompleted) {
    const list = Array.isArray(quest.requiresQuestCompleted) ? quest.requiresQuestCompleted : [quest.requiresQuestCompleted];
    if (!list.every(isDone)) return false;
  }
  if (quest.requiresAllQuests?.length && !quest.requiresAllQuests.every(isDone)) return false;
  if (quest.requiresQuestCodes?.length) {
    const codeToId = (code) => {
      const m = /^QST-(\d{3})$/.exec(String(code));
      return m ? `cook_zy_qst${m[1]}` : code;
    };
    if (!quest.requiresQuestCodes.every((code) => isDone(code) || isDone(codeToId(code)))) return false;
  }
  if (quest.requiresAnyOf?.length && !quest.requiresAnyOf.some(isDone)) return false;
  if (quest.blockedByFlags?.length && quest.blockedByFlags.some(f => flags?.includes(f))) return false;
  return true;
}

// 互斥关系：完成某个任务后，把同一 exclusiveGroup 里的其他任务标记为
// locked_by_exclusive（除非该任务已经完成/本身就不在同组）。虎胆三重门
// 三方线互斥的核心机制——见第七章7.2。
export function lockExclusiveSiblings(allProgress, quests, completedQuestId) {
  const completed = quests.find(q => q.id === completedQuestId);
  if (!completed?.exclusiveGroup) return allProgress;
  const next = { ...allProgress };
  for (const [qid, p] of Object.entries(allProgress)) {
    if (qid === completedQuestId || p?.status === "completed") continue;
    const q = quests.find(x => x.id === qid);
    if (q?.exclusiveGroup === completed.exclusiveGroup) {
      next[qid] = { ...p, status: "locked_by_exclusive" };
    }
  }
  return next;
}

// 隐藏全收集线的"绕过互斥锁"判定，单独写一个函数，不复用普通互斥逻辑。
// "学识"="悟性"、"福缘"="气运" 别名映射，总纲第八章8.2节第5条已拍板确定，
// 不新增属性维度（见 docs/_archive/曲措乡_总纲_v3.md 第七章7.2/第八章8.2）
export function canBypassExclusive(gameState) {
  const xueshi = gameState.char?.special?.悟性 ?? 0; // 学识 = 悟性（别名）
  const fuyuan = gameState.char?.special?.气运 ?? 0;  // 福缘 = 气运（别名）
  return xueshi >= 10 && fuyuan >= 10;
}

// 判断某个任务是否已完成——按类型分派到不同的判断逻辑。
// 这个函数只做"数值是否达标"的判断，不涉及UI/日志，调用方自己决定
// 判断结果之后要做什么（弹提示、发奖励等）。
// 推进任务进度：KILL/COLLECT类每次触发相关事件时调用一次
