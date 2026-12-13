// 任务栏「本阶段说明」的单一出口：目标、剧情、要点概括、要满足的条件（逐条可打勾）。
// 条件口径与复命闸（legworkGate.questAdvanceBlocker）、本地阶段门槛（localStages）一致：
// 锚定地点只看地点；无锚点有委托人要回委托人跟前；collect 取到手；deliver 东西在身、收件人在场。
import { potWord } from "../combat/martialScale.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { getCurrentStage, isQuestChoiceOpen } from "./questEngine.js";
import { resolveStageRewards } from "./questRewards.js";
import { SNOW_QUEST_ID, SNOW_SPIRITS, snowLeopardPresent, snowSpiritCount } from "./snowLeopardQuest.js";
import { choiceDisplayLabel, stripMechanicTags } from "./immersionText.js";

const normList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const itemInHand = (inv, wanted) => (inv || []).some((entry) => {
  const name = typeof entry === "string" ? entry : entry?.name;
  return !!name && (name === wanted || name.includes(wanted) || wanted.includes(name));
});

const npcHere = (state, name) => (state?.room?.npcs || []).some(
  (npc) => npc.name === name && !npc.imported && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, npc),
);

const placeLabel = (district, inner) => (inner ? `${district}·${inner}` : district);

const atPlace = (state, district, inner) => state?.room?.name === district && (!inner || state?.innerRoomName === inner);

// 照 resolveStageRewards 实际落账的口径（base + 分支 byFlag 合并）概括酬劳。
function rewardSummary(stage, flag) {
  const r = resolveStageRewards(stage, flag ? [flag] : []);
  if (!r) return "";
  const parts = [];
  if (r.money) parts.push(`${r.money}两`);
  if (r.exp) parts.push(`经验${r.exp}`);
  if (r.pot) parts.push(`${potWord()}${r.pot}`);
  for (const item of r.items || []) if (item?.name) parts.push(`「${item.name}」`);
  for (const [name, delta] of Object.entries(r.favorability || {})) parts.push(`${name}好感${delta > 0 ? "+" : ""}${delta}`);
  for (const [name, delta] of Object.entries(r.factionRep || {})) parts.push(`${name}声望${delta > 0 ? "+" : ""}${delta}`);
  return parts.join("、");
}

const choiceCtx = (state) => ({ questProgress: state.questProgress, flags: state.flags || [], varTree: state.varTree, inv: state.inv || [] });

import { scoreTier } from "../economy/cookArt.js";
import { dishesMeetCookReq, cookReqMinScore } from "./questCookGate.js";

const cookTierLabel = (minScore) => scoreTier(minScore)?.label || "上品";

function choiceNeeds(choice) {
  const needs = [];
  for (const name of choice.requiresItems || []) needs.push(`带着「${name}」`);
  for (const [npc, min] of Object.entries(choice.requiresFavor || {})) needs.push(`${npc}好感≥${min}`);
  for (const [faction, min] of Object.entries(choice.requiresFactionRep || {})) needs.push(`${faction}声望≥${min}`);
  return needs.length ? needs.join("、") : "另有前提";
}

export function questStageConditions(quest, stage, state = {}) {
  if (!stage) return [];
  const conditions = [];
  const anchor = stage.requireLocation;
  const [atDistrict, atInner] = typeof stage.at === "string" ? stage.at.split("·") : [];
  if (quest.id === SNOW_QUEST_ID) return snowConditions(stage, state);
  if (anchor?.district) {
    conditions.push({ label: `身在${placeLabel(anchor.district, anchor.inner)}`, met: atPlace(state, anchor.district, anchor.inner) });
  }
  for (const entry of normList(stage.collect)) {
    if (!entry?.item) continue;
    conditions.push({ label: `取得「${entry.item}」${entry.at ? `——在${entry.at}` : ""}`, met: itemInHand(state.inv, entry.item), hint: entry.hint });
  }
  for (const name of stage.requiresItems || []) {
    conditions.push({ label: `身上带着「${name}」`, met: itemInHand(state.inv, name) });
  }
  const cookReq = stage.requiresCook;
  if (cookReq) {
    const progress = state.questProgress?.[quest.id];
    const hit = dishesMeetCookReq(state.varTree?.世界?.灶艺?.dishes, cookReq, progress?.cookMark ?? 0);
    const place = cookReq.inner ? `${cookReq.district}·${cookReq.inner}` : cookReq.district;
    const min = cookReqMinScore(cookReq);
    conditions.push({
      label: min != null ? `在${place}做出「${cookTierLabel(min)}」以上的菜` : `在${place}亲手做一道菜`,
      met: hit,
    });
  }
  const spend = stage.requiresShopSpendOrItem;
  if (spend) {
    conditions.push({
      label: `在铺子里花满${spend.amount}两，或持有对应凭证`,
      met: (state.char?.shopSpend?.[spend.shopKey] || 0) >= spend.amount || (state.inv || []).some((item) => item?.id === spend.itemId),
    });
  }
  if (stage.deliver) {
    const to = stage.deliver.to;
    const alt = (stage.choices || []).map((choice) => choice.deliverTo).filter((name) => name && name !== to);
    const recipients = [to, ...new Set(alt)];
    conditions.push({ label: `「${stage.deliver.item}」带在身上`, met: itemInHand(state.inv, stage.deliver.item) });
    conditions.push({ label: `亲手交给${recipients.join("或")}（人要在跟前）`, met: recipients.some((name) => npcHere(state, name)) });
  } else if (!anchor?.district && stage.giver !== null && quest.giver) {
    conditions.push({ label: `回${quest.giver}跟前复命`, met: npcHere(state, quest.giver) });
  } else if (!anchor?.district && atDistrict) {
    conditions.push({ label: `身在${placeLabel(atDistrict, atInner)}`, met: atPlace(state, atDistrict, atInner) });
  }
  if (quest.localOnly && anchor?.district && stage.giver !== null && quest.giver && !stage.deliver) {
    conditions.push({ label: `${quest.giver}在跟前`, met: npcHere(state, quest.giver) });
  }
  const choices = (stage.choices || []).filter((choice) => choice.label);
  if (choices.length) {
    const ctx = choiceCtx(state);
    const locked = choices.filter((choice) => !isQuestChoiceOpen(choice, ctx));
    conditions.push({
      label: `至少一条路走得通：${choices.map((choice) => choice.label).join(" / ")}`,
      met: locked.length < choices.length,
      hint: locked.length ? `暂不能选：${locked.map((choice) => `${choice.label}（需${choiceNeeds(choice)}）`).join("；")}` : undefined,
      event: true,
    });
  }
  // 由系统事件推进、没有结构化要件的段（跑马夺魁、四宅家产等）：如实写成「待达成」，不假装可判定。
  if (!conditions.length) {
    const label = stage.playerHint || "照剧情把这件事办成";
    const done = normList(stage.completionFlag).some((flag) => (state.flags || []).includes(flag));
    conditions.push({ label, met: done, event: true });
  }
  return conditions;
}

// 雪豹由系统按「七灵占五」与雪豹在场裁决（features/quest/snowLeopard.js），不看委托人或地点。
function snowConditions(stage, state) {
  const flags = state.flags || [];
  if (stage.id === "s1") {
    const missing = SNOW_SPIRITS.filter(({ flag }) => !flags.includes(flag)).map(({ label }) => label);
    const have = snowSpiritCount(flags);
    return [{ label: `七样灵性占得五样（${have}/5）`, met: have >= 5, hint: missing.length ? `还没有：${missing.join("、")}` : undefined }];
  }
  return [{ label: "雪豹在跟前，伸手相邀", met: snowLeopardPresent(state) }];
}

function stageRequiredPlace(stage) {
  const rl = stage?.requireLocation;
  if (rl?.district) return placeLabel(rl.district, rl.inner);
  if (typeof stage?.at === "string" && stage.at.trim()) return stage.at.trim();
  return "";
}

function withExplicitPlace(stage, text) {
  const place = stageRequiredPlace(stage);
  if (!place || !text) return text;
  const rl = stage?.requireLocation;
  const inner = rl?.inner || (place.includes("·") ? place.split("·")[1] : "");
  const district = rl?.district || place.split("·")[0];
  if (text.includes(place) || (inner && text.includes(inner)) || (!inner && district && text.includes(district))) {
    return text;
  }
  return `前往${place}：${text}`;
}

// 任务推进后紧跟的「下一步」系统指引：直接告诉玩家接下来去哪、做什么、有哪些可选分支，
// 不让玩家面对孤零零一句「❖ 任务推进」一头雾水。
export function nextStageHintLine(quest, progress) {
  if (!quest || !progress) return null;
  if (progress.status === "failed") {
    return { t: "sys", text: `  ✕ 「${quest.title}」支线已关闭。` };
  }
  if (progress.status === "completed") {
    // followUp：同伴当面开口的下一章就在跟前（不写信），收尾这一行顺带点一句
    return { t: "sys", text: `  ✦ 「${quest.title}」已完结。${quest.followUp ? quest.followUp : ""}` };
  }
  if (progress.status !== "active") return null;
  const nextStage = getCurrentStage(quest, progress);
  if (!nextStage) return null;
  // 有抉择的段：只出一行「↳ 下一步，在某地抉择：「a」、「b」、「c」」，不再把 playerHint 与「（可选：…）」拼成两遍选项；
  // 选项标签去掉「（关闭支线）」「（2v2 …）」这类出戏的系统括号（immersionText.js）；标签本身可能带逗号，用「」逐个括起免得糊成一串
  const choiceLabels = (nextStage.choices || []).map(choiceDisplayLabel).filter(Boolean);
  if (choiceLabels.length) {
    const place = stageRequiredPlace(nextStage);
    return { t: "sys", text: `  ↳ 下一步${place ? `，在${place}` : ""}抉择：${choiceLabels.map((l) => `「${l}」`).join("、")}` };
  }
  const rawHint = nextStage.playerHint
    || questStageConditions(quest, nextStage, {}).map((entry) => entry.label).join("，")
    || "按任务描述行事";
  return { t: "sys", text: `  ↳ 下一步：${stripMechanicTags(withExplicitPlace(nextStage, rawHint))}` };
}

export function questStageBrief(quest, stage, state = {}, stageIndex = 0) {
  if (!stage) return null;
  const conditions = questStageConditions(quest, stage, state);
  const rawGoal = stage.playerHint || conditions.map((entry) => entry.label).join("，") || "按任务描述行事";
  const goal = stripMechanicTags(withExplicitPlace(stage, rawGoal));
  const choices = (stage.choices || []).filter((choice) => choice.label);
  const ctx = choiceCtx(state);
  const branchReward = !!stage.onReach?.byFlag && choices.length > 0;
  const summary = [
    `第 ${stageIndex + 1}/${quest.stages?.length || 1} 段`,
    quest.giver ? `委托人：${quest.giver}` : "",
    ...choices.map((choice) => {
      const reward = branchReward ? rewardSummary(stage, choice.flag) : "";
      const lock = isQuestChoiceOpen(choice, ctx) ? "" : `（需${choiceNeeds(choice)}）`;
      return `可选「${choiceDisplayLabel(choice)}」${lock}${reward ? `：酬劳${reward}` : ""}`;
    }),
    !branchReward && rewardSummary(stage) ? `本段酬劳：${rewardSummary(stage)}` : "",
  ].filter(Boolean);
  return { goal, story: stage.description || "", summary, conditions };
}
