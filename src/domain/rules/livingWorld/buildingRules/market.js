// 拍卖与赌石（WO-26H）：货源随局势。赌坊只读不改。
// 拍卖：已传到本据点的掘藏、古墟类事件让拍卖行多一件对应来历的拍品（事实标签注明来由）；
// 赌石：茶马云集时毛料货源增一档、价随商路下调（工料倍率同 craft.js 口径）。
import { craftCostMod } from "./craft.js";

// 事件归类关键词：标题/摘要含这些词的算「掘藏、古墟类」。
const DIG_PATTERN = /掘藏|古墟|伏藏|天铁|遗迹|出土/;

const has = (lens, id) => (lens?.situations || []).some((s) => s.id === id);

/**
 * 拍卖加拍：从透镜的 events（事件录原对象）挑掘藏/古墟类，至多 1 件加拍。
 * 返回 [{ origin, eventTitle }]——具体拍品实例化由界面/结算走 makeItemSmart，
 * 这里只出事实描述，不手写物品对象。
 */
export function auctionExtraLotEvents(lens) {
  const events = lens?.events || [];
  return events
    .filter((e) => DIG_PATTERN.test(`${e?.title || ""}${e?.summary || ""}${e?.text || ""}`))
    .slice(0, 1)
    .map((e) => ({ origin: e.title || e.summary || "", eventTitle: e.title || "" }));
}

/** 赌石货源：茶马云集时 +1 档（界面可多刷一档毛料），并随工料倍率降价。 */
export function gambleStoneSupply(lens) {
  const bonus = has(lens, "sit_tea_horse_fair") ? 1 : 0;
  return { tierBonus: bonus, priceMod: craftCostMod(lens) };
}

/** 来由标签（事实，不写成品句）。 */
export function marketNote(lens) {
  if (!has(lens, "sit_tea_horse_fair")) return null;
  const label = (lens.situations || []).find((s) => s.id === "sit_tea_horse_fair")?.label || "茶马云集";
  return `货源 +1 档、毛料 -10%（${label}）`;
}
