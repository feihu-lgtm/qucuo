// 地宫 13×13 Universal Schema、默认文案兜底与完整校验器。
// 让所有 8 座地宫共用一套零硬编码的数据契约与渲染/路由逻辑。
import { CATALOG_INDEX } from "../../../domain/data/items/catalog.js";

export const UNIVERSAL_TEXT_DEFAULTS = Object.freeze({
  supplyCheckpointDesc: "一处避风干燥的隐蔽石室，可供歇脚存下进度。",
  supplyHealLabel: "歇脚包扎（回血35%并稳环境）",
  supplyHealAction: "在此歇息裹伤",
  supplyNormalDesc: "一处僻静安全的落脚点，备有清水干粮，适合暂歇回气。",
  supplyNormalLabel: "饮水歇息回气",
  chestDesc: "死路角落静静卧着一只封蜡宝匣。",
  trapFailText: "机括骤发伤身",
  exitsAllRevealedText: "此地所有战术出口已尽数在握。",
  centerHintText: "中心重地就在坐标 ({cx},{cy}) 一带。",
  blindBoxFallback: null,
});

const REQUIRED_EVENT_KINDS = [
  "fight", "event", "nsfw", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint",
];

const CHEST_TIERS = ["wood", "iron", "stone", "boss"];

/**
 * 补全 Universal 地宫配置的展示名与默认文本槽位并冻结返回。
 */
export function withDungeonDefaults(cfg) {
  return Object.freeze({
    ...cfg,
    displayName: cfg.displayName || cfg.name || cfg.id,
    texts: Object.freeze({
      ...UNIVERSAL_TEXT_DEFAULTS,
      ...(cfg.texts || {}),
    }),
  });
}

/**
 * 校验 13×13 大平面地宫配置是否满足全部 Universal 字段契约。
 * @returns {string[]} 错误消息列表；空数组代表完全合规。
 */
export function validateGridDungeonConfig(cfg) {
  const errors = [];
  const label = cfg?.displayName || cfg?.id || "未命名地宫";
  const reqStr = [
    "id", "displayName", "outerDistrict", "anchor", "bossRoom", "clearFlag", "envTag", "recruitToken",
  ];
  for (const key of reqStr) {
    if (!cfg?.[key] || typeof cfg[key] !== "string") {
      errors.push(`${label} 缺少字符串字段 ${key}`);
    }
  }
  if (cfg?.gridSize !== 13) errors.push(`${label} gridSize 必须为 13`);
  if (!Number.isFinite(cfg?.baseTier)) errors.push(`${label} 缺少 baseTier`);
  if ((cfg?.targetAdventurers ?? 0) < 7) errors.push(`${label} targetAdventurers 不足 7`);
  if (!cfg?.envMeter?.tagKey || !cfg?.envMeter?.field || !cfg?.envMeter?.label) {
    errors.push(`${label} envMeter 缺字段`);
  }
  if ((cfg?.prefixPool?.length ?? 0) < 6) errors.push(`${label} prefixPool 至少 6 项`);
  if ((cfg?.suffixPool?.length ?? 0) < 6) errors.push(`${label} suffixPool 至少 6 项`);
  if ((cfg?.descPool?.length ?? 0) < 3) errors.push(`${label} descPool 至少 3 项`);
  if ((cfg?.exitsPool?.length ?? 0) !== 6) errors.push(`${label} exitsPool 必须恰好 6 项`);
  if ((cfg?.puzzles?.length ?? 0) !== 3) errors.push(`${label} puzzles 必须恰好 3 道`);
  if ((cfg?.enemies?.length ?? 0) < 12) errors.push(`${label} enemies 至少 12 名`);
  if (!cfg?.boss?.name || !cfg?.boss?.desc) errors.push(`${label} boss 缺基础字段`);
  if (!cfg?.merchant?.npcName || (cfg?.merchant?.goods?.length ?? 0) < 6) {
    errors.push(`${label} merchant 货品不足 6 件`);
  }
  if ((cfg?.trades?.length ?? 0) < 3) errors.push(`${label} trades 至少 3 项`);
  if ((cfg?.trapChests?.length ?? 0) < 2) errors.push(`${label} trapChests 至少 2 项`);
  if ((cfg?.cards?.length ?? 0) !== 3) errors.push(`${label} cards 必须恰好 3 张`);
  if (!cfg?.divineArm?.itemName || !cfg?.divineArm?.flag || !cfg?.divineArm?.clueFlag || !cfg?.divineArm?.clueItem || !cfg?.divineArm?.fallbackItem?.name) {
    errors.push(`${label} divineArm 缺字段`);
  }
  for (const tier of CHEST_TIERS) {
    const pool = cfg?.chestPools?.[tier];
    if (!pool || !pool.moneyRange || !pool.expRange || !pool.potRange || !(pool.items?.length > 0)) {
      errors.push(`${label} chestPools.${tier} 不完整`);
    }
  }
  const kinds = new Set((cfg?.eventSeeds || []).map((e) => e.kind));
  for (const k of REQUIRED_EVENT_KINDS) {
    if (!kinds.has(k)) errors.push(`${label} eventSeeds 缺 ${k}`);
  }
  return errors;
}

const MARKET_FAIR_EVENT_KINDS = REQUIRED_EVENT_KINDS.filter((k) => k !== "nsfw");

/**
 * 校验村口大集（kind:"marketFair"）配置——大本照旧走 validateGridDungeonConfig，本函数不动它。
 * 与大本的差异（详设 2.2 表）：豁免招募/名器；enemies ≥8 且全部 tier 1；
 * eventSeeds 必须不含 nsfw、其余九类齐；新增 safeMode/envMeter.max/wifeEncounters/specialtyStalls/pearlFoods 必填。
 * @returns {string[]} 错误消息列表；空数组代表完全合规。
 */
export function validateMarketFairConfig(cfg) {
  const errors = [];
  const label = cfg?.displayName || cfg?.id || "未命名大集";
  const reqStr = ["id", "displayName", "outerDistrict", "anchor", "bossRoom", "clearFlag", "envTag"];
  for (const key of reqStr) {
    if (!cfg?.[key] || typeof cfg[key] !== "string") {
      errors.push(`${label} 缺少字符串字段 ${key}`);
    }
  }
  if (cfg?.gridSize !== 13) errors.push(`${label} gridSize 必须为 13`);
  if (!Number.isFinite(cfg?.baseTier)) errors.push(`${label} 缺少 baseTier`);
  if (cfg?.safeMode !== true) errors.push(`${label} safeMode 必须为 true`);
  if (!cfg?.envMeter?.tagKey || !cfg?.envMeter?.field || !cfg?.envMeter?.label) {
    errors.push(`${label} envMeter 缺字段`);
  } else if (!Number.isFinite(cfg.envMeter.max)) {
    errors.push(`${label} envMeter 缺 max`);
  }
  if ((cfg?.prefixPool?.length ?? 0) < 6) errors.push(`${label} prefixPool 至少 6 项`);
  if ((cfg?.suffixPool?.length ?? 0) < 6) errors.push(`${label} suffixPool 至少 6 项`);
  if ((cfg?.descPool?.length ?? 0) < 3) errors.push(`${label} descPool 至少 3 项`);
  if ((cfg?.exitsPool?.length ?? 0) !== 6) errors.push(`${label} exitsPool 必须恰好 6 项`);
  if ((cfg?.puzzles?.length ?? 0) !== 3) errors.push(`${label} puzzles 必须恰好 3 道`);
  if ((cfg?.enemies?.length ?? 0) < 8) {
    errors.push(`${label} enemies 至少 8 名`);
  } else if (cfg.enemies.some((e) => (typeof e === "object" ? e.tier : null) !== 1)) {
    errors.push(`${label} enemies 必须全部 tier 1`);
  }
  if (!cfg?.boss?.name || !cfg?.boss?.desc) errors.push(`${label} boss 缺基础字段`);
  if (!cfg?.merchant?.npcName || (cfg?.merchant?.goods?.length ?? 0) < 6) {
    errors.push(`${label} merchant 货品不足 6 件`);
  }
  if ((cfg?.trades?.length ?? 0) < 3) errors.push(`${label} trades 至少 3 项`);
  if ((cfg?.trapChests?.length ?? 0) < 2) errors.push(`${label} trapChests 至少 2 项`);
  if ((cfg?.cards?.length ?? 0) !== 3) errors.push(`${label} cards 必须恰好 3 张`);
  for (const tier of CHEST_TIERS) {
    const pool = cfg?.chestPools?.[tier];
    if (!pool || !pool.moneyRange || !pool.expRange || !pool.potRange || !(pool.items?.length > 0)) {
      errors.push(`${label} chestPools.${tier} 不完整`);
    }
  }
  const kinds = new Set((cfg?.eventSeeds || []).map((e) => e.kind));
  if (kinds.has("nsfw")) errors.push(`${label} eventSeeds 不得含 nsfw（村口大集全年龄）`);
  for (const k of MARKET_FAIR_EVENT_KINDS) {
    if (!kinds.has(k)) errors.push(`${label} eventSeeds 缺 ${k}`);
  }
  if ((cfg?.wifeEncounters?.length ?? 0) < 5) errors.push(`${label} wifeEncounters 至少 5 条`);
  if ((cfg?.specialtyStalls?.length ?? 0) < 6) errors.push(`${label} specialtyStalls 至少 6 条`);
  if (!(cfg?.pearlFoods?.length > 0)) {
    errors.push(`${label} pearlFoods 缺失`);
  } else {
    for (const name of cfg.pearlFoods) {
      if (!CATALOG_INDEX[name]) errors.push(`${label} pearlFoods「${name}」不在 CATALOG`);
    }
  }
  return errors;
}

const CEREMONY_ENTRANCE_KEYS = ["participant", "artisan", "organizer"];

/**
 * 校验盛事活动副本（kind:"ceremony"，设计稿 §5.4）配置：13×13 外壳 + 仪程阶段 floors、
 * 两条共享计量条（必含「礼数」）、三入口与各自事件池、九类 eventSeeds（禁 nsfw）、专属房名不撞生成名。
 * @returns {string[]} 错误消息列表；空数组代表完全合规。
 */
export function validateCeremonyConfig(cfg) {
  const errors = [];
  const label = cfg?.displayName || cfg?.id || "未命名盛事";
  if (cfg?.kind !== "ceremony") errors.push(`${label} kind 必须为 ceremony`);
  for (const key of ["id", "displayName", "outerDistrict", "anchor", "bossRoom", "envTag"]) {
    if (!cfg?.[key] || typeof cfg[key] !== "string") errors.push(`${label} 缺少字符串字段 ${key}`);
  }
  if (cfg?.gridSize !== 13) errors.push(`${label} gridSize 必须为 13`);
  if (!Number.isFinite(cfg?.baseTier)) errors.push(`${label} 缺少 baseTier`);
  if ((cfg?.prefixPool?.length ?? 0) < 6) errors.push(`${label} prefixPool 至少 6 项`);
  if ((cfg?.suffixPool?.length ?? 0) < 6) errors.push(`${label} suffixPool 至少 6 项`);
  if ((cfg?.descPool?.length ?? 0) < 3) errors.push(`${label} descPool 至少 3 项`);
  if ((cfg?.exitsPool?.length ?? 0) !== 6) errors.push(`${label} exitsPool 必须恰好 6 项`);
  if ((cfg?.puzzles?.length ?? 0) !== 3) errors.push(`${label} puzzles 必须恰好 3 道`);
  if ((cfg?.enemies?.length ?? 0) < 5) errors.push(`${label} enemies 至少 5 名`);

  const floors = Array.isArray(cfg?.floors) ? cfg.floors : [];
  if (floors.length < 2 || floors.length > 8) errors.push(`${label} floors 须 2–8 个仪程阶段`);
  const floorIds = new Set();
  const rites = new Set();
  for (const f of floors) {
    if (!f?.id || floorIds.has(f.id)) errors.push(`${label} 阶段 id「${f?.id}」缺失或重复`);
    floorIds.add(f?.id);
    if (!f?.label) errors.push(`${label} 阶段「${f?.id}」缺 label`);
    if (!Number.isInteger(f?.hours) || f.hours < 1 || f.hours > 24) errors.push(`${label} 阶段「${f?.id}」hours 须为 1–24 整时辰`);
    for (const r of f?.rites || []) {
      if (rites.has(r)) errors.push(`${label} 仪程「${r}」重复`);
      rites.add(r);
    }
  }
  if (cfg?.bossStage && !floorIds.has(cfg.bossStage)) errors.push(`${label} bossStage「${cfg.bossStage}」不是已知阶段`);

  const meters = Array.isArray(cfg?.meters) ? cfg.meters : [];
  if (meters.length !== 2) errors.push(`${label} meters 必须恰好 2 条`);
  if (new Set(meters.map((m) => m?.key)).size !== meters.length) errors.push(`${label} meters key 重复`);
  if (!meters.some((m) => m?.key === "礼数")) errors.push(`${label} meters 必含「礼数」`);
  for (const m of meters) {
    if (!m?.key || !Number.isInteger(m?.max) || m.max <= 0 || !Number.isInteger(m?.start) || m.start < 0 || m.start > m.max) {
      errors.push(`${label} 计量条「${m?.key}」max/start 越界`);
    }
  }

  const ent = cfg?.entrances || {};
  if (ent.participant !== cfg?.anchor) errors.push(`${label} 参与者入口必须是 anchor 大门`);
  const entNames = CEREMONY_ENTRANCE_KEYS.map((k) => ent[k]);
  if (entNames.some((n) => !n || typeof n !== "string") || new Set(entNames).size !== 3) {
    errors.push(`${label} 三入口须为三个不同房名`);
  }
  for (const k of CEREMONY_ENTRANCE_KEYS) {
    const pool = cfg?.entrancePools?.[k];
    if (!(pool?.length > 0) || pool.some((e) => !e?.kind || !e?.desc)) errors.push(`${label} entrancePools.${k} 缺事件`);
  }

  const kinds = new Set((cfg?.eventSeeds || []).map((e) => e.kind));
  if (kinds.has("nsfw")) errors.push(`${label} eventSeeds 不得含 nsfw`);
  for (const k of MARKET_FAIR_EVENT_KINDS) {
    if (!kinds.has(k)) errors.push(`${label} eventSeeds 缺 ${k}`);
  }

  const special = [ent.artisan, ent.organizer, ...floors.flatMap((f) => f?.rooms || [])].filter(Boolean);
  if (special.length > 12) errors.push(`${label} 专属房超过 12 间`);
  const generated = new Set((cfg?.prefixPool || []).flatMap((p) => (cfg?.suffixPool || []).map((s) => p + s)));
  const taken = new Set([cfg?.anchor, cfg?.bossRoom, ...(cfg?.exitsPool || []).map((e) => e?.name)]);
  const seenSpecial = new Set();
  for (const n of special) {
    if (seenSpecial.has(n) || taken.has(n) || generated.has(n)) errors.push(`${label} 专属房「${n}」与其他房名冲突`);
    seenSpecial.add(n);
  }
  return errors;
}
