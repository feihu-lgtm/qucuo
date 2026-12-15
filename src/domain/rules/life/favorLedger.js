// 人情账（LIFE-1，设计稿 §2.4）：专记「欠与还」，与好感度/心账/宿敌谱并存不替代。
// 落账 varTree.世界.人情 = [{ from, to, kind, weight, day, reason, settled }]。
//
//   from  = 施恩者（谁给的人情）
//   to    = 欠债者（谁欠下的）；玩家侧固定记 PLAYER_ID
//   kind  = gift 随礼 / help 帮厨救场 / guard 护场挡灾 / life 救命之恩 / loan 周转借银
//   weight= 人情分量（1 寻常、2 厚重、3 救命/倾家级）
//   day   = 记账时的游戏日（time÷24）
//   settled = 是否已还
//
// 只收不还的代价：欠着交好以上（好感 ≥60）人物的人情，过了宽限期仍不还，
// 好感按游戏日缓慢回落——回落量按逾期未还 entries 的 weight 合计、每人每日封顶。
import { CATALOG_INDEX } from "../../data/items/catalog.js";

export const FAVOR_PATH = ["世界", "人情"];
export const PLAYER_ID = "玩家";

export const FAVOR_KINDS = ["gift", "help", "guard", "life", "loan"];

// 账本上上限：滚动汇总防存档膨胀——先挤已结清的旧账，再挤最旧的账。
export const FAVOR_CAP = 200;
// 宽限期（游戏日）：记账未满此天数不算「拖欠」，不触发回落。
export const FAVOR_GRACE_DAYS = 30;
// 回落参数：触发线（交好）、每人每日回落封顶。
export const FAVOR_DECAY_TRIGGER = 60;
export const FAVOR_DECAY_DAILY_CAP = 3;

// 读账：旧档无字段不炸——非数组按空账，坏条目（缺 from/to/kind）滤掉。
export function readFavorLedger(varTree) {
  const raw = varTree?.世界?.人情;
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && typeof e.from === "string" && typeof e.to === "string" && FAVOR_KINDS.includes(e.kind));
}

// 记一笔：返回新账。weight 夹 [1,3]，day 取整；超上限先挤 settled 旧账再挤最旧。
export function recordFavor(ledger, { from, to, kind, weight = 1, day = 0, reason = "", source, item, settled = false }) {
  if (!FAVOR_KINDS.includes(kind)) throw new TypeError(`未知人情种类: ${kind}`);
  if (!from || !to) throw new TypeError("人情账必须有施恩者与欠债者");
  const entry = {
    from, to, kind,
    weight: Math.max(1, Math.min(3, Math.round(Number(weight) || 1))),
    day: Math.max(0, Math.floor(Number(day) || 0)),
    reason: String(reason || ""),
    settled: !!settled,
    ...(source ? { source: String(source) } : {}),
    ...(item ? { item: String(item) } : {}),
  };
  let next = [...ledger, entry];
  if (next.length > FAVOR_CAP) {
    // 先挤已结清的（最旧优先）
    const settledIdx = next.findIndex((e) => e.settled);
    if (settledIdx >= 0) next = next.filter((_, i) => i !== settledIdx);
    else next = next.slice(next.length - FAVOR_CAP);
  }
  return next;
}

// 还账：把 from→to 方向上未结的账标记为已还（可按 kind 收窄）。
// 返回新账；无匹配原样返回。
export function settleFavor(ledger, { from, to, kind } = {}) {
  let hit = false;
  const next = ledger.map((e) => {
    if (e.settled || e.from !== from || e.to !== to) return e;
    if (kind && e.kind !== kind) return e;
    hit = true;
    return { ...e, settled: true };
  });
  return hit ? next : ledger;
}

// 玩家欠某人的未结人情（to=PLAYER_ID 且 from 为该人）。
export function playerDebtsTo(ledger, npcName) {
  return ledger.filter((e) => e.from === npcName && e.to === PLAYER_ID && !e.settled);
}

// 逾期未还合计：对每个人统计「过宽限期仍未还」的 weight 总和。
// 返回 Map: npcName -> { weight, count, oldestDay }
export function overdueDebts(ledger, day) {
  const out = new Map();
  const today = Math.floor(Number(day) || 0);
  for (const e of ledger) {
    if (e.settled || e.to !== PLAYER_ID) continue;
    if (today - e.day < FAVOR_GRACE_DAYS) continue;
    const cur = out.get(e.from) || { weight: 0, count: 0, oldestDay: e.day };
    cur.weight += e.weight;
    cur.count += 1;
    cur.oldestDay = Math.min(cur.oldestDay, e.day);
    out.set(e.from, cur);
  }
  return out;
}

// 每日好感回落结算（纯函数）：
// 输入人情账、当前日、各 NPC 好感度表（{ name: favor }），
// 返回 { name: loss }——只收不还且好感在交好线以上才回落；
// 回落量 = min(逾期 weight 合计, FAVOR_DECAY_DAILY_CAP)，不抹低于 0。
export function favorDecayOf(ledger, day, favorMap = {}) {
  const out = {};
  for (const [name, stat] of overdueDebts(ledger, day)) {
    const favor = Number(favorMap[name]) || 0;
    if (favor < FAVOR_DECAY_TRIGGER) continue;
    const loss = Math.min(stat.weight, FAVOR_DECAY_DAILY_CAP, favor);
    if (loss > 0) out[name] = loss;
  }
  return out;
}

// ── COOK-6 四档关系赠礼（设计稿 §2.4 修订②：并入人情账，不另起赠礼账）──
// NPC 送玩家的礼一律记进本账：from=NPC、to=PLAYER_ID、kind=gift，并带 source 区分
//   npcGift    主动赠礼（来信附礼）——单人 7 天至多 1 次
//   returnGift 回礼（收了玩家的礼回赠）——落账即结清，不算玩家欠债
// 两种都占全图日限（每游戏日至多 2 件）。礼物只取该 NPC 的身份家当（随身/可偷清单），不凭空生成。
export const NPC_GIFT_COOLDOWN_DAYS = 7;
export const NPC_GIFT_DAILY_CAP = 2;
export const NPC_GIFT_SOURCES = Object.freeze(["npcGift", "returnGift"]);

const QUALITY_RANK = ["白", "绿", "蓝", "紫", "橙", "红"];
const rankOf = (q) => Math.max(0, QUALITY_RANK.indexOf(q || "白"));

export const GIFT_TIERS = Object.freeze([
  // 12-16 玩家定案：门槛整体放低，交好就该送礼（原 30/60/80/95）
  Object.freeze({ id: "acquainted", label: "相识", min: 20, maxQuality: "白", foodOnly: true, weight: 1 }),
  Object.freeze({ id: "close", label: "交好", min: 45, maxQuality: "蓝", weight: 1 }),
  Object.freeze({ id: "sworn", label: "莫逆", min: 70, maxQuality: "紫", weight: 2 }),
  Object.freeze({ id: "lifebound", label: "生死之交", min: 90, maxQuality: "红", weight: 3 }),
]);

export function giftTierOf(affection) {
  const a = Number(affection);
  if (!Number.isFinite(a)) return null;
  return GIFT_TIERS.findLast((t) => a >= t.min) || null;
}

// 全图日限 + 单人冷却。返回 { ok, reason }。
export function npcGiftGate(ledger, { npcName, day = 0, source = "npcGift" } = {}) {
  const today = Math.floor(Number(day) || 0);
  const gifts = ledger.filter((e) => NPC_GIFT_SOURCES.includes(e.source));
  if (gifts.filter((e) => e.day === today).length >= NPC_GIFT_DAILY_CAP) return { ok: false, reason: "dailyCap" };
  if (source === "npcGift" && gifts.some((e) => e.source === "npcGift" && e.from === npcName && today - e.day < NPC_GIFT_COOLDOWN_DAYS)) {
    return { ok: false, reason: "cooldown" };
  }
  return { ok: true };
}

const QUEST_TAGS = ["任务", "信物", "印信"];
const isFood = (it) => it.category === "food" || (it.tags || []).includes("食品");

// 身份家当：活货架（已实例化的随身）优先，否则取人物定义的 carry/carriedItems，再并入 stealables。
// 剔除：被偷/已送出/已卖/穿在身上/玩家送来的礼/坐骑/任务信物类/不可卖/此人已送过的。
export function identityGoodsOf(npc, { live = null, given = [] } = {}) {
  const base = Array.isArray(live) ? live : (npc?.carriedItems || npc?.carry || []);
  const out = [];
  const seen = new Set(given);
  const push = (raw) => {
    if (!raw?.name || seen.has(raw.name)) return;
    if (raw.stolen || raw.dropped || raw.sold || raw.equipped || raw.gift || raw.slot === "mount") return;
    const def = CATALOG_INDEX[raw.name] || {};
    const tags = raw.tags || def.tags || [];
    if (tags.some((t) => QUEST_TAGS.some((k) => String(t).includes(k)))) return;
    if (raw.unsellable === true || def.unsellable === true || raw.sellable === false) return;
    seen.add(raw.name);
    out.push({ ...def, ...raw, category: raw.category || def.category || "misc", quality: raw.quality || def.quality || "白", tags });
  };
  base.forEach(push);
  if (!Array.isArray(live)) {
    for (const e of npc?.stealables?.equipment || []) push({ quality: "绿", ...e });
    for (const d of npc?.stealables?.sundries || []) push({ category: "misc", quality: "白", ...d });
  }
  return out;
}

// 从家当里按档挑一件：相识档只送最便宜的吃食；其余档取不超过本档上限的最高品阶，同阶按 rng 选。
export function pickIdentityGift(goods, tier, rng = () => 0, preferName = null) {
  if (!tier) return null;
  const cap = rankOf(tier.maxQuality);
  const eligible = goods.filter((g) => rankOf(g.quality) <= cap && (!tier.foodOnly || isFood(g)));
  if (!eligible.length) return null;
  if (preferName) {
    const hit = eligible.find((g) => g.name === preferName);
    if (hit) return hit;
  }
  if (tier.foodOnly) return [...eligible].sort((a, b) => rankOf(a.quality) - rankOf(b.quality))[0];
  const top = Math.max(...eligible.map((g) => rankOf(g.quality)));
  const best = eligible.filter((g) => rankOf(g.quality) === top);
  return best[Math.min(best.length - 1, Math.floor(rng() * best.length))];
}

// 一次赠礼的完整裁定（纯函数）：档位 → 日限/冷却 → 家当溯源。
// floorTier：知礼者回礼时交情不足 30 也按相识档回一件薄礼。
export function planNpcGift({ ledger = [], npc, npcName = npc?.name, affection, day = 0, source = "npcGift", rng, live = null, preferName = null, floorTier = false }) {
  const base = giftTierOf(affection) || (floorTier ? GIFT_TIERS[0] : null);
  if (!base) return { ok: false, reason: "tier" };
  // 相识档「只送吃食」是主动赠礼口径；回礼是礼尚往来，只守品阶上限。
  const tier = source === "returnGift" && base.foodOnly ? { ...base, foodOnly: false } : base;
  const gate = npcGiftGate(ledger, { npcName, day, source });
  if (!gate.ok) return gate;
  const given = ledger.filter((e) => e.from === npcName && e.to === PLAYER_ID && e.item).map((e) => e.item);
  const item = pickIdentityGift(identityGoodsOf(npc, { live, given }), tier, rng, preferName);
  if (!item) return { ok: false, reason: "noGoods", tier };
  return { ok: true, tier, item };
}

export function recordNpcGift(ledger, { npcName, day = 0, item, tier, source = "npcGift" }) {
  const name = typeof item === "string" ? item : item?.name;
  return recordFavor(ledger, {
    from: npcName, to: PLAYER_ID, kind: "gift", weight: tier?.weight ?? 1, day,
    reason: `${source === "returnGift" ? "回礼" : "赠礼"}「${name}」`,
    source, item: name, settled: source === "returnGift",
  });
}

// 在 varTree 上改账：fn(ledger) → newLedger；账未变原样返回。
export function withFavorLedger(varTree, fn) {
  const ledger = readFavorLedger(varTree);
  const next = fn(ledger);
  if (next === ledger) return varTree;
  return { ...(varTree || {}), 世界: { ...(varTree?.世界 || {}), 人情: next } };
}

// 玩家给 NPC 送礼/送银 = 还他送来的礼。
export const repayNpcGifts = (varTree, npcName) =>
  withFavorLedger(varTree, (l) => settleFavor(l, { from: npcName, to: PLAYER_ID, kind: "gift" }));

// 赠礼结果挂点（COOK-4 darkGiftOutcome 挂这里）：exchange.giftNpc 在扣物前调用，
// 返回非空结果即接管本次赠礼；默认不接管。纯函数，不得读写外部状态。
export const plainGiftOutcome = () => null;
