// 任务文案去出戏（纯函数）：剔除选项标签、指引里破坏沉浸感的系统机制括号后缀，
// 如「（关闭支线）」「（2v2 并肩退敌）」「（2v2）」「（不触发…）」；保留真正的游戏内条件如「（需银80两）」。
// 正文指引、底部任务条、行动抉择按钮、选择回显都过这一道。
const MECHANIC = /(关闭支线|支线|2v2|1v1|3v3|车轮战|不触发|触发|任务失败|结束任务|并肩退敌|系统)/i;
const PAREN = /\s*[（(]([^（）()]*)[）)]/g;

export function stripMechanicTags(text) {
  if (typeof text !== "string" || !text) return text || "";
  return text.replace(PAREN, (whole, inner) => (MECHANIC.test(inner) ? "" : whole)).replace(/\s{2,}/g, " ").trim();
}

// 选项标签去出戏后的展示名（空了就回落原标签，免得按钮没字）
export function choiceDisplayLabel(choice) {
  const raw = typeof choice === "string" ? choice : choice?.label;
  return stripMechanicTags(raw) || raw || "";
}
