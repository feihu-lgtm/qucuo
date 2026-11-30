import { ITEM_CATEGORY, makeItem, rollQuality } from "../../domain/rules/economy/equipment.js";
import { rollEncounter, encounterChance } from "../../domain/rules/map/encounter.js";
import { rollRoadEvent, ROAD_EVENT_SHARE } from "../../domain/rules/livingWorld/roadEvents.js";
import { makeItemSmart } from "../../domain/data/items/catalog.js";
import { detectCollectPickup, allCollected } from "../../domain/rules/quests/collect.js";
import { getCurrentStage } from "../../domain/rules/quests/questEngine.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getGroundItems } from "../../domain/rules/map/groundScope.js";

const makeGameItem = (spec) => makeItemSmart(spec, makeItem);

export function rollMovementEvents({
  isTalk,
  movingDir,
  lockedDestName,
  targetedRumor,
  luck = 5,
  random = Math.random,
  isTaken,
  state = null,
}) {
  let pickupJudgment = null;
  if (!isTalk && movingDir && random() < 0.35) {
    const quality = rollQuality(luck);
    const category = [
      ITEM_CATEGORY.WEAPON,
      ITEM_CATEGORY.ARMOR,
      ITEM_CATEGORY.ACCESSORY,
      ITEM_CATEGORY.MISC,
    ][Math.floor(random() * 4)];
    pickupJudgment = { quality, category };
  }

  let encounterToDescribe = null;
  let roadRoll = null;
  if (!isTalk && movingDir && lockedDestName && !targetedRumor) {
    encounterToDescribe = rollEncounter(lockedDestName, luck, { isTaken });
    // WO-25O：命中过路人遭遇后按 ROAD_EVENT_SHARE 分流换路遇事件；
    // 路遇池空（冷却/谓词不搭）落回原势力过路人。势力伏击在别处判，此处不碰。
    if (encounterToDescribe && state && random() < ROAD_EVENT_SHARE) {
      const rolled = rollRoadEvent(state, lockedDestName, { rng: random, luck });
      if (rolled) {
        roadRoll = rolled;
        encounterToDescribe = null;
      }
    }
  }
  return { pickupJudgment, encounterToDescribe, roadRoll };
}

// 回访已到过的据点（格子纯前端到达）时，这一程换成路遇事件的概率。
// 格子里预埋了过路人：照原口径按 ROAD_EVENT_SHARE 换路遇。
// 没有预埋（当天预跑没跑成、格子没掷中、或今天已遇过这位过路人）：按该节点的遭遇率
// 乘 ROAD_EVENT_SHARE 现掷——与首访走 AI 回合时 rollMovementEvents 的路遇概率同口径。
// 此前没有预埋就是零概率，预跑一失败，回访路上整天碰不到任何路遇。
export function cachedArrivalRoadChance({ bakedEncounter, destName, luck = 5 }) {
  if (!destName) return 0;
  return bakedEncounter ? ROAD_EVENT_SHARE : encounterChance(destName, luck) * ROAD_EVENT_SHARE;
}

export function judgeCollect({ isTalk, cmd, room, innerRoomName, questProgress, inv }) {
  if (isTalk) return null;
  const hit = detectCollectPickup(cmd, room.name, getGroundItems({ room, innerRoomName }), {
    questProgress, quests: QUCUO_QUESTS, getCurrentStage, inv,
  });
  if (!hit) return null;
  // 命中条目由 detectCollectPickup 一并带回——deliver 段补撒的证物不在 stage.collect 里，
  // 回 stage.collect 找会拿到 undefined、对 undefined 取 .item 直接 TypeError（Review 实证崩溃）。
  const cEntry = hit.entry || {};
  const gained = makeGameItem({
    name: hit.item,
    category: "misc",
    quality: cEntry.quality || "白",
    desc: cEntry.hint || "",
  });
  const done = allCollected(hit.stage, [...inv, gained]);
  const note = `\n[系统裁决：玩家已采得「${hit.item}」，系统已将其收入背包。请在 output 里自然叙述采集/挖取的过程与手感（贴合本地域），但**不要**在 delta.items_add 里再加这件物品（否则会重复），也不要写"没找到""采不到"。${done ? `此物一到手，《${hit.quest.title}》本阶段所需已齐。` : `本阶段还需其余材料，可点出还差什么。`}]`;
  return { item: hit.item, gained, note };
}
