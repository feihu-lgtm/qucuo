// 六维十二路大一统 PR C1（设计稿 3.3）：灶台单源合流，评分与练功直接读写十八功。
// 只在 martialV2 开启且角色已有 v2 十八功时生效；否则调用方走厨中十一艺旧口径，评分逐分不变。
// 外功评分只增不降：external = max(技法映射对口外功均值, 映射表 + 前哨合并后前两名 7/3 加权)。
// 纯函数，零 AI。
import { isV2Dims, martialV2On } from "../combat/martialScale.js";
import { applyPractice } from "../combat/martialPractice.js";
import { DIM_KEYS, ART_KEYS } from "../combat/martialDims.js";
import { readCulinaryArts, techniqueArtKeys } from "./culinaryArts.js";

// 厨中十一艺 → 十八功（拳掌拆拳法、掌法各半；投掷即暗器投掷）
const KITCHEN_TO_GONG = Object.freeze({
  刀法: { 刀法: 1 }, 剑法: { 剑法: 1 }, 拳掌: { 拳法: 0.5, 掌法: 0.5 }, 枪法: { 枪法: 1 }, 棍法: { 棍法: 1 },
  斧法: { 斧法: 1 }, 腿法: { 腿法: 1 }, 指爪: { 指爪: 1 }, 投掷: { 暗器投掷: 1 }, 轻功: { 轻功: 1 }, 内功: { 内功: 1 },
});
export const GONG18 = Object.freeze([...DIM_KEYS, ...ART_KEYS]);
export const DISH_PRACTICE_GAIN = 1;

// 开关开、角色已是 v2 十八功才返回十八功，否则 null（调用方走旧口径）
export const cookDimsOf = (char) => (martialV2On() && isV2Dims(char?.martialDims) ? char.martialDims : null);

// 营生晋升、苏唐指点等仍按厨中十一艺口径读数的地方：十八功开启后从十八功折算（拳掌取拳法、掌法较高者）
export function culinaryArtsView(state) {
  const md = cookDimsOf(state?.char);
  if (!md) return readCulinaryArts(state?.varTree);
  const a = md.arts;
  return {
    刀法: a.刀法, 剑法: a.剑法, 拳掌: Math.max(a.拳法, a.掌法), 枪法: a.枪法, 棍法: a.棍法, 斧法: a.斧法,
    腿法: a.腿法, 指爪: a.指爪, 投掷: a.暗器投掷, 轻功: md.dims.轻功, 内功: md.dims.内功,
  };
}

// 厨中某一艺的成长 → 十八功练功键（苏唐指点、拜师赠艺等按艺名给的成长统一经此换算）
export function kitchenArtToGong(artKey, amount) {
  return Object.fromEntries(Object.entries(KITCHEN_TO_GONG[artKey] || {}).map(([g, w]) => [g, w * amount]));
}

// 技法映射表的练功键：对口外功（拳掌各 0.5）+ 内功必练 1
export function techniquePracticeKeys(techniqueId) {
  const out = {};
  for (const k of techniqueArtKeys(techniqueId)) {
    for (const [g, w] of Object.entries(KITCHEN_TO_GONG[k] || {})) out[g] = Math.max(out[g] || 0, w * DISH_PRACTICE_GAIN);
  }
  out.内功 = Math.max(out.内功 || 0, DISH_PRACTICE_GAIN);
  return out;
}

// 合并前哨判出的功法（每项练 1）与技法映射，同键取大
export function mergePracticeKeys(base = {}, intakeKeys = []) {
  const out = { ...base };
  for (const k of intakeKeys || []) if (GONG18.includes(k)) out[k] = Math.max(out[k] || 0, DISH_PRACTICE_GAIN);
  return out;
}

const valOf = (md, k) => Number((DIM_KEYS.includes(k) ? md?.dims : md?.arts)?.[k]) || 0;
const clamp100 = (n) => Math.max(0, Math.min(100, n));

// 外功评分基数（未加技法熟练与功法修正）：只增不降
export function cookExternalBase(md, techniqueId, practiceKeys = null) {
  const mapped = Object.keys(techniquePracticeKeys(techniqueId)).filter((k) => k !== "内功");
  const baseKeys = mapped.length ? mapped : ART_KEYS;
  const baseExt = baseKeys.reduce((acc, k) => acc + valOf(md, k), 0) / baseKeys.length;
  const merged = Object.keys(practiceKeys || {}).filter((k) => k !== "内功" && GONG18.includes(k));
  if (!merged.length) return baseExt;
  const top = merged.map((k) => valOf(md, k)).sort((a, b) => b - a);
  const mergedExt = top.length > 1 ? 0.7 * top[0] + 0.3 * top[1] : top[0];
  return Math.max(baseExt, mergedExt);
}

// cookScore 的十八功两项：外功 = 基数 + 技法熟练；内功 = 内功（功法修正由 cookScore 统一加）
export function cookPartsV2(md, techniqueId, uses = 0, practiceKeys = null) {
  return {
    external: clamp100(cookExternalBase(md, techniqueId, practiceKeys) + uses * 2),
    internal: clamp100(valOf(md, "内功")),
  };
}

// 出菜练功：按合并后的练功键单次落账（受每日硬顶约束）
export function practiceFromDish(state, techniqueId, practiceKeys = null) {
  const keys = practiceKeys || techniquePracticeKeys(techniqueId);
  const dims = {};
  const arts = {};
  for (const [k, v] of Object.entries(keys)) {
    if (DIM_KEYS.includes(k)) dims[k] = v;
    else if (ART_KEYS.includes(k)) arts[k] = v;
  }
  return applyPractice(state, { dims, arts, source: "灶台", feature: "cook" });
}

// 练功结果并进做菜落账：char 用练功后的（调用方已在其上叠好气血变化时不覆盖），varTree 只追写练功日志
export function withDishPractice(changes, practiced, prevSkills) {
  if (!practiced || !Object.keys(practiced.applied).length) return changes;
  const ledger = practiced.varTree?.世界?.练功日志;
  const innerVt = changes.varTree;
  const next = { ...changes, char: changes.char ?? practiced.char };
  next.varTree = (prev) => {
    const vt = typeof innerVt === "function" ? innerVt(prev) : innerVt ?? prev;
    return ledger ? { ...(vt || {}), 世界: { ...(vt?.世界 || {}), 练功日志: ledger } } : vt;
  };
  if (practiced.skills && practiced.skills !== prevSkills) next.skills = practiced.skills;
  return next;
}
