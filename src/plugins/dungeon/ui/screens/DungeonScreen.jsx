// 通用地宫探索主屏（地宫共屏版）：本地推演层节点，战斗时懒加载 DuelScreen，离开时统一原子落盘。
// 与主聊天框深度融合——本屏只占中栏顶部的「地宫态势与场景头卡」（场景图横幅 + 状态条 + 可折叠迷雾图 + 互动按钮条），
// 地宫里发生的一切由系统先确定性裁定，再把【系统事实】交说书人现写正文，经 addLog 落进主聊天框正文流；
// 打字走主聊天框底部输入栏：活跃探索中由本屏注册的路由先匹配机关/动作（routeRoomText），未命中带地宫上下文走主回合。
import { potWord } from "../shell/dungeonView.js";
import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Overlay } from "../../../../ui/screens/buildings/common.jsx";
import DungeonNodeView from "./DungeonNodeView.jsx";
import {
  applyDungeonBattleResult,
  applyMapBattleResult,
  createDungeonRun,
  DUNGEON_ID_TO_DISTRICT,
  ensureDungeonWorld,
  getGameDayFromTime,
  isExplicitRoomAction,
  moveRoom,
  normalizeDungeonStore,
  resolveDungeonChoice,
  restoreCheckpoint,
  retreatDungeonRun,
  retreatRun,
  routeRoomAction,
  routeRoomText,
  selectDungeonNode,
  startMapRun,
} from "../../rules/engine.js";
import { buzzBumpIfSameRun } from "../../rules/mapRun.js";
import { MEDITATE_INPUT, meditateInRun } from "../../rules/actionRouter.js";
import { settleDungeonRun, settleMapRun } from "../../features/logic.js";
import { applyResult } from "../../../../features/run.js";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";
import { narrateDungeonBeat } from "../../app/dungeonBeat.js";
import { dungeonForcedEvent, narrateDungeonScene, newLogFacts } from "../../app/dungeonNarrator.js";
import { fightEndMoment } from "../../app/beatCues.js";
import { sceneArtFor } from "../sceneArt.js";
import { gameActions, gameStore, getGameEpoch, isGameEpochStale, subscribeGameReplaced } from "../../../../store/gameStore.js";
import { sessionUiStore, setDungeonTextRouter } from "../../../../store/sessionUiStore.js";
import { pauseVenueRun, pausedVenueRun, persistDungeonWorld, persistActiveDungeonMapRun, resetDungeonWorldRun, resumeVenueRun } from "../../store/dungeonWrites.js";
import { closeDungeonShell, openDungeonShell, updateDungeonShell } from "../shell/shellStore.js";
import "./dungeonCohab.css";

const DuelScreen = lazy(() => import("../../../../ui/screens/DuelScreen.jsx"));

// 主聊天框打字的地宫内「看」：重述当前房间交说书人，不走外城看房（Review 修：look 串台外城）。
const LOOK_RE = /^(?:look|l|看|看看|环顾|环顾四周|四处看看|四下看看|观察四周|查看四周)$/i;
// 地宫内六向：整句完整匹配受支持的方向写法才算——n/s/e/w/u/d、north/south/east/west/up/down、go n，
// 北/南/东/西/上/下 及「向北」「往北走」「朝上去」「北边」。只凭首字命中不算（「上前搭话」「下手」「北边那人」都不是移动，Review 修）。
const DIR_EN = Object.freeze({ n: "n", s: "s", e: "e", w: "w", u: "u", d: "d", north: "n", south: "s", east: "e", west: "w", up: "u", down: "d" });
const DIR_ZH = Object.freeze({ 北: "n", 南: "s", 东: "e", 西: "w", 上: "u", 下: "d" });
const DIR_EN_RE = /^(?:go\s+)?(n|s|e|w|u|d|north|south|east|west|up|down)$/i;
const DIR_ZH_RE = /^(?:向|往|朝)?([北南东西上下])(?:边|面|方)?(?:走|去|行)?$/; // 「北边」「往北面走」也认（与 02489aab 口径合并）
export function dungeonDirOf(text) {
  const t = String(text || "").trim();
  const en = t.match(DIR_EN_RE);
  if (en) return DIR_EN[en[1].toLowerCase()];
  const zh = t.match(DIR_ZH_RE);
  return zh ? DIR_ZH[zh[1]] : null;
}
export const isDungeonLook = (text) => LOOK_RE.test(String(text || "").trim());

// 头卡场景图横幅：2:1 水墨场景图；缺图或加载失败平滑降级为暗金水墨标题带（不出破图图标）。
function SceneBanner({ art, title, sub, failed, onFail }) {
  return (
    <div className="dungeon-cohab-banner" data-art={art && !failed ? "on" : "off"}>
      {art && !failed && <img className="dungeon-cohab-banner-img" src={art.url} alt={art.name || title} onError={onFail} />}
      <div className="dungeon-cohab-banner-title">
        <span>{title}</span>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  );
}

const PEN_LABEL = "江湖说书人落笔中…";
const BUSY_HINT = "  说书人还在落笔，稍候片刻再动。";

export default function DungeonScreen({
  building, char, inv, skills, effectiveSpecialNow,
  onClose, inline, addLog, jotNote, captureUndo, runCommand, act, onGoldenEgg,
}) {
  const [run, setRun] = useState(() => createDungeonRun(building?.dungeonId, { char }));
  const [worldVersion, setWorldVersion] = useState(0);
  // 共屏头卡：迷雾图展开 / 说书人落笔中（防连点）/ 场景图加载失败降级
  const [mapOpen, setMapOpen] = useState(false);
  const [narrating, setNarratingState] = useState(false);
  // 落笔锁：输入路由是一次性注册的闭包，读 state 会读到旧值，故镜像一份 ref
  const narratingRef = useRef(false);
  const setNarrating = (v) => { narratingRef.current = v; setNarratingState(v); };
  const [artFailed, setArtFailed] = useState(false);
  const settledRef = useRef(false);
  const narrationSeqRef = useRef(0);
  const oldLogSeenRef = useRef(0);

  const mapDistrictKey = DUNGEON_ID_TO_DISTRICT[building?.dungeonId];
  // 注意：mapRun 保持组件内唯一一个初始为 null 的 state（测试桩约定）
  const [mapRun, setMapRun] = useState(null);

  const storeSnapshot = gameStore?.getState?.() || {};
  const dungeonStore = normalizeDungeonStore(storeSnapshot.dungeonRun);
  const currentTime = storeSnapshot.time ?? 0;
  const currentDay = getGameDayFromTime(currentTime);

  const companionNames = Object.values(storeSnapshot.companionState || {})
    .filter((c) => c?.unlocked && c?.label)
    .map((c) => c.label);

  const currentWorld = mapDistrictKey
    ? ensureDungeonWorld(mapDistrictKey, dungeonStore.worlds?.[mapDistrictKey], {
        time: currentTime,
        excludedNames: companionNames,
      })
    : null;
  // 会场暂离的那一趟单独挂在会场世界上，不占活动槽；进别的地宫不会冲掉它（Devin Review #993）
  const pausedHere = mapDistrictKey ? pausedVenueRun(dungeonStore, mapDistrictKey) : null;
  const savedActiveRun = dungeonStore.active && dungeonStore.active.districtKey === mapDistrictKey
    ? dungeonStore.active
    : pausedHere;

  // 若首次为本宫生成了 7 天世界，写回 store 保证离开时可直接读取
  useEffect(() => {
    if (!mapDistrictKey || !currentWorld) return;
    if (dungeonStore.worlds?.[mapDistrictKey]?.seed !== currentWorld.seed) {
      persistDungeonWorld(dungeonStore, mapDistrictKey, currentWorld);
    }
  }, [mapDistrictKey, currentWorld?.seed]);

  // 本屏挂载时的存档代次：读档后（代次变）任何旧 run 的落盘一律拒写，免得旧档地宫进度写进新存档。
  const mountEpochRef = useRef(getGameEpoch());
  const persistActiveMapRun = (nextMapRun) => {
    if (isGameEpochStale(mountEpochRef.current)) return;
    persistActiveDungeonMapRun(mapDistrictKey, nextMapRun, { currentWorld, fallbackTime: currentTime });
  };

  // legacy 未动过的判定不靠 hp 相等——超上限回血后 normalizeHp 截顶会误判成"已动过"，
  // 把 grid 宫入口条藏掉（Review finding 修）。步数/节点/敌迎客才是玩家行为的真凭据。
  const oldRunUntouched = run.clearedNodes === 0 && !run.usedItems.length
    && (run.step ?? 0) === 0 && !run.activeNode && !run.activeEnemy;

  // 旧层节点地宫：每次抉择/战斗新落的 run.log 行即系统事实，交说书人写进主聊天框（同共屏口径）。
  // 节点类型只用来挑说书写法（beatCues）：结算后 activeNode 已清，故先记下最近一次的节点类型
  const lastNodeTypeRef = useRef("");
  if (run.activeNode?.type) lastNodeTypeRef.current = run.activeNode.type;
  useEffect(() => {
    if (mapDistrictKey) return;
    const fresh = run.log.slice(oldLogSeenRef.current);
    oldLogSeenRef.current = run.log.length;
    if (!fresh.length || (run.clearedNodes === 0 && run.status === "exploring" && !run.activeNode)) return;
    const seq = ++narrationSeqRef.current;
    void narrateDungeonScene({
      kind: "action_outcome", facts: fresh.join("；"), districtName: `${run.dungeonName}·${run.floorName}`, addLog,
      moment: "node", nodeType: lastNodeTypeRef.current, districtKey: run.dungeonName,
      isStale: () => narrationSeqRef.current !== seq, onStale: "facts",
    });
  }, [run.log.length]);

  const execSettle = (settle) => {
    const exec = runCommand || ((_id, fn) => fn());
    exec("actLocal", () => {
      captureUndo?.();
      const result = settle();
      applyResult({ gameActions, addLog, jotNote }, result, { feature: "dungeon.settle" });
    });
  };

  const runRef = useRef(run);
  runRef.current = run;
  const mapRunRef = useRef(mapRun);
  mapRunRef.current = mapRun;
  const charRef = useRef(char);
  charRef.current = char;

  // 地宫事件写进主聊天框：递增序号 + 同一趟/同一间房指纹守卫，旧回包不污染新房；进房描写陈旧即丢，
  // 动作结果陈旧时退回系统事实摘要（账已落，字不能丢）。落笔期间 narrating 置灰互动按钮防连点。
  // 读档/新开局（存档代次变）即硬丢弃：正文、事实摘要、run 落盘一概不写进新存档（Review 修）。
  // cue：给说书人的写法时刻（enter / resume / exit / fight_start / fight_won / fight_lost / fight_fled），缺省按 kind 推
  const tellScene = (kind, facts, forRun, cue = {}) => {
    if (!facts || !forRun) return;
    const seq = ++narrationSeqRef.current;
    const epoch = getGameEpoch();
    const ident = { runId: forRun.runId, seed: forRun.seed, current: forRun.current };
    const stale = () => {
      const now = mapRunRef.current;
      return narrationSeqRef.current !== seq || !now || now.seed !== ident.seed || now.runId !== ident.runId
        || (kind === "room_enter" && now.current !== ident.current);
    };
    setNarrating(true);
    void narrateDungeonScene({
      kind, facts, mapRun: forRun, addLog, isStale: stale, onStale: kind === "room_enter" ? "drop" : "facts", ...cue,
      isDead: () => isGameEpochStale(epoch),
    }).finally(() => { if (narrationSeqRef.current === seq) setNarrating(false); });
  };
  const echo = (text) => addLog?.([{ t: "cmd", text: `> ${text}` }]);
  useEffect(() => () => {
    if (settledRef.current) return;
    const m = mapRunRef.current;
    const r = runRef.current;
    const c = charRef.current;
    if (m) {
      settledRef.current = true;
      execSettle(() => settleMapRun(gameStore.getState(), m.status === "exploring" || m.status === "combat" ? retreatRun({ ...m, status: "exploring" }).runState : m));
    } else if (r.status !== "exploring" || r.clearedNodes > 0 || r.usedItems.length > 0
        || r.hp[0] !== (c?.hp?.[0] ?? r.hp[0])) {
      settledRef.current = true;
      execSettle(() => settleDungeonRun(gameStore.getState(), r.status === "exploring" ? retreatDungeonRun(r) : r));
    }
  }, []);

  const handleSettleAndClose = () => {
    if (settledRef.current) {
      onClose?.();
      return;
    }
    settledRef.current = true;
    execSettle(() => settleDungeonRun(gameStore.getState(), run));
    onClose?.();
  };

  const handleMapSettleAndClose = () => {
    if (settledRef.current) {
      onClose?.();
      return;
    }
    settledRef.current = true;
    execSettle(() => settleMapRun(gameStore.getState(), mapRun));
    onClose?.();
  };

  const startInnerMap = (entryRoom) => {
    const st = gameStore?.getState?.() || {};
    const nextRun = startMapRun(mapDistrictKey, `${building?.dungeonId}|${Date.now()}`, {
      char,
      world: currentWorld,
      entryRoom,
      flags: st.flags || [],
      skills: skills || st.skills || [],
      inv: inv || st.inv || [],
    });
    setMapRun(nextRun);
    persistActiveMapRun(nextRun);
    mapRunRef.current = nextRun;
    addLog?.([{ t: "room", text: `${nextRun.displayName || mapDistrictKey}·${nextRun.current}` }]);
    tellScene("room_enter", `玩家潜入${nextRun.displayName || mapDistrictKey}内层，立足「${nextRun.current}」`, nextRun, { moment: "enter" });
  };

  const resumeSavedMap = () => {
    if (!savedActiveRun) return;
    // 暂离的会场：取下挂着的那一趟放回活动槽，可花的银子按此刻钱袋重算
    const back = savedActiveRun === pausedHere ? (resumeVenueRun(mapDistrictKey) || savedActiveRun) : savedActiveRun;
    setMapRun(back);
    mapRunRef.current = back;
    addLog?.([{ t: "room", text: `${savedActiveRun.displayName || mapDistrictKey}·${savedActiveRun.current}` }]);
    tellScene("room_enter", `玩家循旧路回到${savedActiveRun.displayName || mapDistrictKey}内层，接着上回停步的「${savedActiveRun.current}」`, savedActiveRun, { moment: "resume" });
  };

  const resetWorldMap = () => {
    if (!mapDistrictKey) return;
    const fresh = ensureDungeonWorld(mapDistrictKey, currentWorld, {
      time: currentTime,
      excludedNames: companionNames,
      forceReset: true,
    });
    resetDungeonWorldRun(mapDistrictKey, fresh);
    setWorldVersion((v) => v + 1);
  };

  // 暂离之后这一屏的 run 作废：还在等说书人的买卖、动作回包一律不再落盘，免得把暂离前的旧进度写回活动槽（Devin Review，PR 993）
  const retiredRef = useRef(false);
  const updateMapRun = (next) => {
    if (isGameEpochStale(mountEpochRef.current) || retiredRef.current) return;
    setMapRun(next);
    persistActiveMapRun(next);
    mapRunRef.current = next;
  };

  const handleMapMove = (dir) => {
    if (narratingRef.current) { addLog?.([{ t: "sys", text: BUSY_HINT }]); return; }
    const prev = mapRunRef.current || mapRun;
    const next = moveRoom(prev, dir).runState;
    updateMapRun(next);
    if (next.current !== prev.current) {
      addLog?.([{ t: "room", text: `${next.displayName || mapDistrictKey}·${next.current}` }]);
      tellScene("room_enter", newLogFacts(prev, next) || `玩家从「${prev.current}」走进「${next.current}」`, next);
    } else {
      tellScene("action_outcome", newLogFacts(prev, next, "移步"), next);
    }
  };

  const applyMapRoute = (res, text) => {
    if (!res) return;
    // 预制：确定性裁定的结果直接一行落主栏，不交说书人、不占落笔锁
    if (res.prefab) {
      if (res.runState) updateMapRun(res.runState);
      if (res.log) addLog?.([{ t: "desc", text: `  ${res.log}` }]);
      return;
    }
    // 叙事先行 beat：路由层只过了闸、没动账——先 AI 写正文，写成按最新状态重裁落账，
    // 失败/空正文零落账（公共通道，与本地任务同一套）。
    if (res.beat) {
      const seq = ++narrationSeqRef.current;
      const epoch = getGameEpoch();
      const live = () => !isGameEpochStale(epoch);
      setNarrating(true);
      void narrateDungeonBeat({
        beat: res.beat,
        getMapRun: () => (live() ? mapRunRef.current : null),
        applyMapRun: (next) => { if (live()) updateMapRun(next); },
        mainAddLog: (lines) => { if (live()) addLog?.(lines); },
        isStale: () => !live(),
      }).finally(() => { if (narrationSeqRef.current === seq) setNarrating(false); });
      return;
    }
    // 金蛋领取（详设 3.4）：走 main 现有 handleGoldenEgg 链（共享 eggAlreadyClaimed 每日闸），
    // 随后按领取结果给集市热闹度 +1——开奖落账全部由既有链路负责，这里只补环境槽。
    if (res.eggClaim) {
      if (onGoldenEgg) {
        // 详设 3.4：领取「成功」才给集市热闹度 +1——U12 后开奖先 AI 后落账，
        // 失败/空正文零落账不开奖，热闹度必须等落账回调（Review 修：失败不涨）。
        const claimRun = mapRunRef.current || mapRun;
        onGoldenEgg({ id: res.eggClaim.npcId, name: res.eggClaim.npcName }, {
          onEggSettled: () => {
            // 迟到回包只砸原 run——退集/换宫/重进后 +1 作废（Review 修）
            const bumped = buzzBumpIfSameRun(claimRun, mapRunRef.current || mapRun);
            if (bumped) updateMapRun(bumped);
          },
        });
      }
      return;
    }
    // 确定性路由认不出：走主回合 act，随附地宫上下文，说书人不至于以为人还在外城
    if (res.needsAI) { act?.(text, [], { forcedEvent: dungeonForcedEvent(mapRunRef.current || mapRun), dungeonScene: true }); return; }
    const next = res.runState;
    if (!next) return;
    const prev = mapRunRef.current || mapRun;
    if (res.combatNpc && !next.activeBattle) {
      updateMapRun({
        ...next,
        status: "combat",
        activeBattle: { npc: res.combatNpc, reward: { money: 25, exp: 5, pot: 3 }, roomName: next.current },
      });
      tellScene("action_outcome", `${newLogFacts(prev, next, text)} 与「${res.combatNpc.name || "对手"}」交上手了`, next, { moment: "fight_start" });
      return;
    }
    updateMapRun(next);
    // 路由层已直接开战（首领、守出口的人、冒险者小队）：这一笔按交手前写，不当普通动作
    if (next.status === "combat" && prev.status !== "combat") {
      // 事实行只写交上手：对手可能是大集里的公鸡、野兽，兵刃与否交给说书人按对手本身来写（Devin Review #986）
      const foe = res.combatNpc?.name || next.activeBattle?.npc?.name || "对手";
      tellScene("action_outcome", `${newLogFacts(prev, next, text)} 与「${foe}」交上手了`, next, { moment: "fight_start" });
      return;
    }
    // 走出口离宫 / 清宫：这一笔按出宫写（外城天光、身上的地宫气味）
    const leaving = prev.status === "exploring" && ["retreated", "victory"].includes(next.status);
    tellScene("action_outcome", newLogFacts(prev, next, text), next, leaving ? { moment: "exit" } : {});
  };

  // 落笔锁：说书人还在写上一笔时，要交说书人的动作一律挡下（路由是纯函数，挡下不落账）；
  // 预制动作（机关推拉、包扎、存档、打坐）是确定性裁定，不排队、不受锁。
  const blockedByPen = (res) => Boolean(narratingRef.current && res && !res.prefab);
  const handleMapAction = (label) => {
    const res = routeRoomAction(mapRunRef.current || mapRun, label, { attrs: effectiveSpecialNow });
    if (blockedByPen(res)) { addLog?.([{ t: "sys", text: BUSY_HINT }]); return; }
    echo(label);
    applyMapRoute(res, label);
  };
  const handleMapText = (t) => {
    const res = routeRoomText(mapRunRef.current || mapRun, t, { attrs: effectiveSpecialNow });
    if (blockedByPen(res)) { addLog?.([{ t: "sys", text: BUSY_HINT }]); return; }
    echo(t);
    applyMapRoute(res, t);
  };
  // 在场人物 / 地面物品芯片：人物即搭话（路由认不出就带地宫上下文交主回合），物品即拾取
  const handleMapEntity = ({ kind, name }) => (kind === "npc" ? handleMapText(`与${name}搭话`) : handleMapAction(`拾取地上的${name}`));
  const handleMapRetreat = () => {
    const prev = mapRunRef.current || mapRun;
    const next = retreatRun(prev).runState;
    echo(prev.current === prev.map.anchor ? "撤回外城" : `经「${prev.current}」撤回外城`);
    updateMapRun(next);
    tellScene("action_outcome", newLogFacts(prev, next) || `玩家经「${prev.current}」撤出地宫，回到外城`, next, { moment: "exit" });
  };
  const handleMapRestoreCheckpoint = () => {
    const res = restoreCheckpoint(mapRun);
    if (res?.runState) updateMapRun(res.runState);
  };

  const handleMapBattleFinish = (outcome, loot, _battleLog, _moveset, usedItems, playerHp, dodgeStolenItems) => {
    const prev = mapRunRef.current || mapRun;
    const next = applyMapBattleResult(prev, { outcome, loot, playerHp, usedItems, dodgeStolenItems });
    updateMapRun(next);
    tellScene("action_outcome", newLogFacts(prev, next, "战罢"), next, { moment: fightEndMoment(outcome) });
  };

  // 读档/新开局：挂着的地宫 run 整体作废——不再结算进新存档、不再接回包、注销输入路由（Review 修）。
  useEffect(() => subscribeGameReplaced(() => {
    settledRef.current = true;
    narrationSeqRef.current += 1;
    mapRunRef.current = null;
    setDungeonTextRouter(null);
  }), []);

  // 主聊天框底部输入栏的地宫路由：活跃探索中由本屏注册，离宫/结算/开战即注销。
  // 命中确定性机关/动作 → 本地裁决（同按钮口径）；认不出 → 交还主回合并附地宫上下文 forcedEvent。
  const exploringNow = Boolean(mapRun && mapRun.status === "exploring");
  useEffect(() => {
    if (!exploringNow) { setDungeonTextRouter(null); return undefined; }
    setDungeonTextRouter((text) => {
      const live = mapRunRef.current;
      if (!live || live.status !== "exploring") return null;
      // ⓪ 打坐：回本趟地宫的气血，一趟限次（预制，不交说书人）
      if (MEDITATE_INPUT.test(String(text).trim())) {
        const med = meditateInRun(live);
        if (med) { echo("打坐运功"); applyMapRoute(med, text); return { handled: true }; }
      }
      // ① 机关谜题（routeRoomText 只认挂着的谜题）
      const byPuzzle = routeRoomText(live, text, { attrs: effectiveSpecialNow });
      if (byPuzzle && !byPuzzle.needsAI) {
        if (blockedByPen(byPuzzle)) { addLog?.([{ t: "sys", text: BUSY_HINT }]); return { handled: true }; }
        echo(text); applyMapRoute(byPuzzle, text); return { handled: true };
      }
      // ② 地宫内「看」：重述当前房间交说书人（不走外城看房）
      if (isDungeonLook(text)) {
        echo(text);
        tellScene("scene", `玩家在「${live.current}」里环顾四周`, live);
        return { handled: true };
      }
      // ③ 明确的房间动作（本房事件选项逐字 / 拾取 / 检点存档）先于方向——「上前搭话」「上前破解机关」是选项不是往上走；
      //    未知文本绝不兜底触发战斗或开箱
      if (isExplicitRoomAction(live, text)) { handleMapAction(text); return { handled: true }; }
      // ④ 地宫内六向移动（整句完整匹配方向写法才算；不走外城大地图）
      const dir = dungeonDirOf(text);
      if (dir) {
        if (narratingRef.current) { addLog?.([{ t: "sys", text: BUSY_HINT }]); return { handled: true }; }
        echo(text); handleMapMove(dir); return { handled: true };
      }
      // ⑤ 其余自由文本：交主回合带地宫上下文，并标地宫自由叙事（回合层跳过外城看房/移动/采集）
      return { forcedEvent: dungeonForcedEvent(live), dungeonScene: true };
    });
    return () => setDungeonTextRouter(null);
  }, [exploringNow, mapRun?.runId]);

  // 开放会场（村口大集）退出即暂离：不结算、进度留在存档槽，回到门前点「继续上次进度」就接着逛（设计稿第二节第 3 小节）
  const handlePause = () => {
    const live = mapRunRef.current;
    if (!live || live.status !== "exploring") return;
    settledRef.current = true;
    retiredRef.current = true;
    // 会场里花的银子当场实扣，暂离后在外头不会多花一遍（Devin Review #993）
    const spent = isGameEpochStale(mountEpochRef.current) ? 0 : pauseVenueRun(mapDistrictKey, live, { currentWorld, fallbackTime: currentTime });
    echo(`暂离${live.displayName || live.districtKey}`);
    addLog?.([{ t: "sys", text: `暂离${live.displayName || live.districtKey}，进度留在「${live.current}」，随时可再进${spent > 0 ? `；会场里花的 ${spent} 两已从钱袋扣下` : ""}。` }]);
    mapRunRef.current = null;
    onClose?.();
  };

  // 副本三栏外壳：进了内层（探索或交手）就把左右栏交给外壳，动作仍走本屏处理器；离开或结算即交还
  // 本屏自己记一份「外壳已接管」（不订阅外壳存储：屏幕测试按纯函数渲染，不挂 React 调度器）
  const [shellOpen, setShellOpen] = useState(false);
  const inInnerRun = Boolean(mapRun && (mapRun.status === "exploring" || mapRun.status === "combat"));
  const shellActionsRef = useRef({});
  shellActionsRef.current = {
    onMove: (dir) => handleMapMove(dir), onAction: (label) => handleMapAction(label), onText: (t) => handleMapText(t),
    onEntity: (e) => handleMapEntity(e), onRetreat: () => handleMapRetreat(), onPause: () => handlePause(),
  };
  useEffect(() => {
    if (!inInnerRun) { closeDungeonShell(); setShellOpen(false); return undefined; }
    const relay = Object.fromEntries(Object.keys(shellActionsRef.current).map((k) => [k, (...args) => shellActionsRef.current[k]?.(...args)]));
    openDungeonShell({ building, actions: relay });
    setShellOpen(true);
    return () => closeDungeonShell();
  }, [inInnerRun, mapRun?.runId]);
  useEffect(() => { updateDungeonShell({ busy: narrating }); }, [narrating]);
  // 落笔提示落在主栏底部（同主栏「引擎运转中」一处一式），不再挤在头卡里
  useEffect(() => {
    if (narrating) sessionUiStore.setState({ mainBusyLabel: PEN_LABEL });
    else if (sessionUiStore.getState().mainBusyLabel === PEN_LABEL) sessionUiStore.setState({ mainBusyLabel: null });
  }, [narrating]);
  useEffect(() => () => {
    if (sessionUiStore.getState().mainBusyLabel === PEN_LABEL) sessionUiStore.setState({ mainBusyLabel: null });
  }, []);

  const handleHeaderClose = () => {
    if (mapRun) {
      // 页眉「撤出」与地图栏「撤回外城」同一条路：同样落出宫那一笔
      if (mapRun.status === "exploring") {
        handleMapRetreat();
        return;
      }
      if (mapRun.status === "combat") return;
      handleMapSettleAndClose();
      return;
    }
    if (run.status === "victory" || run.status === "retreated" || run.status === "defeated") {
      handleSettleAndClose();
      return;
    }
    if (run.clearedNodes === 0 && !run.usedItems.length && (run.step ?? 0) === 0 && !run.activeNode && !run.activeEnemy) {
      onClose?.();
      return;
    }
    setRun((prev) => retreatDungeonRun(prev));
  };

  const handleSelectNode = (nodeId) => {
    setRun((prev) => selectDungeonNode(prev, nodeId));
  };

  const handleChoose = (choiceId) => {
    setRun((prev) => resolveDungeonChoice(prev, choiceId, effectiveSpecialNow));
  };

  const handleBattleFinish = (outcome, loot, _battleLog, _moveset, usedItems, playerHp, dodgeStolenItems) => {
    setRun((prev) => applyDungeonBattleResult(prev, {
      outcome, loot, usedItems, playerHp, dodgeStolenItems,
    }));
  };

  const curMapRoom = mapRun ? mapRun.map.rooms[mapRun.current] : null;
  const canRetreatHere = Boolean(mapRun && (mapRun.current === mapRun.map.anchor || curMapRoom?.exitUnlocked));
  const availableSilverNow = mapRun
    ? Math.max(0, (mapRun.charMoney ?? char?.money ?? 0) + (mapRun.loot?.money || 0) - (mapRun.spentMoney || 0))
    : 0;
  const daysLeft = currentWorld ? Math.max(0, (currentWorld.expiresAtDay ?? currentDay + 7) - currentDay) : 7;

  const sceneArt = mapRun ? sceneArtFor(building?.dungeonId, curMapRoom) : sceneArtFor(building?.dungeonId, { isAnchor: true });
  const envLabel = /[\u4e00-\u9fff]/.test(curMapRoom?.envTag || "") ? curMapRoom.envTag : "";
  const exploring = Boolean(mapRun && (mapRun.status === "exploring" || mapRun.status === "combat"));

  return (
    <Overlay onClose={exploring && shellOpen ? () => {} : handleHeaderClose} inline={inline}>
      <div className="dungeon-cohab" data-world-v={worldVersion}>
        <div className="dungeon-cohab-head">
          <span className="dungeon-cohab-name">{building?.name || run.dungeonName}</span>
          {/* 外壳接管时退出只走右栏顶的开关（带后果确认），中栏不再放第二个不确认的出口 */}
          {!(exploring && shellOpen) && (
            <button type="button" className="dungeon-cohab-close" onClick={handleHeaderClose}>
              {mapRun?.status === "exploring" ? "撤出地宫" : "× 关闭"}
            </button>
          )}
        </div>
        {!(exploring && shellOpen) && (
          <>
        <SceneBanner
          art={sceneArt}
          title={mapRun ? mapRun.current : building?.name || run.dungeonName}
          sub={mapRun ? (curMapRoom?.isExit ? (curMapRoom.exitUnlocked ? "已通出口" : "封堵出口") : "") : run.floorName}
          failed={artFailed}
          onFail={() => setArtFailed(true)}
        />
        <div className="dungeon-screen-statbar dungeon-cohab-stat">
          {mapRun ? (
            <>
              <span>{mapRun.displayName || mapRun.districtKey} · {mapRun.current}</span>
              <span>第 {mapRun.step} 步</span>
              <span>气血 {mapRun.hp[0]}/{mapRun.hp[1]}</span>
              <span>银两可用 {availableSilverNow}两 · 物事 {mapRun.loot.items.length}</span>
              {envLabel && <span>环境 {envLabel}</span>}
            </>
          ) : (
            <>
              <span>{run.floorName}（{run.floor}/{run.maxFloors} 层 · 进度 {run.step}/{run.stepsPerFloor}）</span>
              <span>气血 {run.hp[0]}/{run.hp[1]}</span>
              <span>收获：{run.loot.money}两 · 物事 {run.loot.items.length}</span>
            </>
          )}
        </div>

          </>
        )}
        {mapRun ? (
          exploring && shellOpen ? (
            // 外壳接管时中栏只留一行所在与说书状态：地图、出口、可行之事都在左右栏
            <div className="dungeon-cohab-tools" data-part="shell-slim">
              <span>{mapRun.displayName || mapRun.districtKey} · {mapRun.current} · 第 {mapRun.step} 步</span>
            </div>
          ) : exploring ? (
            <>
              <div className="dungeon-cohab-tools">
                {mapRun.map?.gridSize && (
                  <button type="button" className="dungeon-cohab-tool" aria-pressed={mapOpen} onClick={() => setMapOpen((v) => !v)}>
                    {mapOpen ? "收起迷雾图" : "展开迷雾图"}
                  </button>
                )}
                {canRetreatHere && (
                  <button type="button" onClick={handleMapRetreat} className="dungeon-screen-1 dungeon-cohab-tool" disabled={narrating}>
                    {mapRun.current === mapRun.map.anchor ? "撤回外城（保收获）" : `经「${mapRun.current}」撤回外城（保收获）`}
                  </button>
                )}
                </div>
              <DungeonMapPanel
                room={{ name: mapRun.current, ...curMapRoom }}
                runState={mapRun}
                onMove={handleMapMove}
                onAction={handleMapAction}
                onText={handleMapText}
                onEntity={handleMapEntity}
                showInput={false}
                showMap={mapOpen}
                showDesc={false}
                busy={narrating}
              />
              <p className="dungeon-cohab-hint">地宫里的事都写进下方正文；在底部输入栏打字，即可在这间房里行动。</p>
            </>
          ) : (
            <div className="dungeon-screen-result">
              <div className="dungeon-screen-result-title">
                {mapRun.status === "victory" ? "打通内层地宫！" : mapRun.status === "retreated" ? "已稳妥撤回外城。" : "负伤被逐出地宫……"}
              </div>
              <div>带出：银两 {mapRun.loot.money} 两 · {potWord()} {mapRun.loot.pot} · 物事 {mapRun.loot.items.length} 件</div>
              {mapRun.loot.items.length > 0 && (
                <div>物事：{mapRun.loot.items.map((i) => (typeof i === "string" ? i : i?.name)).filter(Boolean).join("、")}</div>
              )}
              {mapRun.status === "victory" && mapRun.victoryNotes?.length > 0 && (
                <div className="dungeon-screen-log" data-part="victory-notes">
                  {mapRun.victoryNotes.map((line, i) => (
                    <div key={i}>· {line}</div>
                  ))}
                </div>
              )}
              <div className="dungeon-screen-result-actions">
                {mapRun.status === "defeated" && mapRun.checkpointSnapshot && (
                  <button
                    type="button"
                    onClick={handleMapRestoreCheckpoint}
                    className="dungeon-screen-btn-checkpoint"
                  >
                    从检查点重来（{mapRun.checkpointSnapshot.current}）
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleMapSettleAndClose}
                  className="dungeon-screen-2"
                >
                  结算离开
                </button>
              </div>
            </div>
          )
        ) : (
          <>
            {mapDistrictKey && oldRunUntouched && (
              <div className="dungeon-screen-entrybar">
                {savedActiveRun && (
                  <button
                    type="button"
                    onClick={resumeSavedMap}
                    className="dungeon-screen-btn-resume"
                  >
                    继续上次进度（{savedActiveRun.current}）
                  </button>
                )}
                {/* 会场有暂离着的一趟时只给「继续」：另开一趟会把挂着的所得冲掉 */}
                {!pausedHere && (currentWorld?.unlockedEntries || [currentWorld?.map?.anchor]).filter(Boolean).map((entryName) => (
                  <button
                    key={entryName}
                    type="button"
                    data-part="enter-inner-map"
                    onClick={() => startInnerMap(entryName)}
                    className="dungeon-screen-3"
                  >
                    {entryName === currentWorld?.map?.anchor ? `进入内层地图（${entryName}）` : `由已通出口潜入：${entryName}`}
                  </button>
                ))}
                {currentWorld?.bossDefeated && (
                  <button
                    type="button"
                    onClick={resetWorldMap}
                    className="dungeon-screen-btn-reset"
                  >
                    重探新脉（换一张新图）
                  </button>
                )}
                {currentWorld && (
                  <span className="dungeon-screen-hint">
                    当前地宫余 {daysLeft} 日不变 · 潜入冒险者 {currentWorld.adventurers?.length || 0} 人
                  </span>
                )}
              </div>
            )}
            {!mapDistrictKey && (
              <DungeonNodeView
                run={run}
                effectiveSpecialNow={effectiveSpecialNow}
                narration=""
                onSelectNode={handleSelectNode}
                onChoose={handleChoose}
                onRetreat={() => setRun((prev) => retreatDungeonRun(prev))}
                onSettleClose={handleSettleAndClose}
              />
            )}
          </>
        )}
      </div>

      {run.status === "combat" && run.activeEnemy && (
        <Suspense fallback={null}>
          <DuelScreen
            key={run.activeNode?.nodeId || run.activeEnemy.id}
            npc={run.activeEnemy}
            playerChar={{ ...char, hp: run.hp, special: effectiveSpecialNow }}
            pendingCombatBuff={char?.pendingCombatBuff}
            playerInv={inv}
            playerMoveset={char?.moveset}
            playerSkills={skills}
            kind="fight"
            onFinish={handleBattleFinish}
          />
        </Suspense>
      )}

      {mapRun?.status === "combat" && mapRun.activeBattle?.npc && (
        <Suspense fallback={null}>
          <DuelScreen
            key={`map_${mapRun.step}_${mapRun.activeBattle.npc.id}`}
            npc={mapRun.activeBattle.npc}
            playerChar={{ ...char, hp: mapRun.hp, special: effectiveSpecialNow }}
            pendingCombatBuff={char?.pendingCombatBuff}
            playerInv={inv}
            playerMoveset={char?.moveset}
            playerSkills={skills}
            kind={mapRun.activeBattle.isBoss ? "boss" : "fight"}
            onFinish={handleMapBattleFinish}
          />
        </Suspense>
      )}
    </Overlay>
  );
}

// 副本三栏外壳随地宫屏同一懒加载入口出门（门面只开 loadScreen/loadRoster 两个声明入口）。
export { DungeonLeftColumn as DungeonShellLeft, DungeonRightColumn as DungeonShellRight } from "../shell/DungeonShell.jsx";
// C5：跑马会期与厨艺大赛的会场宿主随同一懒加载入口出门
export { VenueScreen as VenueHost } from "./venue/VenueScreen.jsx";
// 切片 3：盛事仪程界面随地宫屏同一懒加载入口出门（门面只开 loadScreen/loadRoster 两个声明入口）。
export { CeremonyScreen as CeremonyHost } from "./ceremony/CeremonyScreen.jsx";
// 切片 2：组织者 8+3 维后台同走这一入口。
export { OrganizerScreen as OrganizerHost } from "./organizer/OrganizerScreen.jsx";
