// BATTLE-2 市井恶行说书：系统标头已落日志，这里在后台请说书人写正文，按回填槽原位插回。
// 走统一 AI 网关 crime.scene；没配 API、失败或期间回滚换档，只留系统标头。
import { createWebAi, loadConfig } from "../../engine/ports/ai.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";
import { withAI } from "../../engine/ports/withAI.js";
import { backfillInBackground } from "../../engine/ports/backfill.js";
import { gameActions, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import "../calls/hookCalls.js";

const webAi = createWebAi();

export function narrateCrimeInBackground(narration, { apiCfg = null, canAsk = hasApiKey, setLog = gameActions.setLog } = {}) {
  if (!narration?.key || !narration.request) return Promise.resolve(false);
  const epoch = getGameEpoch();
  const isStale = () => isGameEpochStale(epoch);
  return backfillInBackground(narration.key, {
    canAsk,
    isStale,
    setLog,
    ask: async () => {
      const { ok, text } = await withAI("crime.scene", { request: narration.request }, { ai: webAi, apiCfg: apiCfg || loadConfig(), isStale, throwOnError: false });
      return ok ? String(text || "").trim() : "";
    },
    parse: (text) => (text ? { 0: text } : null),
  });
}
