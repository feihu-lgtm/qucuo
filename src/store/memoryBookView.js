// 中栏「记忆」页的数据：UI 不直连 domain/rules（ratchet 红线），经 store 层转一手。
import { MEMORY_BOOK_FILTERS, buildMemoryBook } from "../domain/rules/memory/memoryLedger.js";
import { getTimeStr } from "../utils/mudHelpers.js";

export { MEMORY_BOOK_FILTERS };

export function memoryBookRows(varTree, { playerName = "", filter = "all", who = "" } = {}) {
  return buildMemoryBook(varTree, { playerName })
    .filter((row) => filter === "all" || row.kind === filter)
    .filter((row) => !who || row.who.split("、").includes(who))
    .map((row) => ({ ...row, when: row.turn ? getTimeStr(row.turn).split("·").slice(0, 2).join("") : "" }));
}

// 出现在记忆里的人，供「只看某人」筛选
export function memoryBookPeople(varTree, { playerName = "" } = {}) {
  const names = new Set();
  for (const row of buildMemoryBook(varTree, { playerName })) row.who.split("、").forEach((n) => n && names.add(n));
  return [...names];
}
