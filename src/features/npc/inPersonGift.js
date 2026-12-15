// 当面赠礼（12-16 玩家定案「好朋友就要给礼物」）：同屋的熟人、随你同行的伙伴，
// 交情到「相识」偶尔递一样吃食，到「交好」及以上见面就常常塞一件心意。
// 礼只取此人身份家当，档位、单人 7 天冷却、全图一日 2 件仍由人情账（planNpcGift）裁定——与来信附礼同一本账。
// 只落一行事实（谁给了什么），怎么递、说什么留给主叙事去写，不写预制台词。
import { GIFT_TIERS, planNpcGift, readFavorLedger } from "../../domain/rules/life/favorLedger.js";
import { liveCarryOf, npcGiftChanges, npcGiftEntry, mergeChangeSets } from "../../domain/rules/npc/itemDelivery.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { isTravelingWithYou } from "../../domain/rules/companion/companion.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { itemTier } from "../../domain/data/items/tierNames.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";

export const IN_PERSON_GIFT_CHANCE = { acquainted: 0.25, friend: 0.7 };

const dayOf = (t) => Math.floor((Number(t) || 0) / 24);

function seeded(seed) {
  let x = (Math.floor(seed) >>> 0) || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

// 眼前有交情、能当面递东西的人：同屋看得见的熟人 + 随你同行的伙伴（坐骑兽形不算）
export function giftGiversHere(state) {
  const known = new Set(state?.varTree?.世界?.已认识人物 || []);
  const room = state?.room || {};
  const names = new Set();
  for (const npc of room.npcs || []) {
    if (!npc?.name || npc.beast || !known.has(npc.name)) continue;
    if (isNpcVisibleInInnerRoom(room.name, state?.innerRoomName ?? null, npc)) names.add(npc.name);
  }
  for (const name of known) if (isTravelingWithYou(state?.companionState, name)) names.add(name);
  return [...names].map((name) => ({ name, aff: Number(state?.varTree?.角色?.[name]?.好感度) || 0 }))
    .filter((g) => g.aff >= GIFT_TIERS[0].min)
    .sort((a, b) => b.aff - a.aff);
}

export function planInPersonGift(state, rng = Math.random) {
  const day = dayOf(state?.time);
  for (const giver of giftGiversHere(state)) {
    const chance = giver.aff >= GIFT_TIERS[1].min ? IN_PERSON_GIFT_CHANCE.friend : IN_PERSON_GIFT_CHANCE.acquainted;
    if (rng() >= chance) continue;
    const npc = findNpcObject(state, giver.name, importedRegistry);
    if (!npc || npc.beast) continue;
    const plan = planNpcGift({
      ledger: readFavorLedger(state.varTree), npc, npcName: giver.name, affection: giver.aff, day,
      source: "npcGift", rng, live: liveCarryOf(state, giver.name),
    });
    if (!plan.ok) continue;
    const entry = npcGiftEntry(plan.item, giver.name, state.time || 0, `inperson_gift_${giver.name}_${state.time || 0}`);
    return {
      changes: mergeChangeSets(
        npcGiftChanges(state, giver.name, { item: plan.item, tier: plan.tier, day }),
        { inv: (prev) => [...(Array.isArray(prev) ? prev : []), entry] },
      ),
      logs: [{ t: "item", text: `  🎁 ${giver.name}当面赠你「${entry.name}」（${itemTier(entry).name}·${plan.tier.label}之礼）` }],
    };
  }
  return null;
}

// 世界规则：每进一处地方、每过一个时辰各掷一次签；同一刻至多一人送礼
export const inPersonGiftRule = {
  id: "npc.in-person-gift",
  deps: (state) => [state?.room?.name, state?.innerRoomName ?? null, Math.floor((Number(state?.time) || 0) / 2)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null;
    return planInPersonGift(state, seeded((Number(state?.time) || 0) * 2246822519 + String(state?.innerRoomName || "").length));
  },
};
