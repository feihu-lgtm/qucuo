// 谱系可见性：一条带 { branchId, turn, seq? } 的记录，在某份存档的时间线（proseLineage）上
// 是否「发生过」。读档/回滚会分叉，分叉后旧分支 upTo 之后的东西不属于这份存档。
// 原文段落（prose_chunks）与 AI 生成记录（ai_generations）共用这一份判定。
export function isVisibleInLineage(item, lineage, currentTurn) {
  const bid = item?.branchId;
  if (!bid || !Array.isArray(lineage)) return false;
  const branch = lineage.find((e) => e && e.b === bid);
  if (!branch) return false;
  const turn = item?.turn;
  if (!Number.isFinite(turn)) return false;
  if (branch.upTo === null) return Number.isFinite(currentTurn) ? turn <= currentTurn : true;
  if (turn < branch.upTo) return true;
  if (turn > branch.upTo) return false;
  if (!Number.isFinite(branch.upToSeq)) return true;
  return Number.isFinite(item?.seq) ? item.seq <= branch.upToSeq : true;
}
