// 段级待客闸：教灶一类任务要玩家真的把菜端上桌、真的请了人，才推得动。
//   requiresServe { to?: 名 | [名], exclude?: [名] }：本段激活后（serveMark 之后）上菜流水里有一道端给了合条件的客人。
//   requiresDraft: true：黄历点将名单里已经请了人（明日来吃）。
// 与 requiresCook 同一口径：只认本段激活后发生的事；serveMark 是段激活时上菜流水的条数（只增不减）。
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const stoveOf = (varTree) => varTree?.世界?.驻灶 || {};

export function serveReqMet(varTree, req, serveMark = 0) {
  if (!req) return true;
  const to = list(req.to);
  const exclude = list(req.exclude);
  const log = Array.isArray(stoveOf(varTree).roundLog) ? stoveOf(varTree).roundLog : [];
  return log.slice(Math.max(0, serveMark)).some((e) => e?.guest
    && (!to.length || to.includes(e.guest)) && !exclude.includes(e.guest));
}

export function draftReqMet(varTree, req) {
  if (!req) return true;
  const draft = stoveOf(varTree).draft;
  return Array.isArray(draft) && draft.length > 0;
}

/** 本段待客闸是否都过了（给 ❢ 闸、写旗前核验、候选与面板共用） */
export function stageServeGateMet(varTree, stage, progress) {
  return serveReqMet(varTree, stage?.requiresServe, progress?.serveMark ?? 0) && draftReqMet(varTree, stage?.requiresDraft);
}

/** 闸没过时给玩家看的一句（照灶上的说法） */
export function serveGateBlockText(quest, stage, varTree, progress) {
  if (!serveReqMet(varTree, stage?.requiresServe, progress?.serveMark ?? 0)) {
    const to = list(stage.requiresServe.to);
    return `  「${quest.title}」要你把菜端上桌${to.length ? `，送到${to.join("、")}面前` : "，请客人尝一口"}——还没上过菜。`;
  }
  if (!draftReqMet(varTree, stage?.requiresDraft)) {
    return `  「${quest.title}」要你先请好人——翻开黄历点将，请认识的人明日来吃。`;
  }
  return null;
}
