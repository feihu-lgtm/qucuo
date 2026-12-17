import React, { lazy, Suspense, useRef, useEffect, useCallback, useMemo, useState } from "react";
import {
  OVERLAY, openOverlay, useOverlay,
} from "./store/uiStore.js";
import { gameActions, gameStore, useGameStore } from "./store/gameStore.js";
import { slimNpcForCache, normalizeRoomCache } from "./app/hooks/roomCacheRef.js";
import { useSessionUi, setInputCapsule, setApiCfg } from "./store/sessionUiStore.js";
import OverlayHost from "./ui/OverlayHost.jsx";
import GameLayout from "./ui/GameLayout.jsx";
import { useAutosave } from "./app/hooks/useAutosave.js";
import { useUndo } from "./app/hooks/useUndo.js";
import { useCommandScheduler } from "./app/hooks/useCommandScheduler.js";
import { useDaySummary } from "./app/hooks/useDaySummary.js";
import { usePrivateTalk } from "./app/hooks/usePrivateTalk.js";
import { useOutfitAdvice } from "./app/hooks/useOutfitAdvice.js";
import { useAiInspect } from "./app/hooks/useAiInspect.js";
import { useTurn } from "./app/hooks/useTurn.js";
import { useQuestPanel } from "./app/hooks/useQuestPanel.js";
import { useDuel, useForcedDuelNpc } from "./app/hooks/useDuel.js";
import { useRendezvousMeet } from "./app/hooks/useRendezvousMeet.js";
import { usePigeonReplies } from "./app/hooks/usePigeonReplies.js";
import { useNpcLetters } from "./app/hooks/useNpcLetters.js";
import { useWorldPrep } from "./app/hooks/useWorldPrep.js";
import { usePigeonHandlers } from "./app/hooks/usePigeonHandlers.js";
import { useAutoTravel } from "./app/hooks/useAutoTravel.js";
import { useCraftingAI } from "./app/hooks/useCraftingAI.js";
import { useScreenHandlers } from "./app/hooks/useScreenHandlers.js";
import { useInscribeWeapon } from "./app/hooks/useInscribeWeapon.js";
import { useIntentRouter } from "./app/hooks/useIntentRouter.js";
import { useCardImportHandlers } from "./app/hooks/useCardImportHandlers.js";
import { useBuildingHandlers } from "./app/hooks/useBuildingHandlers.js";
import { useProgressionHandlers } from "./app/hooks/useProgressionHandlers.js";
import { usePlayerActionHandlers } from "./app/hooks/usePlayerActionHandlers.js";
import { useGameUi, usePresetImport, createInputKeyHandler } from "./app/hooks/useGameUi.js";
import { useNotes } from "./app/hooks/useNotes.js";
import {
  useGameStartup, useGameStartupBindings, useGameStartupOpeningFaces,
  useGameStartupRegistry, useGameStartupShortcut,
} from "./app/hooks/useGameStartup.js";
import { buildLayoutCtx, buildOverlayCtx } from "./app/contextBuilders.js";
import { addLog as runtimeAddLog } from "./app/runtime/gameRuntime.js";
import { useWorldRulesRunner } from "./app/hooks/useWorldRulesRunner.js";
import { DEFAULT_PRESETS } from "./engine/newGame.js";
import { selectEffectiveStats } from "./features/stats/logic.js";
import { hasApiCredentials } from "./infra/apiConfig.js";
import { centerReach, SETTINGS_STAGE_LEAVE_MS, settingsBackdropStyle, transitionDelay } from "./ui/entry/transition.js";
import { useQuestSceneOpening } from "./app/hooks/useQuestSceneOpening.js";
const ApiSetupStep = lazy(() => import("./ui/screens/ApiSetupStep.jsx"));

export default function MudRPG({ initialLoadSlotId = null, initialOpenSettings = false, onReturnToStart } = {}) {
  const bootedForSettingsRef = useRef(initialOpenSettings);
  // 从首页点「设置」进来时只开设置：底下垫 CG 舞台，不渲染游戏画面（否则读出的自动存档——
  // 比如鱼定村——会在设置遮罩淡入前露出来）。读档或开局后（markGameStarted）回到正常游戏渲染。
  const [settingsOnly, setSettingsOnly] = useState(initialOpenSettings);
  const [stageLeaving, setStageLeaving] = useState(false);
  const stageLeavingRef = useRef(false);
  const { restored } = useGameStartup({ initialLoadSlotId, initialOpenSettings });
  const showSettings = useOverlay(OVERLAY.SETTINGS);
  const showOpening = useOverlay(OVERLAY.OPENING);
  const showCharCreate = useOverlay(OVERLAY.CHAR_CREATE);
  const showBody = useOverlay(OVERLAY.BODY);
  const showMusicPanel = useOverlay(OVERLAY.MUSIC_PANEL);
  const showHomestead = useOverlay(OVERLAY.HOMESTEAD);
  const markGameStarted = useCallback(() => {
    bootedForSettingsRef.current = false;
    setSettingsOnly(false);
    try {
      if (localStorage.getItem("qucuo_tutorial_seen") !== "1") openOverlay(OVERLAY.TUTORIAL);
    } catch {}
  }, []);
  useEffect(() => {
    if (showCharCreate || showOpening) markGameStarted();
  }, [showCharCreate, showOpening, markGameStarted]);
  // Store 直读（路线一收口，PR-1F）：useGameStoreBindings 已废——仍要响应的
  // 13 个字段在此直订 useGameStore，setters 走 gameActions，五个 ref 归本层持有；
  // varTree 特例照旧：setVarTree 保持「先写 varTreeRef 再写 store」的顺序。
  const { setChar, setInnerRoomName, setInv, setLog, setNarrator, setPersuasionProgress, setTime } = gameActions;
  const preset = useGameStore(s => s.preset);
  const room = useGameStore(s => s.room);
  const innerRoomName = useGameStore(s => s.innerRoomName);
  const char = useGameStore(s => s.char);
  const skills = useGameStore(s => s.skills);
  const companionState = useGameStore(s => s.companionState);
  const inv = useGameStore(s => s.inv);
  const log = useGameStore(s => s.log);
  const flags = useGameStore(s => s.flags);
  const questProgress = useGameStore(s => s.questProgress);
  const time = useGameStore(s => s.time);
  const narrator = useGameStore(s => s.narrator);
  const inputCapsule = useSessionUi(s => s.inputCapsule);
  const varTree = useGameStore(s => s.varTree);
  const convo = useGameStore(s => s.convo);
  const persuasionProgress = useGameStore(s => s.persuasionProgress);
  const claimedMilestones = useGameStore(s => s.claimedMilestones);
  const restoredInnerRef = useRef(null);
  const prevRoomNameRef = useRef(room.name);
  const companionStateRef = useRef(companionState);
  const timeRef = useRef(time);
  const varTreeRef = useRef(varTree);
  const setVarTree = useCallback((next) => {
    const v = typeof next === "function" ? next(varTreeRef.current) : next;
    varTreeRef.current = v;
    gameActions.setVarTree(v);
  }, []);
  useEffect(() => gameStore.subscribe((state) => { varTreeRef.current = state.varTree; }), []);
  // UI 层 ctx 的 game 面——字段与旧 useGameStoreBindings 返回面一致（contextBuilders 只读这些）。
  const game = useMemo(() => ({
    char, claimedMilestones, companionState, convo, flags, innerRoomName, inv, log,
    narrator, persuasionProgress, questProgress, room, skills, time, varTree,
    setChar, setInv, setNarrator, setVarTree,
  }), [char, claimedMilestones, companionState, convo, flags, innerRoomName, inv, log, narrator, persuasionProgress, questProgress, room, skills, time, varTree, setVarTree]);
  const ui = useGameUi({
    room, innerRoomName, char, inv, log, time, narrator, preset,
    flags, questProgress, varTree, varTreeRef,
  });
  const {
    presets, setPresets, input, setInput, loading, setLoading, loadingRef,
    setWaitSecs, waitTimerRef, pendingTalks, pendingTalksRef, changePendingTalks,
    queueCount,
    setQueueCount, gm, setGm, setIsMobile, setMobileTopMenu,
    interactMode, setInteractMode, talkTarget, setTalkTarget, activeTarget, setActiveTarget,
    activeGroundItem,
    nsfwOn, setOutfitState, pigeonTarget, setPigeonTarget, apiCfg,
    cmdHistory, setCmdHistory, histIdx, setHistIdx, forcedDuelNpc, setForcedDuelNpc,
    duelingNpc, setDuelingNpc, duelPending, setDuelPending, pendingQuestBranch,
    setPendingQuestBranch,
    setActivePersuasion, activeBuilding, setActiveBuilding, setGambleNegotiation,
    setBuildingPanelMinimized, setJustMeditated, tradingShop, setTradingShop,
    setPlayerAvatarCustom, inputRef, logEnd, composingRef,
  } = ui;
  useGameStartupBindings({
    room, prevRoomNameRef, restoredInnerRef, setInnerRoomName, companionState,
    companionStateRef, loading, loadingRef, time, timeRef, setIsMobile,
    setMobileTopMenu,
  });

  // ── 临时七维 buff 的读取端（消耗品系统第3步）──
  // buff flag 写在 flags 里（buff_属性+M_untilturn_T，T 是到期的 time 值，makeBuffFlag
  // 已用 time 作计时基准）。此前只有写入端（点菜/吃 B 档药），读取端从未接通，导致 buff
  // 挂了不生效（"死 buff"）。这里把当前生效的临时增益叠到基础七维上，得到"有效七维"，
  // 探索态状态面板、以及进入战斗时传给 DuelScreen 的都用这个。
  // 计时基准一律用 time（游戏时辰），不是 turnCount——项目没有 turnCount。
  // 三层叠加，顺序有讲究：先 buff（applyBuffsToSpecial 内部按设计封顶 10），
  // 再叠装备 sixDim 与武学 speedBonus（这两者按 equipment.js 的注释"装备加成可以
  // 突破10"，不设上限）。反过来嵌套会让装备加成被 buff 的封顶吃掉。
  // 此前这里只有 buff 一层：装备的 sixDim 与内功轻功的 speedBonus 在面板上完全
  // 看不见（战斗里倒是通过 effectiveSpecial 生效了，两边显示对不上）。
  const { effectiveSpecialNow, activeBuffs, activeConditions } = selectEffectiveStats({ char, flags, time, inv, skills });

  const autoTravelRef = useRef(false); // 自动寻路进行中标记：途中遇随机遭遇时据此硬中断剩余队列
  const lastMoveRef = useRef(0); // 移动防连点：内层移动是瞬时的(不设loading)，手抖双击会连走两步甚至穿到外层走AI，用时间戳挡住
  const talkBusyRef = useRef(false); // 私聊串行闸门：一条私聊在途时为 true，挡住第二条。用 ref 而非 state，因为 ref 同步更新、不等 re-render，能挡住极快连点
  const undoSnapshotRef = useRef(null); // 回滚：存"上一次行动前"的整局快照，玩家点回滚可还原一步
  const teleportLookRef = useRef(null); // 调试传送落地待触发标记：{dist,inner}，位置更新到位后由 effect 触发一次环顾式 act
  useGameStartupRegistry();


  useGameStartupShortcut();

  const queueTimerRef = useRef(null);
  // WO-06：房间缓存收进 world store（roomCache）。初始播种读档快照/首房间，
  // 之后房间每次变化同步当前房进缓存——语义与原 roomMapRef 一致。
  useEffect(() => {
    const snap0 = restored?.snap;
    // B01 读档归一化：以游走册为准清分身残影 + 旧档全量副本 slim 化（兼容路径）
    const seededCache = normalizeRoomCache(snap0?.roomMap || snap0?.roomCache || null, snap0?.varTree);
    gameActions.setRoomCache(seededCache || {
      [(snap0?.room || DEFAULT_PRESETS[0].room).name]: {
        items: [...(snap0?.room || DEFAULT_PRESETS[0].room).items],
        npcs: [...(snap0?.room || DEFAULT_PRESETS[0].room).npcs],
      },
    });
    // 仅首挂载播种一次：之后由下方房间同步 effect 维护
  }, []);

  // apiCfg/uiScale/font/isDayMode 的持久化已收编进 sessionUiStore（PR-2C）。

  const autosave = useAutosave({
    apiCfg, loadingRef, pendingTalksRef, restoredInnerRef, presets, setGm, setVarTree,
  });
  const {
    schedulerRef,
    applySnapshot, buildCurrentSnapshot, loadPreset, prerunSquares,
  } = autosave;
  const importPreset = usePresetImport({ loadPreset, setPresets, setLog });

  useEffect(() => { if (!loading) inputRef.current?.focus(); }, [loading]);
  useEffect(() => {
    // 读档还原后 effect 会因 room 引用变化重跑——内容与快照缓存一致时跳过写入，
    // 避免冗余 store 变更触发自动存档调度（WO-06 review）
    gameActions.setRoomCache((cache) => {
      // B13：缓存只存引用+本地差异（档案从池子取），体积大头在此一刀
      const entry = { items: [...room.items], npcs: room.npcs.map((npc) => slimNpcForCache(npc)) };
      const prev = cache?.[room.name];
      if (prev && JSON.stringify(prev) === JSON.stringify(entry)) return cache || {};
      return { ...(cache || {}), [room.name]: entry };
    });
  }, [room]);

  useEffect(() => { setBuildingPanelMinimized(false); }, [activeBuilding?.id]);
  // addLog 已上移到 app/runtime/gameRuntime.js（模块级）；本地别名只喂给老 hook 签名
  const addLog = runtimeAddLog;
  const commandScheduler = useCommandScheduler({ addLog, setQueueCount });
  // 进门开场：走进任务锚定的地方先写一段开场戏，再亮抉择（docs/任务设计原则.md·衔接）
  useQuestSceneOpening({ entries: ui.availableQuestsHere, addLog });
  const {
    dispatch: dispatchCommand, clearQueue: clearCommandQueue,
    clearRouteQueue, setPhase: setCommandPhase, scheduler: coreScheduler,
  } = commandScheduler;
  const scheduledPrerunSquares = useCallback(
    () => commandScheduler.dispatch("squarePrerun", () => prerunSquares()),
    [commandScheduler.dispatch, prerunSquares],
  );
  const { captureUndo, rollbackOneStep, prepareReroll, rerollOneStep, invalidateTurns, onTurnsInvalidated, turnGenerationRef } = useUndo({
    undoSnapshotRef, buildCurrentSnapshot, applySnapshot,
    setQueueCount, autoTravelRef, queueTimerRef,
    setDuelPending, setDuelingNpc, setActiveBuilding, pendingTalksRef, changePendingTalks, talkBusyRef,
    setLoading, waitTimerRef, setWaitSecs, clearCommandQueue,
  });
  const scheduledRollback = useCallback(
    () => commandScheduler.dispatch("rollback", rollbackOneStep),
    [commandScheduler.dispatch, rollbackOneStep],
  );
  // 重来＝回滚命令跑完后，把上一步的原话照原样再提交一次（act 在下方 useTurn 才建，经 ref 取）。
  const rerollActRef = useRef(null);
  const scheduledReroll = useCallback(() => {
    // 先确认、后进调度：取消或不可重来时不碰队列（自动赶路照走）
    const confirmed = prepareReroll();
    if (!confirmed) return Promise.resolve(null);
    return commandScheduler.dispatch("rollback", () => rerollOneStep(confirmed)).then((replay) => {
      if (replay?.kind !== "reroll") return;
      rerollActRef.current?.(replay.raw, [], replay.opts);
    });
  }, [commandScheduler.dispatch, prepareReroll, rerollOneStep]);
  const stopGeneration = useCallback(() => {
    return commandScheduler.dispatch("stopGeneration", () => {
      invalidateTurns();
      commandScheduler.stopRunning();
      if (waitTimerRef.current) clearInterval(waitTimerRef.current);
      waitTimerRef.current = null;
      setWaitSecs(0);
      setLoading(false);
      addLog([{ t: "sys", text: "  ⏹ 已停止等待本次生成（若结果稍后返回将被忽略）。" }]);
    });
  }, [invalidateTurns, commandScheduler.stopRunning, waitTimerRef, setWaitSecs, setLoading, addLog]);

  useGameStartupOpeningFaces({
    restored, showOpening, showCharCreate, room, innerRoomName, varTreeRef,
    addLog, setVarTree, time, schedulerRef,
  });

  const { noteAction, jotNote, dayMaterialRef } = useNotes({
    apiCfg, setVarTree,
  });

  // 日总结（大纸条）：跨天时后台归纳刚过去这一天攒下的原料，存进 varTree.世界.日总结。
  // fire-and-forget：AI 失败就不写，缺一天日总结无伤大雅，绝不阻断游戏。
  const { aiSummarizeFact: summarizeFact } = useDaySummary({
    apiCfg, setVarTree, dayMaterialRef, prerunSquares: scheduledPrerunSquares,
  });
  const aiSummarizeFact = useCallback(
    (...args) => commandScheduler.dispatch("daySummary", () => summarizeFact(...args)),
    [commandScheduler.dispatch, summarizeFact],
  );
  const seaReturnRef = useRef(null);
  useWorldRulesRunner({
    seaReturnRef, setForcedDuelNpc, schedulerRef,
    dispatchCommand,
  });

  useForcedDuelNpc({ forcedDuelNpc, setDuelingNpc, setForcedDuelNpc });

  const { talkToNarrator } = usePrivateTalk({
    apiCfg, nsfwOn, jotNote, noteAction, changePendingTalks,
    setInput, talkBusyRef, schedulerRef, setVarTree,
  });


  // 分工照 catalog.js 顶部那条老规矩：AI 只负责"从这张货架上挑哪三件"，
  // 数值一概不由它给——挑完拿名字回 CATALOG_INDEX 查真值。这样既不会凭空冒出
  // 货架上没有的神兵，也不会出现同一件东西这次加 20 下次加 200。
  // 只报字段/描述/加成，不报获取途径：怎么弄到手得自己走一趟。
  const outfitAdvice = commandScheduler.wrapHandlers("useOutfitAdvice", useOutfitAdvice({ char, apiCfg, setOutfitState }));
  const aiInspect = commandScheduler.wrapHandlers("useAiInspect", useAiInspect({
    addLog, jotNote, apiCfg,
    dispatchCommand,
  }));
  // WO-24C 后台备料：travel 触发在 hook 内监听 room 变化；lodging/meditate/reading 由各 handler 传入。
  const { maybePrep } = useWorldPrep({ apiCfg });

  const progressionHandlers = commandScheduler.wrapHandlers("useProgressionHandlers", useProgressionHandlers({
    loading, noteAction, setJustMeditated, captureUndo, maybePrep,
  }));
  const { confessToNarrator } = progressionHandlers;

  // 送礼：从背包选一件物品送给指定角色，走正常的行动指令流程，
  // 让主引擎 AI 描述场景、判断礼物是否合心意，并通过 <mvu> 自行决定好感度增量
  // （沿用"AI 提议 + 系统裁决"：AI 只能建议合理幅度，最终写入仍由 applyMvuCommands 裁剪）
  // extraReplies：调用方（比如点击NPC头像触发的"细看"）想在这条命令自己的框里
  // 附带插入的日志（气血条之类），必须跟 cmd 回显同一次 addLog 原子提交——
  // 之前 handleNpcLook 是先 addLog 血条、再调 act 补 cmd 行，两次独立的 addLog
  // 调用中间一旦被"上一条命令还在处理中"的排队分支截胡，血条就会插在数组里
  // "cmd行"之前，按分组算法（以cmd为界）被错误地划进上一条命令的框，而不是
  // 这条"look X"自己的框。
  const intentRouterRef = useRef(null);
  const { act } = useTurn({
    loading, gm, apiCfg, interactMode, activeTarget, activeGroundItem, talkTarget,
    pendingTalks, pendingQuestBranch, nsfwOn, effectiveSpecialNow,
    talkToNarrator, changePendingTalks, lastMoveRef, captureUndo,
    turnGenerationRef, onTurnsInvalidated, talkBusyRef, setCmdHistory, setHistIdx, setInput, setLoading,
    waitTimerRef, setWaitSecs,
    noteAction,
    autoTravelRef, clearRouteQueue,
    dispatchCommand, setCommandPhase,
    prerunSquares: scheduledPrerunSquares,
    setVarTree, setGambleNegotiation, setActiveTarget, setDuelPending,
    setPendingQuestBranch, jotNote, intentRouterRef,
  });
  rerollActRef.current = act;
  const questPanel = commandScheduler.wrapHandlers("useQuestPanel", useQuestPanel({
    act, apiCfg, addLog, setPendingQuestBranch, setDuelingNpc, captureUndo,
    setActivePersuasion, setPersuasionProgress, setChar,
  }));

  const autoTravelTo = useAutoTravel({
    autoTravelRef, scheduler: coreScheduler,
    act, teleportLookRef, setInteractMode, intentRouterRef,
  });

  const pigeonHandlers = commandScheduler.wrapHandlers("usePigeonHandlers", usePigeonHandlers({
    aiSummarizeFact, setInput, setPigeonTarget,
    setInteractMode, setActiveBuilding, captureUndo,
  }));
  const { applyPigeonResult, sendPigeonLetter } = pigeonHandlers;

  usePigeonReplies({ apiCfg, applyPigeonResult });
  useNpcLetters({ apiCfg });

  useRendezvousMeet({ act, dispatch: commandScheduler.dispatch });

  const duelHandlers = commandScheduler.wrapHandlers("useDuel", useDuel({
    act, addLog, duelPending, setActiveTarget, setDuelPending, setDuelingNpc,
    duelingNpc, pendingQuestBranch, noteAction, jotNote, aiSummarizeFact, setPendingQuestBranch,
    captureUndo, turnGenerationRef, interactMode, apiCfg,
  }));

  // 拜师学艺：好感度≥40 + 完成该NPC专属支线任务，两个条件同时满足才能学到技能。
  // 不满足时给出具体卡在哪个条件的说明，而不是一句笼统的"不行"。
  // 打开交易界面：只在NPC是手写配置的商人时可用，货品清单固定不变，
  // 保证同一个商人每次进店看到的东西都稳定。
  const screenHandlers = commandScheduler.wrapHandlers("useScreenHandlers", useScreenHandlers({
    act, setActiveTarget, setInteractMode, setTalkTarget,
    noteAction, setTradingShop, captureUndo,
  }));
  useIntentRouter(intentRouterRef, {
    apiCfg, act, addLog, dispatchCommand, setActiveTarget, setDuelPending, setTradingShop,
    handleNpcDuel: duelHandlers.handleNpcDuel, handleNpcTrade: screenHandlers.handleNpcTrade,
  });

  const buildingHandlers = commandScheduler.wrapHandlers("useBuildingHandlers", useBuildingHandlers({
    activeBuilding, setActiveBuilding, captureUndo,
    setPendingQuestBranch, setDuelingNpc, maybePrep,
  }));

  const craftingAI = commandScheduler.wrapHandlers("useCraftingAI", useCraftingAI({
    setInteractMode, setTalkTarget, act, apiCfg, addLog, setTime, jotNote,
  }));

  const handleInscribeWeapon = useInscribeWeapon({ apiCfg, addLog });

  const cardImportHandlers = commandScheduler.wrapHandlers("useCardImportHandlers", useCardImportHandlers({
    setVarTree, schedulerRef,
  }));

  // ── 心灵之海 · 玄女点破 ──
  // "说过话"直接复用「对话即认识」的结果（commitRound 里 talkTarget/respondedNpcs
  // 会把人标记为已认识），不另造一套"聊过没"的记账。
  // 用 effect 而不是塞进对话结算里，是因为两个条件可能任意顺序满足：先攒够好感再去
  // 见她、或先见过她后来才攒够，两条路都要能触发。
  const playerActionHandlers = commandScheduler.wrapHandlers("usePlayerActionHandlers", usePlayerActionHandlers({
    noteAction, setInnerRoomName, seaReturnRef, captureUndo,
  }));

  const onKey = createInputKeyHandler({
    composingRef, interactMode, sendPigeonLetter, pigeonTarget, input, act,
    cmdHistory, histIdx, setHistIdx, setInput,
    // W-INPUT 一次性胶囊分流：私语/飞鸽直通、@人名仅限本条、发完即焚
    inputCapsule, clearCapsule: () => setInputCapsule(null),
    narratorName: narrator?.name || "旁白",
    clearTargets: () => { setActiveTarget(null); setTalkTarget(null); },
  });

  const actions = {
    act, autoTravelTo, captureUndo, rollbackOneStep: scheduledRollback, rerollOneStep: scheduledReroll, teleportLookRef,
    effectiveSpecialNow, onKey, rollbackBlocked: commandScheduler.rollbackBlocked, stopRunning: stopGeneration,
    dispatchCommand: commandScheduler.dispatch,
    questPanel, pigeonHandlers, duelHandlers, screenHandlers, buildingHandlers,
    craftingAI, playerActionHandlers, progressionHandlers, aiInspect, outfitAdvice,
    cardImportHandlers, handleInscribeWeapon,
  };
  const overlayState = {
    showSettings, showCharCreate, showOpening, showBody, showMusicPanel, showHomestead,
  };
  const overlayCtx = buildOverlayCtx({
    ui, game, overlayState, autosave, actions, addLog, effectiveSpecialNow,
    onGameStarted: markGameStarted,
  });
  const apiReady = hasApiCredentials(apiCfg);
  // 开局一条线：没配 API 就进来（且不是从首页点「设置」），先走接通说书人，接通后再进创角或读档
  const [apiStepWalked] = useState(() => !initialOpenSettings && !hasApiCredentials(apiCfg));
  const [apiStepOpen, setApiStepOpen] = useState(apiStepWalked);
  const returnToStart = useCallback((reason) => onReturnToStart?.(reason), [onReturnToStart]);
  // 首页进来的设置关闭时：先播退场（面板沉下、CG 退回夜色），播完再关设置、回首页。
  const leaveSettingsStage = useCallback((finish) => {
    if (!bootedForSettingsRef.current) { finish(); return; }
    if (stageLeavingRef.current) return; // 退场中再按 Esc / 再点关闭不重复触发
    stageLeavingRef.current = true;
    setStageLeaving(true);
    setTimeout(finish, transitionDelay(SETTINGS_STAGE_LEAVE_MS));
  }, []);
  const overlayHost = <OverlayHost ctx={overlayCtx} apiReady={apiReady} apiStepWalked={apiStepWalked}
    beforeCloseSettings={settingsOnly ? leaveSettingsStage : undefined}
    onCloseInitialSettings={() => { if (bootedForSettingsRef.current) returnToStart("settings"); }}
    onReturnToStart={() => returnToStart()} />;
  const layout = buildLayoutCtx({
    ui, game, overlayHost, autosave, actions, activeBuffs, activeConditions, addLog, jotNote,
  });

  // 只开设置：舞台垫的是设置同款 CG（与首页上的预铺层同一张），设置遮罩在相同画面上淡入看不出接缝。
  // 退场期间（设置已关、尚未回到首页）也留在舞台上，不让游戏画面闪出来。
  if (settingsOnly && (showSettings || stageLeaving)) {
    return (
      <div className="settings-stage" data-theme="night" data-leaving={stageLeaving ? "" : undefined}
        style={{ ...settingsBackdropStyle(), "--ink-from": `${centerReach() + 130}px` }}>
        {overlayHost}
      </div>
    );
  }

  // 游戏中途在设置里清空了密钥：设置面板开着时照常留在面板里改，关掉后同样落到接通说书人（开着直到点接通，不随打字闪走）
  if (!apiReady && !showSettings && !apiStepOpen) setApiStepOpen(true);
  if (apiStepOpen) {
    return (
      <Suspense fallback={null}>
        <ApiSetupStep cfg={apiCfg} setCfg={(update) => dispatchCommand("settings", () => setApiCfg(update))}
          newGame={apiStepWalked && initialLoadSlotId === "new"} onDone={() => setApiStepOpen(false)} onBack={returnToStart} />
      </Suspense>
    );
  }
  if (!apiReady) return <div className="character-create-root" data-theme="night">{overlayHost}</div>;

  if (showCharCreate || showOpening) return overlayHost;

  return <GameLayout layout={layout} />;

}
