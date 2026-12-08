// 段级下厨闸统一判据（Review 0001）：requiresCook { district, inner?, minScore?|minTier?, requireDish?, requireIngredients?, requireTechnique? }。
// minTier 用品级汉字符号（上品/绝品…）——content 层不许 import domain 常量，
// 分数线统一在这里从 SCORE_TIERS 解析，各方口径永不分叉。
import { SCORE_TIERS } from "../economy/cookArt.js";

export function cookReqMinScore(cookReq) {
  if (!cookReq) return null;
  if (cookReq.minScore != null) return cookReq.minScore;
  if (cookReq.minTier) return SCORE_TIERS.find((t) => t.label === cookReq.minTier)?.min ?? null;
  return null;
}

export function dishMatchesCookReq(dish, cookReq, cookMark = 0) {
  if (!dish || !cookReq) return false;
  const min = cookReqMinScore(cookReq);
  if ((dish.seq || 0) <= (cookMark ?? 0)) return false;
  if (dish.district !== cookReq.district) return false;
  if (cookReq.inner && dish.inner !== cookReq.inner) return false;
  if (min != null && (dish.score || 0) < min) return false;
  if (cookReq.requireDish) {
    const allowed = Array.isArray(cookReq.requireDish) ? cookReq.requireDish : [cookReq.requireDish];
    if (!allowed.includes(dish.name)) return false;
  }
  if (Array.isArray(cookReq.requireIngredients) && cookReq.requireIngredients.length > 0) {
    const mats = Array.isArray(dish.materials) ? dish.materials : [];
    if (!cookReq.requireIngredients.every((ing) => mats.includes(ing))) return false;
  }
  if (cookReq.requireTechnique) {
    const allowed = Array.isArray(cookReq.requireTechnique) ? cookReq.requireTechnique : [cookReq.requireTechnique];
    const tech = dish.techniqueId || dish.technique || null;
    if (!allowed.includes(tech)) return false;
  }
  return true;
}

// 本段激活后（seq > cookMark）、在该地灶上做出的菜才算数。
// 旧档无 seq 的条目视为激活前（undefined > x 恒 false，天然不命中）。
// 过闸命中的是哪一道：与 dishesMeetCookReq 同一判据同源检索（不各写一份）。
// 供任务推进落账「这段凭哪道菜过的闸」——seq/score 入任务事实，后查不回扫 dishes（FIFO 挤不掉）。
export function hitDishForCookReq(dishes, cookReq, cookMark = 0) {
  if (!cookReq) return null;
  const hit = (dishes || []).find((dish) => dishMatchesCookReq(dish, cookReq, cookMark));
  return hit ? { seq: hit.seq, score: hit.score, district: hit.district, inner: hit.inner ?? null } : null;
}

export function dishesMeetCookReq(dishes, cookReq, cookMark = 0) {
  if (!cookReq) return true;
  return (dishes || []).some((dish) => dishMatchesCookReq(dish, cookReq, cookMark));
}
