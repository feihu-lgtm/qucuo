// FEAST-3 盛事掌勺线 · npc.culinary 口味档案确定性推导（设计稿 §8）。
// 全部确定性纯函数：不落持久字段、零 AI——口味一律按 NPC 既有数据
// （likes 文本/ faction / archetype）推导，同一 NPC 任何时候推导结果一致。
// 逐人判定是「同桌不同口味与禁忌」验收硬标准的唯一出处。
import { isMeatSeasoning, pouchZoneOf } from "../economy/pouch.js";
import { MASTER_CHEF_BY_NAME } from "./masterChefs.js";

// ── 味型偏好关键词 → 味型 id（命中先后有序，取前两条）─────────────────
const FLAVOR_HINTS = Object.freeze([
  [/清淡|清鲜|本味/, "qingdan"],
  [/麻辣/, "mala"],
  [/香辣|嗜辣|重辣|辛辣/, "mala"],
  [/酸辣|嗜酸/, "suanla"],
  [/糖醋|甜酸/, "tiansuan"],
  [/甜食|喜甜|甘甜|甜口/, "tian"],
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
const FLAVOR_NAME_TO_ID = Object.freeze({
  清淡: "qingdan", 麻辣: "mala", 酸辣: "suanla", 甜酸: "tiansuan", 甜: "tian",
  鲜香: "xianxiang", 家常: "jiachang", 鱼香: "yuxiang", 酱香: "jiangxiang",
  椒麻: "jiaoma", 红油: "hongyou", 糟香: "zaoxiang", 怪味: "guaiwei", 糊辣: "hula",
});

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
  const preset = npc?.culinary || (npc?.name ? MASTER_CHEF_BY_NAME[npc.name]?.culinary : null);
  if (preset) {
    if (!flavors.length && Array.isArray(preset.flavors)) {
      for (const f of preset.flavors) {
        const fid = FLAVOR_NAME_TO_ID[f] || f;
        if (fid && !flavors.includes(fid)) flavors.push(fid);
        if (flavors.length >= 2) break;
      }
    }
    if (!techs.length && Array.isArray(preset.techniques)) {
      for (const t of preset.techniques) {
        if (t && !techs.includes(t)) techs.push(t);
        if (techs.length >= 2) break;
      }
    }
  }
  const taboos = deriveTaboos(npc);
  if (Array.isArray(preset?.taboos)) {
    for (const tb of preset.taboos) if (tb && !taboos.includes(tb)) taboos.push(tb);
  }
  return {
    role: preset?.role || "diner",
    flavors,
    techs,
    cravings: [], // 点名食材由 ⟦心愿⟧ 动态通道覆盖，静态档案不猜
    taboos,
    weirdoDarkLover: /怪味|黑暗料理/.test(text) || !!preset?.weirdoDarkLover,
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
  // 荤油/荤汁类调料（如瀚海黑羊尾油、滇南苦撒汁）仍留「调料」区，须在分区判定前按显式「荤」标拦截
  if (isMeatSeasoning(name)) return true;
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

// ── FEAST-6 PR-A：评委/选手/东家档案确定性推导（设计稿 §8 judge/contestant/host 行）──
// 与口味档案同一铁律：全部按 NPC 既有数据确定性推导，不落持久字段、零 AI；
// 同一 NPC 任何时候推导结果一致。个别角色特例只作 content 只读覆盖表喂给 derive。

// 盛事角色推断：文本明示优先，缺省 diner。
export function deriveEventRole(npc) {
  const text = `${npc?.title || ""}　${npc?.brief || ""}　${npc?.lifeHistory || ""}　${npc?.fullBio || ""}`;
  if (/评委|评审|品馔|定星/.test(text)) return "judge";
  if (/踢馆|厨侠|掌勺|名厨|灶王|参赛|大比|守擂/.test(text)) return "contestant";
  if (/东家|掌柜|楼主|承办|会首|总管/.test(text)) return "host";
  return "diner";
}

// 决赛打分权重：文本坐实评委席者 1.5，首席/大评委/定星者 2.0，其余 1.0。
export function deriveJudgeWeight(npc) {
  const text = `${npc?.title || ""}　${npc?.brief || ""}　${npc?.lifeHistory || ""}　${npc?.fullBio || ""}`;
  if (/首席评委|大评委|定星|品馔录/.test(text)) return 2.0;
  if (/评委|评审/.test(text)) return 1.5;
  return 1.0;
}

// 评委偏重维度（§8：锦官重味型刀工、天都重药膳奇味、打箭炉重硬菜补气）。
// 维度键对齐五项评分：ext（外功/刀工火候）/int（内功）/diff（难度）/syn（配合）/pot（锅质）/creative。
// 按 homeDistrict/faction 确定性归属，其他据点取均衡空表（不猜偏）。
const BIAS_BY_DISTRICT = Object.freeze({
  "锦官城": Object.freeze({ ext: 2, creative: 1 }),   // 味型刀工+摆盘精致
  "天都镇": Object.freeze({ syn: 2, int: 1 }),        // 药膳奇味配伍
  "打箭炉": Object.freeze({ pot: 2, diff: 1 }),       // 硬菜补气、火功厚重
});
export function deriveScoringBias(npc) {
  const district = npc?.homeDistrict || npc?.faction || "";
  return { ...(BIAS_BY_DISTRICT[district] || {}) };
}

// 识破下毒/作弊阈值（0–100，读眼功/毒术）：功夫文本带眼功/耳功/毒/暗器者高，评委席加成。
export function derivePoisonCheck(npc) {
  const kf = `${JSON.stringify(npc?.kungfu || {})}　${npc?.lifeHistory || ""}　${npc?.fullBio || ""}`;
  let v = 30; // 常人三成见识
  if (/眼功/.test(kf)) v += 30;
  if (/毒|暗器|蛊/.test(kf)) v += 20;
  if (/耳功/.test(kf)) v += 10;
  if (deriveEventRole(npc) === "judge") v += 10;
  return Math.min(100, v);
}

// 选手厨阶 1..5（学徒→宗师）：文本明示优先，守擂/冠军/评委级 5，掌勺/名厨 3-4，缺省 2。
export function deriveChefTier(npc) {
  const text = `${npc?.title || ""}　${npc?.brief || ""}　${npc?.lifeHistory || ""}　${npc?.fullBio || ""}`;
  if (/宗师|灶王|天烹/.test(text)) return 5;
  if (/守擂|卫冕冠军|夺魁|总掌勺/.test(text)) return 4;
  if (/掌勺|名厨|大厨|锅头|司膳/.test(text)) return 3;
  if (/帮厨|二灶/.test(text)) return 2;
  return 2;
}

// 评委口癖种子（≤30 字，喂 AI 写评语防千人一腔）——按性情原型确定性取种子，非正文。
const CRITIQUE_SEEDS = Object.freeze({
  fierce: "火候差一息也不行",
  gentle: "鲜味要慢慢来",
  lively: "好吃就是好吃",
  proud: "这菜还差得远",
  calm: "稳中求味方是正理",
});
export function deriveCritiqueVoice(npc) {
  return CRITIQUE_SEEDS[npc?.archetype] || "味不正则席不立";
}

// 一档全量盛事档案：diner 口味 + role/judge/contestant 行合并（只读推导，调用方按需取键）。
export function deriveFeastProfile(npc) {
  return {
    ...deriveCulinaryProfile(npc),
    role: deriveEventRole(npc),
    judgeWeight: deriveJudgeWeight(npc),
    scoringBias: deriveScoringBias(npc),
    poisonCheck: derivePoisonCheck(npc),
    chefTier: deriveChefTier(npc),
    critiqueVoice: deriveCritiqueVoice(npc),
  };
}
