// WO-10 天工铸物器：把判官签发的空白天机券（warrant）+ 说书人尾章填空（sealFill）
// 编译成真实可玩的物品实例。全程纯函数，禁 Date.now/Math.random：
// 实例 id 一律用 WO-05 ensureItemId 确定性覆写（makeItem/makeNamedItem 内部的
// 随机 id 不可信，出生落款必须可重放）。
// X1 扩展：补齐 GRANT_INGREDIENT（奇珍食材，接 cookAlchemy 12 套母版）与
// GRANT_FOOD（成品食物/干粮/秘酿/药膳，接 CONSUMABLE_AFFIXES）。
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";
import { makeItem, priceForQuality, QUALITY } from "../economy/equipment.js";
import {
  TREASURE_TEMPLATES,
  TREASURE_BY_ID,
  rollTreasure,
  applyTreasureSoul,
  dedupeTreasureName,
} from "../economy/cookAlchemy.js";
import { ensureItemId, mintItemId } from "../clapboard/entityId.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { compileAffix } from "./affixPointTable.js";
import { tierNameOf, tierOfQuality } from "../../data/items/tierNames.js";
import { FORM_BY_ID, formIdFromChoice } from "../../data/items/itemForms.js";

function qualityRank(q) {
  const i = QUALITY.indexOf(q);
  return i === -1 ? 0 : i;
}

const FOOD_BASE_HEAL = { 白: 0.08, 绿: 0.12, 蓝: 0.18, 紫: 0.25, 橙: 0.32, 红: 0.4 };
const FOOD_FALLBACK_NAMES = {
  food: "家常干粮",
  brew: "陈年秘酿",
  elixir: "草本药膳",
  heal: "行囊食盒",
  antidote: "清毒草汤",
  energy: "补气丸食",
  combatBuff: "壮气行军饭",
};

function compileIngredientBranch(warrant, sealFill, { turn, seq, luck }) {
  const rng = seededRand(
    turn,
    `ingredient:${warrant.warrantId || ""}:${warrant.factId || ""}:${seq}`,
  );
  const requestedTpl = warrant.templateId || sealFill?.templateId;
  const tpl = (requestedTpl && TREASURE_BY_ID[requestedTpl])
    || TREASURE_TEMPLATES[Math.floor(rng() * TREASURE_TEMPLATES.length)];

  let item = rollTreasure(tpl.id, rng);
  // 奇珍食材的形制就是它的母版，取图不必再判
  if (FORM_BY_ID[`ingredient.${tpl.id}`]) item = { ...item, form: `ingredient.${tpl.id}` };

  // 若天机券明确锁了品阶（且合法），按券锁品阶；星级支持券定或气运≥8小幅抬升（确定性）
  const lockedQuality = QUALITY.includes(warrant.quality) ? warrant.quality : item.quality;
  const baseStars = Number.isInteger(warrant.stars)
    ? Math.max(1, Math.min(5, warrant.stars))
    : (luck >= 8 ? Math.min(5, item.stars + 1) : item.stars);
  const qRank = qualityRank(lockedQuality);
  item = {
    ...item,
    quality: lockedQuality,
    stars: baseStars,
    name: `${tpl.name}★${baseStars}`,
    appraisedValue: Math.max(1, qRank + 1) * baseStars * 8,
    desc: `${tpl.name}，${"★".repeat(baseStars)}奇珍。`,
  };

  // AI 赋魂：有合法名（≤8 字）时走 applyTreasureSoul；离线/缺省保留母版名，零阻塞
  const rawName = typeof sealFill?.name === "string" ? sealFill.name.trim() : "";
  if (rawName) {
    const safeName = dedupeTreasureName(rawName.slice(0, 8), {
      district: warrant.origin?.place || "",
      stars: item.stars,
    });
    item = applyTreasureSoul(item, {
      name: safeName,
      origin: sealFill.origin || sealFill.desc || "",
      taste: sealFill.taste || "",
      heat: sealFill.heat || "",
    });
    if (sealFill.desc && typeof sealFill.desc === "string" && sealFill.desc.trim()) {
      item.desc = sealFill.desc.trim();
    }
  }

  const prices = priceForQuality("misc", item.quality);
  item.equipped = false;
  item.buyPrice = Math.max(prices.buyPrice, item.appraisedValue);
  item.sellPrice = Math.max(1, Math.round(item.buyPrice / 2));
  item.id = mintItemId(item.name, turn, seq);
  item.noCatalog = true;
  item.provenance = { ...(warrant.origin || {}), factId: warrant.factId || "" };
  item.history = [];
  return item;
}

function compileFoodBranch(warrant, sealFill, { turn, seq }) {
  const quality = QUALITY.includes(warrant.quality) ? warrant.quality : "白";
  const flavor = (typeof sealFill?.flavor === "string" && sealFill.flavor.trim())
    || (typeof warrant.flavor === "string" && warrant.flavor.trim())
    || "家常";

  let consumable = null;
  let sixDim = null;
  let rejectedAffix = false;
  if (sealFill?.chosenAffix) {
    const allowed = Array.isArray(warrant.allowedAffixes) && warrant.allowedAffixes.includes(sealFill.chosenAffix);
    if (allowed) {
      const compiled = compileAffix(sealFill.chosenAffix);
      if (compiled?.consumable) consumable = compiled.consumable;
      if (compiled?.sixDim) sixDim = compiled.sixDim;
    } else {
      rejectedAffix = true;
    }
  }
  if (!consumable) {
    consumable = { hpRestore: FOOD_BASE_HEAL[quality] ?? 0.1, kind: "food" };
  }

  const fallbackName = FOOD_FALLBACK_NAMES[consumable.kind] || `${flavor}吃食`;
  const rawName = typeof sealFill?.name === "string" && sealFill.name.trim()
    ? sealFill.name.trim()
    : fallbackName;

  const entry = warrant.conditional ? null : CATALOG_INDEX[rawName];
  let item;
  let catalogHit = false;
  if (entry && entry.consumable && qualityRank(entry.quality) <= qualityRank(quality)) {
    item = makeNamedItem(rawName);
    catalogHit = true;
  } else {
    const tags = ["食品"];
    if (flavor && !tags.includes(flavor)) tags.push(flavor);
    if (consumable.kind === "brew") tags.push("药酒");
    if (consumable.kind === "elixir") tags.push("丹药");
    item = makeItem({
      name: rawName,
      category: "misc",
      quality,
      desc: (typeof sealFill?.desc === "string" && sealFill.desc.trim())
        || `${flavor}风味，${tierNameOf("ingredient", tierOfQuality(quality))}的成品吃食。`,
      consumable,
      ...(sixDim ? { sixDim } : {}),
      tags,
    });
  }
  if (!item) return null;

  if (!catalogHit) {
    item.flavor = flavor;
    const form = formIdFromChoice("food", sealFill?.form);
    if (form) item.form = form;
    const shelfDays = warrant.shelfDays !== undefined
      ? warrant.shelfDays
      : (consumable.kind === "brew" || consumable.kind === "elixir" ? null : 3);
    if (shelfDays != null) item.shelfDays = shelfDays;
    item.noCatalog = true;
  }

  item.id = catalogHit
    ? ensureItemId({ name: item.name }, turn, seq)
    : mintItemId(item.name, turn, seq);
  item.provenance = { ...(warrant.origin || {}), factId: warrant.factId || "" };
  item.history = [];
  if (rejectedAffix) item.rejectedAffix = true;
  return item;
}

// warrant: { warrantId, factId, op, category, quality, pointBudget, allowedAffixes, origin:{turn,day,place,fromNpc} }
// sealFill: { name, chosenAffix, desc, flavor?, templateId?, origin?, taste?, heat? }
// 返回物品实例；入参残缺返回 null。
export function compileEmergentItem(warrant, sealFill, { luck = 0 } = {}) {
  if (!warrant) return null;
  const turn = warrant.origin?.turn ?? 0;
  const seq = Number(String(warrant.warrantId || "").replace(/\D/g, "")) || 0;

  if (warrant.op === "GRANT_INGREDIENT") {
    return compileIngredientBranch(warrant, sealFill || {}, { turn, seq, luck });
  }
  if (warrant.op === "GRANT_FOOD") {
    return compileFoodBranch(warrant, sealFill || {}, { turn, seq });
  }

  if (!sealFill || !sealFill.name) return null;

  // WO-16C 条件券（移动拾取）：品质/类别是 rollMovementEvents 掷出的精确硬账，
  // 不是品阶上限——图鉴 substitution 会用图鉴数值顶替掷骰结果、还可能带进
  // 预算外词条；且图鉴稳定 id 会让第二次同名拾取被当重放静默丢弃。故条件券
  // 不走图鉴命中，一律按 warrant 锁定的 category/quality 新铸实例。
  const entry = warrant.conditional ? null : CATALOG_INDEX[sealFill.name];
  let item;
  let catalogHit = false;
  if (entry && qualityRank(entry.quality) <= qualityRank(warrant.quality)) {
    // 图鉴命中且品阶不超授信：出真品，数值以 catalog 为准
    item = makeNamedItem(sealFill.name);
    catalogHit = true;
  } else {
    // 奇遇新物：按授信品阶走 makeItem 攻防价格曲线
    item = makeItem({
      name: sealFill.name,
      category: warrant.category || "misc",
      quality: warrant.quality || "白",
      desc: sealFill.desc || "",
    });
  }
  if (!item) return null;

  // 校验 chosenAffix 在 warrant.allowedAffixes 白名单内才挂载真实词条；
  // 越界词条物理驳回（不挂载、不留垃圾字段），在实例上打 rejectedAffix 标记供校对器复读。
  let rejectedAffix = false;
  if (!catalogHit && sealFill.chosenAffix) {
    const allowed = Array.isArray(warrant.allowedAffixes) && warrant.allowedAffixes.includes(sealFill.chosenAffix);
    if (allowed) {
      const compiled = compileAffix(sealFill.chosenAffix);
      if (compiled?.effect) item.effect = { ...compiled.effect };
      if (compiled?.sixDim) item.sixDim = { ...compiled.sixDim };
      if (compiled?.consumable) item.consumable = { ...compiled.consumable };
    } else {
      rejectedAffix = true;
    }
  }

  // 确定性 id 覆写：真品图鉴物稳定 it_cat_<hash>；
  // 公式兜底物即使撞图鉴名也强制按新物派生 it_<hex>——它不是真品，
  // 撞 id 会让 toggleEquip 等按 id 寻址的逻辑联动错件。
  item.id = catalogHit
    ? ensureItemId({ name: item.name }, turn, seq)
    : mintItemId(item.name, turn, seq);
  // 条件券新铸物打 noCatalog 盾：读档 backfill 不得按撞名把图鉴词条/六维补进来
  if (warrant.conditional) item.noCatalog = true;
  if (sealFill.desc && !item.desc) item.desc = sealFill.desc;
  // 说书人在尾章照抄的形制：只认本券大类的形制名，抄错就不挂，取图退回名字猜测
  if (!catalogHit) {
    const form = formIdFromChoice(warrant.category || "misc", sealFill.form);
    if (form) item.form = form;
  }
  // 出生落款 + 空器史（器史演化在 WO-23）
  item.provenance = { ...(warrant.origin || {}), factId: warrant.factId || "" };
  item.history = [];
  if (rejectedAffix) item.rejectedAffix = true;
  // luck 入参当前只作接线占位（掷骰在判官侧，编译器不复掷），不进输出
  void luck;
  return item;
}
