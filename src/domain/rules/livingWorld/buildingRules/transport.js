// WO-26B 马车行与镖局：山道封锁停运或加价、茶马云集车资下调。
// 纯函数只读透镜——界面临透镜与结算侧透镜同源（worldLensForState），显示与实付一致。
const BLOCKADE = "sit_road_blockade";
const TEA_FAIR = "sit_tea_horse_fair";
const FAIR_PRICE_MOD = 0.85; // 茶马云集：车马随行商路兴旺，车资下调一成半

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/**
 * 一条车马线路的活世界状态。
 * @param hereLens 出发地透镜 @param destLens 目的地透镜
 * @returns { open, priceMod, reason } 停运时 open=false 且 reason 写明哪一端封锁
 */
export function routeStatus(hereLens, destLens) {
  if (has(hereLens, BLOCKADE)) return { open: false, priceMod: 1, reason: "山道封锁，本地车马停运" };
  if (has(destLens, BLOCKADE)) return { open: false, priceMod: 1, reason: "山道封锁，目的地方向停运" };
  if (has(hereLens, TEA_FAIR) || has(destLens, TEA_FAIR)) {
    return { open: true, priceMod: FAIR_PRICE_MOD, reason: "茶马云集，车资下调" };
  }
  return { open: true, priceMod: 1, reason: null };
}

/** 线路实价：底价乘局势倍率，至少 1 两。显示与结算都调这一个。 */
export function routePrice(basePrice, status) {
  return Math.max(1, Math.round(basePrice * (status?.priceMod ?? 1)));
}

/** 镖局接镖闸：山道封锁期间不接新镖（已接的镖不受影响）。 */
export function escortNotice(hereLens) {
  if (has(hereLens, BLOCKADE)) return { open: false, reason: "山道封锁，镖局暂停接新镖" };
  return { open: true, reason: null };
}
