// MARTIAL-1：六维基本功 × 十一路外功 = 十七功（路数对齐侠客风云传招式分类）
//
// 六维基本功（0–100，战斗 × 厨艺 × 生活全打通）：
//   内功/眼功/耳功/硬功/软功/轻功
// 十一路外功（0–100）：
//   拳掌/指爪/腿法/剑法/刀法/长柄/短柄/暗器/琴功/毒术/医术
// 旧十二路（拳法、掌法分立）的存档键经 foldLegacyArts 折入新路，取各来源较大值。
//
// 落账位置 char.martialDims = { dims: {六维}, arts: {十一路} }。
// 旧档平滑迁移：原 char.neigong（0–100 内功单值）→ 六维「内功」原值平移；
// 原 char.waigong（0–100 外功单值）→ 十一路外功每路等值平移（外功单值本就
// 代表整体外功修为）；其余五维按「开局底子」10 起步（修订①：六维只作开局
// 底子，评分项读厨中十一艺+十一路）。既有 neigong/waigong 字段保留不动，
// 战斗主梯子（atkFromWaigong/hpFromNeigong）继续读原值——零行为变化。
//
// 全部纯函数，零 AI，零年龄，不读写 UI。

export const DIM_KEYS = Object.freeze(["内功", "眼功", "耳功", "硬功", "软功", "轻功"]);
export const ART_KEYS = Object.freeze([
  "拳掌", "指爪", "腿法", "剑法", "刀法", "长柄",
  "短柄", "暗器", "琴功", "毒术", "医术",
]);

// 旧十二路键 → 新十一路（拳掌合一；枪棍斧归长柄；奇门归短柄；毒术药理拆毒术、医术）
export const LEGACY_ART_FOLD = Object.freeze({
  拳法: ["拳掌"], 掌法: ["拳掌"], 枪法: ["长柄"], 棍法: ["长柄"], 斧法: ["长柄"],
  奇门: ["短柄"], 暗器投掷: ["暗器"], 毒术药理: ["毒术", "医术"],
});

// 纯函数：把含旧键的 arts 折成新键（同一新路取各来源较大值，不相加以免白送），新键原值保留取大。
export function foldLegacyArts(arts) {
  if (!arts || typeof arts !== "object") return arts;
  if (!Object.keys(LEGACY_ART_FOLD).some((k) => k in arts)) return arts;
  const out = {};
  for (const [k, v] of Object.entries(arts)) {
    const targets = LEGACY_ART_FOLD[k] || [k];
    for (const t of targets) out[t] = Math.max(Number(out[t]) || 0, Number(v) || 0);
  }
  return out;
}

export const DIM_MAX = 100;
// 开局底子（修订①口径：六维只作底子）
export const DIM_BASELINE = 10;

export const clampGong = (v) => Math.max(0, Math.min(DIM_MAX, Math.round(Number(v) || 0)));

// ── 数据结构 ─────────────────────────────────────────────
export function createDefaultMartialDims() {
  const dims = {};
  for (const k of DIM_KEYS) dims[k] = DIM_BASELINE;
  const arts = {};
  for (const k of ART_KEYS) arts[k] = 0;
  return { dims, arts };
}

// 旧档平滑无痛迁移：从原内外功单值换算，已存在则清洗钳制后返回。
// 纯函数：不修改入参，返回新的 martialDims 对象。
export function migrateMartialDims(char = {}) {
  const defaults = createDefaultMartialDims();
  const neigong = clampGong(char.neigong ?? 0);
  const waigong = clampGong(char.waigong ?? 0);
  // 外功单值等值平移十一路——它本就代表整体外功修为
  const arts = {};
  for (const k of ART_KEYS) arts[k] = waigong;
  const dims = { ...defaults.dims, 内功: neigong };

  const existing = char.martialDims;
  if (!existing || typeof existing !== "object") {
    // 迁移底子快照：加成只算「超出底子」的修炼量，迁移瞬间各项加成恰为 0——
    // 保证迁移后的旧档与未迁移档战斗结算逐字节一致（错账红线）。
    return { dims, arts, base: { ...dims } };
  }

  // 已有 martialDims（新档/迁移后重读）：逐键清洗，缺项按迁移值兜底，
  // 非法值钳回 0–100，未知键丢弃（防脏数据漫进战斗结算）。
  // dims/arts 必须真是对象才可用 in——脏档里是非空字符串/数字等真值原始类型时，
  // 「k in 原始类型」直接抛 TypeError 会把整个读档链路炸崩（Review BUG）。
  const dimsObj = existing.dims && typeof existing.dims === "object" ? existing.dims : null;
  const artsObj = existing.arts && typeof existing.arts === "object" ? foldLegacyArts(existing.arts) : null;
  const cleanDims = {};
  for (const k of DIM_KEYS) {
    cleanDims[k] = dimsObj && k in dimsObj ? clampGong(dimsObj[k]) : dims[k];
  }
  const cleanArts = {};
  for (const k of ART_KEYS) {
    cleanArts[k] = artsObj && k in artsObj ? clampGong(artsObj[k]) : arts[k];
  }
  // 已有档：保留原底子快照；缺底子（手写/脏档）按当前迁移值补，同样不白送
  const base = { ...dims, ...(existing.base && typeof existing.base === "object" ? existing.base : {}) };
  const cleanBase = {};
  for (const k of DIM_KEYS) cleanBase[k] = clampGong(base[k] ?? dims[k]);
  return { dims: cleanDims, arts: cleanArts, base: cleanBase };
}

// 迁移挂载点：输入 char 返回补好 martialDims 的新 char（原字段一律不动）。
export function withMartialDims(char = {}) {
  return { ...char, martialDims: migrateMartialDims(char) };
}

// ── 读取接口（战斗 / 厨艺 / 鉴宝 / 听墙角共用）────────────
// 未迁移旧对象读 0——调用方按「无 martialDims」走旧逻辑，行为不变。
export function dimOf(char, key) {
  const v = char?.martialDims?.dims?.[key];
  return DIM_KEYS.includes(key) ? clampGong(v ?? 0) : 0;
}
export function artOf(char, key) {
  const v = char?.martialDims?.arts?.[key];
  return ART_KEYS.includes(key) ? clampGong(v ?? 0) : 0;
}
export function baseOf(char, key) {
  const v = char?.martialDims?.base?.[key];
  return DIM_KEYS.includes(key) ? clampGong(v ?? 0) : 0;
}
export function hasMartialDims(char) {
  return !!(char?.martialDims?.dims && char?.martialDims?.arts);
}

// ── 修炼接口（纯函数增量，落账由调用方写）─────────────────
export function gainDim(char, key, amount) {
  if (!DIM_KEYS.includes(key)) return migrateMartialDims(char);
  const cur = migrateMartialDims(char);
  return { ...cur, dims: { ...cur.dims, [key]: clampGong(cur.dims[key] + (Number(amount) || 0)) } };
}
export function gainArt(char, key, amount) {
  if (!ART_KEYS.includes(key)) return migrateMartialDims(char);
  const cur = migrateMartialDims(char);
  return { ...cur, arts: { ...cur.arts, [key]: clampGong(cur.arts[key] + (Number(amount) || 0)) } };
}

// ── 战斗接入系数（最小接缝，全部 0 基线：无 martialDims 时各接口恰为 0，
//    战斗结算走原公式逐字不变）────────────────────────────
// 轻功→先手：在身法比较上加成，每 25 点轻功合 1 点等效身法（满 100 = +4）
// COOK-12：已学厨艺功法的战斗修正挂在单位的 manualMods 上（culinaryManuals.charWithManualCombat），
// 各接缝在基本功之外再加这一份；没学功法时 manualMods 为空，结算逐字不变。
const manual = (char, key) => Number(char?.manualMods?.[key]) || 0;
export function firstStrikeBonus(char) {
  return (hasMartialDims(char) ? Math.max(0, dimOf(char, "轻功") - baseOf(char, "轻功")) / 25 : 0) + manual(char, "firstStrike") / 4;
}
// 耳功→闪避：额外闪避概率（满 100 = +0.10）
export function dodgeBonus(char) {
  return (hasMartialDims(char) ? Math.max(0, dimOf(char, "耳功") - baseOf(char, "耳功")) / 1000 : 0) + manual(char, "dodge");
}
// 硬功→防御：基础防御加成系数（满 100 = +20%）
export function defenseCoefBonus(char) {
  return (hasMartialDims(char) ? Math.max(0, dimOf(char, "硬功") - baseOf(char, "硬功")) / 500 : 0) + manual(char, "defense");
}
// COOK-12 功法：压低对手闪避率（识破虚招、投掷命中）
export const accuracyBonus = (char) => manual(char, "accuracy");
// COOK-12 功法：伤害系数——伤害倍率、对手起守势时的破防、暴击（只在学过暴击功法时才掷骰，random 序列不受影响）
// skipCrit：十七功单位（PR B）的暴击统一在回合开始由眼功·看破掷，这里不再掷
export function manualDamageCoef(attacker, defender, roll, skipCrit = false) {
  let coef = 1 + manual(attacker, "damage");
  if (defender?.move?.type === "防御") coef *= 1 + manual(attacker, "pierce");
  const crit = skipCrit ? 0 : manual(attacker, "crit");
  if (crit > 0 && roll() < crit) coef *= 1.5 + manual(attacker, "critDamage");
  return coef;
}
// COOK-12 功法：既有合法状态的触发率加成与抗性（只调既有招式已带的状态，不新增状态）
export const statusChanceBonus = (char, status) => Number(char?.manualMods?.statusChance?.[status]) || 0;
export const statusResistBonus = (char, status) => Number(char?.manualMods?.statusResist?.[status]) || 0;
// 眼功→暴击/识破（满 100 = +0.10 暴击概率），供战斗暴击与鉴宝/识破复用
export function critBonus(char) {
  return hasMartialDims(char) ? Math.max(0, dimOf(char, "眼功") - baseOf(char, "眼功")) / 1000 : 0;
}
// 软功→反击/解控加成（满 100 = +0.10）
export function counterBonus(char) {
  return hasMartialDims(char) ? Math.max(0, dimOf(char, "软功") - baseOf(char, "软功")) / 1000 : 0;
}
// 内功→抗异常/回气微调（满 100 = +0.10）
export function resistBonus(char) {
  return hasMartialDims(char) ? Math.max(0, dimOf(char, "内功") - baseOf(char, "内功")) / 1000 : 0;
}

// ── 江湖生活接口（鉴宝/听墙角/厨艺的确定性读取点，供各系统调用，
//    本批不改写那些系统内部）────────────────────────────
// 鉴宝/赌石看料：眼功识破加成（满 100 = +0.15）
export function appraisalBonus(char) {
  return hasMartialDims(char) ? (Math.max(0, dimOf(char, "眼功") - baseOf(char, "眼功")) / 1000) * 1.5 : 0;
}
// 听墙角：耳功截获加成（满 100 = +0.15）
export function eavesdropBonus(char) {
  return hasMartialDims(char) ? (Math.max(0, dimOf(char, "耳功") - baseOf(char, "耳功")) / 1000) * 1.5 : 0;
}
// 厨艺五项评分之外功项：所练几艺均值（0–100），供 computeBaseScore 读
export function kitchenArtMean(char, artKeys = []) {
  const valid = artKeys.filter((k) => ART_KEYS.includes(k));
  if (!valid.length) return 0;
  const sum = valid.reduce((acc, k) => acc + artOf(char, k), 0);
  return Math.round(sum / valid.length);
}
