// 起灶统一 · 轨道 H（线 9）：食材与成菜永久保鲜规则（纯函数、零 AI、零 UI）。
// 契约口径：
//   1. perishable: false 跳过所有食材与成菜的掉鲜与过期（不盖 bornDay、永不降档、永不变质）。
//   2. 坛藏 / 老卤 / 晾腊三类工艺天然不坏，且随陈放天数「越陈越香」（单调递增、有封顶、永不酸败）。
//   3. 仅黑暗料理与沤肥（馊料/显式 spoiled）照旧保留原链路，不被 perishable: false 抹平。

export const PRESERVATION_STATE = Object.freeze({
  ETERNAL: "不坏",
  FRESH: "新鲜",
  STALE: "不新鲜",
  SPOILED: "馊了",
});

export const QUALITY_LADDER = Object.freeze(["白", "绿", "蓝", "紫", "橙", "红"]);

// 三类越陈越香工艺：坛藏（酒窖/泡菜/酱坛）、老卤（老汤续卤）、晾腊（风干/熏腊）。
// 每个档位按已陈天数 minDays 单调递增，scoreBonus 并入灶艺配合度，valueMul 用于估值，qualitySteps 用于品阶跃升。
export const AGING_PROFILES = Object.freeze({
  坛藏: Object.freeze({
    kind: "坛藏",
    tiers: Object.freeze([
      Object.freeze({ minDays: 0, stage: "初封", scoreBonus: 0, valueMul: 1, qualitySteps: 0 }),
      Object.freeze({ minDays: 3, stage: "醇熟", scoreBonus: 4, valueMul: 1.15, qualitySteps: 0 }),
      Object.freeze({ minDays: 7, stage: "陈香", scoreBonus: 8, valueMul: 1.35, qualitySteps: 1 }),
      Object.freeze({ minDays: 15, stage: "老窖", scoreBonus: 12, valueMul: 1.6, qualitySteps: 2 }),
    ]),
  }),
  老卤: Object.freeze({
    kind: "老卤",
    tiers: Object.freeze([
      Object.freeze({ minDays: 0, stage: "新卤", scoreBonus: 0, valueMul: 1, qualitySteps: 0 }),
      Object.freeze({ minDays: 2, stage: "入味", scoreBonus: 3, valueMul: 1.1, qualitySteps: 0 }),
      Object.freeze({ minDays: 5, stage: "醇厚", scoreBonus: 7, valueMul: 1.25, qualitySteps: 1 }),
      Object.freeze({ minDays: 12, stage: "老汤", scoreBonus: 11, valueMul: 1.5, qualitySteps: 2 }),
    ]),
  }),
  晾腊: Object.freeze({
    kind: "晾腊",
    tiers: Object.freeze([
      Object.freeze({ minDays: 0, stage: "初晾", scoreBonus: 0, valueMul: 1, qualitySteps: 0 }),
      Object.freeze({ minDays: 3, stage: "风干", scoreBonus: 3, valueMul: 1.12, qualitySteps: 0 }),
      Object.freeze({ minDays: 7, stage: "腊香", scoreBonus: 6, valueMul: 1.3, qualitySteps: 1 }),
      Object.freeze({ minDays: 14, stage: "陈腊", scoreBonus: 10, valueMul: 1.5, qualitySteps: 2 }),
    ]),
  }),
});

export const AGING_KINDS = Object.freeze(Object.keys(AGING_PROFILES));
const AGING_KIND_SET = new Set(AGING_KINDS);
const DARK_OR_COMPOST_TAGS = new Set(["黑暗料理", "馊料", "沤肥", "酸败"]);

const tagsOf = (entry) => (entry && typeof entry === "object" && Array.isArray(entry.tags) ? entry.tags : []);

/**
 * 黑暗料理与沤肥例外判定：
 * 黑暗料理成品、已酸败/显式馊料、带「黑暗料理/馊料/沤肥/酸败」标签的物件照旧走原链路。
 */
export function isDarkOrCompostItem(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (entry.darkDish === true || entry.tier === "黑暗料理") return true;
  if (entry.spoiled === true || entry.compostable === true) return true;
  if (entry.name === "酸败酒") return true;
  return tagsOf(entry).some((t) => DARK_OR_COMPOST_TAGS.has(t));
}

/** 识别坛藏 / 老卤 / 晾腊工艺类型（黑暗料理/沤肥除外）。 */
export function agingKindOf(entry) {
  if (!entry || typeof entry !== "object" || isDarkOrCompostItem(entry)) return null;
  const direct = entry.agingKind ?? entry.preserveKind ?? entry.craft;
  if (typeof direct === "string" && AGING_KIND_SET.has(direct)) return direct;
  const tag = tagsOf(entry).find((t) => AGING_KIND_SET.has(t));
  return tag || null;
}

/**
 * 是否跳过掉鲜与过期：
 * - 黑暗料理 / 沤肥例外永不跳过（返回 false）；
 * - 物件显式 perishable: true 尊重其易腐标记（返回 false）；
 * - 物件显式 perishable: false、策略 options.perishable === false、或属于坛藏/老卤/晾腊工艺均跳过掉鲜过期（返回 true）。
 */
export function isPreservedItem(entry, options = {}) {
  if (isDarkOrCompostItem(entry)) return false;
  if (entry && typeof entry === "object" && entry.perishable === true) return false;
  if (entry && typeof entry === "object" && entry.perishable === false) return true;
  if (options === false || options?.perishable === false) return true;
  if (agingKindOf(entry) !== null) return true;
  return false;
}

/** 易腐判定：与 isPreservedItem 互补。 */
export const isPerishableItem = (entry, options = {}) => !isPreservedItem(entry, options);

/** 品阶向上跃升（只升不降，最高锁在红品）。 */
export function applyQualitySteps(quality, steps = 0) {
  const n = Math.max(0, Math.floor(Number(steps) || 0));
  if (!n) return quality || "白";
  const idx = QUALITY_LADDER.indexOf(quality);
  if (idx < 0) return quality || "白";
  return QUALITY_LADDER[Math.min(QUALITY_LADDER.length - 1, idx + n)];
}

/**
 * 越陈越香结算（纯函数）：
 * 对坛藏 / 老卤 / 晾腊条目按当前日 day 与起始日差值计算陈放档位、配合度加成、估值倍率与品阶跃升。
 * 非三类工艺或黑暗料理/沤肥返回 null。
 */
export function evaluateAging(entry, day) {
  const kind = agingKindOf(entry);
  if (!kind) return null;
  const profile = AGING_PROFILES[kind];
  const anchorRaw = entry.matureDay ?? entry.dueDay ?? entry.sealedDay ?? entry.agedSinceDay ?? entry.bornDay;
  const anchor = Number(anchorRaw);
  const agedDays = Number.isFinite(anchor) ? Math.max(0, Math.floor((Number(day) || 0) - anchor)) : 0;
  let tier = profile.tiers[0];
  for (const t of profile.tiers) {
    if (agedDays >= t.minDays) tier = t;
  }
  return {
    kind,
    agedDays,
    stage: tier.stage,
    scoreBonus: tier.scoreBonus,
    valueMul: tier.valueMul,
    qualitySteps: tier.qualitySteps,
    perishable: false,
    spoiled: false,
    degraded: false,
  };
}

/**
 * 将食材或成菜标记为永久保鲜（perishable: false），清除掉鲜计时戳。
 * 黑暗料理与沤肥例外原样返回，不剥夺其黑暗/沤肥属性。
 */
export function preserveItem(entry) {
  if (!entry || typeof entry !== "object" || isDarkOrCompostItem(entry)) return entry;
  const { bornDay: _b, shelvedDay: _s, expireDay: _e, ...rest } = entry;
  return { ...rest, perishable: false };
}

/** 将菜库条目或成菜物件标记为永久保鲜（不碰其他轨道字段，黑暗料理原样返回）。 */
export function preserveDishEntry(entry) {
  if (!entry || typeof entry !== "object" || isDarkOrCompostItem(entry)) return entry;
  return { ...entry, perishable: false };
}
