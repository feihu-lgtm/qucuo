// 书信赴约开戏说书：系统精简事实标头已落日志，正文在后台请说书人写（rdv.scene），
// 按回填槽原位插回。走统一 AI 网关；没配 API、失败或期间读档换档，只留事实标头，
// 底栏抉择条、交易叠加与 settleAgenda 结算照常生效（设计稿 §6 边界）。
// 效仿 crimeNarration.js：getGameEpoch/isGameEpochStale 防读档串戏。
// meet 开戏正文回填成功后写回 agenda.meetScene（§2.1：settled 承接前文的事实源），
// 写状态走 gameActions.updateVarTree 唯一入口，且回填文本与落日志的正文是同一份字符串。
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
  // 闭包捕获 AI 正文：写回 agenda.meetScene 的必须就是玩家看到的这段，不取第二文本源
  let sceneText = "";
  return backfillInBackground(narration.key, {
    canAsk,
    isStale,
    setLog,
    ask: async () => {
      const { ok, text } = await withAI("rdv.scene", { request: narration.request }, { ai: webAi, apiCfg: apiCfg || loadConfig(), isStale, throwOnError: false });
      if (!ok) return "";
      sceneText = String(text || "").trim();
      return sceneText;
    },
    parse: (text) => (text ? { 0: text } : null),
  }).then((done) => {
    // §2.1 开戏正文缓存：只有 meet 开戏（rdvscene: 键）、确有成文、期间没读档换局才写回
    if (!done || !sceneText || isStale()) return done;
    const meet = narration.key.match(/^rdvscene:(.+)$/);
    if (!meet) return done;
    const rdvId = meet[1];
    gameActions.updateVarTree((tree) => {
      const list = tree?.世界?.约会;
      if (!Array.isArray(list)) return tree;
      const idx = list.findIndex((r) => r?.id === rdvId);
      // 条目没了（已散场被清）或 agenda 不在，就不补这份缓存——settled 少一段前文而已
      if (idx < 0 || !list[idx]?.agenda) return tree;
      if (list[idx].agenda.meetScene) return tree; // 幂等：已写过不覆盖
      const next = list.map((r, i) => (i === idx ? { ...r, agenda: { ...r.agenda, meetScene: sceneText } } : r));
      return { ...tree, 世界: { ...(tree.世界 || {}), 约会: next } };
    });
    return done;
  });
}

// 成交补戏请求：payload 来自 settleAgenda 的 rdvScene 字段，全部为系统真账。
// §5.2：phase="settled" 才带【前文/已定来历/结果】行进 user——缺了 sys 让照的【结果】就成了空谈。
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
        item: scene.item || null,
        phase: "settled",
        meetScene: scene.rdv?.agenda?.meetScene || "",
        lore: scene.rdv?.agenda?.lore || "",
        outcomeFact: scene.outcomeFact || "",
        via: scene.via || "",
      }),
    },
  };
}
