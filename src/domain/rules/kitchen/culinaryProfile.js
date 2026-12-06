// FEAST-3 盛事掌勺线 · npc.culinary 口味档案确定性推导（设计稿 §8）。
// 全部确定性纯函数：不落持久字段、零 AI——口味一律按 NPC 既有数据
// （likes 文本/ faction / archetype）推导，同一 NPC 任何时候推导结果一致。
// 逐人判定是「同桌不同口味与禁忌」验收硬标准的唯一出处。
import { pouchZoneOf } from "../economy/pouch.js";

// ── 味型偏好关键词 → 味型 id（命中先后有序，取前两条）─────────────────
const FLAVOR_HINTS = Object.freeze([
  [/清淡|清鲜|本味/, "qingdan"],
  [/麻辣/, "mala"],
  [/香辣|嗜辣|重辣|辛辣/, "mala"],
  [/酸辣|嗜酸/, "suanla"],
  [/糖醋|甜酸/, "tiansuan"],
  [/甜食|喜甜|甘甜/, "tian"],
  [/咸鲜|鲜香|浓鲜/, "xianxiang"],
  [/家常|豆瓣/, "jiachang"],
  [/鱼香/, "yuxiang"],
  [/酱香/, "jiangxiang"],
  [/椒麻/, "jiaoma"],
  [/红油/, "hongyou"],
  [/糟香|醪糟/, "zaoxiang"],
  [/怪味/, "guaiwei"],
]);

// 技法偏好关键词（席面口味层面的偏好，非武学路数）
const TECH_HINTS = Object.freeze([
  [/炖品|老汤|汤羹|药膳/, "炖"],
  [/烤肉|炙烤|烧烤/, "烤"],
  [/小炒|快炒/, "炒"],
  [/卤味|老卤/, "卤"],
  [/蒸菜|清蒸/, "蒸"],
  [/凉拌|冷盘/, "凉拌"],
  [/油炸|酥炸/, "炸"],
]);

// ── 禁忌推导 ─────────────────────────────────────────────────────────
// 三类忌口：荤腥 / 辣 / 酒。文本明示优先；僧道身份按川康藏真实风俗兜底。
const MONK_RE = /僧|喇嘛|住持|寺|活佛|比丘|堪布|和尚|师太/;

export function deriveTaboos(npc) {
  const text = `${npc?.likes || ""}　${npc?.fullBio || ""}`;
  const taboos = [];
  if (/素斋|素食|忌[^。；，]*荤|不[^。；，]*荤腥|戒荤/.test(text)) taboos.push("荤腥");
  if (/忌[^。；，]*辣|不[^。；，]*辣|戒辣|怕辣/.test(text)) taboos.push("辣");
  if (/忌[^。；，]*酒|不饮酒|戒酒|滴酒不沾/.test(text)) taboos.push("酒");
  // 僧席真实风俗：喇嘛庙出家人荤酒皆忌（文本没写也按身份兜底）
  const identity = `${npc?.name || ""}${npc?.faction || ""}${npc?.archetype || ""}${npc?.archetypeLabel || ""}${npc?.title || ""}`;
  if (MONK_RE.test(identity)) {
    if (!taboos.includes("荤腥")) taboos.push("荤腥");
    if (!taboos.includes("酒")) taboos.push("酒");
  }
  return taboos;
}

// 完整口味档案（§8 diner 行子集：flavors/techs/cravings/taboos/weirdoDarkLover）
export function deriveCulinaryProfile(npc) {
  const text = `${npc?.likes || ""}　${npc?.fullBio || ""}`;
  const flavors = [];
  for (const [re, id] of FLAVOR_HINTS) {
    if (re.test(text) && !flavors.includes(id)) flavors.push(id);
    if (flavors.length >= 2) break;
  }
  const techs = [];
  for (const [re, id] of TECH_HINTS) {
    if (re.test(text) && !techs.includes(id)) techs.push(id);
    if (techs.length >= 2) break;
  }
  return {
    role: "diner",
    flavors,
    techs,
    cravings: [], // 点名食材由 ⟦心愿⟧ 动态通道覆盖，静态档案不猜
    taboos: deriveTaboos(npc),
    weirdoDarkLover: /怪味|黑暗料理/.test(text),
  };
}

// ── 菜的口味事实：荤/辣/酒三性 ───────────────────────────────────────
// 荤腥：食材落食材袋肉/鱼两区，或名字带肉鱼禽蛋脏腑（袋外/旧档兜底）。
const MEAT_NAME_RE = /肉|鱼|鸡|鸭|鹅|猪|牛|羊|兔|鸽|蛙|鳝|虾|蟹|贝|肠|肚|腰|肝|肺|心|血|蹄|排骨|火腿|腊|酥肉/;
// 产地前缀（命名口径「产地+料名」）：剥离后再判荤素——否则「鱼定村野葱油」误中鱼、
// 「雪山雪莲瓣」无害但「熊山松茸」近边缘；名录区优先，本表只兜名录外散料（Review 0001 修）。
const ORIGIN_PREFIX_RE = /^(鱼定村|熊山|雪山|大草甸|贡措海|锦官城|黑风寨|雅江|汉源|青衣江|潼川|内江|天都镇|喇嘛庙|宣威|叙府|峨眉|康定|打箭炉)/;
const meatByName = (m) => {
  const name = String(m);
  // 蛋类属腥（寺院素斋真实口径），名录把蛋归「其他」区，须在分区判定前拦截（Review 二轮 0001 修）
  if (/蛋/.test(name)) return true;
  // 名录分区为准：肉/鱼两区判荤，其余区（调料/菜/主食…）判素，不被地名误导
  const zone = pouchZoneOf(name);
  if (zone) return zone === "肉" || zone === "鱼";
  return MEAT_NAME_RE.test(name.replace(ORIGIN_PREFIX_RE, ""));
};
export const SPICY_FLAVORS = Object.freeze(["mala", "hongyou", "hula", "jiaoma", "guaiwei"]);
const SPICY_MATERIAL_RE = /辣椒|花椒|胡椒|泡海椒/;
const ALCOHOL_MATERIAL_RE = /酒|醪糟/;

export function dishTasteFacts(dish) {
  const materials = Array.isArray(dish?.materials) ? dish.materials : [];
  const meat = materials.some((m) => meatByName(m));
  const spicy = SPICY_FLAVORS.includes(dish?.flavorId) || materials.some((m) => SPICY_MATERIAL_RE.test(String(m)));
  const alcohol = materials.some((m) => ALCOHOL_MATERIAL_RE.test(String(m)));
  return { meat, spicy, alcohol };
}

// ── 逐人判定（验收硬标准唯一出处）────────────────────────────────────
// dish：{ score, techniqueId?, flavorId?, materials? }——旧档流水无口味字段时
// 只吃基础分，不加扣（确定性，不猜）。
// 返回 { score, hits[], violations[], offended }：hits/violations 是事实种子，喂 AI 写评语。
export const TABOO_PENALTY = 15;
export const FLAVOR_HIT_BONUS = 5;
export const TECH_HIT_BONUS = 3;
export const CRAVING_HIT_BONUS = 4;

export function scoreDishForDiner(dish, profile) {
  const base = Math.max(0, Math.round(Number(dish?.score) || 0));
  const hits = [];
  const violations = [];
  let score = base;
  if (dish?.flavorId && profile?.flavors?.includes(dish.flavorId)) {
    score += FLAVOR_HIT_BONUS;
    hits.push(`味型合口+${FLAVOR_HIT_BONUS}`);
  }
  if (dish?.techniqueId && profile?.techs?.includes(dish.techniqueId)) {
    score += TECH_HIT_BONUS;
    hits.push(`技法对路+${TECH_HIT_BONUS}`);
  }
  const materials = Array.isArray(dish?.materials) ? dish.materials : [];
  if (profile?.cravings?.some((c) => materials.includes(c))) {
    score += CRAVING_HIT_BONUS;
    hits.push(`点名食材+${CRAVING_HIT_BONUS}`);
  }
  const facts = dishTasteFacts(dish);
  for (const taboo of profile?.taboos || []) {
    const violated =
      (taboo === "荤腥" && facts.meat) ||
      (taboo === "辣" && facts.spicy) ||
      (taboo === "酒" && facts.alcohol);
    if (violated) {
      score -= TABOO_PENALTY;
      violations.push(`犯${taboo}忌-${TABOO_PENALTY}`);
    }
  }
  // 怪人知音：黑暗料理反涨（COOK-4 口径互通——本批只加分不结仇，结仇走毒理通道）
  const dark = dish?.tier === "黑暗料理" || dish?.dark === true;
  if (dark && profile?.weirdoDarkLover) {
    score += 20;
    hits.push("怪人知音+20");
  }
  return { score: Math.max(0, score), hits, violations, offended: violations.length > 0 };
}
