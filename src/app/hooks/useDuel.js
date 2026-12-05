import { useCallback, useEffect } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameActions, gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { midnightOutcomeChange, paomaBonusDuelOffer, settlePaomaBonusDuel } from "../../features/festival/logic.js";
import { buildQuestFoe } from "../../features/quest/combatChoice.js";
import { applyResult } from "../../features/run.js";
import { lookNpc, recognizeNpc, settleNpcDuel } from "../../features/npc/logic.js";
import { isNpcLooked } from "../../domain/rules/npc/npcAwareness.js";
import { isNpcAngry } from "../../domain/rules/combat/stealSystem.js";
import { ensureNpcCombatData } from "../../domain/rules/npc/npcGeneration.js";
import { NOTE_SOURCE, VIA } from "../../domain/rules/memory/note.js";
import { battleResultFacts, battleResultLine, buildDuelNarrationPrompt, castBriefsOf, duelFactLogs, duelNarrationSlots, lastHpOf, parseDuelNarration, DUEL_LOOT_SLOT } from "../../domain/rules/combat/duelBrief.js";
import { fightKindOf } from "../../domain/rules/combat/fightKind.js";
import { duelSpoilsAllowed } from "../../domain/rules/combat/duelSpoils.js";
import { backfillInBackground, newBackfillKey } from "../../engine/ports/backfill.js";
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";
import { createTurnStaleCheck } from "./useUndo.js";
import { setFactSummary } from "../../domain/rules/prompt/knowledge.js";
import { useNemesisEpithet } from "./useNemesisEpithet.js";
import { ownTeamSparBlock } from "../../domain/rules/companion/companion.js";
import { activeCrimeHere, activeCrimeOf, closeCrime } from "../../domain/rules/livingWorld/streetCrime.js";
import { createImportedCompanion } from "../../domain/rules/companion/companion.js";

export function consumeDuelRequest(result, {
  opts = {}, isStale, isTalk, interactMode, recognize,
  setActiveTarget, setDuelPending, trace,
}) {
  const npc = result?.duelRequest;
  if (!result?.ok || result.stale || (typeof isStale === "function" && isStale())
    || isTalk || interactMode === "talk" || interactMode === "whisper"
    || opts.settle || opts.settleKind === "duel_invite" || !npc?.name) return false;
  if (recognize) recognize(npc);
  else applyResult(featureCtx(), recognizeNpc(gameStore.getState(), npc), { turn: trace, feature: "npc.duel" });
  setActiveTarget(npc.name);
  setDuelPending(npc);
  return true;
}

// 邀战只出一行系统提示（三五十字），不再整轮请 AI 写，点完立刻弹出切磋确认。
// 气头上（pissed）不可能是心平气和地点头应下——按用户定案走「挑衅，他正在气头上，打将过来」方向。
export function duelInviteLine(npc, { angry = false } = {}) {
  if (angry) {
    return `  你一句挑衅，${npc.name}正在气头上，哪里还按捺得住——喝骂一声，起身便打将过来！`;
  }
  return `  你向${npc.name}抱拳邀战。${npc.name}略一打量，点头应下，拉开了架势。`;
}

export async function openDuelAfterNarration({ addLog, setDuelPending, isStale }, npc) {
  addLog([{ t: "sys", text: duelInviteLine(npc, { angry: isNpcAngry(gameStore.getState().varTree, npc?.name) }) }]);
  if (isStale()) return false;
  setDuelPending(npc);
  return true;
}

// 后台补写描写：不占回合、不排队，玩家可以接着打下一场。
// 没配 API 或 AI 失败时用短语池拼句兜底；返回 "ai" / "phrase" / false。
// factId 给了就让战报同一次调用顺带写事实摘要（替代单独一次「事实摘要」调用）；
// 战报失败或被回滚作废时不写，事实保留注册时的结构化兜底摘要。
export async function narrateDuelInBackground(key, rounds, { outcomeText, place, aftermath, factId, lootFacts, lethal = false, fightKind = lethal ? "lethal" : "spar", resultFacts = "", castBriefs = [] }, {
  ask = askStoryteller, canAsk = hasApiKey, setLog = gameActions.setLog, retryMs, isStale,
  saveSummary = (id, text) => gameActions.setVarTreeState((prev) => setFactSummary(prev, id, text)),
} = {}) {
  const epoch = getGameEpoch();
  const stale = () => Boolean(isStale?.()) || isGameEpochStale(epoch);
  if (stale()) return false;
  const { sys, user } = buildDuelNarrationPrompt(rounds, { outcomeText, place, aftermath, summary: !!factId, lootFacts, fightKind, resultFacts, castBriefs });
  const roundCount = Array.isArray(rounds) ? rounds.length : 0;
  let summary = "";
  const viaAi = await backfillInBackground(key, {
    canAsk,
    isStale: stale,
    setLog,
    // BATTLE-1：战报要写得有画面，温度在全局设置上调高一档（各厂商上限内钳制，见 storyteller.warmTemperature）
    ask: () => ask(sys, user, { callLabel: fightKind === "lethal" ? "生死战报" : fightKind === "hostile" ? "恶战战报" : "切磋战报", maxTokens: 2000, warmth: 0.2 }),
    parse: (text) => {
      const narration = parseDuelNarration(text, roundCount);
      summary = narration?.summary || "";
      return duelNarrationSlots(narration);
    },
    retryMs,
  });
  if (stale()) return false;
  if (viaAi) {
    if (factId && summary) saveSummary(factId, summary);
    return "ai";
  }
  // BATTLE-2：AI 没写成就保留占位事实行（新版主谓宾、带点数），不再拼「某某吃亏」
  return false;
}

export function useForcedDuelNpc({ forcedDuelNpc, setDuelingNpc, setForcedDuelNpc }) {
  useEffect(() => {
    if (forcedDuelNpc) {
      // B16：伏击/积怒寻仇等强制开战一律敌对——在汇入口给决斗实例盖 forcedHostile 戳。
      // 戳只活在 duelingNpc 这份展开复制上，房间里的 npc 本体不受影响，
      // 事后从菜单再找他切磋仍是点到为止的友好局。
      setDuelingNpc({ ...forcedDuelNpc, forcedHostile: true });
      setForcedDuelNpc(null);
    }
  }, [forcedDuelNpc]);
}

export function useDuel({
  act, addLog, duelPending, setActiveTarget, setDuelPending, setDuelingNpc,
  duelingNpc, pendingQuestBranch, noteAction, jotNote, aiSummarizeFact, setPendingQuestBranch,
  captureUndo, turnGenerationRef, narrator, interactMode, apiCfg,
}) {
  const { maybeGrantEpithets } = useNemesisEpithet({ apiCfg });
  // WO-16F-F2c：skipCaptureUndo 可选——判官链叙事后接续的交互是同一玩家回合的
  // 后续，不是新动作，绝不能覆盖本回合开头的撤销检查点；按钮老路默认照旧捕获。
  // V3：autoProceedAfterLook——队列/判官链接续路径下未端详目标只做纯状态落账+
  // 简短系统提示，不再 act("look ...") 跑一整轮说书（多扣 1-2 时辰且中断流程），
  // 随后直接 recognize+拉起切磋确认。skipCaptureUndo=true 即队列接续路径默认开启。
  const handleNpcDuel = useCallback((npc, { skipCaptureUndo = false, lethal: lethalOpt = false, autoProceedAfterLook = false, crimeAbet = null } = {}) => applyResult(featureCtx(), async () => {
    const isStale = createTurnStaleCheck(turnGenerationRef);
    // BATTLE-1：对正在行凶的人出手就是见义勇为——一律生死相搏，可以下杀手
    const crime = activeCrimeOf(gameStore.getState(), npc.name);
    const lethal = lethalOpt || !!crime;
    // B02：自己人不切磋——菜单侧已置灰并给原因，打字路径绕过菜单，在汇入口处
    // 同一把尺再拦一次：只出提示，不落账、不开打。
    const sparBlock = lethal ? null : ownTeamSparBlock(gameStore.getState(), npc);
    if (sparBlock) {
      addLog([{ t: "sys", text: `  ${sparBlock}` }]);
      return;
    }
    if (!skipCaptureUndo) captureUndo();
    const autoProceed = autoProceedAfterLook || skipCaptureUndo;
    // 没端详过的人不能上来就打——先替他做「细看」这一步，看清楚了
    // 再点一次切磋才真的邀战。
    if (!isNpcLooked(gameStore.getState().varTree, npc.name)) {
      const look = lookNpc(gameStore.getState(), npc);
      applyResult(featureCtx(), look);
      setActiveTarget(npc.name);
      // 5.20：提示行跟在「> 看 某某」之后，不抢在指令前面
      const lookLogs = [{ t: "sys", text: `  动手前，你先端详了${npc.name}——掂量清楚再决定动不动手。` }, ...(look.extraReplies || [])];
      if (autoProceed) {
        // V3：队列接续路径静默端详后直接邀战——端详结果落日志，不跑说书回合不中断。
        addLog(lookLogs);
      } else {
        // 正在私聊/耳语里时 act 会把 look 当成对那个人说的话——端详已经记账了，
        // 描写就免了，直接把细看结果落日志。
        if (interactMode === "talk" || interactMode === "whisper") {
          addLog(lookLogs);
          return;
        }
        await act("look " + npc.id, lookLogs, { keepUndo: true, inspect: true, displayCmd: `看 ${npc.name}` });
        return;
      }
    }
    applyResult(featureCtx(), recognizeNpc(gameStore.getState(), npc));
    setActiveTarget(npc.name);
    // WO-23C2d：生死战 lethal 意图沿 duelPending 对象传递——
    // 展开复制不污染原 npc 对象，普通切磋 lethal 恒 false 零串场。
    // BATTLE-2「助纣为虐」：对手是受害者，行凶者临时站到你这边，二打一
    const duelNpc = crimeAbet ? { ...npc, lethal: true, crimeId: crimeAbet.id, crimeRole: "abet", extraAllies: crimeAbet.allies }
      : lethal ? { ...npc, lethal: true, ...(crime ? { crimeId: crime.id } : {}) } : npc;
    await openDuelAfterNarration({ addLog, setDuelPending, isStale }, duelNpc);
  }, { feature: "npc.duel" }), [act, addLog, captureUndo, interactMode, setActiveTarget, setDuelPending, turnGenerationRef]);

  const confirmDuel = useCallback(() => applyResult(featureCtx(), () => {
    if (!duelPending) return;
    setDuelingNpc(duelPending);
    setDuelPending(null);
  }, { feature: "duel.confirm" }), [duelPending]);

  const cancelDuel = useCallback(() => applyResult(featureCtx(), () => {
    if (!duelPending) return;
    addLog([{ t: "sys", text: `  你收起架势，这场切磋作罢，${duelPending.name}也顺势松了口气。` }]);
    setDuelPending(null);
  }, { feature: "duel.cancel" }), [duelPending, addLog]);

  const duelFinishHandler = useCallback((outcome, loot, battleLog, grownMoveset, usedItems, remainingHp, dodgeStolenItems) => applyResult(featureCtx(), () => {
    const finishedNpc = duelingNpc;
    const result = settleNpcDuel(gameStore.getState(), finishedNpc, {
      outcome,
      lethal: !!finishedNpc?.lethal,
      loot,
      battleLog,
      reportFollows: true,
      grownMoveset,
      usedItems,
      remainingHp,
      dodgeStolenItems,
      pendingQuestBranch,
      createRespawnNpc: ensureNpcCombatData,
    });
    const questBranch = pendingQuestBranch?.mode === "combat" && finishedNpc?.questBranchFlag === pendingQuestBranch.flag
      ? pendingQuestBranch : null;
    if (questBranch) {
      setPendingQuestBranch(null);
      // #752 U11：子夜护会战斗胜负落土司权威账——胜 +20 / 负 −25，夹 0..100，当届防重。
      if (String(questBranch.flag || "").startsWith("paoma_ziye_") && questBranch.flag !== "paoma_ziye_yield") {
        const st = gameStore.getState();
        const won = outcome === "win";
        const out = midnightOutcomeChange(st, questBranch.flag.replace("paoma_ziye_", ""), won ? "defended" : "lost");
        // 判空（Review 末修）：当届已记时 out=null——同届第二场决斗跳过落账不抛错。
        if (out) {
          applyResult(featureCtx(), {
            changes: { paomaFestival: out.paomaFestival },
            logs: [{ t: "sys", text: `  【子夜护会】土司权威 ${out.delta > 0 ? "+" : ""}${out.delta}（现 ${out.authorityScore}）。` }],
          });
        }
      }
    }
    // 比武加赛（设计稿 3.3）：正赛夺魁且土司权威够 → 抽一教头真打一场，每届一场。
    // 加赛旗在开场即落（防连点/刷奖）；对手走 buildQuestFoe 同链，按钮不绕过真打。
    let bonusNpc = null;
    if (questBranch?.flag === "paoma_wubi_win" && outcome === "win") {
      const offer = paomaBonusDuelOffer(gameStore.getState());
      if (offer) {
        applyResult(featureCtx(), {
          changes: { flags: [...(gameStore.getState().flags || []), offer.flag] },
          logs: [{ t: "sys", text: `  【加赛】对手：${offer.trainer.combatNpc.name}。` }],
        });
        bonusNpc = {
          ...buildQuestFoe({ flag: `paoma_bonus_${offer.trainer.key}`, combatNpc: offer.trainer.combatNpc }),
          paomaBonusKey: offer.trainer.key,
        };
      }
    }
    noteAction("duel");
    // 加赛另起一场：主擂台先卸载（null），下一拍再开新擂——同帧换人复用挂载中的
    // DuelScreen，其内部仍是上场已结算状态，再点关闭会拿旧战报二次结算、未打先发奖（Review 实证）。
    setDuelingNpc(null);
    if (bonusNpc) {
      const epoch = getGameEpoch();
      setTimeout(() => {
        if (!isGameEpochStale(epoch)) setDuelingNpc(bonusNpc);
      }, 0);
    }
    // WO-23C1：结算前后宿敌谱快照——首次入谱/tier 晋升且 epithet 空者
    // 后台排一次 AI 赐号（系统定何时赐，AI 只起名；失败静默不阻塞）。
    const rosterBefore = gameStore.getState().varTree?.世界?.宿敌谱 || {};
    if (finishedNpc) {
      // 时序对齐：切磋开场 → 逐回合战报/结局 → 战斗结算/掉落卡。
      // 之前先 applyResult 整包落结算再追加 duelFactLogs，导致战报飞到奖励和 LootCard 下方。
      const key = newBackfillKey("duel");
      // BATTLE-2 六步铁序：抬头 → 逐回合 → 结局收势 → 战果 → 结算账 → 事后余波（市井恶行等，最后才落）
      const fightKind = fightKindOf(finishedNpc, { varTree: gameStore.getState().varTree });
      const factLines = duelFactLogs(result.reportRounds, key, result.outcomeText, { fightKind });
      const settleLogs = Array.isArray(result.logs) ? result.logs : [];
      const hasDuelHeader = settleLogs.length > 0 && /── 与.+(切磋|交锋|生死相搏) ──/.test(settleLogs[0]?.text || "");
      const spoils = duelSpoilsAllowed(gameStore.getState(), finishedNpc, { lethal: !!finishedNpc?.lethal }) ? {
        money: loot?.droppedMoney || 0,
        items: [loot?.droppedItem, ...(loot?.guaranteedLoot || [])].filter(Boolean).map((it) => it.name).concat((result.grantedLoot || []).map((it) => it.name)),
      } : null;
      const resultLine = { ...battleResultLine({ outcome, foeName: finishedNpc.name, fightKind, remainingHp, spoils }), fillKey: key };
      const orderedLogs = hasDuelHeader
        ? [settleLogs[0], ...factLines, resultLine, ...settleLogs.slice(1)]
        : [...factLines, resultLine, ...settleLogs];
      // B17：末条战利品账行挂回填槽——交接白描与逐回合战报同批 AI 产出，原位插其下并随 settleId 落进同一张结算卡。
      for (const entry of orderedLogs) {
        if (entry?.lootSlot) { entry.fillKey = key; entry.fillSlot = DUEL_LOOT_SLOT; }
      }
      applyResult(featureCtx(), { ...result, logs: [] });
      try {
        const rosterAfter = gameStore.getState().varTree?.世界?.宿敌谱 || {};
        maybeGrantEpithets(rosterBefore, rosterAfter);
      } catch { /* 赐号链路异常绝不阻塞结算 */ }
      addLog(orderedLogs);
      // 第六步：事后余波压在战报与结算账之后——市井恶行收场（结仇、人情、事件录）
      const crimeNow = finishedNpc.crimeId ? activeCrimeHere(gameStore.getState()) : null;
      const abet = finishedNpc.crimeRole === "abet";
      if (crimeNow?.id === finishedNpc.crimeId) applyResult(featureCtx(), closeCrime(gameStore.getState(), crimeNow, { outcome: `${abet ? "abet" : ""}${outcome === "win" ? (abet ? "Win" : "win") : (abet ? "Lose" : "lose")}` }));
      // 任务分支战斗打赢后，aftermath（任务数据登记的收尾梗概）交给叙事段写成
      // 结局段——玩家不只看到战况，还看到这件事怎么作结、怎么回归。
      narrateDuelInBackground(key, result.reportRounds, {
        outcomeText: result.outcomeText,
        factId: result.factId,
        lootFacts: (loot || result.grantedLoot?.length) ? {
          items: [
            ...(loot ? [loot.droppedItem, ...(loot.guaranteedLoot || [])].filter(Boolean).map((it) => ({ name: it.name, quality: it.quality })) : []),
            ...(result.grantedLoot || []),
          ],
          money: loot?.droppedMoney || 0,
        } : null,
        place: [gameStore.getState().room?.name, gameStore.getState().innerRoomName].filter(Boolean).join("·"),
        fightKind,
        resultFacts: battleResultFacts({ outcome, foeName: finishedNpc.name, fightKind, remainingHp, spoils, foeHp: lastHpOf(battleLog, finishedNpc.name) }),
        castBriefs: castBriefsOf(gameStore.getState(), battleLog, finishedNpc),
        aftermath: questBranch && outcome === "win"
          ? questBranch.aftermath || `这场打斗是「${questBranch.title}」的一环，写清这件事如何作结、主角如何回归。`
          : "",
      }, {
        ...narrator,
        // 走绑定版 setVarTree，让 varTreeRef 同步，免得下次写 varTree 用旧引用把摘要冲掉
        saveSummary: (id, text) => featureCtx().setVarTree((prev) => setFactSummary(prev, id, text)),
      });
      jotNote({
        text: result.recapNote,
        owner: [{ name: finishedNpc.name, via: VIA.FIRSTHAND }],
        source: NOTE_SOURCE.DUMB,
      });
      // 加赛收尾：打赢发对应势力声誉+奖品入包，打输零落账。旗未落（绕过路径）不发。
      if (finishedNpc?.paomaBonusKey) {
        const bonusOut = settlePaomaBonusDuel(gameStore.getState(), finishedNpc.paomaBonusKey, outcome);
        if (Object.keys(bonusOut.changes || {}).length || bonusOut.logs?.length) {
          applyResult(featureCtx(), { changes: bonusOut.changes, logs: bonusOut.logs });
        }
      }
      return;
    }
    applyResult(featureCtx(), result);
    try {
      const rosterAfter = gameStore.getState().varTree?.世界?.宿敌谱 || {};
      maybeGrantEpithets(rosterBefore, rosterAfter);
    } catch { /* 赐号链路异常绝不阻塞结算 */ }
    if (result.factId) aiSummarizeFact(result.factId, result.cue);
  }, { feature: "duel.finish" }), [duelingNpc, pendingQuestBranch, noteAction, addLog, jotNote, aiSummarizeFact, setDuelingNpc, setPendingQuestBranch, narrator]);

  const resetDuel = useCallback(() => applyResult(featureCtx(), () => {
    setDuelingNpc(null);
    setPendingQuestBranch(null);
  }, { feature: "duel.reset" }), [setDuelingNpc, setPendingQuestBranch]);

  // BATTLE-2 市井恶行三条路：见义勇为（生死相搏）、袖手旁观（两人自己打）、助纣为虐（二打一）
  // 袖手旁观直接结案（两人自己打，说书人写）；另两条转进切磋入口，打完由 duelFinishHandler 结案。
  const handleCrimeChoice = useCallback((key) => applyResult(featureCtx(), () => {
    const st = gameStore.getState();
    const active = activeCrimeHere(st);
    if (!active) return null;
    const find = (name) => (st.room?.npcs || []).find((n) => n.name === name);
    const perp = find(active.perp), victim = find(active.victim);
    if (key === "watch" || !perp || !victim) return applyResult(featureCtx(), closeCrime(st, active, { outcome: "watch" }));
    if (key === "help") handleNpcDuel(perp, { lethal: true, autoProceedAfterLook: true });
    if (key === "abet") handleNpcDuel(victim, { autoProceedAfterLook: true, crimeAbet: { id: active.id, allies: [createImportedCompanion(perp)] } });
    return null;
  }, { feature: "crime.choice" }), [handleNpcDuel]);

  return { handleNpcDuel, confirmDuel, cancelDuel, duelFinishHandler, resetDuel, handleCrimeChoice };
}
