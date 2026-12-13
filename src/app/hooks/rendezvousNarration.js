// 书信赴约开戏说书：系统精简事实标头已落日志，正文在后台请说书人写（rdv.scene），
// 按回填槽原位插回。走统一 AI 网关；没配 API、失败或期间读档换档，只留事实标头，
// 底栏抉择条、交易叠加与 settleAgenda 结算照常生效（设计稿 §6 边界）。
// 效仿 crimeNarration.js：getGameEpoch/isGameEpochStale 防读档串戏。
import { createWebAi, loadConfig } from "../../engine/ports/ai.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";
import { withAI } from "../../engine/ports/withAI.js";
import { backfillInBackground } from "../../engine/ports/backfill.js";
import { gameActions, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { RDV_SCENE_SETTLED_SYS, rdvSceneUserLines } from "../../domain/rules/prompt/calls/rendezvousCalls.js";

const webAi = createWebAi();

export function narrateRendezvousInBackground(narration, { apiCfg = null, canAsk = hasApiKey, setLog = gameActions.setLog } = {}) {
  if (!narration?.key || !narration.request) return Promise.resolve(false);
  const epoch = getGameEpoch();
  const isStale = () => isGameEpochStale(epoch);
  return backfillInBackground(narration.key, {
    canAsk,
    isStale,
    setLog,
    ask: async () => {
      const { ok, text } = await withAI("rdv.scene", { request: narration.request }, { ai: webAi, apiCfg: apiCfg || loadConfig(), isStale, throwOnError: false });
      return ok ? String(text || "").trim() : "";
    },
    parse: (text) => (text ? { 0: text } : null),
  });
}

// 成交补戏请求：payload 来自 settleAgenda 的 rdvScene 字段，全部为系统真账
export function rdvSettledNarration(scene) {
  const npc = scene.npc || { name: scene.rdv?.npcName || "" };
  const npcLine = `${npc.name}（${[npc.gender, npc.title].filter(Boolean).join("，")}）`;
  return {
    key: `rdvsettled:${scene.rdvId}`,
    request: {
      sys: RDV_SCENE_SETTLED_SYS,
      user: rdvSceneUserLines({
        district: scene.rdv?.district || "", inner: scene.rdv?.inner || "",
        othersHere: "", npcLine, relationWord: "",
        letterBody: scene.rdv?.letterBody || "",
        agendaLabel: scene.rdv?.agenda?.label || "看货", agendaFactLine: "",
        item: scene.item || null, outcomeFact: scene.outcomeFact || "",
      }),
    },
  };
}
