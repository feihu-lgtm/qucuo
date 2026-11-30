// 复命闸统一出口（审查实证：分支路无闸点一下就过、❢ 路闸不过也写「任务推进」）。
// 面板 ❢ 与分支按钮共用同一道闸——闸不过：不写推进日志、不 act、不发奖。
// 口径与 features/quest/logic.js forceAdvanceQuest 内部拒收条件一一对应：
//   collect 物未齐 / deliver 物不在包 / deliver 收件人不在当前内层房间 / flag 不属于本阶段。
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

const normList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const itemInHand = (inv, wanted) => (inv || []).some((entry) => {
  const n = typeof entry === "string" ? entry : entry?.name;
  return !!n && (n === wanted || n.includes(wanted) || wanted.includes(n));
});

const recipientHere = (state, name) => (state?.room?.npcs || []).some(
  (n) => n.name === name && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, n),
);

// 返回 null=放行；{ text }=拦截理由（直接当系统提示写给玩家）。
export function questAdvanceBlocker(state, quest, stage, targetFlag) {
  if (!stage) return null;
  const flags = normList(stage.completionFlag);
  if (targetFlag && flags.length && !flags.includes(targetFlag)) {
    return { text: `  「${quest.title}」这一步还不该这样走。` };
  }
  for (const c of normList(stage.collect)) {
    if (c?.item && !itemInHand(state?.inv, c.item)) {
      return { text: `  「${quest.title}」还差「${c.item}」没到手${c.at ? `——去${c.at}取` : ""}。` };
    }
  }
  const delivery = stage.deliver;
  if (delivery) {
    // 分支可点名自己的收件人（choices[].deliverTo，如毒经交唐老太或玉真子）：
    // 交付对象随玩家选的分支走，不要求另一派的收件人也在场。
    const chosen = targetFlag ? stage.choices?.find((entry) => entry.flag === targetFlag) : null;
    const to = chosen?.deliverTo || delivery.to;
    if (!itemInHand(state?.inv, delivery.item)) {
      return { text: `  「${quest.title}」要把「${delivery.item}」亲手交给${to}——先去把东西备齐。` };
    }
    if (!recipientHere(state, to)) {
      return { text: `  「${quest.title}」要把「${delivery.item}」亲手交给${to}——得到他跟前再送。` };
    }
  }
  return null;
}

// 任务要件在库判定（零价刷银/softlock 根治的统一出口，Review 三轮实证收敛）：
// 任何 active 任务当前及以后阶段还需要它（collect 要件/deliver 交付/consumeItems 消耗/
// requiresItems 要件/choices 同级）——卖出路拒售。任务过了那一步就不再需要，
// 留存物自然恢复可卖——不贬值、不刷银、不 softlock，三位一体。
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";

const stageNeedsProp = (stage, itemName) => !!stage && (
  stage.deliver?.item === itemName
  || stage.requiresItems?.includes(itemName)
  || stage.onReach?.consumeItems?.includes(itemName)
  || (Array.isArray(stage.collect) ? stage.collect : stage.collect ? [stage.collect] : []).some((c) => c?.item === itemName)
  || stage.choices?.some((choice) => choice.deliver?.item === itemName || choice.requiresItems?.includes(itemName))
);

const collectNeedsProp = (stage, itemName) => !!stage
  && (Array.isArray(stage.collect) ? stage.collect : stage.collect ? [stage.collect] : []).some((c) => c?.item === itemName);

export function questPropNeededByProgress(questProgress, itemName, quests = QUCUO_QUESTS) {
  for (const quest of quests) {
    if (!quest.stages?.length) continue;
    const progress = questProgress?.[quest.id];
    if (progress?.status === "active") {
      const index = progress.currentStageIndex ?? progress.stageIndex ?? 0;
      if (quest.stages.slice(index).some((stage) => stageNeedsProp(stage, itemName))) return quest;
      continue;
    }
    // 未接任务（无 progress）的 collect 采集要件同样拒售——采买香料实证：
    // 未接先采的 parcel 若能卖，卖掉地上规则再刷一件，循环套现无限银。
    // 只闸 collect 类不闸 requiresItems/deliver：循环套现只存在于「随地再刷」的采集物，
    // 证物多为正常货品，误伤面太大；localOnly 无 progress 概念，采集物本就不提前刷，排除。
    if (!progress && !quest.localOnly && quest.stages.some((stage) => collectNeedsProp(stage, itemName))) return quest;
  }
  return null;
}
