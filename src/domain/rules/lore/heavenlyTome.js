// LORE-1 《三江天烹录》三卷动态归属账本（L1-a）。
// 铁律：①任一时刻每卷恰一主（玩家或真实 NPC），全图卷册物件恒 3（借阅抄录不复制）；
// ②转手只经真实事件 cause∈{换物/击败/赠与/借阅归还/偷窃}，由调用方走 applyResult 落账；
// ③账本 varTree.世界.天烹录 ai:false（fields.js 已登记），纯事实零叙事。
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

export const TOME_CAUSES = Object.freeze(["换物", "击败", "赠与", "借阅归还", "偷窃"]);

export function tomeLedgerOf(varTree) {
  const cur = varTree?.世界?.天烹录;
  if (cur && typeof cur === "object" && SCROLL_IDS.every((s) => cur[s]?.holderId)) {
    return { shu: { ...cur.shu }, zang: { ...cur.zang }, dian: { ...cur.dian } };
  }
  // 旧档/新档初始化：按初始归属落账（读档兼容——无账本字段时补种，不炸档）
  return { shu: { ...INITIAL_HOLDERS.shu }, zang: { ...INITIAL_HOLDERS.zang }, dian: { ...INITIAL_HOLDERS.dian } };
}

// 归属转移纯函数：返回新账本；非法 cause/未知卷/持卷人不符一律拒写（返回 null）。
// from 校验：当前持有者与声明的转出方必须一致（防隔空转账）——借阅归还除外（归还方是借用人）。
export function transferScroll(ledger, scroll, { to, cause, from }) {
  if (!SCROLL_IDS.includes(scroll)) return null;
  if (!TOME_CAUSES.includes(cause)) return null;
  if (!to || !to.holderKind || !to.holderId) return null;
  if (!["player", "npc"].includes(to.holderKind)) return null;
  const cur = ledger?.[scroll];
  if (!cur?.holderId) return null;
  if (cause !== "借阅归还" && from && (from.holderId !== cur.holderId || from.holderKind !== cur.holderKind)) return null;
  return { ...ledger, [scroll]: { holderKind: to.holderKind, holderId: to.holderId } };
}

// 唯一归属不变量：返回违规数组（空=通过）。playerInv 为玩家背包物件数组（可选）。
// ①每卷恰一主且 holderKind 合法；②账本三卷齐全无多卷；③持有卷物件数与账本一致（全图恒 3）：
//   玩家背包里的卷册数 + NPC 持有数（账本 npc 卷数）== 3，且玩家持有卷册须与账本玩家卷一一对应。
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
  // 玩家背包卷册实物核对：实物存在当且仅当账本记玩家持有
  const invScrolls = (playerInv || []).filter((it) => it?.scrollId && SCROLL_IDS.includes(it.scrollId));
  const playerLedgerScrolls = SCROLL_IDS.filter((s) => ledger[s]?.holderKind === "player");
  for (const it of invScrolls) {
    if (!playerLedgerScrolls.includes(it.scrollId)) violations.push(`背包有${it.scrollId}卷实物但账本非玩家持有`);
  }
  for (const s of playerLedgerScrolls) {
    if (!invScrolls.some((it) => it.scrollId === s)) violations.push(`账本记玩家持有${s}卷但背包无实物`);
  }
  // 同名实物不得超 1 件（借阅抄录不复制）
  for (const s of SCROLL_IDS) {
    const cnt = invScrolls.filter((it) => it.scrollId === s).length;
    if (cnt > 1) violations.push(`${s}卷实物重复×${cnt}`);
  }
  return violations;
}

// 世界规则：账本缺失/残缺时按初始归属补种（旧档不炸、新档自动落账），经 applyResult 写回。
// deps 只在账本存在性变化时重跑；补种后 deps 变 1，此后零开销。
export const tomeLedgerRule = {
  id: "lore.tome-ledger",
  deps: (state) => [state.varTree?.世界?.天烹录 ? 1 : 0],
  run(state) {
    if (state.varTree?.世界?.天烹录) return null;
    const ledger = tomeLedgerOf(state.varTree);
    return { changes: { varTree: (prev) => ({ ...prev, 世界: { ...prev.世界, 天烹录: ledger } }) } };
  },
};
