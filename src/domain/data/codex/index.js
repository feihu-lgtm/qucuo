// 图鉴总账：图鉴要用的全部数据只从这一个出口取——首页「图鉴」与局内顶栏「图鉴」读同一份。
//   人物与「每个地方的谁」：people.js、places.js（本目录）
//   百物：物品图鉴、分布、品阶名、品阶色
//   武学：四源招式总录
//   画卷（全部美术图）要拼图片地址，属界面层，在 ui/art/galleryCatalog.js，它也只读 domain/data 的清单。
// 规则类的文字换算（装备类别名、效果简述）不是数据，界面直接从 domain/rules 取。
export { getCodexPeople, getCodexPersonRecords } from "./people.js";
export { getCodexPlaceCards, peopleAtPlace } from "./places.js";
export { KEY_CHARACTERS } from "../npc/keyCharacters.js";

export { CATALOG as CODEX_ITEMS } from "../items/catalog.js";
export { ITEM_DISTRIBUTION } from "../items/distribution.js";
export { DISTRICT_REGION } from "../items/regionMap.js";
export { QUALITY_COLOR } from "../items/qualityColor.js";
export { itemTier, tierNameOf, tierOfQuality } from "../items/tierNames.js";

export { moveCodexBySource, groupMoves, moveCodexStats, MOVE_SOURCE } from "../kungfu/moveCodex.js";

export { NPC_ART_VARIANTS } from "../art/artManifest.js";
