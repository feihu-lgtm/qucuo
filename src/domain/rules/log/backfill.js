import { LOG_T } from "../../data/log/logTypes.js";
import { tidyProse } from "./tidyProse.js";
// 后台补写的日志部分：系统事实行先落日志，AI 描写回来后按 key 原位插到对应行下面。
//
// 事实行带 fillKey（这一批的 key）和 fillSlot（这一行等哪句描写）；描写按 slot 给出。
// 落日志后玩家回滚了，这批事实行就不在日志里了，插回时找不到 key 便原样返回——回滚即作废。


export function tagBackfill(entries, key) {
  return (Array.isArray(entries) ? entries : []).map((entry, index) => ({
    ...entry,
    fillKey: key,
    fillSlot: entry?.fillSlot ?? index,
  }));
}

// lines：{ [slot]: "描写" }，或按 slot 下标排的数组
export function insertBackfill(log, key, lines) {
  if (!Array.isArray(log) || !lines || !log.some((entry) => entry?.fillKey === key && !entry.fillProse)) return log;
  if (log.some((entry) => entry?.fillKey === key && entry.fillProse)) return log;
  const next = [];
  const lineOf = (slot) => (typeof lines[slot] === "string" ? lines[slot].trim() : "");
  for (const entry of log) {
    if (entry?.fillKey !== key) { next.push(entry); continue; }
    // 一个锚点可挂多个槽（fillSlots，按顺序插回）：战后「结局描写 + 战果叙事」都锚在【战果】行之后，
    // 结算段整体在前、正文回填在后，异步回来也只落在锚点下，不插队到结算前面。
    const slots = Array.isArray(entry.fillSlots) ? entry.fillSlots : [entry.fillSlot];
    const filled = slots.map(lineOf).filter(Boolean);
    // BATTLE-2 回填覆盖：foldOnFill 的占位账行（带点数）在描写到位后收进「查招式账」小角标，
    // 主栏先展示无数字正文；没回填到的行照旧原样展示。
    const fold = !!(filled.length && entry.foldOnFill);
    if (!fold) next.push(entry);
    for (const line of filled) {
      const stamped = { t: LOG_T.DESC, text: `  ${tidyProse(line)}`, fillKey: key, fillProse: true };
      if (typeof entry.turn === "number") stamped.turn = entry.turn;
      if (typeof entry.day === "number") stamped.day = entry.day;
      if (entry.realTs != null) stamped.realTs = entry.realTs;
      if (entry.settleId) stamped.settleId = entry.settleId; // B17：回填白描随账行落同一结算组
      next.push(stamped);
    }
    if (fold) next.push({ ...entry, folded: true });
  }
  return next;
}
