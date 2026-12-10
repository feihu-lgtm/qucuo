// LORE-1c：赛场边跨界换物——纯判门与原子结算（domain 层）。
// 设计稿 §3.4：身怀紫/红神兵，厨道人物以传世锅具求置换（神兵换奇物）。
// 铁律：对手须名册真实 NPC 且同屋在场（isNpcVisibleInInnerRoom 与抄录同闸）；
// 酬物须真实在对方随身（liveCarryOf），神兵经 npcTrade/itemDelivery 既有通道进对方携带——物物守恒不凭空；
// 每 NPC 一单终局（ai:false 账本防复刷）；AI 只叙事，失败零状态；logs 只纯事实行，文学句只进 narrationPrompt。
import { resolveNpcById, resolveNpcIdByName } from "../npc/resolveNpcById.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { CATALOG, makeItemSmart } from "../../data/items/catalog.js";
import { makeItem } from "../economy/equipment.js";
import { carryEntryOf, deliverItemChanges, takeFromNpcChanges, liveCarryOf, mergeChangeSets } from "../npc/itemDelivery.js";
import { itemTierFact } from "../../data/items/tierNames.js";

// 换物名册：want=玩家神兵品阶门槛，give=对方随身真物（守卫测试锁：名册真实+carry 真带）。
export const SWAP_OFFERS = Object.freeze([
  Object.freeze({ npcName: "孟三娘", give: "孟记熟铁炒锅", wantQuality: ["紫", "红"],
    hint: "女铁匠盯上你腰间的神兵——好钢难得，她愿拿自家打的熟铁炒锅换。" }),
  Object.freeze({ npcName: "阿姆曲珍", give: "熊山陶炖罐", wantQuality: ["紫", "红"],
    hint: "熊山屠婆看中了你的兵刃，愿以十年老汤的陶炖罐相换。" }),
  Object.freeze({ npcName: "谢竹溪", give: "竹编蒸笼（三层）", wantQuality: ["红"],
    hint: "煎铛书生只对传世红兵动心——三层竹蒸笼是他压箱的诚意。" }),
]);

export const swapLedgerOf = (state) => state?.varTree?.世界?.跨界换物 || {};

const catalogHas = (name) => CATALOG.some((e) => e.name === name);

export function offerOfNpc(npc) {
  return SWAP_OFFERS.find((o) => o.npcName === npc?.name) || null;
}

// 玩家背包里可押的神兵：weapon 且品阶达标且未装备；text 点名时须名实相符（Review 修：不得闷头拿第一件）
export function swappableWeaponOf(inv, qualities, text = "") {
  const pool = (inv || []).filter((it) => typeof it === "object" && it?.category === "weapon"
    && qualities.includes(it?.quality) && !it?.equipped);
  if (!pool.length) return null;
  if (text) {
    const named = pool.find((it) => text.includes(it.name));
    if (named) return named;
    // 点了名但不是可押兵器（不存在/品阶不够/装备中）——如实拒，不暗换
    const anyWeaponNamed = (inv || []).some((it) => typeof it === "object" && it?.category === "weapon" && text.includes(it?.name));
    if (anyWeaponNamed) return { mismatch: true };
  }
  return pool[0];
}

// 同屋在场闸：与抄录同一在场口径
export function isNpcPresentHere(state, npc) {
  const roomNpcs = state?.room?.npcs || [];
  return roomNpcs.some((n) => n?.name === npc?.name && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, n));
}

export function gateCrossSwap(state, npc, text = "") {
  if (!npc?.name || !resolveNpcById(npc.id || resolveNpcIdByName(npc.name) || npc.name)) {
    return { pass: false, refuse: "此地没有这位人物" };
  }
  if (!isNpcPresentHere(state, npc)) return { pass: false, refuse: `${npc.name}不在此地` };
  const offer = offerOfNpc(npc);
  if (!offer) return { pass: false, refuse: `${npc.name}无意换物` };
  if (!catalogHas(offer.give)) return { pass: false, refuse: "酬物名录缺位" }; // 结构性不应命中，测试锁
  if (swapLedgerOf(state)[npc.name]) return { pass: false, refuse: "已换过（终局幂等）" };
  // 酬物须真实在对方随身——不在（被偷/已易手）如实拒，不凭空造
  const carry = liveCarryOf(state, npc.name) || [];
  if (!carry.some((it) => it?.name === offer.give && !it?.stolen && !it?.dropped && !it?.sold)) return { pass: false, refuse: `${npc.name}身边没有${offer.give}` };
  const weapon = swappableWeaponOf(state.inv, offer.wantQuality, text);
  if (!weapon || weapon.mismatch) return { pass: false, refuse: "没有拿得出手又舍得放手的神兵" };
  return { pass: true, offer, weapon };
}

// 原子结算：神兵出包进对方真实携带（itemDelivery 与赠礼/交易同通道），酬物出对方随身入玩家背包——
// 物物双向守恒、银两分文不动（char 不写上）、首件匹配不多删（Review 修）。
export function adjudicateCrossSwap(state, npc, { text = "", now = 0 } = {}) {
  const gate = gateCrossSwap(state, npc, text);
  if (!gate.pass) return { logs: [{ t: "sys", text: `  换物未成：${gate.refuse}。` }], kind: "blocked" };
  const { offer, weapon } = gate;
  const day = Math.floor(Number(state?.time || 0) / 24);
  // 玩家背包：只移除首件匹配（同名两把只走一把），酬物名录落地入包
  const invChange = (prev) => {
    let removed = false;
    const out = (prev || []).filter((it) => {
      if (!removed && it === weapon) { removed = true; return false; }
      return true;
    });
    if (!removed) {
      // 引用未命中（重序列化档）——退到首个同名同品未装备件，仍只走一件
      let softRemoved = false;
      const out2 = (prev || []).filter((it) => {
        if (!softRemoved && typeof it === "object" && it?.name === weapon.name && it?.category === "weapon" && !it?.equipped) {
          softRemoved = true; return false;
        }
        return true;
      });
      const goods = makeItemSmart({ name: offer.give }, makeItem);
      goods.swappedFrom = npc.name;
      return [...out2, goods];
    }
    const goods = makeItemSmart({ name: offer.give }, makeItem);
    goods.swappedFrom = npc.name;
    return [...out, goods];
  };
  // 对方携带：酬物出（takeFromNpcChanges）、神兵进（deliverItemChanges 同 npcTrade 通道）
  const giveOut = takeFromNpcChanges(state, npc.name, offer.give);
  const receiveIn = deliverItemChanges(state, npc.name, carryEntryOf({ ...weapon }, npc.name, now))?.changes || {};
  const ledgerChange = {
    varTree: (prev) => {
      const next = { ...(prev || {}) };
      next.世界 = { ...(next.世界 || {}) };
      next.世界.跨界换物 = { ...(next.世界.跨界换物 || {}), [npc.name]: { gave: weapon.name, got: offer.give, day } };
      return next;
    },
  };
  const changes = mergeChangeSets({ inv: invChange }, mergeChangeSets(giveOut, mergeChangeSets(receiveIn, ledgerChange)));
  return {
    kind: "adjudicated",
    changes,
    logs: [
      { t: "sys", text: `  换物两讫：「${weapon.name}」归${npc.name}，「${offer.give}」归你——银两未动。` },
    ],
    narrationPrompt: `${npc.name}看中了玩家身上的「${weapon.name}」（${itemTierFact(weapon)}的神兵），提出以随身「${offer.give}」置换。玩家应允，两人当场验货两讫。请写这场以物易物的场面——${offer.hint}`,
  };
}
