// 人物简介（brief）裁短：按句读整段取，不从词中间截断。
// 「一名性格爽朗的年轻游侠，机缘巧合……」→「一名性格爽朗的年轻游侠」，而不是硬截十五字的「……机缘巧」。
const CLAUSE_END = /[，。；、！？,.;!?]/;

/**
 * @param {string} text 原描述
 * @param {number} [max=15] 期望上限（字）
 * @param {number} [hardMax=24] 首句过长时的硬上限；超过才退回硬截
 */
export function clipBrief(text, max = 15, hardMax = 24) {
  const s = String(text || "").trim();
  if (s.length <= max) return s.replace(/[，、；,;]$/, "");
  const clauses = s.split(/(?<=[，。；、！？,.;!?])/);
  let out = "";
  for (const clause of clauses) {
    if ((out + clause).replace(CLAUSE_END, "").length > max && out) break;
    out += clause;
    if (out.length >= max) break;
  }
  out = out.replace(/[，。；、！？,.;!?]+$/, "");
  return out.length <= hardMax ? out : out.slice(0, hardMax);
}
