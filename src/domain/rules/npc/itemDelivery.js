// 物件交付：送出去的东西要真的到对方手上。
// ---------------------------------------------------------------------------
// 此前三处漏账：
//   1. 当面送礼（legacy 硬结算）只有兵器、护甲、饰品会写进对方随身，青稞、钥匙、药膏
//      之类杂物从背包扣掉就凭空消失；送给随行同伴时连兵器也落空（同伴不在 room.npcs）。
//   2. 驿站附礼只扣背包，礼物从没进过收信人手里。
//   3. 飞鸽附礼连背包都不扣。
// 这里统一产出「把一件东西交到某人手上」的 changes。随身池 carriedItems 是货架、偷池与
// 外貌共用的唯一来源，所以礼物写进它：之后能看见、能买回、也能被偷走。
// 四种去处按顺序找：此地在场（room）→ 随行同伴（companionState）→ 别处驻场（roomCache）
// → 游走冒险者的随身快照（游走册 carrySnapshot）。都找不到就记在 角色[名].收到的礼，不丢账。
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { recordNpcGift, withFavorLedger } from "../life/favorLedger.js";
import { followingCompanionKey } from "../companion/companion.js";

const GEAR = new Set(["weapon", "armor", "accessory"]);

// 背包条目 → 对方随身条目：字符串条目按物件志补全；去掉玩家背包状态；装备进 equipment 槽，其余进 bag。
export function carryEntryOf(item, npcName, now = 0) {
  const base = typeof item === "string" ? { name: item, ...(CATALOG_INDEX[item] || {}) } : { ...item };
  const category = base.category || "misc";
  return {
    ...base,
    category,
    quality: base.quality || "白",
    desc: base.desc || "",
    slot: GEAR.has(category) ? "equipment" : "bag",
    equipped: false,
    dropped: undefined,
    // 每日摊货记号不带过去：否则把摊上买的东西送回摊主，次日刷货会把这件礼当过期货清掉。
    dailyShop: undefined,
    // 收礼记号：轮换离场时凭它把礼寄存到 角色[名].收到的礼，人回来再还到身上（见 giftKeeping）。
    gift: true,
    id: base.id || `gift_${npcName}_${base.name}_${now}`,
  };
}

const sameNpc = (npc, name) => npc?.name === name;
const appendTo = (npc, entry) => ({ ...npc, carriedItems: [...(npc.carriedItems || []), entry] });

function stationedCompanionKey(companionState, npcName) {
  if (!companionState) return null;
  const asFollowing = Object.fromEntries(Object.entries(companionState).map(([k, c]) => [k, c && typeof c === "object" && c.stationed ? { ...c, stationed: false } : c]));
  return followingCompanionKey(asFollowing, npcName);
}

// 赴约挂进房间的随从临时副本（约会放置的 companionNpcEntry，带 rendezvousId、id 即随从槽位键）：
// 它只是名册的一份影子，礼物要写进随从花名册，散约撤副本时才不会跟着丢（PR #967 Review）。
export function rendezvousCompanionKey(state, npc) {
  if (!npc?.rendezvousId || !npc?.id) return null;
  const slot = state?.companionState?.[npc.id];
  return slot?.unlocked && slot?.data ? npc.id : null;
}

// 在 state 里找此人现在落在哪个池子。只读，不写。
export function locateRecipient(state, npcName) {
  const inRoom = (state.room?.npcs || []).find((n) => sameNpc(n, npcName));
  if (inRoom) {
    const pinnedKey = rendezvousCompanionKey(state, inRoom);
    return pinnedKey ? { kind: "companion", key: pinnedKey } : { kind: "room" };
  }
  // 留守的同伴也算：他们不在 room.npcs，也不被「跟随中」口径收录，漏了礼就凭空消失。
  const ckey = followingCompanionKey(state.companionState, npcName) || stationedCompanionKey(state.companionState, npcName);
  if (ckey) return { kind: "companion", key: ckey };
  for (const [district, cached] of Object.entries(state.roomCache || {})) {
    if (district === state.room?.name) continue;
    if ((cached?.npcs || []).some((n) => sameNpc(n, npcName))) return { kind: "roomCache", district };
  }
  if (state.varTree?.世界?.游走册?.[npcName]) return { kind: "wander" };
  return { kind: "ledger" };
}

// 把 entry 交到 npcName 手上的 changes（函数式更新，叠写安全）。
export function deliverItemChanges(state, npcName, entry) {
  const where = locateRecipient(state, npcName);
  if (where.kind === "room") {
    return { where, changes: { room: (prev) => ({ ...prev, npcs: (prev?.npcs || []).map((n) => (sameNpc(n, npcName) ? appendTo(n, entry) : n)) }) } };
  }
  if (where.kind === "companion") {
    return {
      where,
      changes: {
        companionState: (prev) => {
          const slot = prev?.[where.key];
          if (!slot) return prev;
          const data = slot.data || {};
          return { ...prev, [where.key]: { ...slot, data: { ...data, carriedItems: [...(data.carriedItems || []), entry] } } };
        },
      },
    };
  }
  if (where.kind === "roomCache") {
    return {
      where,
      changes: {
        roomCache: (prev) => {
          const cached = prev?.[where.district];
          if (!cached) return prev;
          return { ...prev, [where.district]: { ...cached, npcs: (cached.npcs || []).map((n) => (sameNpc(n, npcName) ? appendTo(n, entry) : n)) } };
        },
      },
    };
  }
  if (where.kind === "wander") {
    return {
      where,
      changes: {
        varTree: (prev) => {
          const world = prev?.世界 || {};
          const book = world.游走册 || {};
          const cur = book[npcName];
          if (!cur) return prev;
          return { ...prev, 世界: { ...world, 游走册: { ...book, [npcName]: { ...cur, carrySnapshot: [...(cur.carrySnapshot || []), entry] } } } };
        },
      },
    };
  }
  return {
    where,
    changes: {
      varTree: (prev) => {
        const chars = prev?.角色 || {};
        const cur = chars[npcName] || {};
        return { ...prev, 角色: { ...chars, [npcName]: { ...cur, 收到的礼: [...(cur.收到的礼 || []), entry] } } };
      },
    },
  };
}

// 轮换离场不丢礼：过路人、池客、冒险者换班时旧副本整个从 room.npcs 清掉，身上收的礼
// 跟着没了。这里把离场者身上带 gift 记号的东西寄存到 pending[名]，再把在场者名下
// 寄存的礼还到身上（按 id 去重，不会还出双份）。返回新的在场名单和剩余寄存账。
const giftId = (e) => (e && typeof e === "object" ? e.id : null);
export function keepGiftsAcrossRotation({ departing = [], present = [], ledger = {} }) {
  const pending = {};
  for (const [name, row] of Object.entries(ledger || {})) {
    if (Array.isArray(row?.收到的礼) && row.收到的礼.length) pending[name] = [...row.收到的礼];
  }
  for (const npc of departing) {
    const gifts = (npc?.carriedItems || []).filter((e) => e?.gift && !e.sold && !e.stolen && !e.dropped);
    if (!npc?.name || !gifts.length) continue;
    const have = new Set((pending[npc.name] || []).map(giftId));
    pending[npc.name] = [...(pending[npc.name] || []), ...gifts.filter((e) => !have.has(giftId(e)))];
  }
  const restored = new Set();
  const npcs = present.map((npc) => {
    const owed = pending[npc?.name];
    if (!owed?.length) return npc;
    restored.add(npc.name);
    const have = new Set((npc.carriedItems || []).map(giftId));
    const back = owed.filter((e) => !have.has(giftId(e)));
    return back.length ? { ...npc, carriedItems: [...(npc.carriedItems || []), ...back.map((e) => ({ ...e }))] } : npc;
  });
  for (const name of restored) delete pending[name];
  return { npcs, pending, restored };
}

// 背包里按 id 优先、名字退化找到并摘掉这件东西。找不到返回 null。
export function takeFromInv(inv, item) {
  const list = inv || [];
  const id = typeof item === "object" ? item?.id : null;
  const name = typeof item === "string" ? item : item?.name;
  let index = id != null ? list.findIndex((e) => typeof e === "object" && e?.id === id) : -1;
  if (index < 0) index = list.findIndex((e) => (typeof e === "string" ? e : e?.name) === name);
  if (index < 0) return null;
  return { item: list[index], nextInv: [...list.slice(0, index), ...list.slice(index + 1)] };
}

// NPC 送出一件自家家当：在他实际所在处把那件东西标 dropped（与 deliverItemChanges 同寻址）。
const markGiven = (list, name) => {
  let hit = false;
  return (list || []).map((e) => {
    if (hit || !e || e.name !== name || e.stolen || e.dropped || e.sold) return e;
    hit = true;
    return { ...e, dropped: true };
  });
};
const markNpc = (n, npcName, name) => (sameNpc(n, npcName) && Array.isArray(n.carriedItems) ? { ...n, carriedItems: markGiven(n.carriedItems, name) } : n);

// NPC 当前的活货架（已实例化的随身）；尚未实例化返回 null，由调用方退回人物定义。
export function liveCarryOf(state, npcName) {
  const where = locateRecipient(state, npcName);
  if (where.kind === "room") return (state.room.npcs.find((n) => sameNpc(n, npcName)) || {}).carriedItems || null;
  if (where.kind === "companion") return state.companionState?.[where.key]?.data?.carriedItems || null;
  if (where.kind === "roomCache") return ((state.roomCache[where.district]?.npcs || []).find((n) => sameNpc(n, npcName)) || {}).carriedItems || null;
  if (where.kind === "wander") return state.varTree.世界.游走册[npcName]?.carrySnapshot || null;
  return null;
}

export function takeFromNpcChanges(state, npcName, itemName) {
  const where = locateRecipient(state, npcName);
  if (where.kind === "room") return { room: (prev) => ({ ...prev, npcs: (prev?.npcs || []).map((n) => markNpc(n, npcName, itemName)) }) };
  if (where.kind === "companion") {
    return {
      companionState: (prev) => {
        const slot = prev?.[where.key];
        if (!Array.isArray(slot?.data?.carriedItems)) return prev;
        return { ...prev, [where.key]: { ...slot, data: { ...slot.data, carriedItems: markGiven(slot.data.carriedItems, itemName) } } };
      },
    };
  }
  if (where.kind === "roomCache") {
    return {
      roomCache: (prev) => {
        const cached = prev?.[where.district];
        if (!cached) return prev;
        return { ...prev, [where.district]: { ...cached, npcs: (cached.npcs || []).map((n) => markNpc(n, npcName, itemName)) } };
      },
    };
  }
  if (where.kind === "wander") {
    return {
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const cur = world.游走册?.[npcName];
        if (!Array.isArray(cur?.carrySnapshot)) return prev;
        return { ...prev, 世界: { ...world, 游走册: { ...world.游走册, [npcName]: { ...cur, carrySnapshot: markGiven(cur.carrySnapshot, itemName) } } } };
      },
    };
  }
  return {};
}

// 两组函数式 changes 按 key 依次叠写（先 base 后 extra）。
export function mergeChangeSets(base = {}, extra = {}) {
  const out = { ...base };
  for (const [key, update] of Object.entries(extra)) {
    const prev = out[key];
    out[key] = prev === undefined ? update : (value) => {
      const mid = typeof prev === "function" ? prev(value) : prev;
      return typeof update === "function" ? update(mid) : update;
    };
  }
  return out;
}

// NPC 自家家当实例化成可领取的礼（兵器护甲经 makeNamedItem 补攻防，品阶/描述保留家当原样）。
export function npcGiftEntry(item, npcName, now = 0, id) {
  const { tags: _tags, ...own } = item || {};
  return carryEntryOf({ ...(makeNamedItem(own.name) || {}), ...own, id }, npcName, now);
}

// 送礼落账：NPC 那边摘掉这件 + 人情账记一笔（COOK-6，账在 varTree.世界.人情）。
export function npcGiftChanges(state, npcName, { item, tier, source = "npcGift", day = 0 }) {
  return mergeChangeSets(takeFromNpcChanges(state, npcName, item.name), {
    varTree: (vt) => withFavorLedger(vt, (l) => recordNpcGift(l, { npcName, day, item, tier, source })),
  });
}
