// 起灶统一·线 2 开火规则（W2-1 · QZ-2.3 + QZ-2.4）：主厨面板开火与输入框备料要用的纯函数。
//   parseCookIntent   输入框一句话里有没有「要做菜」：菜谱名，或食材名加做/炒/炖/烤/蒸/腌/来一/整一
//   extractCookMarks  说书人出菜正文里的 ⟦菜名:…⟧ 与 ⟦苏唐批⟧…⟦/苏唐批⟧ 两种标记：取出来、从正文里剥掉
//   cookPortionsOf    出锅份数 1 到 2，按地点、时辰、菜名确定性散列（同一锅重放结果不变）
//   cookPracticeLine / cookDoneLine  主栏两行系统事实（只记事实，不写正文）
// 全确定性，零 AI、零 UI、零存档写入；评分与入库仍只走 cookDish.js。
import { techniqueArtKeys } from "./culinaryArts.js";
import { parseGlowMark } from "../../data/items/tierGlow.js";

export const COOK_INTENT_VERBS = Object.freeze(["做", "炒", "炖", "烤", "蒸", "腌", "来一", "整一"]);
export const DISH_NAME_MIN = 2;
export const DISH_NAME_MAX = 12;
const INTENT_MAX_CHARS = 80;

const byLengthDesc = (a, b) => b.length - a.length;

/**
 * 输入框备料意图。recipes：玩家会做的菜谱 [{ name, technique, materials }]；
 * materials：背包里有的料名；techniques：技法名表。命中返回
 * { recipeName, techniqueId, materials }，不像做菜的话返回 null。
 */
export function parseCookIntent(text, { recipes = [], materials = [], techniques = [] } = {}) {
  const t = String(text || "").trim();
  if (!t || t.length > INTENT_MAX_CHARS) return null;
  const recipe = [...recipes].filter((r) => r?.name).sort((a, b) => byLengthDesc(a.name, b.name)).find((r) => t.includes(r.name));
  if (recipe) return { recipeName: recipe.name, techniqueId: recipe.technique || null, materials: [...(recipe.materials || [])] };
  if (!COOK_INTENT_VERBS.some((v) => t.includes(v))) return null;
  // 长名优先、不重叠：「雅江嫩豆腐」先占住，就不再拆出「豆腐」
  let rest = t;
  const picked = [];
  for (const name of [...new Set(materials.filter(Boolean))].sort(byLengthDesc)) {
    const at = rest.indexOf(name);
    if (at < 0) continue;
    picked.push({ name, at: t.indexOf(name) });
    rest = rest.slice(0, at) + "\u0000".repeat(name.length) + rest.slice(at + name.length);
  }
  if (!picked.length) return null;
  const techniqueId = [...techniques].sort(byLengthDesc).find((id) => t.includes(id)) || null;
  return { recipeName: null, techniqueId, materials: picked.sort((a, b) => a.at - b.at).map((p) => p.name) };
}

/** 菜名清洗：去引号书名号与空白，长度 2 到 12 字，不合格返回 null */
export function cleanDishName(raw) {
  const name = String(raw || "").replace(/[「」『』《》“”"'‘’【】\s]/g, "").replace(/^[·・。，、]+|[·・。，、]+$/g, "");
  return name.length >= DISH_NAME_MIN && name.length <= DISH_NAME_MAX ? name : null;
}

const NAME_MARK_RE = /⟦菜名[：:]([^⟦⟧\n]{1,30})⟧/;
const SU_BLOCK_RE = /⟦苏唐批⟧([^⟦⟧]{1,120}?)⟦\/苏唐批⟧/;
const SU_LINE_RE = /⟦苏唐批[：:]([^⟦⟧\n]{1,120})⟧/;
const ANY_MARK_RE = /⟦[^⟦⟧]{0,120}⟧/g;

/** 出菜正文的两种标记：{ dishName, suTangNote, prose }；prose 已剥掉所有 ⟦…⟧，只剩上屏正文 */
export function extractCookMarks(text) {
  let src = String(text || "");
  const nameHit = src.match(NAME_MARK_RE);
  const suHit = src.match(SU_BLOCK_RE) || src.match(SU_LINE_RE);
  if (suHit) src = src.replace(suHit[0], "");
  const prose = src.replace(ANY_MARK_RE, "").replace(/⟦[^⟧]*$/, "").replace(/\n{3,}/g, "\n\n").trim();
  const note = suHit ? suHit[1].replace(/\s+/g, " ").trim() : "";
  // ⟦流光：…⟧ 四个数越界或缺项一律作废（返回 null），由界面按菜名散列兜底
  const glow = parseGlowMark(text);
  return { dishName: nameHit ? cleanDishName(nameHit[1]) : null, suTangNote: note || null, prose, ...(glow ? { glow } : {}) };
}

// FNV-1a 32 位：同一输入恒得同一份数，不吃 Math.random
function hash32(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 出锅份数：1 或 2。place 是据点加灶，time 取整到时辰，name 是最终菜名 */
export function cookPortionsOf({ place = "", time = 0, name = "" } = {}) {
  const tick = Math.floor(Number(time) || 0);
  return (hash32(`${place}|${tick}|${name}`) % 2) + 1;
}

/** 这一锅用到的厨中十一艺：技法有对口外艺就列外艺，炖蒸一类纯火候活记内功 */
export function cookArtsUsed(techniqueId) {
  const arts = techniqueArtKeys(techniqueId);
  return arts.length ? arts : ["内功"];
}

/** 开火后主栏第一行系统事实：用到哪几门手艺、食材配合、基础分 */
// gongKeys（PR C3）：十八功开启后改报这一锅练到的十八功（技法映射 + 厨艺前哨合并后），纯事实行
export function cookPracticeLine({ techniqueId, synergy, base, gongKeys = null }) {
  const tail = `食材配合 ${Math.round(Number(synergy) || 0)}，基础分 ${Math.round(Number(base) || 0)}。`;
  if (Array.isArray(gongKeys) && gongKeys.length) return `  这一锅练到${gongKeys.join("、")}，${tail}`;
  const arts = cookArtsUsed(techniqueId).join("、");
  return `  这一锅用到${arts}（厨中十一艺），${tail}`;
}

/** 出锅系统事实：菜名、入库份数；stacked 为真写叠份 */
export function cookDoneLine({ name, portions, stacked = false }) {
  return stacked
    ? `  ${name}出锅，菜库里同名的又添 ${portions} 份。`
    : `  ${name}出锅，入菜库 ${portions} 份。`;
}
