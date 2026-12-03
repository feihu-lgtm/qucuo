// WO-26F 戏园与酒楼：戏目取材近事（模板拼接，不调用模型）；粮米平价菜价下调。
const GRAIN_CHEAP = "sit_grain_cheap";
const RESTAURANT_MOD = 0.9; // 粮米平价：菜价下调一成

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/** 截取事件正文前十二字作戏目名素材（模板拼接，非预制叙事正文）。 */
const clip = (text, n = 12) => String(text || "").replace(/[，。！？\s]+/g, "").slice(0, n);

/**
 * 今日戏目：从已传到本地的事件里挑最近一件生成戏目名与一句梗概。
 * @returns { title, line, eventId } 或 null（无事件时界面回落固定戏单）
 */
// 看戏传风声的对象：最新一件尚未传到本地的事（戏班走南闯北先唱出来）；没有就 null——已传遍的旧事不再重复标
export function operaSpreadEvent(lens) {
  const district = lens?.district;
  return (lens?.worldEvents || []).find((ev) => district && !(ev.knownDistricts || []).includes(district)) || null;
}

export function dailyOpera(lens) {
  // 戏目优先取材未传到本地的新鲜事（看戏即听风声）；都没有才回落本地旧闻
  const ev = operaSpreadEvent(lens) || (lens?.events || [])[0] || (lens?.worldEvents || [])[0];
  if (!ev) return null;
  const core = clip(ev.text || ev.summary || ev.kind, 12);
  if (!core) return null;
  return {
    title: `「${core}」`,
    line: `新编一段：${ev.text || ev.summary || ev.kind}`.slice(0, 40),
    eventId: ev.id,
  };
}

// 看戏类条目判定：名字含「戏」的观赏条目（看折子戏）才算看戏——在戏楼买茶水吃食不算看戏，不传风声
export function isOperaItem(item) {
  return typeof item?.name === "string" && item.name.includes("戏");
}

// 哪些建筑算「酒楼/饭馆」菜式经营（戏楼不算）——界面与结算共用这一个判定，不许两份平行口径
const RESTAURANT_MENU_KEYS = ["醉仙楼", "饭馆", "牦牛骨汤馆", "粮行"];
export function restaurantMenuLike(building) {
  return building?.type === "restaurant" || RESTAURANT_MENU_KEYS.includes(building?.menuKey);
}

/** 酒楼菜价倍率：粮米平价下调。 */
export function restaurantPriceMod(lens) {
  return has(lens, GRAIN_CHEAP) ? RESTAURANT_MOD : 1;
}

/** 菜品实价：底价乘倍率，至少 1 两。显示与结算同调。 */
export function dishPrice(basePrice, lens) {
  return Math.max(1, Math.round(basePrice * restaurantPriceMod(lens)));
}
