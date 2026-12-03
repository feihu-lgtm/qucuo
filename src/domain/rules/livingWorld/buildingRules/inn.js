// 客栈与医馆（WO-26G）：服务报价随局势物价浮动。
// 纯函数：输入透镜，输出倍率。界面显示与结算共用同一套口径——
// 结算时以当下局势重算倍率，不信任界面传入的旧报价。
// 医馆治伤归「伤药」类、客栈住店归「吃食」类（膳宿一体），没有品类倍率时回落「全场」。

export const INN_SERVICE_CAT = Object.freeze({ rest: "food", heal: "medicine" });

/** 服务类物价倍率：优先品类，其次全场，都没有则 1（与 priceModFor 的口径同源）。 */
export function serviceWorldMod(lens, cat) {
  const eff = lens?.effectivePriceMod;
  if (!eff) return 1;
  const mod = eff[cat] ?? eff.all ?? 1;
  return Number.isFinite(mod) && mod > 0 ? mod : 1;
}

/** 显示与结算同源的唯一算价入口：base 是原价，返回按当下局势调整后的整数价。 */
export function serviceQuote(baseCost, lens, cat) {
  const mod = serviceWorldMod(lens, cat);
  if (mod === 1) return baseCost;
  return Math.max(1, Math.round(baseCost * mod));
}
