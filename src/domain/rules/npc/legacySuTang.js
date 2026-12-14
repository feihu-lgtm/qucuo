// 苏唐字段重做（#1135）读档迁移（幂等，挂在 legacyContent.migrateLegacySnapshot 末尾）。
//
// #1135 把苏唐的武学整套换成「三星赤炉双剑」、随身三件换成青铜双剑 / 饕餮皮围裙 / 鎏金半面具，
// 但存档里的苏唐是整份快照，读档不会自己跟上：
//  ① 已入队：companionState.suTang.data 存着入队时灌进去的人设与招式；人设修订戳
//     HUMAN_PROFILE_REV 没升，hydrate 不重灌；就算重灌也不动 moveset、carry 非空就保留。
//     companionNpcEntry 又是先铺 profile 再用 data 覆盖——看人卡片、人设、出招全是旧版。
//  ② 未入队：room.npcs / roomMap 里的常驻条目整份盖在新定义上（buildRoomNpcWithCombat
//     的 { ...pool, ...existing }），招式、随身物、来历都停在旧版。
//
// 判据是「条目上还挂着旧版武学」（旧招名或旧门派名）——迁完即换成新招，再跑不再命中。
// 只认名为苏唐的条目：旧招「灶台稳架」与鱼定村老孙的招同名，不能按招名全局替换。
import { COMPANION_PROFILES } from "../../data/npc/companionProfiles.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { deriveSignatureMoveset } from "./npcMovesets.js";

const NAME = "苏唐";
const KEY = "suTang";
const HOME = "鱼定村";
const OLD_SCHOOL = "苏家灶看门手·双勺薄刀";
const OLD_MOVES = new Set(["飞勺点椒", "灶台稳架", "五味呛烟", "趁热抿汤"]);
// 常驻随身三件按品类一一对换（兵器 / 护甲 / 饰品）；原物仍在图鉴里，玩家早先偷到手的不动。
export const SUTANG_GEAR_SWAP = Object.freeze({
  柳叶小刀: "菱纹青铜双剑",
  靛蓝油布围裙: "饕餮纹皮围裙",
  藏银耳坠: "鎏金饕餮半面具",
});
// 同伴槽里纯静态的人设字段：入队时从 profile 原样拷入，游戏里没有写回，直接同步新版。
const PROFILE_FIELDS = ["brief", "lifeHistory", "fullBio", "kungfu", "bodyProfile", "nsfwProfile"];
const EQUIP_CATEGORIES = new Set(["weapon", "armor", "accessory"]);

const hasOldMoves = (list) => Array.isArray(list) && list.some((m) => OLD_MOVES.has(m?.name));
export function isStaleSuTang(entry) {
  if (!entry || typeof entry !== "object") return false;
  return entry.kungfu?.school === OLD_SCHOOL || hasOldMoves(entry.kungfu?.moves) || hasOldMoves(entry.moveset);
}

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const residentDef = () => getResidentNpcs(HOME).find((n) => n?.name === NAME) || null;

// 新招组：专属招按新版 kungfu 重派生；旧组里非专属的招（博弈层负担招等）原样接在尾部不丢。
// 伙伴/常驻的 moveset 在战斗外没有成长写回（成长只在战斗内的局部拷贝里累积），重建不丢东西。
function rebuildMoveset(entry, kungfu) {
  if (!Array.isArray(entry.moveset)) return entry.moveset;
  const base = deriveSignatureMoveset({ ...entry, name: NAME, kungfu }, { levelCap: entry.levelCap });
  if (!base) return entry.moveset;
  const extras = entry.moveset.filter((m) => m && !m.signature && !OLD_MOVES.has(m.name));
  return [...base, ...extras];
}

// 换一件已实例化的随身物：新物按图鉴现做（攻防/耐久/价格与新档同口径），
// 沿用旧件的 id 与在世状态（穿戴、被偷），同一件东西换了样子，不多不少。
function swapInstance(item) {
  const next = SUTANG_GEAR_SWAP[item?.name];
  if (!next) return item;
  const made = makeNamedItem(next);
  if (!made) return item;
  const out = { ...made };
  for (const k of ["id", "equipped", "stolen"]) if (item[k] !== undefined) out[k] = item[k];
  return out;
}

// carry 是定义层的轻条目 { name, category, quality }：按新定义里的同名条目换。
function swapCarryRef(item, defCarry) {
  const next = SUTANG_GEAR_SWAP[item?.name];
  if (!next) return item;
  const ref = (defCarry || []).find((c) => c?.name === next);
  return ref ? clone(ref) : { ...item, name: next };
}

// stealables 只刷描述：条目被偷走就不在列表里了，不能按新定义整份重铺把它补回来。
function refreshStealables(stealables, fresh) {
  if (!stealables || typeof stealables !== "object" || !fresh) return stealables;
  const out = { ...stealables };
  for (const [group, list] of Object.entries(stealables)) {
    if (!Array.isArray(list)) continue;
    out[group] = list.map((item) => {
      const ref = (fresh[group] || []).find((r) => r?.name === item?.name);
      return ref?.desc && ref.desc !== item.desc ? { ...item, desc: ref.desc } : item;
    });
  }
  return out;
}

function migrateRoomEntry(npc, def) {
  if (npc?.name !== NAME || npc.companion === true || !isStaleSuTang(npc)) return npc;
  const out = { ...npc };
  // 精简缓存副本（slim ref）只存与定义不同的键——旧版人设字段若被剥掉了，读回时自会从新定义补，不写回。
  for (const k of ["brief", "lifeHistory", "fullBio", "kungfu"]) {
    if (k in npc && def?.[k] !== undefined) out[k] = clone(def[k]);
  }
  out.moveset = rebuildMoveset(npc, def?.kungfu || COMPANION_PROFILES[KEY]?.kungfu);
  if (Array.isArray(npc.carriedItems)) out.carriedItems = npc.carriedItems.map(swapInstance);
  if (Array.isArray(npc.carry)) out.carry = npc.carry.map((c) => swapCarryRef(c, def?.carry));
  if (npc.stealables) out.stealables = refreshStealables(npc.stealables, def?.stealables);
  return out;
}

function migrateNpcList(list, def) {
  if (!Array.isArray(list)) return list;
  const next = list.map((npc) => migrateRoomEntry(npc, def));
  return next.some((n, i) => n !== list[i]) ? next : list;
}

// 已入队的同伴槽：人设字段同步新版、招组按新武学重建、补上新版自带的三件装备。
// 三件装备只补「哪儿都没有」的：carry、carriedItems、装备槽、玩家背包里已有同名的都不补，
// 守住「一件东西任一时刻只在一处」（companionEquip 的守恒铁律）。
function migrateCompanionSlot(entry, inv) {
  const d = entry?.data;
  const profile = COMPANION_PROFILES[KEY];
  if (!entry?.unlocked || !d || !profile || !isStaleSuTang(d)) return entry;
  const data = { ...d };
  for (const k of PROFILE_FIELDS) if (profile[k] !== undefined) data[k] = clone(profile[k]);
  if (profile.nsfwProfile?.summary) data.nsfw = profile.nsfwProfile.summary;
  data.moveset = rebuildMoveset(d, profile.kungfu);
  const held = new Set([
    ...(Array.isArray(d.carry) ? d.carry : []),
    ...(Array.isArray(d.carriedItems) ? d.carriedItems : []),
    ...Object.values(d.equipment || {}),
    ...(Array.isArray(inv) ? inv : []),
  ].map((i) => (typeof i === "string" ? i : i?.name)).filter(Boolean));
  const missingGear = (profile.carry || [])
    .filter((i) => i?.slot === "equipment" && EQUIP_CATEGORIES.has(i.category) && !held.has(i.name))
    .map((i) => ({ ...i }));
  if (missingGear.length) data.carry = [...missingGear, ...(Array.isArray(d.carry) ? d.carry : [])];
  if (d.stealables) data.stealables = refreshStealables(d.stealables, profile.stealables);
  return { ...entry, data };
}

export function migrateSuTangRework(snap) {
  if (!snap || typeof snap !== "object") return snap;
  let out = snap;
  const slot = snap.companionState?.[KEY];
  const nextSlot = migrateCompanionSlot(slot, snap.inv);
  if (nextSlot !== slot) out = { ...out, companionState: { ...out.companionState, [KEY]: nextSlot } };

  const def = residentDef();
  const roomNpcs = migrateNpcList(snap.room?.npcs, def);
  if (roomNpcs !== snap.room?.npcs) out = { ...out, room: { ...out.room, npcs: roomNpcs } };
  const parked = snap.room?.parkedDungeonNpcs;
  if (parked && typeof parked === "object" && parked[NAME]) {
    const p = migrateRoomEntry(parked[NAME], def);
    if (p !== parked[NAME]) out = { ...out, room: { ...out.room, parkedDungeonNpcs: { ...parked, [NAME]: p } } };
  }
  if (snap.roomMap && typeof snap.roomMap === "object") {
    let roomMap = snap.roomMap;
    for (const [name, cached] of Object.entries(snap.roomMap)) {
      const npcs = migrateNpcList(cached?.npcs, def);
      if (npcs !== cached?.npcs) roomMap = { ...roomMap, [name]: { ...cached, npcs } };
    }
    if (roomMap !== snap.roomMap) out = { ...out, roomMap };
  }
  return out;
}
