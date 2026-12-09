// 右栏顶「此地可入」入口条的只读视图（设计稿《全副本前端统一与人物隔离》第二节）。
// 只认两类来源，都不碰地宫插件内部（DUNGEON-1 边界）：
//   1. 本据点的地宫类建筑（BUILDING_TYPE.DUNGEON，含村口大集）——建筑表是主干数据；
//   2. 正在本据点办的盛事（varTree.世界.盛事，种类谓词与插件共用 store/ceremonyKinds.js）。
// 厨艺大赛与跑马会期有各自界面，按设计稿第三期再收编，这里不列。
import { BUILDING_TYPE } from "../domain/data/buildings/buildingType.js";
import { getBuildingsForLocation } from "../domain/data/buildings/qucuoBuildings.js";
import { visibleBuildingsAt } from "../domain/rules/map/placeIntent.js";
import { getBuildingIdForInnerRoom, getInnerRoomNames, hasInnerMap } from "../domain/rules/map/innerMap.js";
import { ceremonyKindOfState, isSupportedCeremony } from "./ceremonyKinds.js";

const FAIR_DUNGEON_IDS = new Set(["yuding_market_fair"]);

const CEREMONY_LABEL = Object.freeze({
  wedding: "喜宴", funeral: "白事", shou: "寿宴", manyue: "满月酒",
  kaiye: "开业酒", baishi: "拜师礼", chushi: "出师礼", biwu: "比武招亲",
});

const names = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);

// 盛事的显示名：喜宴写新人，白事写逝者，其余写主角，都没有就只写种类。
export function ceremonyTitle(id, cur) {
  const kind = ceremonyKindOfState(id, cur);
  const label = CEREMONY_LABEL[kind] || "盛事";
  const cast = cur?.cast || {};
  if (kind === "wedding" && names(cast.couple).length) return `${names(cast.couple).join("、")}的${label}`;
  if (kind === "funeral" && cast.deceased) return `${cast.deceased}的${label}`;
  if (cast.protagonist) return `${cast.protagonist}的${label}`;
  return label;
}

// 建筑落在本据点哪间内层房（没有内层图或查不到时退回建筑自带的 innerRoom）
function innerRoomOf(district, b) {
  if (hasInnerMap(district)) {
    const room = getInnerRoomNames(district).find((r) => getBuildingIdForInnerRoom(district, r) === b.id);
    if (room) return room;
  }
  return b.innerRoom || "";
}

function dungeonEntry(b, district, atHand) {
  const fair = FAIR_DUNGEON_IDS.has(b.dungeonId);
  return {
    key: `dungeon:${b.dungeonId || b.id}`,
    kind: fair ? "fair" : "dungeon",
    name: b.name,
    sub: fair ? "开放会场 · 集市" : "封闭探险",
    atHand,
    // 建筑不在眼前（据点有内层图、它在另一间房）：写明在哪，玩家自己走过去
    where: atHand ? "" : (innerRoomOf(district, b) || "本地别处"),
    building: { ...b, district },
  };
}

/**
 * 当前据点可入的副本与盛事。盛事排前（限时），地宫按建筑表顺序。
 * dungeonEnabled=false（插件整体禁用）时一条都不给：入口条零占位。
 */
// 跑马会期在 state.paomaFestival.fair[第几届] 里（系统态），厨艺大赛是 varTree.世界.盛事 里 cast.kind = cookoff 的一场；
// 主干只读「在不在办、办在哪」两样，会期与赛程的细节由插件外壳按账出视图
const PAOMA_DISTRICT = "后山平台";
function venueEntries(district, varTree, paomaFestival) {
  const out = [];
  if (district === PAOMA_DISTRICT && Object.values(paomaFestival?.fair || {}).some((f) => f?.status === "running")) {
    out.push({ key: "venue:paoma", kind: "venue", name: "跑马会期", sub: "开放会场 · 会期", atHand: true, where: "", venue: { kind: "paoma", id: null } });
  }
  for (const [id, cur] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (cur?.status !== "running" || cur?.cast?.kind !== "cookoff" || cur?.cast?.district !== district) continue;
    out.push({ key: `venue:${id}`, kind: "venue", name: "厨艺大赛", sub: "开放会场 · 赛事", atHand: true, where: "", venue: { kind: "cookoff", id } });
  }
  return out;
}

export function activityEntriesAt({ room, innerRoomName, varTree, paomaFestival = null, dungeonEnabled = true } = {}) {
  const district = room?.name;
  if (!district || !dungeonEnabled) return [];
  const here = new Set(visibleBuildingsAt(district, innerRoomName).map((b) => b.id));
  const dungeons = getBuildingsForLocation(district)
    .filter((b) => b.type === BUILDING_TYPE.DUNGEON)
    .map((b) => dungeonEntry(b, district, here.has(b.id)));
  const ceremonies = Object.entries(varTree?.世界?.盛事 || {})
    .filter(([id, cur]) => isSupportedCeremony(id, cur) && cur?.cast?.district === district)
    .map(([id, cur]) => ({
      key: `ceremony:${id}`, kind: "ceremony", name: ceremonyTitle(id, cur),
      sub: "开放会场 · 盛事", atHand: true, where: "", ceremonyId: id,
    }));
  return [...ceremonies, ...venueEntries(district, varTree, paomaFestival), ...dungeons];
}
