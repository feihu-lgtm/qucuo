// LORE-1 《三江天烹录》三卷动态归属账本（L1-a）。
// 铁律：①任一时刻每卷恰一主（玩家或真实 NPC），全图卷册物件恒 3（借阅抄录不复制）；
// ②转手只经真实事件 cause∈{换物/击败/赠与/借阅抄录/偷窃}，由调用方走 applyResult 落账；
// ③账本 varTree.世界.天烹录 ai:false（fields.js 已登记），纯事实零叙事。
import { resolveNpcById, resolveNpcIdByName } from "../npc/resolveNpcById.js";
import { carryEntryOf, deliverItemChanges, mergeChangeSets } from "../npc/itemDelivery.js";

export const SCROLL_IDS = Object.freeze(["shu", "zang", "dian"]);
export const SCROLL_ITEM_NAMES = Object.freeze({
  shu: "《三江天烹录·蜀卷》",
  zang: "《三江天烹录·藏卷》",
  dian: "《三江天烹录·滇卷》",
});

// 初始归属：设计稿未点名持卷人；按协调者口径选 origin/main 现存同据点最接近真实 NPC。
// 蜀卷→锦官城 苏酥（resident_su_su，锦官城食行当家）；藏卷→喇嘛庙 药堂师父（resident_yaotang_shifu，
// 雪鼎药膳最近者）；滇卷→雾隐寨五仙教 巫婆婆（resident_wupopo，百草毒理最近者）。
export const INITIAL_HOLDERS = Object.freeze({
  shu: { holderKind: "npc", holderId: "resident_su_su" },
  zang: { holderKind: "npc", holderId: "resident_yaotang_shifu" },
  dian: { holderKind: "npc", holderId: "resident_wupopo" },
});

// 设计稿五件。「借阅抄录」不是转移：抄录只落研读事实标记、归属不变（账本 no-op），
// 由调用方据返回值 sameHolder:true 落研读事实；其余四件为真实转手。
export const TOME_CAUSES = Object.freeze(["换物", "击败", "赠与", "借阅抄录", "偷窃"]);

export function tomeLedgerOf(varTree) {
  const cur = varTree?.世界?.天烹录;
  // 合并语义：已有键保留，缺失键按初始归属补（残卷账本读档不丢已有归属）
  const out = {};
  for (const s of SCROLL_IDS) {
    out[s] = cur?.[s]?.holderId ? { ...cur[s] } : { ...INITIAL_HOLDERS[s] };
  }
  return out;
}

// 归属转移纯函数：返回 { ledger, transferred }；非法一律 null。
// 硬规则：from 必填且须与当前持有者账实相符（防隔空转账）；to 与当前持有者相同拒写；
// to.holderKind=npc 须能在名册 resolveNpcById 解析为真实 NPC；借阅抄录不转手（transferred:false）。
export function transferScroll(ledger, scroll, { to, cause, from }) {
  if (!SCROLL_IDS.includes(scroll)) return null;
  if (!TOME_CAUSES.includes(cause)) return null;
  if (!to || !to.holderKind || !to.holderId) return null;
  if (!["player", "npc"].includes(to.holderKind)) return null;
  if (!from || !from.holderKind || !from.holderId) return null; // from 必填
  const cur = ledger?.[scroll];
  if (!cur?.holderId) return null;
  if (from.holderId !== cur.holderId || from.holderKind !== cur.holderKind) return null; // 账实必须相符
  if (to.holderKind === cur.holderKind && to.holderId === cur.holderId) return null; // 同主拒写
  if (to.holderKind === "npc" && !resolveNpcById(to.holderId)) return null; // 必须真实 NPC
  if (cause === "借阅抄录") return { ledger: { ...ledger }, transferred: false }; // 抄录不转手
  return { ledger: { ...ledger, [scroll]: { holderKind: to.holderKind, holderId: to.holderId } }, transferred: true };
}

// 唯一归属不变量：返回违规数组（空=通过）。playerInv 为玩家背包物件数组（可选）。
export function validateTomeInvariant(varTree, playerInv = []) {
  const violations = [];
  const ledger = varTree?.世界?.天烹录;
  if (!ledger || typeof ledger !== "object") return ["天烹录账本缺失"];
  const keys = Object.keys(ledger).filter((k) => ledger[k]?.holderId);
  for (const s of SCROLL_IDS) {
    if (!ledger[s]?.holderId) violations.push(`${s}卷无归属`);
    else if (!["player", "npc"].includes(ledger[s].holderKind)) violations.push(`${s}卷持有者类型非法`);
  }
  for (const k of keys) if (!SCROLL_IDS.includes(k)) violations.push(`未知卷册键${k}`);
  const invScrolls = (playerInv || []).filter((it) => it?.scrollId && SCROLL_IDS.includes(it.scrollId));
  const playerLedgerScrolls = SCROLL_IDS.filter((s) => ledger[s]?.holderKind === "player");
  for (const it of invScrolls) {
    if (!playerLedgerScrolls.includes(it.scrollId)) violations.push(`背包有${it.scrollId}卷实物但账本非玩家持有`);
  }
  for (const s of playerLedgerScrolls) {
    if (!invScrolls.some((it) => it.scrollId === s)) violations.push(`账本记玩家持有${s}卷但背包无实物`);
  }
  for (const s of SCROLL_IDS) {
    const cnt = invScrolls.filter((it) => it.scrollId === s).length;
    if (cnt > 1) violations.push(`${s}卷实物重复×${cnt}`);
  }
  return violations;
}

// 世界规则：账本缺失或残缺（缺卷）时按初始归属补种（合并语义不丢已有归属），经 applyResult 写回。
export const tomeLedgerRule = {
  id: "lore.tome-ledger",
  deps: (state) => {
    const cur = state.varTree?.世界?.天烹录;
    const complete = cur && SCROLL_IDS.every((s) => cur[s]?.holderId);
    return [complete ? 1 : 0];
  },
  run(state) {
    const cur = state.varTree?.世界?.天烹录;
    if (cur && SCROLL_IDS.every((s) => cur[s]?.holderId)) return null;
    const ledger = tomeLedgerOf(state.varTree);
    return { changes: { varTree: (prev) => ({ ...prev, 世界: { ...prev.世界, 天烹录: ledger } }) } };
  },
};

// 持卷人实物补种：账在物在——当前持有 NPC 在场而随身无卷，经 itemDelivery 既有通道补入携带。
// 自愈幂等（有了就不再出 changes）；偷窃/转手后实物随既有通道流动，本规则只补「账有物无」的初始态。
export const tomeHolderCarryRule = {
  id: "lore.tome-holder-carry",
  deps: (state) => [
    state.room?.name,
    ...(state.room?.npcs || []).map((n) => `${n?.name}:${(n?.carriedItems || []).length}`),
    JSON.stringify(state.varTree?.世界?.天烹录 || {}),
  ],
  run(state) {
    const ledger = tomeLedgerOf(state.varTree);
    const roomNpcs = state.room?.npcs || [];
    if (!roomNpcs.length) return null;
    const patches = [];
    for (const scroll of SCROLL_IDS) {
      const holder = ledger[scroll];
      if (holder?.holderKind !== "npc") continue;
      const npc = roomNpcs.find((n) => n?.id === holder.holderId || resolveNpcIdByName(n?.name) === holder.holderId);
      if (!npc) continue;
      const itemName = SCROLL_ITEM_NAMES[scroll];
      const carry = npc.carriedItems || [];
      if (carry.some((it) => (it?.name === itemName || it?.scrollId === scroll) && !it?.stolen && !it?.dropped && !it?.sold)) continue;
      patches.push({ npcName: npc.name, itemName, scroll });
    }
    if (!patches.length) return null;
    // 逐件经 deliverItemChanges 落账（room/roomCache/游走册同寻址），mergeChangeSets 叠写
    let merged = {};
    for (const p of patches) {
      const entry = carryEntryOf({ name: p.itemName, category: "misc", quality: "红", scrollId: p.scroll, uniqueArtifact: true, noShop: true, noGift: true, noRandomDrop: true }, p.npcName, 0);
      merged = mergeChangeSets(merged, deliverItemChanges(state, p.npcName, entry)?.changes || {});
    }
    return { changes: merged };
  },
};
