// 结算回合后台补写：系统已定的结果不再整轮 act（占回合、等 AI），
// 改为事实行立刻落日志、时辰 +1、事实照旧登记，描写在后台补到事实行下面。
// 和原结算回合的差别：底部选项不刷新，NPC 不再顺口回话。

import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { buildSettleNarrationPrompt, parseSettleNarration, settleFactText } from "../../domain/rules/settle/settleBrief.js";
import { tagBackfill } from "../../domain/rules/log/backfill.js";
import { registerMemoryFact } from "../../engine/act/postCommit/memoryFact.js";
import { stampDawnOutfits } from "../../engine/act/postCommit/dawnOutfit.js";
import { backfillInBackground, newBackfillKey } from "../../engine/ports/backfill.js";
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";

export function settleInBackground(cmd, opts = {}, {
  addLog, setTime, setConvo, setVarTree, setLog, jotNote, noteAction,
  getState = () => gameStore.getState(), ask = askStoryteller, canAsk = hasApiKey,
}) {
  const epoch = getGameEpoch();
  const state = getState();
  const fact = opts.settleFact || settleFactText(cmd);
  const npc = opts.settleNpc || null;
  const room = state.room || {};
  const time = state.time;
  const key = newBackfillKey("settle");

  // 事实行用 cmd 类型：和原结算回合的 `> 结算文本` 回显一样自成一组，不会被并进上一条已折叠的指令下面。
  addLog(tagBackfill([{ t: "cmd", text: `> ${fact}` }], key));
  setTime((t) => t + 1);
  setConvo?.((prev) => [...(prev || []),
    { role: "user", content: cmd },
    { role: "assistant", content: fact, memory: fact, turn: time },
  ]);
  const ledger = registerMemoryFact({ p: { memory: fact }, room, activeTarget: npc, isTalk: false, time });
  const dawn = stampDawnOutfits({ state: getState() });
  if (ledger?.changes?.varTree || dawn?.changes?.varTree) {
    setVarTree?.((prev) => {
      let next = ledger?.changes?.varTree ? ledger.changes.varTree(prev) : prev;
      if (dawn?.changes?.varTree) next = dawn.changes.varTree(next);
      return next;
    });
  }
  jotNote?.({
    text: fact,
    owner: npc ? [{ name: npc, via: VIA.FIRSTHAND }] : [],
    source: NOTE_SOURCE.NARRATIVE,
  });
  noteAction?.("settle");

  // narrationContext：结算之外必须交给说书人的材料（如茶馆买到的风声）；后台补写不再只带一行动作
  const { sys, user } = buildSettleNarrationPrompt(cmd, { place: room.name, npc, context: opts.narrationContext || "" });
  return backfillInBackground(key, {
    canAsk,
    isStale: () => isGameEpochStale(epoch),
    setLog,
    ask: () => ask(sys, user, { callLabel: "结算描写", maxTokens: 2000 }),
    parse: parseSettleNarration,
  });
}
