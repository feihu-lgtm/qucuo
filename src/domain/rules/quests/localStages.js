import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { stageServeGateMet } from "./questServeGate.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { getCurrentStage, isQuestGateOpen } from "./questEngine.js";
import { dishesMeetCookReq } from "./questCookGate.js";

const list = (value) => Array.isArray(value) ? value : value ? [value] : [];
const localQuests = QUCUO_QUESTS.filter((quest) => quest.localOnly);
const systemFlags = new Set(localQuests.flatMap((quest) => quest.stages.flatMap((stage) => [
  ...list(stage.completionFlag),
  ...list(stage.onReach?.flags),
  ...Object.values(stage.onReach?.byFlag || {}).flatMap((reward) => list(reward.flags)),
])));

export function isLocalQuestFlag(flag) {
  return systemFlags.has(flag);
}

export function getLocalQuestStage(quest, state) {
  if (!quest.localOnly || !isQuestGateOpen(quest, state.questProgress, state.flags, state.varTree, state.time, state.char)) return null;
  const progress = state.questProgress?.[quest.id];
  if (progress && progress.status !== "active") return null;
  const stage = progress ? getCurrentStage(quest, progress) : quest.stages[0];
  if (!stage) return null;
  const { room, innerRoomName } = state;
  const { district, inner } = stage.requireLocation || {};
  if ((district && room?.name !== district) || (inner && innerRoomName !== inner)) return null;
  if (stage.giver !== null && quest.giver && !room?.npcs?.some((npc) =>
    npc.name === quest.giver && !npc.imported
    && (!quest.giverId || npc.id === quest.giverId || npc.id === `pool_${quest.giverId}`)
    && isNpcVisibleInInnerRoom(room.name, innerRoomName, npc))) return null;
  // 段级好感门槛：读现有好感（角色.<人物>.好感度，缺省 10，与分支 requiresFavor 同口径）——
  // 不到档整段不现身，❢/送礼/分支/快捷输入任何入口都推不动。
  if (Object.entries(stage.requiresFavor || {}).some(([npc, min]) => Number(state.varTree?.角色?.[npc]?.好感度 ?? 10) < min)) return null;
  if (stage.requiresItems?.some((name) => !state.inv?.some((item) => item?.name === name))) return null;
  const requirement = stage.requiresShopSpendOrItem;
  if (requirement && !(state.char?.shopSpend?.[requirement.shopKey] >= requirement.amount)
    && !state.inv?.some((item) => item?.id === requirement.itemId)) return null;
  // 段级下厨闸（Review 0001）：「去某地做某事」的做——只认本段激活后（cookMark 之后入账）、
  // 在该地灶上真实做出的菜；分数线从 SCORE_TIERS 取，未达标/他处/旧菜一律推不动。
  if (!dishesMeetCookReq(state.varTree?.世界?.灶艺?.dishes, stage.requiresCook, progress?.cookMark ?? 0)) return null;
  if (!stageServeGateMet(state.varTree, stage, progress)) return null;
  return stage;
}

export function isLocalQuestStageFlag(stage, flag) {
  return !!stage && list(stage.completionFlag).includes(flag);
}
