// 心账具体内容的后台补写：记账模型（ledger.detail）按本轮叙事给新心账补一句，
// 回来后写进心账条目并接到对应账行末尾。失败或过期就不补，账行照样留着事实。
import { withAI } from "./withAI.js";
import { createWebAi } from "./ai.js";
import { applyLedgerDetails, patchLedgerLogs } from "../../domain/rules/memory/memoryLedger.js";
import "../../domain/rules/memory/ledgerDetail.js";

const clip = (t, n) => (t.length > n ? `${t.slice(0, n)}…` : t);
export function fallbackDetails(jobs = [], cmd = "", isTalk = false) {
  const said = String(cmd || "").replace(/\s+/g, " ").trim();
  if (!said) return {};
  const line = isTalk ? `你说「${clip(said, 36)}」` : `你${clip(said, 38)}`;
  return Object.fromEntries(jobs.map((j) => [j.who, line]));
}

export function fillLedgerDetailsInBackground({ jobs, cmd = "", narration = "", isTalk = false, apiCfg, ai, setVarTree, setLog, isStale } = {}) {
  if (!jobs?.length || !String(narration).trim() || typeof setVarTree !== "function") return Promise.resolve(false);
  return withAI("ledger.detail", { entries: jobs, cmd, narration, isTalk }, { ai: ai || createWebAi(), apiCfg, isStale, throwOnError: false })
    .then((res) => {
      if (isStale?.()) return false;
      // 记账模型没写成：至少落下玩家这一句原话，不让这笔账只剩四字缘由（只记事实，不替任何人编回话）
      const details = res?.ok && Object.keys(res.data || {}).length ? res.data : fallbackDetails(jobs, cmd, isTalk);
      if (!Object.keys(details).length) return false;
      setVarTree((prev) => applyLedgerDetails(prev, jobs, details));
      if (typeof setLog === "function") setLog((prev) => patchLedgerLogs(prev, jobs, details));
      return true;
    })
    .catch(() => false);
}
