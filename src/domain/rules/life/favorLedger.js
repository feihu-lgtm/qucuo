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
export function recordFavor(ledger, { from, to, kind, weight = 1, day = 0, reason = "" }) {
  if (!FAVOR_KINDS.includes(kind)) throw new TypeError(`未知人情种类: ${kind}`);
  if (!from || !to) throw new TypeError("人情账必须有施恩者与欠债者");
  const entry = {
    from, to, kind,
    weight: Math.max(1, Math.min(3, Math.round(Number(weight) || 1))),
    day: Math.max(0, Math.floor(Number(day) || 0)),
    reason: String(reason || ""),
    settled: false,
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
