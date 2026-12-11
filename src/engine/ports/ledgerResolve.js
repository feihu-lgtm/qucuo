// 怨的解开：回合收尾后，对这一回合搭上话、身上还有未解开的怨的人，交记账小模型判一次是否已说开。
// 回来后写回心账、回补当时扣掉的好感、主栏落一行。失败或过期就不动，怨照旧记着。
import { withAI } from "./withAI.js";
import { createWebAi } from "./ai.js";
import { applyLedgerResolutions } from "../../domain/rules/memory/ledgerResolve.js";
import "../../domain/rules/memory/ledgerResolve.js";

export function resolveGrudgesInBackground({ candidates, cmd = "", narration = "", isTalk = false, turn = 0, apiCfg, ai, setVarTree, addLog, isStale } = {}) {
  if (!candidates?.length || !String(narration).trim() || typeof setVarTree !== "function") return Promise.resolve(false);
  return withAI("ledger.resolve", { candidates, cmd, narration, isTalk }, { ai: ai || createWebAi(), apiCfg, isStale, throwOnError: false })
    .then((res) => {
      if (!res?.ok || isStale?.()) return false;
      const resolutions = Array.isArray(res.data) ? res.data : [];
      if (!resolutions.length) return false;
      let logs = [];
      setVarTree((prev) => {
        const out = applyLedgerResolutions(prev, resolutions, turn);
        logs = out.logs;
        return out.varTree;
      });
      if (logs.length && typeof addLog === "function") addLog(logs);
      return true;
    })
    .catch(() => false);
}
