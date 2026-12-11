// 中栏「记忆」页的数据：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { MEMORY_BOOK_FILTERS, buildMemoryBook, heartTally } from "../domain/rules/memory/memoryLedger.js";
import { getTimeStr } from "../utils/mudHelpers.js";

export { MEMORY_BOOK_FILTERS };

export function memoryBookRows(varTree, { playerName = "", filter = "all", who = "" } = {}) {
  return buildMemoryBook(varTree, { playerName })
    .filter((row) => filter === "all" || (filter === "grudge" ? row.kind === "heart" && row.tag === "怨" && !row.resolved : row.kind === filter))
    .filter((row) => !who || row.who.split("、").includes(who))
    .map((row) => ({ ...row, when: whenOf(row.turn), resolvedWhen: row.resolved && row.resolvedTurn ? whenOf(row.resolvedTurn) : "" }));
}
const whenOf = (turn) => (turn ? getTimeStr(turn).split("·").slice(0, 2).join("") : "");

// 只看某人时，账本顶上的一行总账（好感、恩怨笔数）。没心账的人给 null。
export function memoryBookTally(varTree, who) {
  if (!who) return null;
  const t = heartTally(varTree, who);
  return t.恩 + t.怨 + t.欠 + t.诺 + t.见 ? t : null;
}

// 出现在记忆里的人，供「只看某人」筛选
export function memoryBookPeople(varTree, { playerName = "" } = {}) {
  const names = new Set();
  for (const row of buildMemoryBook(varTree, { playerName })) row.who.split("、").forEach((n) => n && names.add(n));
  return [...names];
}
