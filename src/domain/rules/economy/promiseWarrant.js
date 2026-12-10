// X1 许诺券（Promise Warrant）裁剪与编译：
// 把 AI 在对话/信件尾章许诺的报酬（⟦许诺:{ type, category, name, quality?, chosenAffix?, affixHints?, flavor?, desc }⟧）
// 按委托难度、委托人身家（levelCap / wealth / heirloomOverride）、好感与玩家七维裁剪到真实合规档位，
// 并在交差时通过统一编译器落袋为真实可玩物品（或武学 / 银两）。
//
// 硬铁律：
// 1. 全程纯函数，零裸调 Math.random、零 Date.now；离线或 AI 缺字段时确定性兜底，永不卡死；
// 2. 口嗨超上限自动降档（如村口猎户口嗨红品神兵 → 降档为合规档仿品/残页），note 写明真实档位事实行；
// 3. 零预制玩家可见对白，note 只落客观事实行。

import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { QUALITY, CATEGORY_LABEL } from "./equipment.js";
import { TREASURE_TEMPLATES, TREASURE_BY_ID } from "./cookAlchemy.js";
import { allowedAffixesForBudget, affixCost } from "../effects/affixPointTable.js";
import { compileEmergentItem } from "../effects/compileEmergentItem.js";
import { compileEmergentSkill } from "../effects/compileEmergentSkill.js";
import { seededRand } from "../../../utils/seededRandom.js";

const DIFFICULTY_RANK = Object.freeze({
  trivial: 0,
  low: 1,
  normal: 2,
  medium: 2,
  high: 3,
  hard: 3,
  elite: 4,
  legendary: 5,
});

const WEALTH_MOD = Object.freeze({
  poor: -1,
  humble: -1,
  normal: 0,
  modest: 0,
  rich: 1,
  wealthy: 1,
  noble: 2,
});

const BUDGET_BY_TIER = Object.freeze({
  白: 0,
  绿: 1,
  蓝: 2,
  紫: 3,
  橙: 3,
  红: 3,
});

const SILVER_CAP_BY_TIER = Object.freeze({
  白: 15,
  绿: 35,
  蓝: 80,
  紫: 180,
  橙: 360,
  红: 600,
});

const TYPE_LABEL = Object.freeze({
  gear: "装备",
  skill: "武学",
  ingredient: "奇珍食材",
  food: "食物",
  silver: "银两",
});

const FALLBACK_GEAR_NAMES = Object.freeze({
  weapon: ["精铁短刃", "青钢佩刀", "熟铜长棍"],
  armor: ["鞣革护甲", "细麻劲装", "铁叶护心"],
  accessory: ["素银扳指", "青玉吊坠", "铜纹平安扣"],
  misc: ["行路锦囊", "旧木匣", "地方土产"],
});

const FALLBACK_FOOD_NAMES = Object.freeze(["家常干粮", "地方私房菜", "温补药膳", "陈年秘酿"]);

function clampRank(n) {
  return Math.max(0, Math.min(QUALITY.length - 1, Math.round(n)));
}

function qualityRank(q) {
  const idx = QUALITY.indexOf(q);
  return idx === -1 ? -1 : idx;
}

function resolveDifficultyRank(difficulty) {
  if (typeof difficulty === "number" && Number.isFinite(difficulty)) {
    return clampRank(difficulty);
  }
  if (typeof difficulty === "string" && DIFFICULTY_RANK[difficulty] !== undefined) {
    return DIFFICULTY_RANK[difficulty];
  }
  return 2; // 默认 normal（蓝档基准）
}

function resolveNpcCapRank(npc = {}) {
  const baseCap = Number.isFinite(npc?.levelCap) ? clampRank(npc.levelCap) : 1;
  let wealthBonus = 0;
  if (typeof npc?.wealth === "string" && WEALTH_MOD[npc.wealth] !== undefined) {
    wealthBonus = WEALTH_MOD[npc.wealth];
  } else if (typeof npc?.wealth === "number" && Number.isFinite(npc.wealth)) {
    wealthBonus = npc.wealth >= 500 ? 2 : npc.wealth >= 150 ? 1 : npc.wealth < 30 ? -1 : 0;
  }
  // 反差传家宝单允许突破日常 levelCap（设计稿 §4 双轨制）
  const heirloomBonus = npc?.heirloomOverride ? 2 : 0;
  return clampRank(baseCap + wealthBonus + heirloomBonus);
}

function normalizeType(promise) {
  const raw = typeof promise?.type === "string" ? promise.type.trim().toLowerCase() : "";
  if (["gear", "skill", "ingredient", "food", "silver"].includes(raw)) return raw;
  if (raw === "weapon" || raw === "armor" || raw === "accessory") return "gear";
  if (promise?.category && ["weapon", "armor", "accessory"].includes(promise.category)) return "gear";
  if (promise?.templateId && TREASURE_BY_ID[promise.templateId]) return "ingredient";
  if (promise?.flavor) return "food";
  return "gear";
}

function normalizeCategory(type, promise) {
  if (type === "ingredient" || type === "food" || type === "silver") return "misc";
  if (type === "skill") return "skill";
  const cat = typeof promise?.category === "string" ? promise.category.trim().toLowerCase() : "";
  if (["weapon", "armor", "accessory", "misc"].includes(cat)) return cat;
  const rawType = typeof promise?.type === "string" ? promise.type.trim().toLowerCase() : "";
  if (["weapon", "armor", "accessory"].includes(rawType)) return rawType;
  return "accessory";
}

function pickValidatedAffix(promise, allowedAffixes) {
  if (!Array.isArray(allowedAffixes) || allowedAffixes.length === 0) return null;
  if (typeof promise?.chosenAffix === "string" && allowedAffixes.includes(promise.chosenAffix)) {
    return promise.chosenAffix;
  }
  if (Array.isArray(promise?.affixHints)) {
    for (const hint of promise.affixHints) {
      if (typeof hint === "string" && allowedAffixes.includes(hint)) return hint;
    }
  }
  return null;
}

// ── 主出口 ①：clampPromise(promise, ctx) → { tier, item, note } ──────────────
// 纯函数：按委托难度、委托人身家、好感与七维裁剪 AI 许诺的报酬，
// 返回裁剪后的真实品阶 tier、规范化物品预览/券载荷 item、以及一行客观事实 note。
export function clampPromise(promise, ctx = {}) {
  const p = promise && typeof promise === "object" ? promise : {};
  const turn = Number(ctx.turn ?? ctx.origin?.turn ?? 0) || 0;
  const day = Number(ctx.day ?? ctx.origin?.day ?? 0) || 0;
  const place = ctx.place || ctx.origin?.place || "";
  const fromNpc = ctx.fromNpc || ctx.npc?.name || ctx.origin?.fromNpc || "";
  const seedKey = `promise:${ctx.warrantId || ""}:${ctx.factId || ""}:${fromNpc}:${place}:${p.name || ""}`;
  const rng = seededRand(turn + day * 13, seedKey);

  // 1. 算本单真实允许的品阶上限：委托难度与委托人身家取瓶颈，叠加好感与气运修正
  const diffRank = resolveDifficultyRank(ctx.difficulty);
  const npcCapRank = resolveNpcCapRank(ctx.npc);
  const affection = Number(ctx.affection ?? ctx.npc?.affection ?? 0) || 0;
  const special = ctx.special || ctx.sevenDim || ctx.playerSpecial || {};
  const luck = Math.max(0, Math.min(10, Number(special["气运"] ?? ctx.luck ?? 5)));
  const wit = Math.max(0, Math.min(10, Number(special["悟性"] ?? 5)));

  // 常规单：委托人身家决定硬顶，难度过高也不能让贫户凭空掏出红品神兵；
  // 传家宝破格单（heirloomOverride）已计入 npcCapRank。
  const baseRank = Math.min(diffRank, npcCapRank);
  const affBonus = affection >= 90 ? 1 : (affection >= 60 && baseRank < npcCapRank ? 1 : 0);
  const luckDelta = luck >= 8 ? 1 : luck <= 2 ? -1 : 0;
  const capRank = clampRank(baseRank + affBonus + luckDelta);
  const capTier = QUALITY[capRank];

  // 2. 确定品类与离线兜底名称
  const type = normalizeType(p);
  const category = normalizeCategory(type, p);

  let rawName = typeof p.name === "string" ? p.name.trim() : "";
  let offlineFallback = false;
  let templateId = p.templateId && TREASURE_BY_ID[p.templateId] ? p.templateId : null;

  if (!rawName) {
    offlineFallback = true;
    if (type === "ingredient") {
      const tpl = templateId
        ? TREASURE_BY_ID[templateId]
        : TREASURE_TEMPLATES[Math.floor(rng() * TREASURE_TEMPLATES.length)];
      templateId = tpl.id;
      rawName = tpl.name;
    } else if (type === "food") {
      rawName = FALLBACK_FOOD_NAMES[Math.floor(rng() * FALLBACK_FOOD_NAMES.length)];
    } else if (type === "silver") {
      rawName = "酬银";
    } else if (type === "skill") {
      rawName = "江湖散手";
    } else {
      const pool = FALLBACK_GEAR_NAMES[category] || FALLBACK_GEAR_NAMES.misc;
      rawName = pool[Math.floor(rng() * pool.length)];
    }
  } else if (type === "ingredient" && !templateId) {
    templateId = TREASURE_TEMPLATES[Math.floor(rng() * TREASURE_TEMPLATES.length)].id;
  }

  // 3. 解析 AI 原拟品阶（显式 quality 优先，其次图鉴真品品阶，缺省按本单上限）
  const catalogEntry = type === "gear" || type === "food" ? CATALOG_INDEX[rawName] : null;
  const explicitRank = qualityRank(p.quality);
  const catalogRank = catalogEntry ? qualityRank(catalogEntry.quality) : -1;
  const requestedRank = explicitRank !== -1 ? explicitRank : (catalogRank !== -1 ? catalogRank : capRank);
  const originalTier = QUALITY[requestedRank];

  // 4. 裁剪与防口嗨降档
  const clamped = requestedRank > capRank;
  const finalRank = Math.min(requestedRank, capRank);
  const tier = QUALITY[finalRank];
  const pointBudget = BUDGET_BY_TIER[tier] ?? 0;
  const affixCat = type === "food" ? "food" : category;
  const allowedAffixes = type === "gear" || type === "food"
    ? allowedAffixesForBudget(affixCat, pointBudget)
    : [];
  const chosenAffix = pickValidatedAffix(p, allowedAffixes);

  // 若口嗨超上限：命名真品降为同主题「仿品」或武学「残页」，防止与真品撞 id 或超模
  let finalName = rawName;
  let downgradedForm = null;
  if (clamped) {
    if (type === "skill") {
      downgradedForm = "残页";
      if (!finalName.endsWith("残页")) finalName = `${finalName}残页`;
    } else if (catalogEntry) {
      downgradedForm = "仿品";
      if (!finalName.endsWith("仿品")) finalName = `${finalName}仿品`;
    }
  }

  // 银两按档位封顶
  const silverCap = SILVER_CAP_BY_TIER[tier] ?? 15;
  const requestedSilver = Number(p.silver ?? p.amount);
  const silver = type === "silver"
    ? Math.max(1, Math.min(silverCap, Number.isFinite(requestedSilver) && requestedSilver > 0 ? Math.round(requestedSilver) : silverCap))
    : 0;
  const silverClamped = type === "silver" && Number.isFinite(requestedSilver) && requestedSilver > silverCap;

  const op = type === "ingredient"
    ? "GRANT_INGREDIENT"
    : type === "food"
      ? "GRANT_FOOD"
      : type === "skill"
        ? "BESTOW_SKILL"
        : type === "silver"
          ? "GRANT_SILVER"
          : "GRANT_ITEM";

  // 武学成长模式：悟性≥8 出完整独门招，否则入门成长型（设计稿 §10.4）
  const growthMode = type === "skill" ? (wit >= 8 && !clamped ? "独门" : "growth") : undefined;

  const warrant = {
    warrantId: ctx.warrantId || `PW_${turn}_${Math.floor(rng() * 10000)}`,
    factId: ctx.factId || "",
    op,
    category: type === "gear" ? category : "misc",
    quality: tier,
    pointBudget,
    allowedAffixes,
    conditional: clamped && Boolean(catalogEntry),
    ...(templateId ? { templateId } : {}),
    ...(p.flavor ? { flavor: p.flavor } : {}),
    ...(growthMode ? { growthMode } : {}),
    origin: { turn, day, place, fromNpc },
  };

  const item = {
    type,
    category: type === "gear" ? category : (type === "skill" ? "skill" : "misc"),
    name: finalName,
    quality: tier,
    originalQuality: originalTier,
    clamped: clamped || silverClamped,
    downgradedForm,
    offlineFallback,
    pointBudget,
    allowedAffixes,
    chosenAffix,
    ...(chosenAffix ? { affixCost: affixCost(chosenAffix) } : {}),
    ...(templateId ? { templateId } : {}),
    ...(p.flavor ? { flavor: p.flavor } : {}),
    ...(p.archetype ? { archetype: p.archetype } : {}),
    ...(p.skillType ? { skillType: p.skillType } : {}),
    ...(type === "silver" ? { silver } : {}),
    desc: typeof p.desc === "string" ? p.desc.trim() : "",
    warrant,
  };

  // 5. 生成一行客观事实 note（零预制对白，清楚写明真实档位与裁剪/气运事实）
  const catText = type === "gear" ? (CATEGORY_LABEL[category] || "装备") : (TYPE_LABEL[type] || "报酬");
  const luckTag = luck >= 8 ? "（气运看涨）" : "";
  let note;
  if (type === "silver") {
    note = silverClamped
      ? `许诺酬银已按${tier}品上限裁剪：原拟${Math.round(requestedSilver)}两，实定${silver}两${luckTag}。`
      : `许诺酬银核定为${tier}品档：实定${silver}两${luckTag}。`;
  } else if (clamped) {
    const formBit = downgradedForm ? `，折作${downgradedForm}` : "";
    const budgetBit = type === "gear" || type === "food" ? `，词条预算${pointBudget}点` : "";
    note = `许诺已按档位裁剪：原拟${originalTier}品，实定${tier}品${catText}${formBit}${budgetBit}${luckTag}。`;
  } else {
    const budgetBit = type === "gear" || type === "food" ? `，词条预算${pointBudget}点` : "";
    const fbBit = offlineFallback ? "（离线兜底）" : "";
    note = `许诺核定为${tier}品${catText}${budgetBit}${luckTag}${fbBit}。`;
  }

  return { tier, item, note };
}

// ── 主出口 ②：compilePromise(promiseOrClamped, ctx) → 可直接入包的物品 ────────
// 接受原始 promise 或 clampPromise 的返回值；交差时调用统一编译器产出带稳定 id 与 provenance 的实例。
export function compilePromise(promiseOrClamped, ctx = {}) {
  const clampedResult = (promiseOrClamped && promiseOrClamped.item && promiseOrClamped.item.warrant)
    ? promiseOrClamped
    : clampPromise(promiseOrClamped, ctx);

  const { item, tier, note } = clampedResult;
  const warrant = item.warrant;
  const special = ctx.special || ctx.sevenDim || ctx.playerSpecial || {};
  const luck = Math.max(0, Math.min(10, Number(special["气运"] ?? ctx.luck ?? 5)));

  if (item.type === "silver") {
    return {
      kind: "silver",
      name: "银两",
      quality: tier,
      amount: item.silver,
      provenance: { ...(warrant.origin || {}), factId: warrant.factId || "" },
      promiseNote: note,
    };
  }

  if (item.type === "skill") {
    const skill = compileEmergentSkill(warrant, {
      name: item.name,
      archetype: item.archetype,
      skillType: item.skillType,
      desc: item.desc,
    });
    if (skill) skill.promiseNote = note;
    return skill;
  }

  const compiled = compileEmergentItem(
    warrant,
    {
      name: item.name,
      chosenAffix: item.chosenAffix || undefined,
      desc: item.desc || undefined,
      flavor: item.flavor || undefined,
      templateId: item.templateId || undefined,
    },
    { luck },
  );
  if (compiled) compiled.promiseNote = note;
  return compiled;
}
