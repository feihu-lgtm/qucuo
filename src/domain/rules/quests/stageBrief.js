// 任务栏「本阶段说明」的单一出口：目标、剧情、要点概括、要满足的条件（逐条可打勾）。
// 条件口径与复命闸（legworkGate.questAdvanceBlocker）、本地阶段门槛（localStages）一致：
// 锚定地点只看地点；无锚点有委托人要回委托人跟前；collect 取到手；deliver 东西在身、收件人在场。
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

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

function rewardSummary(onReach) {
  if (!onReach) return "";
  const parts = [];
  if (onReach.money) parts.push(`${onReach.money}两`);
  if (onReach.exp) parts.push(`经验${onReach.exp}`);
  if (onReach.pot) parts.push(`潜能${onReach.pot}`);
  for (const item of onReach.items || []) if (item?.name) parts.push(`「${item.name}」`);
  for (const [name, delta] of Object.entries(onReach.favorability || {})) parts.push(`${name}好感${delta > 0 ? "+" : ""}${delta}`);
  for (const [name, delta] of Object.entries(onReach.factionRep || {})) parts.push(`${name}声望${delta > 0 ? "+" : ""}${delta}`);
  return parts.join("、");
}

export function questStageConditions(quest, stage, state = {}) {
  if (!stage) return [];
  const conditions = [];
  const anchor = stage.requireLocation;
  const [atDistrict, atInner] = typeof stage.at === "string" ? stage.at.split("·") : [];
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
  // 由系统事件推进、没有结构化要件的段（跑马夺魁、四宅家产等）：如实写成「待达成」，不假装可判定。
  if (!conditions.length) {
    const choices = (stage.choices || []).map((choice) => choice.label).filter(Boolean);
    const label = choices.length ? `在任务面板选一条路：${choices.join(" / ")}` : (stage.playerHint || "照剧情把这件事办成");
    const done = normList(stage.completionFlag).some((flag) => (state.flags || []).includes(flag));
    conditions.push({ label, met: done, event: true });
  }
  return conditions;
}

export function questStageBrief(quest, stage, state = {}, stageIndex = 0) {
  if (!stage) return null;
  const conditions = questStageConditions(quest, stage, state);
  const goal = stage.playerHint || conditions.map((entry) => entry.label).join("，") || "按任务描述行事";
  const choices = (stage.choices || []).map((choice) => choice.label).filter(Boolean);
  const summary = [
    `第 ${stageIndex + 1}/${quest.stages?.length || 1} 段`,
    quest.giver ? `委托人：${quest.giver}` : "",
    choices.length ? `可选：${choices.join(" / ")}` : "",
    rewardSummary(stage.onReach) ? `本段酬劳：${rewardSummary(stage.onReach)}` : "",
  ].filter(Boolean);
  return { goal, story: stage.description || "", summary, conditions };
}
