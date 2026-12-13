import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { withNewRunId } from "../../utils/runId.js";
import { createAutosaveScheduler, noteAutosaveSaved, resetAutosaveProgress, getRoundsSinceLastSave, getPlayedThisSession, notePlayed } from "../../features/autosaveScheduler.js";
import { snapshotFromStore } from "../../store/persist.js";
import { setRngState } from "../../utils/rng.js";
import { DEFAULT_PRESETS } from "../../engine/newGame.js";
import { gameActions, gameStore, markGameReplaced, getGameEpoch, restoreRoundNotesSnapshot } from "../../store/gameStore.js";
import { setRoadEventPending } from "../../features/roadevent/pending.js";
import { reconcileProseLineageAfterLoad } from "./proseReconcile.js";
import { OVERLAY, closeOverlay } from "../../store/uiStore.js";
import { autoSave, tryRestoreSave, flushLocalBackup, isCompatibleCharShape, isCompatibleRoomShape } from "../../infra/saves.js";
import { statsForQuality } from "../../domain/rules/economy/equipment.js";
import { migrateLegacySnapshot } from "../../domain/rules/npc/legacyContent.js";
import { migrateHuanxiVaultChest } from "../../domain/rules/map/homestead.js";
import { settlePendingWarrantsAfterLoad } from "./roadResolutionBackfill.js";
import { initialNarratorState, migrateNarratorState } from "../../domain/rules/narrator/narrator.js";
import { backfillInventoryFromCatalog } from "../../domain/data/items/catalog.js";
import { generateNpcMoveset } from "../../domain/rules/npc/npcGeneration.js";
import { seedKnowledge } from "../../domain/rules/prompt/knowledge.js";
import { initCompanionState } from "../../domain/rules/companion/companion.js";
import { CURRENT_VERSION } from "../../utils/version.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { getMapNode } from "../../domain/data/map/qucuoMap.js";
import { getDistrictAnchor, getInnerRoomNames, hasInnerMap } from "../../domain/rules/map/innerMap.js";
import { initialVarTree } from "../../domain/rules/prompt/mvu.js";
import {
  rollSkeleton, parseSquareBatch, applySquareBatch,
  pendingNodes, serializeSquares, loadSquares,
} from "../../domain/rules/map/mapSquares.js";
import { roadNameGuard } from "../../domain/rules/map/encounter.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { withAI } from "../../engine/ports/withAI.js";
import "../calls/hookCalls.js";
import { normalizeRoomCache } from "../../domain/rules/npc/cacheRef.js";
import { withMartialDims } from "../../domain/rules/combat/martialDims.js";
import { martialV2On, syncMartialMode } from "../../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../../domain/rules/combat/martialMigrateV2.js";

const webAi = createWebAi();

export function restorePersuasionProgress(snap, setPersuasionProgress) {
  setPersuasionProgress(snap.persuasionProgress || {});
}

export function useInitialRestore({ initialLoadSlotId }) {
  // 必须 useMemo 一次算好：钩子体每次渲染都会执行，裸跑的话每次渲染都会
  // 重读存档、重调 loadSquares——把 consumeArrival 已消费的一次性格子
  // （拾取/路遇）重置回未消费，回访还能再拿一遍。
  return useMemo(() => {
    migrateHuanxiVaultChest(); // P2-8：欢喜堂库房改购买制前的寄存物迁回溪边小屋（幂等）
    const restored = initialLoadSlotId === "new" ? null : tryRestoreSave(DEFAULT_PRESETS, initialLoadSlotId, { statsForQuality, migrateSnapshot: migrateLegacySnapshot });
    if (restored?.snap?.squares) loadSquares(restored.snap.squares);
    return restored;
  }, [initialLoadSlotId]);
}

export function useAutosave({
  apiCfg, loadingRef, pendingTalksRef, restoredInnerRef, presets, setGm, setVarTree,
}) {
  const {
    setPreset, setRoom, setRoomCache, setChar, setDao, setSkills, setInv, setLog,
    setConvo, setExp, setPot, setFlags, setMapData, setTime, setNarrator,
    setQuestProgress, setPersuasionProgress, setClaimedMilestones, setDeposit, setDepositedAt,
    setPledgedItems, setCompanionState, setInnerRoomName, setDungeonRun, setNpcState, setPaomaFestival,
  } = gameActions;
  // ── 自动存档：玩家操作后防抖，AI 回合与关页兜底保留原逻辑 ──
  // 首次输入前的挂载初始化与后台预跑不算游玩，避免新开局状态覆盖旧自动档；
  // 首次输入后的游戏状态变化会写档，关页仍同步补存。
  const [lastAutoSave, setLastAutoSave] = useState(null);
  const [autoSaveError, setAutoSaveError] = useState(null);
  // WO-06：回合计数/是否玩过 收进 autosaveScheduler 模块状态（noteRoundCompleted/noteAutosaveSaved/getRoundsSinceLastSave/getPlayedThisSession）
  const userArmedRef = useRef(false);
  const schedulerRef = useRef(null);
  // 默认立绘已改为硬加载（静态 import，见 portraits.js 顶部的
  // DEFAULT_PORTRAITS），构建时直接打包进产物，getPortrait() 里自动
  // 合并查询，不再需要任何异步初始化步骤——之前这里有一个
  // initDefaultPortraits() 的 useEffect，现在完全不需要了。

  useEffect(() => {
    const arm = () => {
      userArmedRef.current = true;
      window.removeEventListener("pointerdown", arm, true);
      window.removeEventListener("keydown", arm, true);
    };
    window.addEventListener("pointerdown", arm, true);
    window.addEventListener("keydown", arm, true);
    const scheduler = createAutosaveScheduler({
      subscribe: gameStore.subscribe,
      isArmed: () => userArmedRef.current,
      isBusy: () => loadingRef.current || pendingTalksRef.current > 0,
      onPlayed: () => { notePlayed(); },
      onReset: () => {
        resetAutosaveProgress();
      },
      save: () => {
        const result = autoSave(snapshotFromStore({
          squares: serializeSquares(),
            }));
        if (result.ok) {
          noteAutosaveSaved();
          setLastAutoSave(Date.now());
          setAutoSaveError(null);
        } else {
          setAutoSaveError(result.error);
        }
      },
    });
    schedulerRef.current = scheduler;
    // A2：vite:preloadError 自动刷新前的兜底存档桥——注册在真正握有 snapshot/autoSave
    // 装配的 hook 里，兜底模块本身零 import 倒挂（游戏未挂载即无状态可存，bridge 缺省跳过）。
    if (typeof window !== "undefined") {
      window.__qucuoAutosaveBridge = () => {
        try {
          // Review 修：与正常存档路径同口径——本局未玩过绝不覆盖既有自动存档
          // （角色创建器加载失败等边界下，bridge 存的就是未游玩新局，会顶掉上一局进度）。
          if (!getPlayedThisSession()) return;
          const result = autoSave(snapshotFromStore({ squares: serializeSquares() }));
          if (result?.ok) noteAutosaveSaved();
        } catch { /* 尽力而为——刷新不该被存档失败拦住 */ }
      };
    }
    // WO-06：模块态进度随挂载重置——对齐旧 useRef 的每局语义，防止上一局的
    // playedThisSession 泄漏进新开局（未游玩的新档覆盖旧自动档）
    resetAutosaveProgress();
    return () => {
      window.removeEventListener("pointerdown", arm, true);
      window.removeEventListener("keydown", arm, true);
      scheduler.dispose();
      if (schedulerRef.current === scheduler) schedulerRef.current = null;
      if (typeof window !== "undefined") window.__qucuoAutosaveBridge = undefined;
    };
  }, []);

  const checkRoundAutosave = useCallback(() => {
    if (!getPlayedThisSession()) return; // 还没玩过：绝不覆盖旧档
    // 必须确有回合完成过。roundsSinceLastSaveRef 只在 commitRound（真走完一轮）自增、
    // 存档后归零；varTree 等状态被别的东西碰一下不算一轮。
    // 【为什么补这条】起居注上线后，不走 AI 的动作（内层移动等）也会写 varTree，
    // 而以前 varTree 在 effect 的 deps 里。autoSaveEvery=0（每回合都存）时下面那道
    // 区间守卫因 every>0 为假而整个跳过，于是每走一步内层都触发一次全量快照+落盘。
    if (getRoundsSinceLastSave() <= 0) return;
    const every = Math.max(0, Number(apiCfg.autoSaveEvery ?? 5));
    if (every > 0 && getRoundsSinceLastSave() < every) return; // 间隔未到
    const snapshot = snapshotFromStore({
      squares: serializeSquares(),
    });
    const result = autoSave(snapshot); // 同步返回（写内存必成；IDB 异步落盘、LS 尽力兜底）
    if (result.ok) {
      noteAutosaveSaved();
      setLastAutoSave(Date.now());
      setAutoSaveError(null);
    } else {
      setAutoSaveError(result.error);
    }
  }, [apiCfg.autoSaveEvery]);

  useEffect(() => {
    checkRoundAutosave();
    return gameStore.subscribe(checkRoundAutosave);
  }, [checkRoundAutosave]);

  // 从存档槽位读取后，整体覆盖当前状态
  const applySnapshot = useCallback((snap) => {
    const restoreSnapshot = () => {
      // 老存档人物改名迁移（PR274 后天龙教改回原作名）：手动读槽位不经过
      // tryRestoreSnapshot，在这里补同一道迁移，回滚快照是新版数据、幂等无副作用。
      snap = migrateLegacySnapshot(snap);
      const currentState = gameStore.getState();
      const matchedPreset = presets.find(p => p.id === snap.preset?.id) || currentState.preset;
      const restoredRoom = isCompatibleRoomShape(snap.room) ? snap.room : matchedPreset.room;
      const roomChanged = restoredRoom.name !== currentState.room?.name;
      setPreset(matchedPreset);
      setRoom(restoredRoom);
      // 老存档可能没有 moveset/special 字段（切磋系统上线之前存的档），
      // 兼容判定通过后还要单独补全这两个字段，不能直接假设它们存在——
      // 之前这里漏了这一步，导致老存档读进来后 char.moveset 是 undefined，
      // 后续任何读取它的地方（比如打开切磋界面）都可能因此出问题。
      const restoredChar = isCompatibleCharShape(snap.char) ? snap.char : matchedPreset.char;
      // MARTIAL-1：读槽链路不经过 buildInitialGameState，在这里补同一道迁移——
      // 旧档从原 neigong/waigong 无痛换算，新档清洗钳制，幂等无副作用。
      const charWithMoveset = restoredChar.moveset ? restoredChar : {
        ...restoredChar,
        moveset: generateNpcMoveset({ id: "player" }, { luck: restoredChar.special?.气运 ?? 5, levelCap: 5 }),
      };
      // martialV2：skills、varTree、pot 在 snap 顶层，必须显式传入迁移（不可只传 char）；pot 原样清零不触发折算
      syncMartialMode(snap.flags); // 武学体系按存档走
      const v2 = martialV2On() ? ensureMartialV2(charWithMoveset, {
        varTree: snap.varTree, skills: snap.skills, pot: snap.pot, time: snap.time, flags: snap.flags,
      }) : null;
      setChar(v2 ? v2.char : withMartialDims(charWithMoveset));
      setDao(snap.dao);
      setSkills(v2 ? v2.skills : snap.skills); setInv(backfillInventoryFromCatalog(snap.inv));
      setLog(Array.isArray(snap.log) ? snap.log.filter((e) => !e?.lookPending) : snap.log); setConvo(snap.convo); setExp(snap.exp); setPot(v2 ? 0 : snap.pot, { raw: true });
      setFlags(snap.flags); setMapData(snap.mapData); setTime(snap.time);
      // 老档迁移：旧 CRASHED 阶段（告白→宕机那条已废链路）会把文风永久锁在
      // "干瘪空壳"上，好感度再高也不变、旁白线也走不出来。归一到当前阶段定义。
      setNarrator(migrateNarratorState(snap.narrator));
      setVarTree(snap.varTree || initialVarTree());
      setQuestProgress(snap.questProgress || {});
      restorePersuasionProgress(snap, setPersuasionProgress);
      setClaimedMilestones(new Set(snap.claimedMilestones || []));
      // 补证迁移戳随档还原：不还原则下一次自动存档把它洗丢，迁移循环再造证物
      gameActions.setQuestEvidenceBackfilled(snap.questEvidenceBackfilled || false);
      setDeposit(snap.deposit || 0);
      setDepositedAt(snap.depositedAt ?? null);
      setPledgedItems(snap.pledgedItems || []);
      setCompanionState(snap.companionState || initCompanionState());
      setDungeonRun(snap.dungeonRun || null); // 地宫 checkpoint 随档还原
      // 跑马大会系统状态随档还原（#752 U6）：老档无字段回初始形状（权威 60）。
      setPaomaFestival(snap.paomaFestival || {
        authorityScore: 60, lastMonthIndex: null, contests: {}, midnight: {},
      });
      // B14 修：路遇挂起随档还原——无字段/空值一律清挂起，防上一局挂起漏进新档
      setRoadEventPending(snap.roadEventPending || null);
      setNpcState(snap.npcState || {}); // NPC 随身交易账随档还原
      // 备料缓存随档还原（WO-24A）：老档/坏形状一律空数组——缓存宁可重备不可错植
      gameActions.setPrepSeeds(Array.isArray(snap.prepSeeds) ? snap.prepSeeds : []);
      // 原文段落谱系随档还原：逐字段 set 不经 GAME_KEYS 自动恢复，必须显式拷回；
      // 老档无字段时置 undefined/0，交给 reconcile 建根。
      gameActions.setProseLineage(snap.proseLineage ?? undefined);
      restoreRoundNotesSnapshot(snap);
      gameActions.setProseSeq(snap.proseSeq ?? 0);
      // 无条件重置客房缓存：老档无此字段时清空（否则上一局的缓存漏进新档），
      // 当前房由房间同步 effect 自愈
      // B01 读档归一化：以游走册为准清分身 + 全量 slim（旧档兼容）
      setRoomCache(normalizeRoomCache(snap.roomCache || snap.roomMap || {}, snap.varTree));
      if (snap.squares) loadSquares(snap.squares);
      if (snap.rngState != null) setRngState(snap.rngState);
      // 内层箱庭位置：老存档没这个字段、或存的房间已不在该据点内景里（改过地图数据），
      // 都退回锚点，绝不让玩家落在一个不存在的房间里。
      {
        const rm = restoredRoom;
        const ok = snap.innerRoomName && hasInnerMap(rm.name) && getInnerRoomNames(rm.name).includes(snap.innerRoomName);
        const restoredInnerRoomName = ok ? snap.innerRoomName : (hasInnerMap(rm.name) ? getDistrictAnchor(rm.name) : null);
        if (roomChanged) restoredInnerRef.current = restoredInnerRoomName;
        setInnerRoomName(restoredInnerRoomName);
      }
      markGameReplaced();
      // 存档窗口丢奖补结： varTree 挂着未结天机券（演绎未完时存了档）——
      // 同步保底授予+清账，恰好一次。状态写走 applyResult 既有入口。
      try { settlePendingWarrantsAfterLoad(); } catch { /* 补结失败不挡读档 */ }
      closeOverlay(OVERLAY.SETTINGS);
    };
    const scheduler = schedulerRef.current;
    if (scheduler) {
      scheduler.runSilently(() => {
        restoreSnapshot();
        // 谱系 reconcile 包进同一段沉默期（runSilently 支持 async 延续）——
        // 读档触发的谱系写不算游玩，不许顶掉更新的自动存档。
        return reconcileProseLineageAfterLoad(snap, { epoch: getGameEpoch() }).catch(() => {});
      });
    } else {
      restoreSnapshot();
      void reconcileProseLineageAfterLoad(snap, { epoch: getGameEpoch() }).catch(() => {});
    }
  }, [presets, setVarTree]);

  const buildCurrentSnapshot = useCallback(() => snapshotFromStore({
    squares: serializeSquares(),
  }), []);

  // ── 地图格子·后台预跑（扫雷式预埋，见 mapSquares.js）──
  // 全据点批量预跑（14 节点，3 个一 call）：系统先掷骰埋拾取/路遇，小模型一次写完全套
  // 到达素材。fire-and-forget，单批失败静默，下个触发点自愈（开局/日更/每次格子移动后）。
  const prerunBusyRef = useRef(false);
  const prerunSquares = useCallback(() => {
    if (prerunBusyRef.current) return;
    const { time, char, varTree } = gameStore.getState();
    const day = Math.floor(time / 24);
    const pending = pendingNodes(day);
    if (!pending.length) return;
    prerunBusyRef.current = true;
    (async () => {
      try {
        const luck = char?.special?.气运 ?? 5;
        const isTaken = roadNameGuard({ varTree, time });
        for (let i = 0; i < pending.length; i += 3) {
          const skeletons = {};
          const batch = pending.slice(i, i + 3).map(name => {
            const node = getMapNode(name);
            const sk = rollSkeleton(name, luck, { isTaken });
            skeletons[name] = sk;
            return { name, base: node.desc, exits: Object.keys(node.exits).join(","), item: sk.item, encounter: sk.encounter };
          });
          const names = batch.map((b) => b.name);
          try {
            const r = await withAI("map.prerun", { batch }, { ai: webAi, apiCfg });
            const stored = applySquareBatch(day, parseSquareBatch(r.text), skeletons);
            // 不打断游戏，但要留痕：此前整批落空完全无声，回访路上碰不到路遇也查不出原因
            const missing = names.filter((n) => !stored.includes(n));
            if (missing.length) console.warn(`[地图预跑] 第${day + 1}日 ${missing.join("、")} 未入库（回复解析不出或被截断），下个触发点重试`);
          } catch (err) {
            console.warn(`[地图预跑] 第${day + 1}日 ${names.join("、")} 调用失败：${err?.message || err}，下个触发点重试`);
          }
        }
      } finally { prerunBusyRef.current = false; }
    })();
  }, [apiCfg]);
  const prerunBootedRef = useRef(false);
  useEffect(() => {
    if (prerunBootedRef.current) return;
    prerunBootedRef.current = true;
    prerunSquares();
  }, [prerunSquares]);

  // 关页/刷新兜底：IDB 写是异步、关页来不及落盘，故这里改用同步的 flushLocalBackup
  // 把最新快照写一份到 localStorage（尽力而为）；下次开局 loadAutoSave 会取 IDB 与它的较新者。
  // 同样受"本次会话行动过"保护——刚挂载就关页不会把旧档覆盖成新开局。
  useEffect(() => {
    const flush = () => {
      if (!getPlayedThisSession()) return;
      flushLocalBackup(buildCurrentSnapshot());
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, [buildCurrentSnapshot]);

  const loadPreset = useCallback((p) => {
    const startPreset = () => {
      setPreset(p); setRoom(p.room); setChar(p.char); setDao(p.dao);
      setSkills(p.skills.map(s => ({ ...s }))); setInv([...p.inv]);
      setLog(stampLogEntries([{ t: "sys", text: `MUD引擎 · 「${CURRENT_VERSION.codename}」${CURRENT_VERSION.time} · ${p.name}`, standalone: true }, ...p.opening], 6));
      setConvo([]); setExp(0); setPot(0); setFlags([]); setTime(6);
      setQuestProgress({}); setPersuasionProgress({});
      setInnerRoomName(hasInnerMap(p.room.name) ? getDistrictAnchor(p.room.name) : null);
      setMapData({ [p.room.name]: { x: 0, y: 0 } });
      setNarrator(initialNarratorState());
      setVarTree(prev => withNewRunId(seedKnowledge(prev, p.知识基底, 0))); // 换预设开新局也灌基底（registerFact 幂等），并换新局号
      setCompanionState(initCompanionState()); // 新开局重置雪豹解锁/出战状态，不带上一局的伙伴进度
      setNpcState({}); // 新开局清空 NPC 随身交易账，不带上一局的买卖记录
      setRoomCache({ [p.room.name]: { items: [...p.room.items], npcs: [...p.room.npcs] } });
      markGameReplaced();
    };
    const scheduler = schedulerRef.current;
    if (scheduler) scheduler.runSilently(startPreset);
    else startPreset();
    scheduler?.resetPlayed();
    resetAutosaveProgress();
    setGm(false);
    closeOverlay(OVERLAY.PRESETS);
  }, []);

  return {
    lastAutoSave, autoSaveError,
    schedulerRef, applySnapshot, buildCurrentSnapshot, loadPreset, prerunSquares,
  };
}
