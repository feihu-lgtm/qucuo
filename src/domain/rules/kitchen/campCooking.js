// 起灶统一 W3-4（QZ-7.4）野炊：野外背着能野炊的锅（锅具谱 camp: true）就能起灶，接进统一的驻灶循环。
// 设计稿「统一的起灶」场合表：野炊 = 野外 + 便携锅，来客是闻香引客引来的过路人（至多一位），
// 备餐与结算同营业。本模块不另造状态机，全部复用各线已落地的纯函数：
//   · 起灶 / 出灶走营业线 lightStove / exitStove，来客入座借营业线 inviteGuest 的校验；
//   · 做菜走做菜线 cookDish，菜进同一个菜库 dishStore，收灶剩菜按 packedDishItem 打包入囊；
//   · 上菜包一层营业结算器 STOVE_SERVE_DESTINATION。
// 与客栈挂牌不冲突：铺子挂着牌（open / closing）时不许野炊起灶；野炊全程营业状态停在 closed，
// 篝火边不挂牌（campBlocksService 给挂牌入口当灰按钮原因）。
// 场合座位：驻灶.scene 记 { kind: "camp", … }、venueId 记 camp:据点，这是设计稿给线 7 留的场合位，
// 只在野炊起灶时写、收灶时清，别的场合一概不碰。
// 全部纯函数：通过返回 { changes, logs, events }，拒绝返回 { refuse } 且零状态。
import { COOKWARE } from "../economy/cooking.js";
import { PLACE_TAGS } from "../../data/roadEvents/categories.js";
import { classifyRoomNature } from "../world/containers.js";
import { isInDungeonSession } from "../npc/dungeonOccupancy.js";
import { hasLearnedCulinaryArt } from "./culinaryManuals.js";
import { addToDishStore, cookDish, packedDishItem } from "./cookDish.js";
import { KITCHEN_EVENTS, SERVICE, readStove } from "./qizaoLedger.js";
import { exitStove, inviteGuest, lightStove } from "./stoveService.js";
import { STOVE_SERVE_DESTINATION } from "./serveRules.js";
import {
  CAMP_REFUSE, campAwayLine, campCookLine, campCookOutLine, campExtinguishLine, campGuestLine,
  campLightLine, campPlaceLabel, campPotMissing, campPotRefuse,
} from "./campCookingCopy.js";

export const CAMP_SCENE_KIND = "camp";
export const CAMP_VENUE_PREFIX = "camp:";
export const CAMP_GUEST_CAP = 1; // 篝火边至多一位闻香来客
export const CAMP_LIGHT_TICKS = 1; // 拾柴生火耗半个时辰
// 野炊加分（设计稿已登记、此前未生效）：集锅 10 口「行灶老手」+5，功法《狼曲踏石野炊步》+6
export const CAMP_VETERAN_FLAG = "cook_milestone_10";
export const CAMP_VETERAN_BONUS = 5;
export const CAMP_ART_ID = "ART-23";
export const CAMP_ART_BONUS = 6;
// 有这些地名标签的据点外层算有人烟，不生野火（村寨有灶可借，城镇、官府、寺院、门派更不必说）
const SETTLED_TAGS = new Set(["城镇", "官府", "寺院", "门派", "村寨"]);

const itemName = (it) => (typeof it === "string" ? it : it?.name);

/** 这口锅能不能架上篝火：锅具谱 camp 为真，且不是灶房自带的重锅、不是酿酒专用 */
export function isCampCookware(pot) {
  return Boolean(pot) && pot.camp === true && !pot.default && !pot.brewOnly;
}

/** 背包里能野炊的锅（按锅具谱顺序，同名只算一口） */
export function campCookwareOf(inv) {
  const names = new Set((Array.isArray(inv) ? inv : []).map(itemName).filter(Boolean));
  return COOKWARE.filter((c) => isCampCookware(c) && names.has(c.name));
}

const findPot = (idOrName) => COOKWARE.find((c) => c.id === idOrName || c.name === idOrName) || null;

/**
 * 此地能不能生野火：不在副本里；内层房间要房间性质判为野外；
 * 据点外层要地名标签里没有人烟标签，或房间性质判为野外。
 */
export function campSiteOf(state) {
  const district = state?.room?.name || null;
  const innerRoom = state?.innerRoomName || null;
  if (isInDungeonSession(state)) return { ok: false, reason: CAMP_REFUSE.inDungeon, district, innerRoom };
  if (!district) return { ok: false, reason: CAMP_REFUSE.notWild, district, innerRoom };
  const nature = classifyRoomNature({ districtName: district, innerRoomName: innerRoom });
  let wild = nature === "wild";
  if (!wild && !innerRoom) {
    const tags = PLACE_TAGS[district] || [];
    wild = tags.length > 0 && !tags.some((t) => SETTLED_TAGS.has(t));
  }
  return wild ? { ok: true, reason: null, district, innerRoom } : { ok: false, reason: CAMP_REFUSE.notWild, district, innerRoom };
}

/** 驻灶账上的野炊场合；不是野炊返回 null */
export function campSceneOf(stoveOrVarTree) {
  const stove = stoveOrVarTree && "atStove" in stoveOrVarTree ? stoveOrVarTree : readStove(stoveOrVarTree);
  return stove.atStove && stove.scene?.kind === CAMP_SCENE_KIND ? stove.scene : null;
}

/** 人是否离了篝火：换了据点、换了内层房间，或进了副本 */
export function campAway(state) {
  const scene = campSceneOf(state?.varTree);
  if (!scene) return false;
  if (isInDungeonSession(state)) return true;
  return (state?.room?.name || null) !== (scene.district || null)
    || (state?.innerRoomName || null) !== (scene.innerRoom || null);
}

/** 挂牌入口用：野炊中不挂牌，返回灰按钮原因；不在野炊返回 null */
export function campBlocksService(state) {
  return campSceneOf(state?.varTree) ? CAMP_REFUSE.noService : null;
}

/**
 * 「起灶」入口：没有能野炊的锅、不在野外、已经在野炊，都不出按钮（返回 null）；
 * 出按钮但点不了时给原因（灶前已有一摊火、铺子还挂着牌）。
 */
export function campStoveEntry(state) {
  const pots = campCookwareOf(state?.inv);
  if (!pots.length) return null;
  const site = campSiteOf(state);
  if (!site.ok) return null;
  const stove = readStove(state?.varTree);
  if (campSceneOf(stove)) return null;
  let reason = null;
  if (stove.atStove) reason = CAMP_REFUSE.atStove;
  else if (stove.service !== SERVICE.CLOSED) reason = CAMP_REFUSE.serviceOpen;
  return {
    label: "起灶",
    enabled: reason === null,
    reason,
    place: campPlaceLabel(site.district, site.innerRoom),
    cookware: pots.map((c) => ({ id: c.id, name: c.name, quality: c.quality, traits: [...(c.traits || [])] })),
  };
}

// 场合位写入：只动 venueId 与 scene 两个键
const withCampScene = (scenePatch) => (prev) => {
  const world = prev?.世界 || {};
  return { ...(prev || {}), 世界: { ...world, 驻灶: { ...(world.驻灶 || {}), ...scenePatch } } };
};

/** 野炊起灶：过门槛后复用 lightStove 让人站到灶前，再记下场合与锅，拾柴生火耗半个时辰 */
export function lightCampStove(state, { cookwareId = null } = {}) {
  const pots = campCookwareOf(state?.inv);
  if (!pots.length) return { refuse: CAMP_REFUSE.noPot };
  const site = campSiteOf(state);
  if (!site.ok) return { refuse: site.reason };
  const stove = readStove(state?.varTree);
  if (stove.atStove) return { refuse: CAMP_REFUSE.atStove };
  if (stove.service !== SERVICE.CLOSED) return { refuse: CAMP_REFUSE.serviceOpen };
  let pot = pots[0];
  if (cookwareId) {
    const want = findPot(cookwareId);
    if (!want) return { refuse: campPotMissing(cookwareId) };
    if (!isCampCookware(want)) return { refuse: campPotRefuse(want.name) };
    if (!pots.includes(want)) return { refuse: campPotMissing(want.name) };
    pot = want;
  }
  const lit = lightStove(state);
  if (!lit) return { refuse: CAMP_REFUSE.atStove };
  const time = Number(state?.time) || 0;
  const scene = { kind: CAMP_SCENE_KIND, district: site.district, innerRoom: site.innerRoom, cookwareId: pot.id, litAt: time };
  const venueId = `${CAMP_VENUE_PREFIX}${site.district}`;
  return {
    changes: {
      varTree: (prev) => withCampScene({ venueId, scene })(lit.changes.varTree(prev)),
      time: time + CAMP_LIGHT_TICKS,
    },
    logs: [{ t: "sys", text: campLightLine({ place: campPlaceLabel(site.district, site.innerRoom), potName: pot.name }) }],
    events: lit.events,
    scene,
    pot,
  };
}

/** 野炊加分：行灶老手 +5，学过《狼曲踏石野炊步》+6 */
export function campCookBonus(state) {
  let bonus = 0;
  if ((state?.flags || []).includes(CAMP_VETERAN_FLAG)) bonus += CAMP_VETERAN_BONUS;
  if (hasLearnedCulinaryArt(state?.varTree, CAMP_ART_ID)) bonus += CAMP_ART_BONUS;
  return bonus;
}

// 野炊各动作共用的前置：在野炊、人还在篝火边
function campGate(state) {
  const scene = campSceneOf(state?.varTree);
  if (!scene) return { refuse: CAMP_REFUSE.notCamping };
  if (campAway(state)) return { refuse: CAMP_REFUSE.away };
  return { scene };
}

/**
 * 篝火上做一道：复用 cookDish（不记据点流水），锅默认用起灶时架上的那口，换锅也只认能野炊的锅。
 * 野炊加分加在这道菜的底分上（封顶 100）：入库的改菜库条目，打包的改行囊里那一份。
 */
export function campCookDish(state, args = {}) {
  const gate = campGate(state);
  if (gate.refuse) return gate;
  const potId = args.cookwareId || gate.scene.cookwareId;
  const pot = findPot(potId);
  if (!pot || !isCampCookware(pot)) return { refuse: campPotRefuse(pot?.name || potId) };
  if (!campCookwareOf(state?.inv).includes(pot)) return { refuse: campPotMissing(pot.name) };
  const use = args.use || "store";
  const res = cookDish(state, { ...args, use, cookware: pot, district: null, inner: null });
  if (res.refuse) return res;

  const bonus = campCookBonus(state);
  const base = Math.min(100, res.dish.base + bonus);
  const gain = base - res.dish.base;
  const dish = { ...res.dish, base };
  const changes = { ...res.changes };
  if (gain > 0 && use === "store") {
    const inner = res.changes.varTree;
    changes.varTree = (prev) => {
      const vt = inner(prev);
      const stove = vt?.世界?.驻灶 || {};
      const dishStore = (stove.dishStore || []).map((d) => (d?.seq === dish.seq ? { ...d, base } : d));
      return { ...vt, 世界: { ...vt.世界, 驻灶: { ...stove, dishStore } } };
    };
  }
  if (gain > 0 && use === "pack" && Array.isArray(changes.inv) && changes.inv.length) {
    const inv = [...changes.inv];
    inv[inv.length - 1] = { ...inv[inv.length - 1], dishScore: base };
    changes.inv = inv;
  }
  let line;
  if (use === "store") {
    const evicted = addToDishStore(readStove(state.varTree).dishStore, res.dish).evicted.map((e) => e.name);
    line = campCookLine({ potName: pot.name, dishName: dish.name, portions: dish.portions, bonus: gain, packed: evicted });
  } else {
    line = campCookOutLine({ potName: pot.name, dishName: dish.name, use });
  }
  return { ...res, changes, dish, bonus: gain, logs: [{ t: "sys", text: line }] };
}

/**
 * 闻香来客入座：借营业线 inviteGuest 的校验（名字非空、不重复、不超一轮），
 * 野炊不挂牌，只在校验时把营业状态看作开着，写回的只有 queue。篝火边至多一位。
 * 来客是谁、是否真被锅香引来，由调用方（闻香引客路遇）核。
 */
export function seatCampGuest(state, name) {
  const gate = campGate(state);
  if (gate.refuse) return gate;
  const guest = typeof name === "string" ? name.trim() : "";
  if (!guest) return { refuse: CAMP_REFUSE.noGuest };
  const stove = readStove(state?.varTree);
  if (stove.queue.includes(guest)) return { refuse: CAMP_REFUSE.guestDup };
  if (stove.queue.length >= CAMP_GUEST_CAP) return { refuse: CAMP_REFUSE.guestFull };
  const asOpen = {
    ...state,
    varTree: { ...state.varTree, 世界: { ...state.varTree?.世界, 驻灶: { ...state.varTree?.世界?.驻灶, service: SERVICE.OPEN } } },
  };
  const seated = inviteGuest(asOpen, guest);
  if (!seated) return { refuse: CAMP_REFUSE.guestFull };
  return {
    changes: seated.changes,
    logs: [{ t: "sys", text: campGuestLine({ guest }) }],
    events: [],
    guest,
  };
}

/** 野炊上菜去处：先核野炊与人在火边，结算照营业上菜 */
export const CAMP_SERVE_DESTINATION = Object.freeze({
  key: "campServe",
  label: "篝火分食",
  maxFood: STOVE_SERVE_DESTINATION.maxFood,
  wineRule: STOVE_SERVE_DESTINATION.wineRule,
  settle(state, picks) {
    const gate = campGate(state);
    if (gate.refuse) return { changes: {}, logs: [{ t: "err", text: `  ${gate.refuse}。` }] };
    return STOVE_SERVE_DESTINATION.settle(state, picks);
  },
});

/**
 * 收灶：复用 exitStove 让人离灶并放 STOVE_EXITED；菜库剩菜按份打包入囊（不丢菜），
 * 火边来客离席各放 GUEST_LEFT，清掉场合位。万一野炊中被挂了牌，一并打烊放 SERVICE_CLOSED。
 * away 为真是人走火熄（tickCampSite 调），只换一句事实行。
 */
export function extinguishCampStove(state, { away = false } = {}) {
  const scene = campSceneOf(state?.varTree);
  if (!scene) return { refuse: CAMP_REFUSE.notCamping };
  const stove = readStove(state?.varTree);
  const exited = exitStove(state);
  if (!exited) return { refuse: CAMP_REFUSE.notCamping };
  const potName = findPot(scene.cookwareId)?.name || "锅";
  const packed = stove.dishStore.map(packedDishItem);
  const guests = [...stove.queue];
  const wasServing = stove.service !== SERVICE.CLOSED;
  const events = [...exited.events];
  for (const name of guests) events.push({ type: KITCHEN_EVENTS.GUEST_LEFT, name });
  if (wasServing && !events.some((e) => e.type === KITCHEN_EVENTS.SERVICE_CLOSED)) {
    events.push({ type: KITCHEN_EVENTS.SERVICE_CLOSED, venueId: stove.venueId });
  }
  const place = campPlaceLabel(scene.district, scene.innerRoom);
  const packedNames = packed.map((p) => p.name);
  const text = away
    ? campAwayLine({ place, packed: packedNames })
    : campExtinguishLine({ potName, packed: packedNames, guests });
  return {
    changes: {
      varTree: (prev) => {
        const vt = exited.changes.varTree(prev);
        const world = vt?.世界 || {};
        return {
          ...vt,
          世界: {
            ...world,
            驻灶: {
              ...(world.驻灶 || {}),
              atStove: false, service: SERVICE.CLOSED, queue: [], served: 0, dishStore: [], scene: null, venueId: null,
            },
          },
        };
      },
      ...(packed.length ? { inv: (prev) => [...(prev || []), ...packed] } : {}),
    },
    logs: [{ t: "sys", text }],
    events,
    packed: packedNames,
    guests,
  };
}

/** 换房扫账：人离了篝火就替他收灶；没在野炊或人还在火边返回 null */
export function tickCampSite(state) {
  if (!campAway(state)) return null;
  return extinguishCampStove(state, { away: true });
}
