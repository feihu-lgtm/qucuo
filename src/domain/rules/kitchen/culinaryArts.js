// KITCHEN-1：厨中十一艺 × 整档反哺 × 熟能生巧 × 拜师闸
// （设计稿 §2.3/§3.2/§3.3/12.2-KITCHEN-1）
// 五项评分唯一出处是 cookArt.cookScore（COOK-3），本模块不平行造分——
// 只供十一艺账本与对口映射，cookScore 的外功/内功两项经此改读十一艺。
// 全部确定性纯函数，零 AI、零年龄、不读写 UI。
//
// 账本：varTree.世界.灶艺 = { arts: {十一艺各0-100}, checks: {五维检定} }
// 厨中十一艺开局各 10（修订①底子），拜师后师傅按出身赠一门 +10。

import {
  LIVELIHOOD_MASTER_KITCHENS, PROMOTION_REQS,
  readLivelihood, checkPromotion,
} from "../life/livelihood.js";

export const CULINARY_ART_KEYS = Object.freeze([
  "刀法", "剑法", "拳掌", "枪法", "棍法", "斧法", "腿法", "指爪", "投掷", "轻功", "内功",
]);
export const ART_BASELINE = 10;   // 开局底子
export const ART_MAX = 100;

export const clampArt = (v) => Math.max(0, Math.min(ART_MAX, Math.round(Number(v) || 0)));

// 读档：旧档无字段不炸——缺项补底子、非法钳回（COOK-3 存档零迁移可读口径）
// 七维播种（Review 评分断崖修）：arts 首次落账前评分走七维算法——
// 外功=(体魄+身法)*5、内功=(根骨+悟性)*5。若播种仍用底子 10，第一次做菜后评分
// 立刻断崖（上品掉下品，做一次菜手艺暴跌）。故首账按七维播种：内功=(根骨+悟性)*5，
// 其余十艺一律=(体魄+身法)*5——与七维回落算法逐分对齐，之后只随做菜单调增长。
export function seedCulinaryArts(special = {}) {
  const sp = (k) => Math.max(0, Number(special?.[k]) || 0);
  const externalBase = clampArt((sp("体魄") + sp("身法")) * 5);
  const out = {};
  for (const k of CULINARY_ART_KEYS) out[k] = k === "内功" ? clampArt((sp("根骨") + sp("悟性")) * 5) : externalBase;
  return out;
}

export function readCulinaryArts(varTree) {
  const raw = varTree?.世界?.灶艺?.arts;
  const arts = {};
  for (const k of CULINARY_ART_KEYS) {
    arts[k] = raw && typeof raw === "object" && !Array.isArray(raw) && k in raw ? clampArt(raw[k]) : ART_BASELINE;
  }
  return arts;
}

// 写账辅助：返回新的灶艺 arts（调用方负责落 varTree）
export function gainCulinaryArt(arts, key, amount) {
  if (!CULINARY_ART_KEYS.includes(key)) return { ...arts };
  return { ...arts, [key]: clampArt((arts[key] ?? ART_BASELINE) + (Number(amount) || 0)) };
}

// ── 整档反哺武学（§3.2）：厨中任意一艺每跨过 20 整档（20/40/60/80/100），
// 给 martialDims 十二路外功或六维基本功对口路数一次永久熟练飞跃。
// 纯函数：返回 { feed: [{target, key, amount}] }——调用方按 martialDims 现有接口落账，
// 本模块不改其结构。幂等判定靠 before/after 档位差，重复调用同档不重复反哺。
const ART_FEED_MAP = {
  // 厨中艺 → martialDims 对口（arts 十二路 / dims 六维）
  刀法: { target: "arts", key: "刀法" },
  剑法: { target: "arts", key: "剑法" },
  拳掌: { target: "arts", key: "拳法" },   // 厨中拳掌反哺实战拳法（掌法由拳掌同修已在十二路）
  枪法: { target: "arts", key: "枪法" },
  棍法: { target: "arts", key: "棍法" },
  斧法: { target: "arts", key: "斧法" },
  腿法: { target: "arts", key: "腿法" },
  指爪: { target: "arts", key: "指爪" },
  投掷: { target: "arts", key: "暗器投掷" },
  轻功: { target: "dims", key: "轻功" },
  内功: { target: "dims", key: "内功" },
};
export const FEED_TIER = 20;
export const FEED_AMOUNT = 5; // 每跨一档反哺 +5

export function tierOf(value) {
  return Math.floor(clampArt(value) / FEED_TIER);
}

// 输入某艺 before/after，输出跨档反哺清单（0 或多条，通常 0-1 条）
export function artFeedthrough(artKey, before, after) {
  const map = ART_FEED_MAP[artKey];
  if (!map) return [];
  const t0 = tierOf(before), t1 = tierOf(after);
  if (t1 <= t0) return [];
  return [{ ...map, amount: FEED_AMOUNT * (t1 - t0), tiersCrossed: t1 - t0 }];
}

// ── 熟能生巧五维检定（§3.3 纯确定性）──
// 见识/口才/眼力/赌博/胆识：基础成功率 30，每成功一次永久 +5，常规封顶 90；
// 累计成功 4 次触发该维专属成就，额外 +50 检定修正。
export const CHECK_KEYS = Object.freeze(["见识", "口才", "眼力", "赌博", "胆识"]);
export const CHECK_BASE = 30;
export const CHECK_STEP = 5;
export const CHECK_CAP = 90;
export const CHECK_ACHIEVE_COUNT = 4;
export const CHECK_ACHIEVE_BONUS = 50;

export function readChecks(varTree) {
  const raw = varTree?.世界?.灶艺?.checks || {};
  const out = {};
  for (const k of CHECK_KEYS) {
    const entry = typeof raw === "object" ? raw[k] : null;
    out[k] = {
      successes: Math.max(0, Math.round(Number(entry?.successes) || 0)),
      achieved: entry?.achieved === true,
    };
  }
  return out;
}

// 当前成功率（不含成就修正）与总修正
export function checkChance(entry) {
  const base = Math.min(CHECK_CAP, CHECK_BASE + (entry?.successes || 0) * CHECK_STEP);
  return base + (entry?.achieved ? CHECK_ACHIEVE_BONUS : 0);
}

// 记一次成功：successes+1，达 4 次触发成就。返回新 entry。
export function recordCheckSuccess(entry) {
  const successes = (entry?.successes || 0) + 1;
  return { successes, achieved: (entry?.achieved === true) || successes >= CHECK_ACHIEVE_COUNT };
}

// 确定性判定：roll ∈ [0,100) 由调用方给（rng/种子），成功=true
export function resolveCheck(entry, roll) {
  return (Number(roll) || 0) < checkChance(entry);
}

// ── 拜师闸（§2.3）：师傅好感达标 + 拜师礼进背包扣除才推进 ──
export const APPRENTICE_FAVOR_MIN = 60;   // 交好
export const APPRENTICE_GIFT = "拜师礼";

// 五处真实可拜师灶 → 师傅绑定（据点与师傅均经 src/content 核实，见测试锁）
// place 用 LIVELIHOOD_MASTER_KITCHENS 的原名（life/livelihood.js 唯一出处）
export const MASTER_CHEFS = Object.freeze([
  // 实名经 src/content/residentGroup 核实（测试锁存在性）。
  // 天都行脚楼/醉仙楼据点真实，但楼内无厨师傅 NPC——master: null 不虚指，
  // checkApprenticeship 如实报「此处没有可拜的师傅」，待内容批次补人后再挂。
  { district: "鱼定村", place: "老孙饭馆", master: "老孙", giftArt: "刀法" },
  { district: "鱼定村", place: "大娘家灶房", master: "鱼定大娘", giftArt: "拳掌" },
  { district: "雅江", place: "青衣楼后厨", master: "青衣楼老板娘", giftArt: "投掷" },
  { district: "天都镇", place: "天都行脚楼", master: null, giftArt: "内功" },
  { district: "锦官城", place: "醉仙楼", master: null, giftArt: "剑法" },
]);

// 拜师判定：纯函数只判不写。facts={favor, hasGift}，返回 {can, missing[]}
export function checkApprenticeship(masterEntry, { favor = 0, hasGift = false } = {}) {
  const missing = [];
  if (!masterEntry || !masterEntry.master) missing.push("此处没有可拜的师傅");
  if ((Number(favor) || 0) < APPRENTICE_FAVOR_MIN) missing.push(`师傅好感 ${Math.round(Number(favor) || 0)}/${APPRENTICE_FAVOR_MIN}`);
  if (!hasGift) missing.push(`需备一份${APPRENTICE_GIFT}`);
  return { can: missing.length === 0, missing };
}

// 拜师赠艺：师傅按出身赠一门 +10（落账由调用方）
export function apprenticeshipGiftArt(masterEntry) {
  return masterEntry?.giftArt && CULINARY_ART_KEYS.includes(masterEntry.giftArt) ? masterEntry.giftArt : null;
}

// ── 与 life/livelihood.js 梯子的接线（消费其唯一出处，不许另写魔法数）──
// 五灶名录以 LIVELIHOOD_MASTER_KITCHENS 为唯一出处——此处实名绑定必须全覆盖，
// 缺漏即数据事故（测试锁）。
export function masterKitchenCoverage() {
  return LIVELIHOOD_MASTER_KITCHENS.every((k) =>
    MASTER_CHEFS.some((m) => m.district === k.district && m.place === k.place));
}

// 晋升事实装配：varTree 里的厨中十一艺 + 外部厨名分 → checkPromotion 的 facts。
// 学徒→帮厨读厨中刀法（PROMOTION_REQS.knifeArtMin），其余阈值由 livelihood 判。
export function promotionFacts(varTree, { renown = 0 } = {}) {
  return { arts: readCulinaryArts(varTree), renown };
}



// 阈值直出（UI/AI 只照念）：不另写魔法数
export { PROMOTION_REQS };

// ── 做菜练艺（§3.2 双轨融合）：技法师承对口厨中艺，内功每道必练 ──
// 片专练剑法、串专练枪法、颠专练投掷、剁/切/斩练刀法、擀/搅练棍法、
// 捶/捣/拍/揉/贴练拳掌、掐/剥/点练指爪、劈练斧法、踩练腿法、夹/铲练轻功（锅铲铜勺筷子夹料）。
const TECHNIQUE_ART_MAP = {
  片: ["剑法"], 串: ["枪法"], 颠: ["投掷"], 剁: ["刀法"], 切: ["刀法"], 斩: ["刀法"],
  擀: ["棍法"], 搅: ["棍法"], 捶: ["拳掌"], 捣: ["拳掌"], 拍: ["拳掌"], 揉: ["拳掌"], 贴: ["拳掌"],
  掐: ["指爪"], 剥: ["指爪"], 点: ["指爪"], 劈: ["斧法"], 踩: ["腿法"],
  炖: ["内功"], 烤: ["内功"], 焯: [], 蒸: ["内功"], 炸: ["投掷"], 炒: ["投掷"], 煎: ["内功"], 煮: ["内功"], 凉拌: ["指爪"],
  爆: ["投掷"], 煨: ["内功"], 焖: ["内功"], 熏: ["内功"], 卤: ["指爪"],
};
export const DISH_ART_GAIN = 1; // 每道每对口艺 +1（内功必练同额）

export function techniqueArtKeys(techniqueId) {
  if (!techniqueId) return [];
  const direct = TECHNIQUE_ART_MAP[techniqueId];
  if (direct) return [...direct];
  // 复合技法名按首字命中（如「快切」「改花刀」归刀法）
  for (const [key, arts] of Object.entries(TECHNIQUE_ART_MAP)) {
    if (String(techniqueId).includes(key) && arts.length) return [...arts];
  }
  return [];
}

// 一道菜练哪些艺：对口艺 + 内功（必练）
export function dishPracticeKeys(techniqueId) {
  const keys = techniqueArtKeys(techniqueId);
  return [...new Set([...keys, "内功"])];
}

// 练艺落账（纯函数）：输入当前 arts + 技法，返回 { arts, feedthrough[] }
export function trainArtsByDish(arts, techniqueId) {
  let next = { ...arts };
  const feedthrough = [];
  for (const key of dishPracticeKeys(techniqueId)) {
    const before = next[key] ?? ART_BASELINE;
    const afterArts = gainCulinaryArt(next, key, DISH_ART_GAIN);
    next = afterArts;
    feedthrough.push(...artFeedthrough(key, before, next[key]));
  }
  return { arts: next, feedthrough };
}
