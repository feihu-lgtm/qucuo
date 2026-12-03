// WO-26E 武馆与门派山门：江湖戒严学费上浮；与门派张力高时山门转冷暂拒。
const ALERT = "sit_jianghu_alert";
const TUITION_MOD = 1.2; // 戒严期师傅不愿轻授，学费上浮两成
export const SECT_TENSION_REFUSE = 30; // 张力达到此线，山门暂拒入门

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/** 武馆学费倍率：江湖戒严时上浮。 */
export function tuitionMod(lens) {
  return has(lens, ALERT) ? TUITION_MOD : 1;
}

/** 学费实价：底价乘倍率，至少 1 两。显示与结算同调。 */
export function tuitionPrice(basePrice, lens) {
  if (!basePrice) return 0; // 参悟/免费武学不进倍率，免费的东西不能涨出价钱
  return Math.max(1, Math.round(basePrice * tuitionMod(lens)));
}

export function wuguanNote(lens) {
  return has(lens, ALERT) ? "江湖戒严，师傅们不愿轻授，学费上浮" : null;
}

/**
 * 山门态度：与玩家所属势力的张力过线则暂拒入门。
 * @param tension 玩家势力与该门派的张力值（features/app 侧按 getTension 取出传入，界面不读 varTree）
 * @returns { cold, reason }
 */
export function sectGate(lens, tension = 0) {
  if ((tension || 0) >= SECT_TENSION_REFUSE) {
    return { cold: true, reason: "山门上下对你所属势力颇有敌意，今日不便收徒" };
  }
  if (has(lens, ALERT)) {
    return { cold: false, reason: "江湖戒严，入门考核从严" };
  }
  return { cold: false, reason: null };
}
