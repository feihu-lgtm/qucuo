import { hitDishForCookReq } from "./questCookGate.js";
import { alreadySatisfiedCollectStages, pendingGroundItems } from "./collect.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { CORE_COMPANION_QUESTS } from "../../data/quests/coreCompanionQuests.js";
import { companionActFlag, completeCompanionQuest } from "./coreCompanionQuests.js";
import { ESCORT_QUESTS } from "../../data/quests/escortQuests.js";
import {
  advanceQuestStages,
  canBypassExclusive,
  createQuestProgress,
  getCurrentStage,
  isQuestGateOpen,
  lockExclusiveSiblings,
} from "./questEngine.js";
import { FINALE_ENDINGS, resolveEnding } from "./endingResolver.js";
import { STANCE_LABEL, finaleStanceFlag, resolveFinaleStances } from "./finaleStances.js";
import { getKeyItemState, initKeyItemTracking, transferKeyItem } from "./itemTracking.js";
import { mergeRewardParts, resolveStageRewards, stageRewardPatches } from "./questRewards.js";
import { commitPatches } from "../state/applyPatches.js";
import { makeTusiRobe, ownedSafeHouseKeys } from "../map/safeHouse.js";
import { questPlaceDistrict } from "./questPlace.js";

const applyUpdate = (previous, update) => (
  typeof update === "function" ? update(previous) : update
);
const currentTime = (ctx) => ctx.getNow?.() ?? Date.now();

function createUpdateCollector(state) {
  const keys = ["char", "flags", "inv", "questProgress", "varTree"];
  const initial = {
    char: state.char || {},
    flags: state.flags || [],
    inv: state.inv || [],
    questProgress: state.questProgress || {},
    varTree: state.varTree || {},
  };
  const current = { ...initial };
  const updates = Object.fromEntries(keys.map((key) => [key, []]));
  const add = (key, update) => {
    updates[key].push(update);
    current[key] = applyUpdate(current[key], update);
  };
  const setters = {
    setChar: (update) => add("char", update),
    setFlags: (update) => add("flags", update),
    setInv: (update) => add("inv", update),
    setQuestProgress: (update) => add("questProgress", update),
    setVarTree: (update) => add("varTree", update),
  };
  const changes = () => Object.fromEntries(keys
    .filter((key) => updates[key].length)
    .map((key) => [key, (previous) => updates[key].reduce(
      (value, update) => applyUpdate(value, update),
      previous ?? initial[key],
    )]));
  return { add, current, setters, changes };
}

function forceAdvanceCollectQuest(state, quest, targetFlag, now) {
  const flags = state.flags || [];
  const nextFlags = flags.includes(targetFlag) ? flags : [...flags, targetFlag];
  let progress = state.questProgress?.[quest.id] || createQuestProgress(quest.id, now);
  const gameState = { flags: nextFlags, char: state.char || {}, varTree: state.varTree };
  const pendingRewards = [];
  while (progress.status === "active") {
    const result = advanceQuestStages(quest, progress, gameState, now);
    if (!result.advanced) break;
    progress = result.progress;
    if (result.completedStage) {
      const rewards = resolveStageRewards(result.completedStage, result.hitFlags);
      if (rewards) pendingRewards.push(rewards);
    }
    if (result.justCompleted) break;
  }

  let nextProgress = { ...(state.questProgress || {}), [quest.id]: progress };
  if (progress.status === "completed") {
    nextProgress = lockExclusiveSiblings(nextProgress, QUCUO_QUESTS, quest.id);
  }
  const updates = createUpdateCollector(state);
  updates.add("flags", (previous) => previous.includes(targetFlag) ? previous : [...previous, targetFlag]);
  updates.add("questProgress", (previous) => ({ ...previous, ...Object.fromEntries(
    Object.entries(nextProgress).filter(([id, value]) => state.questProgress?.[id] !== value),
  ) }));
  for (const rewards of pendingRewards) commitPatches(updates.setters, stageRewardPatches(rewards, now));
  return updates.changes();
}

export const alreadySatisfiedCollectRule = {
  id: "quest.already-satisfied-collect",
  deps: (state) => [state.questProgress, state.inv],
  run(state, ctx = {}) {
    const now = currentTime(ctx);
    const [done] = alreadySatisfiedCollectStages({
      questProgress: state.questProgress || {},
      quests: QUCUO_QUESTS,
      getCurrentStage,
      inv: state.inv || [],
    });
    if (!done) return null;
    return {
      changes: forceAdvanceCollectQuest(state, done.quest, done.flag, now),
      logs: [{ t: "affection", text: `  ✓ 采集所需之物早已在身，「${done.quest.title}」自动推进。` }],
    };
  },
};

export const escortArrivalRule = {
  id: "quest.escort-arrival",
  deps: (state) => [state.room?.name],
  run(state) {
    if (!state.room?.name) return null;
    const activeEscort = ESCORT_QUESTS.find((quest) => (
      state.questProgress?.[quest.id]?.active
      && questPlaceDistrict(quest.targetLocation) === state.room.name
      && !(state.flags || []).includes(`quest_done_${quest.id}`)
    ));
    if (!activeEscort) return null;
    return {
      logs: [{
        t: "sys",
        text: `  ※ 护镖任务「${activeEscort.title}」目的地到了，在此处找到 ${activeEscort.targetNpc} 交货即可完成。`,
      }],
    };
  },
};

export const questFlagRule = {
  id: "quest.flag-triggers",
  deps: (state) => [state.flags],
  run(state, { getNow } = {}) {
    const now = getNow?.() ?? Date.now();
    const flags = state.flags || [];
    const questProgress = state.questProgress || {};
    const gameState = { flags, char: state.char || {}, time: state.time, varTree: state.varTree };
    const stageQuests = QUCUO_QUESTS.filter((quest) => quest.stages?.length && !quest.localOnly);
    let next = { ...questProgress };
    let changed = false;
    const justCompletedIds = [];
    const pendingRewards = [];
    const logs = [];
    // 各任务本轮翻过的 deliver 阶段实际交付了的物品，循环后统一扣一件。
    const consumedDeliveries = [];

    for (const quest of stageQuests) {
      if (!isQuestGateOpen(quest, next, flags, state.varTree || {}, state.time, state.char)) continue;
      if (quest.id === "hidden_all_collect_line" && !canBypassExclusive(gameState)) continue;

      let progress = next[quest.id];
      if (!progress) {
        const firstFlag = quest.stages[0].completionFlag;
        const firstFlagHit = Array.isArray(firstFlag)
          ? firstFlag.some((flag) => flags.includes(flag))
          : flags.includes(firstFlag);
        if (!firstFlagHit) continue;
        progress = createQuestProgress(quest.id, now);
        changed = true;
      }
      if (progress.status !== "active") continue;

      let advancedAny = false;
      // 采集的实物闸：光靠 flag 翻不过 collect 阶段——东西得真在包里。
      // deliver 不设实物闸：叙事交付本来就是 AI 判定的 items_rm（commitProposalWrites
      // 先落盘），跑到这里再看背包只剩「旗有物无」，挡了会把真交付也误吞；
      // 交付件还在包里时翻页顺手扣掉（deliver.keep 标记的剧情还回不扣）。
      const invForGate = [...(state.inv || [])];
      const invIdx = (wanted) => invForGate.findIndex((entry) => {
        const n = typeof entry === "string" ? entry : entry?.name;
        return !!n && (n === wanted || n.includes(wanted) || wanted.includes(n));
      });
      while (progress.status === "active") {
        const curStage = getCurrentStage(quest, progress);
        const delivery = curStage?.deliver;
        const collectReqs = curStage?.collect ? (Array.isArray(curStage.collect) ? curStage.collect : [curStage.collect]) : [];
        if (collectReqs.some((c) => c?.item && invIdx(c.item) === -1)) break;
        const result = advanceQuestStages(quest, progress, gameState, now);
        if (!result.advanced) break;
        if (delivery && !delivery.keep) {
          const idx = invIdx(delivery.item);
          if (idx !== -1) {
            invForGate.splice(idx, 1);
            consumedDeliveries.push(delivery.item);
          }
        }
        // requiresCook 段过闸落事实（与 forceAdvanceQuest 同一口径）：对话翻牌推进
        // 同样把命中菜 seq/score 快照进 cookHits——不然 ❢ 面板之外的路径过完三段，
        // 余味簪星读不到事实、永不落账（Review 0002）。
        if (curStage?.requiresCook) {
          const hit = hitDishForCookReq(state.varTree?.世界?.灶艺?.dishes, curStage.requiresCook, progress.cookMark ?? 0);
          if (hit) {
            result.progress = { ...result.progress, cookHits: { ...(result.progress.cookHits || {}), [curStage.id]: hit } };
          }
        }
        progress = result.progress;
        advancedAny = true;
        if (result.completedStage) {
          const rewards = resolveStageRewards(result.completedStage, result.hitFlags);
          if (rewards) {
            // 买断净额 reconcile（裁决1）：本回合事实已付的叙述付款全额退回，
            // onReach 的 money:-price 成为唯一净扣——总净额恒 -price，与 AI 写没写无关。
            const hitChoice = (result.completedStage.choices || []).find((c) => result.hitFlags.includes(c.flag) && c.requiresMoney != null);
            const factPay = state.char?._factPay;
            const sameRound = factPay && state.time != null && Math.abs((factPay.turn ?? -99) - state.time) <= 1;
            // 只退付给买断对象的叙述付款（payTo ?? deliverTo）；付给别人与未归因的一律不退。
            const buyTarget = hitChoice?.payTo ?? hitChoice?.deliverTo;
            const paidOut = (sameRound && buyTarget) ? (factPay.byPayee?.[buyTarget] || 0) : 0;
            if (hitChoice && paidOut > 0) rewards.money = (rewards.money || 0) + paidOut;
            pendingRewards.push(rewards);
          }
        }
        if (result.justCompleted) {
          justCompletedIds.push(quest.id);
          break;
        }
      }
      if (!advancedAny) {
        // 回合初余额不足的买断旗：不推进，且本回合事实里叙述的付款退回（净扣 0）。
        // marker 旗防每回合重复退款；玩家日后攒够钱再写旗仍可买断。
        const curStage = progress.status === "active" ? getCurrentStage(quest, progress) : null;
        const factPay = state.char?._factPay;
        const sameRound = factPay && state.time != null && Math.abs((factPay.turn ?? -99) - state.time) <= 1;
        if (curStage && sameRound) {
          const blockedChoice = (curStage.choices || []).find((c) => c.requiresMoney != null
            && flags.includes(c.flag)
            // 可用额口径（裁决D）：当前余额 + 付给买断对象的叙述付款，与 advanceQuestStages 闸同源
            && ((state.char?.money ?? 0) + (factPay?.byPayee?.[c.payTo ?? c.deliverTo] || 0)) < c.requiresMoney
            && !flags.includes(`buyout_refund_${c.flag}`)
            // 只退付给买断对象的；未归因与他人付款不退（无对象可退则不补）
            && (factPay.byPayee?.[c.payTo ?? c.deliverTo] || 0) > 0);
          const paidOut = blockedChoice ? (factPay.byPayee?.[blockedChoice.payTo ?? blockedChoice.deliverTo] || 0) : 0;
          if (blockedChoice) {
            pendingRewards.push(mergeRewardParts({ money: paidOut, flags: [`buyout_refund_${blockedChoice.flag}`] }));
            changed = true;
            logs.push({ t: "sys", text: `  银两不足，「${quest.title}」这一走法没有成交，银子原数退回。` });
          }
        }
      }
      if (advancedAny) {
        next[quest.id] = progress;
        changed = true;
      }
    }

    for (const questId of justCompletedIds) {
      next = lockExclusiveSiblings(next, QUCUO_QUESTS, questId);
      changed = true;
      const quest = stageQuests.find((entry) => entry.id === questId);
      logs.push({ t: "sys", text: `  ※ 任务「${quest.title}」已完成。${quest.rewardText || ""}` });
    }

    const companionFlagsToAdd = new Set();
    const companionFlagsToRemove = new Set();
    for (const cQuest of CORE_COMPANION_QUESTS) {
      const prog = next[cQuest.id];
      if (!prog || prog.status !== "active") continue;
      const acts = Array.isArray(cQuest.acts) ? cQuest.acts : [];
      if (!acts.length) continue;
      let idx = Math.max(0, prog.currentStageIndex ?? 0);
      let cChanged = false;
      while (idx < acts.length - 1 && flags.includes(companionActFlag(cQuest.id, idx))) {
        idx += 1;
        cChanged = true;
      }
      // 同一回合两个结局都被签下来：玩家到底选了哪条说不准，两条都不记，留着下回合再定（Devin Review，PR 997）
      const hasA = flags.includes(cQuest.outcomes.A.flag);
      const hasB = flags.includes(cQuest.outcomes.B.flag);
      if (idx >= acts.length - 1 && hasA && hasB) {
        companionFlagsToRemove.add(cQuest.outcomes.A.flag);
        companionFlagsToRemove.add(cQuest.outcomes.B.flag);
      }
      const hitChoice = idx >= acts.length - 1 && !(hasA && hasB)
        ? (hasA ? "A" : hasB ? "B" : null)
        : null;
      if (hitChoice) {
        const flagsMap = Object.fromEntries(flags.map((f) => [f, true]));
        const settled = completeCompanionQuest(cQuest.id, hitChoice, {
          flags: flagsMap,
          hubs: state.varTree?.世界?.局势,
        });
        for (const [k, v] of Object.entries(settled.flags || {})) {
          if (v && !flags.includes(k)) companionFlagsToAdd.add(k);
        }
        for (const k of Object.keys(flagsMap)) {
          if (!settled.flags?.[k]) companionFlagsToRemove.add(k);
        }
        next[cQuest.id] = {
          ...prog,
          currentStageIndex: acts.length,
          status: "completed",
          outcome: hitChoice,
          completedAt: now,
        };
        changed = true;
        logs.push({ t: "sys", text: `  ※ 同伴支线「${cQuest.title}」已完成（${cQuest.outcomes[hitChoice].label}）。` });
      } else if (cChanged) {
        next[cQuest.id] = { ...prog, currentStageIndex: idx };
        changed = true;
        logs.push({ t: "quest", text: `  ❖ 同伴支线「${cQuest.title}」推进至：${acts[idx]}` });
      }
    }

    const updates = createUpdateCollector(state);
    if (changed) updates.add("questProgress", next);
    if (companionFlagsToAdd.size || companionFlagsToRemove.size) {
      updates.add("flags", (previous) => {
        const kept = (previous || []).filter((f) => !companionFlagsToRemove.has(f));
        const set = new Set(kept);
        for (const f of companionFlagsToAdd) set.add(f);
        return [...set];
      });
    }
    if (consumedDeliveries.length) {
      updates.add("inv", (previous) => {
        let inv = previous || [];
        for (const wanted of consumedDeliveries) {
          const idx = inv.findIndex((entry) => {
            const n = typeof entry === "string" ? entry : entry?.name;
            return !!n && (n === wanted || n.includes(wanted) || wanted.includes(n));
          });
          if (idx !== -1) inv = [...inv.slice(0, idx), ...inv.slice(idx + 1)];
        }
        return inv;
      });
    }
    for (const rewards of pendingRewards) commitPatches(updates.setters, stageRewardPatches(rewards, now));

    if (justCompletedIds.length) {
      updates.add("varTree", (previous) => {
        let nextTree = initKeyItemTracking(previous);
        if (justCompletedIds.includes("zhaxi_line")) {
          nextTree = transferKeyItem(nextTree, "虎胆", "土司府", "抵税所得，库房封存", state.time, "扎西献虎胆抵税，管家「明年照收」");
        }
        return nextTree;
      });
    } else if (flags.includes("quest_zhaxi_s3") && getKeyItemState(updates.current.varTree, "虎胆")?.holder !== "扎西") {
      updates.add("varTree", (previous) => transferKeyItem(
        initKeyItemTracking(previous),
        "虎胆",
        "扎西",
        "已猎得，尚未献出",
        state.time,
        "扎西在熊山猎得虎胆",
      ));
    } else if (flags.includes("quest_allin_s2") && getKeyItemState(updates.current.varTree, "虎胆")?.holder !== "玩家") {
      updates.add("varTree", (previous) => transferKeyItem(
        initKeyItemTracking(previous),
        "虎胆",
        "玩家",
        "夜闯土司府偷回",
        state.time,
        "玩家夜闯土司府偷回虎胆",
      ));
    }

    const ending = resolveEnding(gameState);
    if (ending && !flags.includes(`story_ending_${ending}`)) {
      updates.add("flags", (previous) => [...new Set([...previous, `story_ending_${ending}`])]);
      logs.push({ t: "sys", text: `  ※ 「虎胆三重门」结局已判定：${ending}` });
    }

    const finaleDecided = FINALE_ENDINGS.some((e) => flags.includes(`story_ending_${e.id}`));
    const finaleEnding = finaleDecided ? null : resolveEnding(gameState, FINALE_ENDINGS);
    if (finaleEnding) {
      const stances = resolveFinaleStances(flags);
      const added = [`story_ending_${finaleEnding}`, ...stances.map(finaleStanceFlag)];
      updates.add("flags", (previous) => [...new Set([...previous, ...added])]);
      logs.push({ t: "sys", text: `  ※ 「斗地主」终局结局已判定：${finaleEnding}` });
      for (const s of stances) {
        logs.push({ t: "sys", text: `  · ${s.faction}：${STANCE_LABEL[s.stance]}${s.handled ? "" : `（未处理，${s.note}）`}` });
      }
    }

    const changes = updates.changes();
    if (!Object.keys(changes).length && !logs.length) return null;
    return { changes, logs };
  },
};

export const estateStartRule = {
  id: "quest.estate-start",
  deps: (state) => [state.innerRoomName],
  run(state) {
    if (state.innerRoomName !== "溪边小屋") return null;
    return {
      changes: {
        flags: (previous) => previous.includes("tutorial_estate_started")
          ? previous
          : [...previous, "tutorial_estate_started"],
      },
    };
  },
};

// 静默结算（不回显成玩家指令）：只让说书人用第二人称写出心头浮起的这桩营生，不提任何界面字眼。
const ESTATE_ANNOUNCEMENT = "你摩挲着溪边小屋钥匙柄上那截褪色的红绳，忽然想到曲措乡境内还有四栋落了锁的房子，四把钥匙散在四条路上，门后藏着宝藏与秘密。请用第二人称「你」写一两句白话古文，写这桩营生在你心头浮起；不要提任务、面板、按钮这类字眼，不要称「客官」，不要替玩家做决定。";
const ESTATE_COMPLETION = "玩家集齐了曲措乡四栋房子的钥匙——溪边小屋、山间别墅、弟子别院、蜀王庄，四份家产尽握在手。正当此时，有人捧来一套土司礼服相赠。请写两三句白话古文：四宅齐备、在曲措乡站稳脚跟的滋味，以及换上土司礼服那一刻的体面与感慨。";

export const estateAnnouncementRule = {
  id: "quest.estate-announcement",
  deps: (state) => [state.flags],
  run(state, ctx = {}) {
    const now = currentTime(ctx);
    const flags = state.flags || [];
    if (!flags.includes("tutorial_estate_started") || flags.includes("tutorial_estate_announced")) return null;
    const count = ownedSafeHouseKeys(state.inv).length;
    return {
      changes: {
        flags: (previous) => previous.includes("tutorial_estate_announced")
          ? previous
          : [...previous, "tutorial_estate_announced"],
        questProgress: (previous) => previous.tutorial_four_estates ? previous : {
          ...previous,
          tutorial_four_estates: {
            ...createQuestProgress("tutorial_four_estates", now),
            currentStageIndex: Math.max(0, count - 1),
            progress: count,
          },
        },
      },
      settle: ESTATE_ANNOUNCEMENT,
      settleOptions: { silentCmd: true },
    };
  },
};

export const estateProgressRule = {
  id: "quest.estate-progress",
  deps: (state) => [state.inv, state.questProgress, state.flags],
  run(state, ctx = {}) {
    const now = currentTime(ctx);
    const progress = state.questProgress?.tutorial_four_estates;
    if (!progress || progress.status !== "active") return null;
    const count = ownedSafeHouseKeys(state.inv).length;
    if (count >= 4) {
      if ((state.flags || []).includes("tutorial_estate_rewarded")) return null;
      return {
        changes: {
          flags: (previous) => previous.includes("tutorial_estate_rewarded")
            ? previous
            : [...previous, "tutorial_estate_rewarded"],
          questProgress: (previous) => ({
            ...previous,
            tutorial_four_estates: {
              ...previous.tutorial_four_estates,
              status: "completed",
              currentStageIndex: 4,
              progress: 4,
              completedAt: now,
            },
          }),
          inv: (previous) => [...previous, makeTusiRobe()],
        },
        logs: [{ t: "sys", text: "  ※ 任务「四宅家产」已完成。有人捧来一套土司礼服，放进了你的行囊。" }],
        settle: ESTATE_COMPLETION,
      };
    }
    const index = Math.max(0, count - 1);
    if ((progress.currentStageIndex ?? 0) === index) return null;
    return {
      changes: {
        questProgress: (previous) => ({
          ...previous,
          tutorial_four_estates: {
            ...previous.tutorial_four_estates,
            currentStageIndex: index,
            progress: count,
          },
        }),
      },
    };
  },
};

export const collectGroundItemsRule = {
  id: "quest.collect-ground-items",
  // 门槛键必须进依赖——声望/旗子/变量在据点内变动（切磋涨声望等）也会
  // 让任务从不满足变满足，采集物注入须随之重算（Review 实证）。
  deps: (state) => [state.room?.name, state.room?.innerRoomName, state.questProgress, state.inv, state.flags, state.varTree],
  run(state) {
    const roomName = state.room?.name;
    if (!roomName) return null;
    const pending = pendingGroundItems(roomName, {
      questProgress: state.questProgress || {},
      quests: QUCUO_QUESTS,
      getCurrentStage,
      inv: state.inv || [],
      roomItems: state.room.items || [],
      flags: state.flags || [],
      varTree: state.varTree,
    });
    if (!pending.length) return null;

    return {
      changes: {
        room: (previous) => {
          const items = previous.items || [];
          const have = new Set(items.map((item) => (typeof item === "string" ? item : item.name)));
          const toAdd = pending.filter((item) => !have.has(item.name));
          return toAdd.length ? { ...previous, items: [...items, ...toAdd] } : previous;
        },
      },
    };
  },
};
