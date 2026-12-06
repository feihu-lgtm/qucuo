// 三条名号（LIFE-1，设计稿 §2.2）：侠名/厨名/商名各自独立累计、五档分级、
// 1000 硬顶防通胀。纯函数定骨架——加分/读档/判档全部确定性，AI 只写文字。
// 落账 varTree.世界.人生.名号 = { 侠名, 厨名, 商名 }（各 0–1000 整数）。
//
// 档线：籍籍无名(0) → 小有名气(100) → 一方名手(300) → 名动川西(650) → 一代宗师(1000)。
export const RENOWN_KINDS = ["侠名", "厨名", "商名"];
export const RENOWN_CAP = 1000;
export const RENOWN_TIERS = [
  { floor: 0, label: "籍籍无名" },
  { floor: 100, label: "小有名气" },
  { floor: 300, label: "一方名手" },
  { floor: 650, label: "名动川西" },
  { floor: 1000, label: "一代宗师" },
];

export const RENOWN_PATH = ["世界", "人生", "名号"];

const clampScore = (v) => Math.max(0, Math.min(RENOWN_CAP, Math.round(Number(v) || 0)));

// 读档：旧档/坏档无字段不炸——缺什么补零，非数按零算，越界夹回。
export function readRenownLedger(varTree) {
  const raw = varTree?.世界?.人生?.名号 || {};
  const out = {};
  for (const kind of RENOWN_KINDS) out[kind] = clampScore(raw[kind]);
  return out;
}

// 判档：score → { index, label, floor, nextFloor, atCap }
// nextFloor 是下一档线（顶档为 null）；index 0–4。
export function renownTierOf(score) {
  const v = clampScore(score);
  let index = 0;
  for (let i = 0; i < RENOWN_TIERS.length; i++) {
    if (v >= RENOWN_TIERS[i].floor) index = i;
  }
  const tier = RENOWN_TIERS[index];
  const next = RENOWN_TIERS[index + 1] || null;
  return {
    index,
    label: tier.label,
    floor: tier.floor,
    nextFloor: next ? next.floor : null,
    atCap: v >= RENOWN_CAP,
  };
}

// 加分（可正可负）：返回新账本，单边夹死 [0, 1000]——正不超顶防通胀，负不穿零。
// 未知名号属程序错误，直接 throw（宁可炸在测试里，不静默吞账）。
export function addRenown(ledger, kind, delta) {
  if (!RENOWN_KINDS.includes(kind)) throw new TypeError(`未知名号: ${kind}`);
  const next = { ...readRenownLedger({ 世界: { 人生: { 名号: ledger } } }) };
  next[kind] = clampScore(next[kind] + (Number(delta) || 0));
  return next;
}

// 跨档检测：对比加分前后，返回升档信息（供通告/事件用）；没升档返回 null。
export function renownTierUp(before, after, kind) {
  const t0 = renownTierOf(before?.[kind]);
  const t1 = renownTierOf(after?.[kind]);
  if (t1.index <= t0.index) return null;
  return { kind, from: t0.label, to: t1.label, index: t1.index };
}
