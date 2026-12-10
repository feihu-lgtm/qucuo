// 六档品阶的显示名（玩家反馈：白袍、紫档这类颜色名难听，改用四字古典名）。纯展示数据，各层可读。
// 代码内部仍以「白绿蓝紫橙红」与 levelCap 0–5 记档，旧存档不动；界面上只换显示名，颜色沿用品阶色。
// 出处（带 ° 为化用或缩写原文）：
//   兵器 史传名剑：铅刀一割（后汉书·班超传）、金就砺利°（荀子·劝学）、其利断金（周易·系辞上）、
//        干将莫邪（吴越春秋）、湛卢纯钧°、龙渊泰阿°（越绝书剑名）
//   甲衣饰物 楚辞：被服薜荔°（山鬼）、芰荷为衣°、纫兰为佩°（离骚）、吴戈犀甲°（国殇）、长铗陆离°、高冠切云°（涉江）
//   丹药：下药佐使°、中药为臣°、上药为君°、养命应天°（神农本草经）、九转还丹°（抱朴子·金丹）、长生久视（老子）
//   杂物器物 诗经：他山之石（小雅·鹤鸣）、如琢如磨（卫风·淇奥）、追琢其章、金玉其相（大雅·棫朴）、
//        报之琼琚°（卫风·木瓜）、锡尔介圭（大雅·崧高）
//   菜品 唐宋诗词：农家腊酒°、丰年鸡豚°（陆游·游山西村）、红泥火炉°（白居易·问刘十九）、人间清欢°（苏轼·浣溪沙）、
//        不辞岭南°（苏轼·惠州一绝）、只应天上°（杜甫·赠花卿）
//   人物、食材、武学为自拟。
export const TIER_KEYS = Object.freeze(["白", "绿", "蓝", "紫", "橙", "红"]);
export const TOP_TIER = 5;

export const TIER_NAMES = Object.freeze({
  person: Object.freeze(["檐下灰雀", "林间鸣鸠", "溪上白鹭", "草原苍鹰", "雪峰金雕", "九天鹏举"]),
  weapon: Object.freeze(["铅刀一割", "金就砺利", "其利断金", "干将莫邪", "湛卢纯钧", "龙渊泰阿"]),
  armor: Object.freeze(["被服薜荔", "芰荷为衣", "纫兰为佩", "吴戈犀甲", "长铗陆离", "高冠切云"]),
  ingredient: Object.freeze(["随手可得", "应时而鲜", "一方风物", "千里难求", "山神所护", "雪域至珍"]),
  medicine: Object.freeze(["下药佐使", "中药为臣", "上药为君", "养命应天", "九转还丹", "长生久视"]),
  martial: Object.freeze(["依样比划", "招熟势顺", "劲透梢节", "意到力随", "随手成招", "无招可寻"]),
  misc: Object.freeze(["他山之石", "如琢如磨", "追琢其章", "金玉其相", "报之琼琚", "锡尔介圭"]),
  dish: Object.freeze(["农家腊酒", "丰年鸡豚", "红泥火炉", "人间清欢", "不辞岭南", "只应天上"]),
});

// 菜品六档：id 沿用旧四档的「下品、中品、上品、绝品」并在两头各添一档（劣品、仙品），
// 任务里 minTier「上品」之类的写法照旧成立；分界只在两头各拆一档，旧分界 45/65/85 不动。
export const DISH_TIERS = Object.freeze([
  Object.freeze({ id: "仙品", min: 95, tier: 5 }),
  Object.freeze({ id: "绝品", min: 85, tier: 4 }),
  Object.freeze({ id: "上品", min: 65, tier: 3 }),
  Object.freeze({ id: "中品", min: 45, tier: 2 }),
  Object.freeze({ id: "下品", min: 30, tier: 1 }),
  Object.freeze({ id: "劣品", min: 0, tier: 0 }),
]);

const clampTier = (i) => (Number.isFinite(i) ? Math.max(0, Math.min(TOP_TIER, Math.trunc(i))) : 0);

/** 品阶字（白绿蓝紫橙红）→ 档位 0–5；认不出按白 */
export function tierOfQuality(quality) {
  const i = TIER_KEYS.indexOf(String(quality || "").trim().charAt(0));
  return i < 0 ? 0 : i;
}

/** 人物 levelCap → 档位 0–5 */
export const tierOfLevel = (levelCap) => clampTier(Number(levelCap));

const tagsOf = (item) => (Array.isArray(item?.tags) ? item.tags : []);
const FOOD_TAG_RE = /^(食材|食品|菜肴|调味品|调料|酒)$/;
const MED_TAG_RE = /药|丹/;
// 物品类目全集（代码里出现过的）：weapon、armor、accessory、misc、food、drink、consumable、medicine、book、martial、cookware、sundry
const KIND_BY_CATEGORY = Object.freeze({
  weapon: "weapon", armor: "armor", accessory: "armor",
  consumable: "medicine", medicine: "medicine",
  food: "ingredient", drink: "ingredient",
  book: "martial", martial: "martial",
  cookware: "misc", sundry: "misc",
});

/** 物品归哪一套档位名：先认类目，杂物再看标签（丹药、食材、武学），都不像就归杂物器物 */
export function itemTierKind(item) {
  const byCat = KIND_BY_CATEGORY[item?.category];
  if (byCat) return byCat;
  const tags = tagsOf(item);
  if (tags.some((t) => MED_TAG_RE.test(t) && !FOOD_TAG_RE.test(t))) return "medicine";
  if (tags.some((t) => FOOD_TAG_RE.test(t))) return "ingredient";
  if (tags.includes("武学")) return "martial";
  return "misc";
}

export function tierNameOf(kind, tier) {
  const list = TIER_NAMES[kind] || TIER_NAMES.misc;
  return list[clampTier(tier)];
}

/** 物品的档位与显示名 */
export function itemTier(item) {
  const tier = tierOfQuality(item?.quality);
  const kind = itemTierKind(item);
  return { tier, kind, name: tierNameOf(kind, tier) };
}

/** 菜品档 id（下品、上品等）→ 档位与显示名；认不出返回 null */
export function dishTierOf(id) {
  const hit = DISH_TIERS.find((t) => t.id === id);
  return hit ? { tier: hit.tier, id: hit.id, name: TIER_NAMES.dish[hit.tier] } : null;
}

export function dishTierOfScore(score) {
  const n = Number(score) || 0;
  const hit = DISH_TIERS.find((t) => n >= t.min) || DISH_TIERS[DISH_TIERS.length - 1];
  return { tier: hit.tier, id: hit.id, name: TIER_NAMES.dish[hit.tier] };
}

/** 菜品档 id 的显示名（日志、说明用）；认不出原样返回 */
export const dishTierName = (id) => dishTierOf(id)?.name || id;

// 给 AI 看的档位写法：四字名后补「六档之几」，免得说书人只见雅名、不知轻重；正文里照写四字名即可。
const RANK_CN = "一二三四五六";
export const tierRankText = (tier) => `六档之${RANK_CN[Math.max(0, Math.min(TOP_TIER, Number(tier) || 0))]}`;
export function itemTierFact(item) {
  const { tier, name } = itemTier(item);
  return `${name}·${tierRankText(tier)}`;
}
export function martialTierFact(quality) {
  const tier = tierOfQuality(quality);
  return `${tierNameOf("martial", tier)}·${tierRankText(tier)}`;
}
