import SwapText from "../../components/SwapText.jsx";
import { openLetters } from "../../../store/sessionUiStore.js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import LogEntry, { NarrativeSkeleton, isNarrativePlaceholder } from "../../components/LogEntry.jsx";
import DuelSettleCard from "../../components/DuelSettleCard.jsx";
import { formatRealDateTime, getGameDay, getTimeStr } from "../../../utils/mudHelpers.js";
import { useGameStore } from "../../../store/gameStore.js";
import { openOverlay, OVERLAY, showNotice } from "../../../store/uiStore.js";
import {
  useSessionUi, setActiveNpcMenu, setCenterView, setCharacterPageTarget, setInputCapsule, setAnnoteMode,
} from "../../../store/sessionUiStore.js";
import { LOG_T } from "../../../domain/data/log/logTypes.js";
import { NPC_ART } from "../../../domain/data/art/artManifest.js";
import { RENDER_TEXT_BUDGET, capGroupsByText, createArrivalMarker, createClockMarker, createMapNoteFilter, foldFailedRuns, groupReplies, isRuleHint, ledgerText, repeatStack, rumorLine } from "./feedModel.js";
import AnnoteBlock, { annoteCount } from "./AnnoteBlock.jsx";
import ArtImage from "../../components/ArtImage.jsx";
import NpcAvatar from "../../components/NpcAvatar.jsx";
import { districtOfRoomLine, narratorArtUrl, placeArtUrl } from "../../art/art.js";
import { capture, consumeCapture, measure, play } from "../../motion/flip.js";
import { EASE_INPLACE } from "../../motion/prefs.js";
import { isRestored, isStreamingNow, markRestored, pickSiblingsAfter } from "../../motion/feedMotion.js";

// 折叠离场的兜底时长：animationend 未触发时最迟这么久照常提交折叠。
const COLLAPSE_FALLBACK_MS = 500;
const flipKey = (gk) => `feed-group:${gk}`;
// 正常为 cont-body-out；减少动态效果下 tokens.css 换成 cont-rm-fade-out。
const LEAVE_ANIMATIONS = new Set(["cont-body-out", "cont-rm-fade-out"]);

// 对象级稳定 React Key：彻底避免在流式占位/插入地名/后台补写时因数组下标左移右移，
// 导致 React 错认兄弟节点、重播入场动画或把行跳飞。
const ENTRY_UIDS = new WeakMap();
let nextEntryUid = 1;
function getStableUid(obj) {
  if (!obj || typeof obj !== "object") return String(obj ?? "");
  let id = ENTRY_UIDS.get(obj);
  if (!id) {
    id = `e${nextEntryUid++}`;
    ENTRY_UIDS.set(obj, id);
  }
  return id;
}

function getEntryRenderKey(entry, fallbackPrefix = "row") {
  if (!entry) return fallbackPrefix;
  // 流式占位 -> 超时过渡 -> 流式吐字 -> 完稿始终是同一个 fillKey（非 backfill prose/slot），
  // 锁定同一个 React key 与 DOM 节点，全程零闪烁零跳行。
  if (entry.fillKey && !entry.fillProse && entry.fillSlot == null) {
    return `stream:${entry.fillKey}`;
  }
  return `${fallbackPrefix}:${getStableUid(entry)}`;
}

// 细看一组：行动行是「看 某人」（npcLookBackfill 落的指令原文），且此人是认得出的人物。
const LOOK_CMD_RE = /^>?\s*看[\s\u3000]+(.+?)\s*$/;
function lookTargetOf(cmd, knownSpeakers) {
  const name = cmd?.t === LOG_T.CMD ? String(cmd.text || "").match(LOOK_CMD_RE)?.[1] : null;
  return name && knownSpeakers.includes(name) ? name : null;
}

const LETTER_ENTRY_RE = /^[\s\u3000]*「([^」]+)来信」/;
const isLetterEntry = (entry) => Boolean(entry?.letterFrom)
  || (entry?.t === LOG_T.NARRATOR && LETTER_ENTRY_RE.test(entry.text || ""));
const isDuelBannerEntry = (entry) => entry?.t === LOG_T.SYS && /──\s*与.+切磋\s*──/.test(entry.text || "");
const isSettleBannerEntry = (entry) => entry?.t === LOG_T.AFFECTION && /◈\s*.+?·\s*战斗结算/.test(entry.text || "");

function shouldDivideGroupHeader(group, isActiveGroup, showSkeleton) {
  if (isActiveGroup && showSkeleton) return true;
  const replies = group?.replies || [];
  if (replies.length >= 2) return true;
  if (replies.length === 0) return false;
  const only = replies[0];
  if (only.t === LOG_T.LOOT || only.receipts?.length || isLetterEntry(only) || isDuelBannerEntry(only) || isSettleBannerEntry(only)) {
    return true;
  }
  const txt = (only.text || "").trim();
  return txt.includes("\n") || txt.length > 36;
}

function formatEntryTurnLabel(entry) {
  if (typeof entry?.turn !== "number" || !Number.isFinite(entry.turn)) return "";
  const day = typeof entry.day === "number" ? entry.day : getGameDay(entry.turn);
  const clock = getTimeStr(entry.turn).replace(/^第\d+日·/, "").replace("·", " ");
  return `第${day}日·第${entry.turn}回合 · ${clock}`;
}

// 时辰戳只标变化（规则见 feedModel.createClockMarker）：mark 为 null 时不写；
// 现实时间不再占正文位置，只留在悬停提示里。
function TimeBadge({ entry, mark, className = "narrative-time-badge" }) {
  if (!mark) return null;
  const turnLabel = formatEntryTurnLabel(entry);
  const fullTitle = entry?.realTs != null
    ? `${turnLabel}${turnLabel ? " · " : ""}现实 ${formatRealDateTime(entry.realTs, { withDate: true })}`
    : turnLabel;
  return (
    <span className={mark.full ? className : `${className} narrative-time-badge--compact`} title={fullTitle}>
      <span>{mark.text}</span>
    </span>
  );
}

function renderLedgerText(text) {
  const parts = String(text || "").split(/([−-]\d+|\+\d+)/g);
  return parts.map((part, idx) => {
    if (/^[−-]\d+$/.test(part)) return <span key={idx} className="narrative-ledger-dn">{part}</span>;
    if (/^\+\d+$/.test(part)) return <span key={idx} className="narrative-ledger-up">{part}</span>;
    return part;
  });
}

function LedgerRow({ entries }) {
  // 记忆上账（谁记了什么）写的是一整句具体内容：单独成行排在数值之后，不和数字挤在一行
  const numbers = entries.filter((entry) => !entry?.memory);
  const memories = entries.filter((entry) => entry?.memory);
  const items = numbers.map((entry, i) => (
    <span key={i} className="narrative-ledger-item">
      {renderLedgerText(ledgerText(entry))}
      {/* 连着打坐：次数叠在行尾，以次数为 key 重挂，每叠一回弹一下 */}
      {repeatStack(entry) > 0 && (
        <span key={repeatStack(entry)} className="narrative-ledger-stack" data-testid="repeat-stack">+{repeatStack(entry)}</span>
      )}
    </span>
  ));
  return (
    <div className="narrative-ledger">
      <span className="narrative-ledger-tag log-tag">账</span>
      <span className="narrative-ledger-items">
        {items}
        {memories.map((entry, i) => (
          <span key={`m${i}`} className="narrative-ledger-memory" data-memory={entry.memory}>{ledgerText(entry)}</span>
        ))}
      </span>
    </div>
  );
}

const EMPTY_LOG = [];

export default function NarrativeLogFeed({
  hidden, clr, isDayMode, act,
  collapsedGroups, setCollapsedGroups,
  loading, queueCount, pendingTalks, inspecting, logEnd, busyLabel,
  playerAvatar = null,
  isNpcHere = () => true,
  excludeChannel = null,
}) {
  const fullLog = useGameStore(s => s?.log) || EMPTY_LOG;
  // 三栏接管时正文旁另有一条日志（如起灶时的苏唐栏）：那个频道的条目只在旁栏出，主叙事不重复
  // dev 行（规则层的开发诊断，如「⛔ 事实 xxx：传闻钩落空」）不给玩家看，只在调试台与全流程追踪里查
  const log = useMemo(() => fullLog.filter((e) => !e?.dev && (!excludeChannel || e?.channel !== excludeChannel)), [fullLog, excludeChannel]);
  const roundNotes = useGameStore(s => s?.roundNotes);
  const annoteMode = useSessionUi(s => s?.annoteMode || "brief");
  const room = useGameStore(s => s?.room);
  const varTree = useGameStore(s => s?.varTree);
  const narratorAffection = useGameStore(s => s?.narrator?.affection ?? 0);
  const dialoguePortraitMode = useSessionUi(s => s?.dialoguePortraitMode || "gutter");
  const isMobile = useSessionUi(s => s?.isMobile);
  const knownSpeakers = useMemo(() => {
    const set = new Set(NPC_ART);
    for (const npc of room?.npcs || []) if (npc?.name) set.add(npc.name);
    for (const name of Object.keys(varTree?.角色 || {})) if (name) set.add(name);
    return [...set];
  }, [room?.npcs, varTree?.角色]);
  const narratorPortraitSrc = narratorArtUrl(narratorAffection);
  const handleOpenNpc = (speakerName) => {
    if (!speakerName) return;
    if (speakerName === "旁白") {
      setInputCapsule({ kind: "whisper", name: "旁白" });
      return;
    }
    // 只有此刻就在眼前（同一内层房间）的人才开互动菜单；已经走开的人，从日志里点名字、立绘
    // 只能看人物页，不能隔着房间切磋、偷窃、送礼。
    const inRoom = (room?.npcs || []).find(n => n?.name === speakerName);
    if (inRoom && isNpcHere(inRoom)) {
      setActiveNpcMenu(inRoom);
      return;
    }
    if (varTree?.角色?.[speakerName]?.好感度 != null) {
      setCharacterPageTarget(speakerName);
      openOverlay(OVERLAY.CHARACTER_PAGE);
      return;
    }
    // 既不在眼前、也还没有交情可翻人物页：给一句轻提示，免得点了没反应。
    showNotice(`${speakerName}此刻不在眼前，找到其人才能细看`);
  };
  const feedRef = useRef(null);
  // 实体滚动条（Windows 等）占掉右侧几像素，正文就比页签、底栏偏左半条。量出滚动条宽写进 --feed-sb，
  // panels.css 用它从右内边距里扣掉，正文版心与底栏仍同轴；Mac 浮动滚动条量出来是 0，不受影响。
  useLayoutEffect(() => {
    const el = feedRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => el.style.setProperty("--feed-sb", `${Math.max(0, el.offsetWidth - el.clientWidth)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const nearBottomRef = useRef(true);
  const prevLenRef = useRef(0);

  // ── 折叠与展开的连续性（模式 h）──
  // mountedEntries：本次提交里已挂载的条目对象；展开时只把“此刻没挂着”的条目登记为恢复，
  // 被恢复的槽位挂 data-restored，motion.css §11 让它整体后半程淡入、不重播叙事层入场动画。
  const renderedEntries = new Set();
  const mountedEntriesRef = useRef(new Set());
  const pendingFlipRef = useRef([]);
  const [leavingKey, setLeavingKey] = useState(null);
  const leavingCommitRef = useRef(null);

  useLayoutEffect(() => {
    mountedEntriesRef.current = renderedEntries;
    const keys = pendingFlipRef.current;
    if (!keys.length) return;
    pendingFlipRef.current = [];
    const feed = feedRef.current;
    if (!feed) return;
    const byKey = new Map();
    for (const el of feed.querySelectorAll(":scope > [data-gk]")) byKey.set(el.dataset.gk, el);
    for (const key of keys) {
      const el = byKey.get(key);
      const first = consumeCapture(flipKey(key));
      if (el && first) play(el, first, { token: "--cont-move", easing: EASE_INPLACE });
    }
  });

  useEffect(() => {
    if (!leavingKey) return undefined;
    const timer = setTimeout(() => leavingCommitRef.current?.(), COLLAPSE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [leavingKey]);

  // 点击前记下被点组之后、可视区内兄弟（组与独立行）的位置；流式中或加载中一律不做位移。
  const captureSiblings = (clickedKey) => {
    const feed = feedRef.current;
    if (!feed || isStreamingNow(log, loading)) return;
    const els = [...feed.querySelectorAll(":scope > [data-gk]")];
    const view = measure(feed);
    const picked = pickSiblingsAfter(els.map((el) => ({ key: el.dataset.gk, rect: measure(el) })), clickedKey, view);
    const byKey = new Map(els.map((el) => [el.dataset.gk, el]));
    for (const key of picked) capture(flipKey(key), byKey.get(key));
    pendingFlipRef.current = picked;
  };
  const restoreUnmounted = (entries) => markRestored(entries, mountedEntriesRef.current);

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  useEffect(() => {
    const prevLen = prevLenRef.current;
    const nextLen = log.length;
    prevLenRef.current = nextLen;
    if (hidden || nextLen === 0) return;
    const lastEntry = log[nextLen - 1];
    const isStreamingTail = Boolean(lastEntry?.streaming);
    const addedNew = nextLen > prevLen;
    if (!nearBottomRef.current && lastEntry?.t !== LOG_T.CMD) return;
    logEnd.current?.scrollIntoView?.({
      behavior: addedNew && !isStreamingTail ? "smooth" : "auto",
      block: "end",
    });
  }, [log, hidden, logEnd, busyLabel]); // busyLabel：开蛋等后台加载行出现时，玩家在底部附近就把它滚进视口

  const groups = [];
  let current = null;
  for (const entry of log) {
    const isStandaloneSys = entry.t === LOG_T.ROOM || entry.standalone;
    if (isStandaloneSys) {
      if (current) { groups.push(current); current = null; }
      groups.push({ standalone: entry });
    } else if (entry.t === LOG_T.CMD) {
      if (current) groups.push(current);
      current = { cmd: entry, replies: [] };
    } else {
      if (!current) current = { cmd: null, replies: [] };
      current.replies.push(entry);
    }
  }
  if (current) groups.push(current);
  const [renderBudget, setRenderBudget] = useState(RENDER_TEXT_BUDGET);
  const { groups: shownGroups, hiddenCount } = capGroupsByText(foldFailedRuns(groups), renderBudget);

  // 批语栏：同一回合多组只落一次（键对齐见 commitRound 回合前 time）
  const annoteSeenTurns = new Set();
  let lastCommandIndex = -1;
  for (let i = log.length - 1; i >= 0; i -= 1) {
    if (log[i].t === LOG_T.CMD) { lastCommandIndex = i; break; }
  }
  const lastCommand = lastCommandIndex >= 0 ? log[lastCommandIndex] : null;
  const currentReplies = lastCommandIndex >= 0 ? log.slice(lastCommandIndex + 1) : [];
  const hasNarrative = currentReplies.some(entry =>
    (entry.t === LOG_T.DESC || entry.t === LOG_T.NARRATOR) &&
    (!entry.streaming || !isNarrativePlaceholder(entry)));
  const hasPlaceholder = currentReplies.some(isNarrativePlaceholder);
  const showSkeleton = (loading || pendingTalks > 0 || inspecting || busyLabel) && !hasNarrative && !hasPlaceholder;

  // 天机落账卡：EffectReceiptCard 派发结构化 action（id/factId/op/kind 齐全），
  // 原样透传给 act——useTurn 在 intent 识别前的系统边界按 id 寻址确定性执行，
  // 行动识别关闭也同样生效。viewPact 已于 WO-22B-P4b 接结构化面板——
  // 「阅契」开江湖契约面板纯读账本，不再发自由文本回合。
  const handleEntryAction = (a) => {
    if (a && typeof a === "object" && a.type === "effectReceipt") {
      if (a.op === "viewPact") {
        openOverlay(OVERLAY.PACTS);
        return;
      }
      act(a);
      return;
    }
    act(a);
  };

  const markClock = createClockMarker();
  const markArrival = createArrivalMarker(districtOfRoomLine);
  let lastRoomEntry = null;
  for (let i = log.length - 1; i >= 0; i -= 1) {
    if (log[i]?.t === LOG_T.ROOM && String(log[i].text || "").trim()) { lastRoomEntry = log[i]; break; }
  }
  const showMapLine = createMapNoteFilter();
  const openJournal = () => setCenterView("journal");
  const openSettings = () => openOverlay(OVERLAY.SETTINGS);
  const colorFor = (entry) => (isRuleHint(entry) ? "var(--text-dim)" : (clr[entry.t] || clr.desc));

  return (
    <div ref={feedRef} onScroll={handleScroll} data-testid="narrative-log" className="narrative-log-feed" style={{ display: hidden ? "none" : "block", flex: 1, padding: "20px 32px", overflowY: "auto", overflowX: "hidden", fontFamily: "var(--font-center)", fontSize: "var(--fs-center-body)", lineHeight: "var(--lh-narrative)", letterSpacing: "0.3px" }}>
      {hiddenCount > 0 && (
        <div className="narrative-folded" data-testid="narrative-earlier">
          <button type="button" className="log-inline-link" onClick={() => { restoreUnmounted(log); setRenderBudget((b) => b + RENDER_TEXT_BUDGET); }}>
            展开更早的记录（还有 {hiddenCount} 段）
          </button>
        </div>
      )}
      {shownGroups.map((g, gi) => {
        if (g.standalone) {
          const entry = g.standalone;
          renderedEntries.add(entry);
          const isRoom = entry.t === LOG_T.ROOM;
          const isLetter = isLetterEntry(entry);
          const hasText = Boolean(entry.text?.trim());
          const quietOutside = entry.t === LOG_T.SYS || entry.t === LOG_T.ITEM;
          const entryColor = isRoom
            ? "var(--center-outside-room)"
            : quietOutside
              ? "var(--center-outside-text)"
              : colorFor(entry);
          const standaloneMark = (isRoom || !isLetter) && hasText ? markClock(entry) : null;
          // 进场横幅：换外层据点时，在地名行处放据点头图；地名就是据点名时由横幅压字代替那一行。
          const arrival = isRoom && hasText ? markArrival(entry) : null;
          const arrivalSrc = arrival ? placeArtUrl(arrival) : null;
          const lineIsDistrict = arrivalSrc && entry.text.trim() === arrival;
          const standaloneCls = isRoom
            ? "narrative-standalone narrative-standalone--room"
            : isLetter
              ? "narrative-standalone narrative-standalone--letter"
              : "narrative-standalone";
          return (
            <div
              key={getEntryRenderKey(entry, `standalone-${gi}`)}
              className={standaloneCls}
              data-gk={getEntryRenderKey(entry, `standalone-${gi}`)}
              data-restored={isRestored(entry) ? "true" : undefined}
            >
              {arrivalSrc && (
                <div className="narrative-arrival">
                  <ArtImage src={arrivalSrc} alt={arrival} caption={arrival} animate={entry === lastRoomEntry} />
                </div>
              )}
              {!lineIsDistrict && <div className="narrative-standalone-main">
                <LogEntry
                  entry={entry}
                  color={entryColor}
                  onAction={handleEntryAction}
                  isDayMode={isDayMode}
                  onOpenLetters={(name) => openLetters(typeof name === "string" ? name : null)}
                  onOpenJournal={openJournal}
                  onOpenSettings={openSettings}
                  dialoguePortraitMode={dialoguePortraitMode}
                  knownSpeakers={knownSpeakers}
                  onOpenNpc={handleOpenNpc}
                  narratorPortraitSrc={narratorPortraitSrc}
                  playerAvatar={playerAvatar}
                />
              </div>}
              {isRoom && standaloneMark && (
                <div className="narrative-room-time">
                  <TimeBadge entry={entry} mark={standaloneMark} />
                </div>
              )}
              {!isRoom && !isLetter && <TimeBadge entry={entry} mark={standaloneMark} />}
            </div>
          );
        }

        const cmdIdx = g.cmd ? log.indexOf(g.cmd) : -1;
        // 进房描写去重要按渲染顺序逐组过滤，折叠的组也要过，否则展开状态会改变去重结果。
        const visibleReplies = g.replies.filter(showMapLine);
        const replyCount = visibleReplies.length;
        const canCollapse = g.cmd && replyCount > 0;
        const collapsed = canCollapse && collapsedGroups.has(cmdIdx);
        const turnEntry = g.cmd || g.replies.find(entry => typeof entry?.turn === "number" || entry?.realTs != null);
        const groupKey = g.cmd ? getEntryRenderKey(g.cmd, `cmd-${gi}`)
          : (g.replies[0] ? `orphan-${getStableUid(g.replies[0])}` : `group-${gi}`);
        const isActiveGroup = Boolean(g.cmd && g.cmd === lastCommand);
        const headerDivided = !collapsed && shouldDivideGroupHeader(g, isActiveGroup, showSkeleton);
        const commitToggle = () => {
          leavingCommitRef.current = null;
          setLeavingKey(null);
          setCollapsedGroups(prev => {
            const next = new Set(prev);
            if (next.has(cmdIdx)) next.delete(cmdIdx); else next.add(cmdIdx);
            return next;
          });
        };
        const isLeaving = leavingKey === groupKey;
        // 展开：先登记恢复条目、记下兄弟位置，再提交。
        // 折叠：正文先在 30% 时长内淡出（data-leaving），animationend 后再提交；离场中再点即撤销。
        // 流式中或加载中：直接提交，不做离场与位移（恢复登记照做）。
        const toggleCollapse = canCollapse ? () => {
          if (isLeaving) {
            leavingCommitRef.current = null;
            setLeavingKey(null);
            return;
          }
          if (collapsed) {
            restoreUnmounted(visibleReplies);
            captureSiblings(groupKey);
            commitToggle();
            return;
          }
          if (isStreamingNow(log, loading)) {
            commitToggle();
            return;
          }
          captureSiblings(groupKey);
          leavingCommitRef.current = () => { captureSiblings(groupKey); commitToggle(); };
          setLeavingKey(groupKey);
        } : undefined;
        const onBodyAnimationEnd = (event) => {
          if (!isLeaving || event.target !== event.currentTarget || !LEAVE_ANIMATIONS.has(event.animationName)) return;
          leavingCommitRef.current?.();
        };

        let trackedTurn = typeof turnEntry?.turn === "number" ? turnEntry.turn : null;
        const groupTurn = typeof turnEntry?.turn === "number" ? turnEntry.turn : null;
        const annoteNote = annoteMode !== "off" && annoteMode !== "journal" && !annoteSeenTurns.has(groupTurn) && groupTurn != null ? roundNotes?.[groupTurn] : null;
        if (annoteNote) annoteSeenTurns.add(groupTurn);
        const annoteN = annoteCount(annoteNote, annoteMode);
        const annoteKey = `annote:${cmdIdx}`;
        const annoteOpen = collapsedGroups.has(annoteKey);
        const toggleAnnote = () => setCollapsedGroups(prev => {
          const next = new Set(prev);
          if (next.has(annoteKey)) next.delete(annoteKey); else next.add(annoteKey);
          return next;
        });
        const headerMark = turnEntry && (g.cmd || g.replies.length > 0) ? markClock(turnEntry) : null;
        // 账目行（数值、得物、声誉、武学进度、谁记下了什么）默认落在主栏；批语钮点到「卷」才收回卷宗，
        // 主栏只留叙事、事件与一行风闻摘要
        const ledgerInFeed = annoteMode !== "journal";
        const units = groupReplies(visibleReplies, { memoryInline: ledgerInFeed })
          .filter((unit) => ledgerInFeed || unit.kind !== "ledger");
        const lookName = lookTargetOf(g.cmd, knownSpeakers);
        const lookPortrait = lookName && dialoguePortraitMode !== "off";
        const foldKey = `unfold:${cmdIdx}`;
        const foldOpen = collapsedGroups.has(foldKey);
        const toggleFold = () => setCollapsedGroups(prev => {
          const next = new Set(prev);
          if (next.has(foldKey)) next.delete(foldKey); else next.add(foldKey);
          return next;
        });
        const foldedList = (g.foldedCmds || []).map((c, ci) => (
          <div key={ci} className="narrative-folded-cmd">你　{String(c.text || "").replace(/^>\s*/, "")}</div>
        ));

        return (
          <div key={groupKey} className="narrative-group" data-gk={groupKey}>
            {foldedList.length > 0 && (
              <div className="narrative-folded">
                <button type="button" className="log-inline-link" onClick={toggleFold}>
                  {foldOpen ? "收起" : `另有 ${foldedList.length} 句行动未计入`}
                </button>
                {foldOpen && <div className="narrative-folded-list">{foldedList}</div>}
              </div>
            )}
            {g.cmd && (
              <div
                className={collapsed
                  ? "narrative-group-header"
                  : headerDivided
                    ? "narrative-group-header narrative-group-header--open narrative-group-header--divided"
                    : "narrative-group-header narrative-group-header--open"}
                style={{ cursor: canCollapse ? "pointer" : "default" }}
                onClick={toggleCollapse}
              >
                <span className="narrative-group-arrow">
                  {canCollapse ? (collapsed ? "▶" : "▼") : ""}
                </span>
                <div className="narrative-group-cmd">
                  <LogEntry entry={g.cmd} color={clr[g.cmd.t] || clr.desc} onAction={handleEntryAction} isDayMode={isDayMode} />
                </div>
                <TimeBadge entry={turnEntry} mark={headerMark} />
                {collapsed && (
                  <span className="narrative-group-count">+{replyCount}条</span>
                )}
              </div>
            )}
            {!g.cmd && turnEntry && g.replies.length > 0 && headerMark && (
              <div className={shouldDivideGroupHeader(g, isActiveGroup, showSkeleton) ? "narrative-orphan-time narrative-orphan-time--divided" : "narrative-orphan-time"}>
                <TimeBadge entry={turnEntry} mark={headerMark} />
              </div>
            )}
            {!collapsed && (visibleReplies.length > 0 || (isActiveGroup && showSkeleton)) && (
              <div className={g.cmd ? "narrative-group-body narrative-group-body--indented" : "narrative-group-body"}
                data-leaving={isLeaving ? "true" : undefined} onAnimationEnd={onBodyAnimationEnd}>
                {(() => {
                  // 立绘只包住细看那一回合：同组后面换了回合（切磋、搭话接在后头）的行回到版心左边界。
                  let lookRowCount = units.length;
                  const rows = units.map((unit, ri) => {
                  const multi = unit.kind === "ledger" || unit.kind === "settle" || unit.kind === "swap" || unit.kind === "rumor";
                  const entry = multi ? unit.entries[0] : unit.entry;
                  const entryTurn = typeof entry?.turn === "number" ? entry.turn : null;
                  const turnChanged = entryTurn !== null && trackedTurn !== null && entryTurn !== trackedTurn;
                  const isLetterRow = unit.kind === "entry" && isLetterEntry(entry);
                  const dividerMark = turnChanged ? markClock(entry) : null;
                  const showDivider = Boolean(dividerMark) || (isLetterRow && ri > 0 && entry?.realTs != null);
                  if (entryTurn !== null) trackedTurn = entryTurn;
                  if ((turnChanged || showDivider) && ri < lookRowCount) lookRowCount = ri;
                  const unitEntries = multi ? unit.entries : [entry];
                  for (const e of unitEntries) if (e && typeof e === "object") renderedEntries.add(e);
                  return (
                    <div key={getEntryRenderKey(entry, `reply-${groupKey}`)} className="narrative-reply-slot"
                      data-restored={isRestored(entry) ? "true" : undefined}>
                      {showDivider && (
                        <div className="narrative-time-divider">
                          <span className="narrative-time-divider-line" />
                          <TimeBadge entry={entry} mark={dividerMark} />
                        </div>
                      )}
                      {unit.kind === "rumor"
                        ? (
                          <div className="log-entry log-rumor-line">
                            {/* 中栏制式：〔风闻〕改成小标签，括号不进正文 */}
                            <span className="log-tag">风闻</span>
                            <span className="log-rumor-text">{rumorLine(unit.entries).replace(/^〔风闻〕/, "")}</span>
                            <button type="button" className="log-inline-link" onClick={openJournal}>详见卷宗</button>
                          </div>
                        )
                        : unit.kind === "ledger"
                        ? <LedgerRow entries={unit.entries} />
                        : unit.kind === "swap"
                          ? (
                            <SwapText
                              className="swap-text--battle"
                              faces={unit.entries}
                              labels={["正文", "招式账"]}
                              renderFace={(e, face) => (face === 0
                                ? <LogEntry entry={e} color={colorFor(e)} onAction={handleEntryAction} isDayMode={isDayMode} knownSpeakers={knownSpeakers} dialoguePortraitMode={dialoguePortraitMode} />
                                : <div className="log-entry log-ledger-swap-text">{String(e.text || "").replace(/^[\s\u3000]+/, "")}</div>)}
                            />
                          )
                        : unit.kind === "settle"
                          ? <DuelSettleCard entries={unit.entries} />
                        : (
                          <LogEntry
                            entry={entry}
                            color={colorFor(entry)}
                            onAction={handleEntryAction}
                            isDayMode={isDayMode}
                            onOpenLetters={(name) => openLetters(typeof name === "string" ? name : null)}
                            onOpenJournal={openJournal}
                            onOpenSettings={openSettings}
                            dialoguePortraitMode={dialoguePortraitMode}
                            knownSpeakers={knownSpeakers}
                            onOpenNpc={handleOpenNpc}
                            narratorPortraitSrc={narratorPortraitSrc}
                            playerAvatar={playerAvatar}
                            lookName={lookName && ri === 0 && !entry.fillProse ? lookName : null}
                          />
                        )}
                    </div>
                  );
                });
                  if (!lookPortrait || lookRowCount === 0) return rows;
                  return (
                    <>
                      <div className="narrative-look">
                        <NpcAvatar name={lookName} size="xl" onClick={() => handleOpenNpc(lookName)} title={`互动 · ${lookName}`} />
                        <div className="narrative-look-body">{rows.slice(0, lookRowCount)}</div>
                      </div>
                      {rows.slice(lookRowCount)}
                    </>
                  );
                })()}
                {isActiveGroup && showSkeleton && <NarrativeSkeleton key={`skel-${groupKey}`} />}
              </div>
            )}
            {annoteNote && annoteN > 0 && (
              <div className="annote-rail">
                {isMobile ? (
                  <>
                    <span className="annote-mobile-bar">
                      <button type="button" className="annote-toggle log-inline-link" onClick={toggleAnnote}>
                        {annoteOpen ? "收起批语" : `批 · ${annoteN}`}
                      </button>
                      <span className="annote-mobile-modes" role="group" aria-label="批语栏档位">
                        {[["off", "合"], ["brief", "略"], ["detail", "详"]].map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            className="annote-mode-tab"
                            data-on={annoteMode === key}
                            aria-pressed={annoteMode === key}
                            onClick={() => setAnnoteMode(key)}
                          >{label}</button>
                        ))}
                      </span>
                    </span>
                    {annoteOpen && <AnnoteBlock note={annoteNote} mode={annoteMode} />}
                  </>
                ) : (
                  <AnnoteBlock note={annoteNote} mode={annoteMode} />
                )}
              </div>
            )}
          </div>
        );
      })}
      {!lastCommand && showSkeleton && <NarrativeSkeleton key="skel-root" />}
      {loading && (
        <div className="narrative-live-status">
          <span className="narrative-live-caret">▌</span>
          <span>引擎运转中</span>
          <span className="narrative-live-dots">
            <span /><span /><span />
          </span>
          {queueCount > 0 && <span className="narrative-live-queue">排队中 {queueCount}</span>}
        </div>
      )}
      {pendingTalks > 0 && <div className="narrative-live-talk">  {pendingTalks} 条对话处理中...</div>}
      {(inspecting || busyLabel) && (
        <div className="narrative-live-status" data-part="main-busy">
          <span className="narrative-live-caret">▌</span>
          <span>{inspecting ? `端详「${inspecting}」中` : busyLabel}</span>
          <span className="narrative-live-dots">
            <span /><span /><span />
          </span>
        </div>
      )}
      <div ref={logEnd} />
    </div>
  );
}
