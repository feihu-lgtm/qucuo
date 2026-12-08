// COOK-8 馊料双出口（domain 纯函数零 AI）：
//   ①沤肥——人在溪边小屋把「馊了」的料埋进菜畦堆肥账（varTree.世界.堆肥，ai:false），
//     下一轮收获 ★ 异变概率翻倍（rollGardenHarvest 消费一茬账）；
//   ②黑暗料理——馊料本就可下锅（cookArt 评分已扣 -30、cookAlchemy 判黑暗料理），
//     本模块只提供「故意下锅」的事实判定辅助，不进 UI。
// 铁律：堆肥账落 varTree 不建平行库存；地点闸不到场零状态；概率翻倍必须可测（有账 vs 无账）。
import { freshnessOf, dayOfTime } from "./pouch.js";
import { homesteadHouseOf } from "../map/homestead.js";
import { aggregateCulinaryArtCookMods } from "../kitchen/culinaryManuals.js";

export const COMPOST_KEY = "堆肥";
// 异变 baseline：菜畦本无异变机制（收获原样产出）——COOK-8 立 baseline 10%，堆肥翻倍 20%。
export const MUTATION_BASE_CHANCE = 0.1;
export const MUTATION_COMPOST_MULTIPLIER = 2;

export const compostLedgerOf = (varTree) => {
  const raw = varTree?.世界?.[COMPOST_KEY];
  return {
    batches: Number.isFinite(Number(raw?.batches)) ? Number(raw.batches) : 0,
    lastDay: Number.isFinite(Number(raw?.lastDay)) ? Number(raw.lastDay) : null,
  };
};

// 溪边小屋地点闸：本人须站在小屋任一房（homesteadHouseOf 归栋口径，松院/灶房都算在家）。
// 内层移动只写 innerRoomName、room.name 停在据点（鱼定村）——内房名（灶房/菜园子）须在
// 本栋据点上下文里归栋，别家灶房（酒楼内房）不算在家（Review 0001）。
export function atCreeksideHome(roomName, innerRoomName) {
  if (!roomName) return false;
  if (roomName === "溪边小屋" || homesteadHouseOf(roomName) === "溪边小屋") return true;
  if (innerRoomName && homesteadHouseOf(innerRoomName) === "溪边小屋") {
    return roomName === "鱼定村" || roomName === "溪边小屋";
  }
  return false;
}

// 沤肥（玩家主动行为）：馊料出背包、堆肥账 +1 茬。
// 返回 { changes, logs } 或 null——不到场/料没馊/索引无效一律零状态（闸拒绝不写账）。
export function compostSpoiled(state, invIndex) {
  if (!atCreeksideHome(state?.room?.name, state?.innerRoomName)) return null;
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const item = inv[invIndex];
  if (!item || typeof item !== "object") return null;
  // 日历口径与 bornDay/freshnessOf 同源（pouch.dayOfTime=calendarOf，主审修：time/24 会错日判馊）
  const day = dayOfTime(state?.time);
  if (freshnessOf(item, day, aggregateCulinaryArtCookMods(state?.varTree).freshDays).state !== "馊了") return null;
  return {
    changes: {
      inv: (prev) => (prev || []).filter((_, i) => i !== invIndex),
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        const led = compostLedgerOf(prev);
        next.世界[COMPOST_KEY] = { batches: led.batches + 1, lastDay: day };
        return next;
      },
    },
    // 纯事实行：叙事归 AI（不预制正文）
    logs: [{ t: "sys", text: `  沤肥：「${item.name}」埋进菜畦，堆肥账 ${compostLedgerOf(state?.varTree).batches + 1} 茬。` }],
  };
}

// 收获异变判定（纯）：base 10%，有堆肥账翻倍 20% 并消费一茬。
// rng 必须注入（种子化由调用方），返回 { star, compostConsumed, chance }——
// star=true 时调用方给产物名加 ★ 与异变标签；账消费通过 consumeCompost 落 changes。
export function rollGardenHarvest(varTree, rng = Math.random) {
  const led = compostLedgerOf(varTree);
  const hasCompost = led.batches > 0;
  const chance = MUTATION_BASE_CHANCE * (hasCompost ? MUTATION_COMPOST_MULTIPLIER : 1);
  const star = rng() < chance;
  return { star, compostConsumed: hasCompost, chance };
}

// 堆肥账消费（与 rollGardenHarvest.compostConsumed 配套）：返回 varTree patch 函数。
export function consumeCompostPatch() {
  return (prev) => {
    const next = { ...(prev || {}) };
    next.世界 = { ...(next.世界 || {}) };
    const led = compostLedgerOf(prev);
    next.世界[COMPOST_KEY] = { ...led, batches: Math.max(0, led.batches - 1) };
    return next;
  };
}

// 馊料计数（cookAlchemy 黑暗料理判共用，单一实现不两处手写）。
export function spoiledCountOf(items, day, extraDays = 0) {
  return (items || []).filter((it) => freshnessOf(it, day, extraDays).state === "馊了").length;
}

// 黑暗料理「故意下锅」辅助：馊料可作主料下锅（cookArt 评分已扣、馊料主用触发黑暗料理判），
// 本判定只回答「这锅是不是故意的黑暗料理路」——事实供 prompt/暗器知音管线用，不拦玩家。
export function isDeliberateDarkCook(ingredients, day) {
  return (ingredients || []).some((it) => freshnessOf(it, day).state === "馊了");
}
