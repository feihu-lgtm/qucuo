import "./centerViewBar.css";
// 中栏（江湖）——三栏布局的正中一栏，游戏的主视野。
import IntentConfirmBar from "../components/IntentConfirmBar.jsx";
import RoadEventBar from "../components/RoadEventBar.jsx";
import { factionShopCoef } from "../../domain/rules/economy/factionRep.js";
import { questPropNeededByProgress } from "../../domain/rules/quests/legworkGate.js";
import { DevControls, TurnControls } from "./TopBar.jsx";
import { Icon } from "../primitives/index.js";
import { THEME_VARS, chromeBtn } from "../../utils/theme.js";
import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { OVERLAY, closeOverlay, openOverlay, useOverlay } from "../../store/uiStore.js";
import { gameActions, useGameStore } from "../../store/gameStore.js";
import {
  useSessionUi, setInteractMode, setActiveBuilding, setTradingShop,
  setBuildingPanelMinimized, setCollapsedGroups, setCenterView, setDialoguePortraitMode, setAnnoteMode,
} from "../../store/sessionUiStore.js";
import { BUILDING_TYPE } from "../../domain/data/buildings/qucuoBuildings.js";
import { NOTE_SOURCE } from "../../domain/rules/memory/note.js";
import { applyTradeToNpcState, buyFromNpcCarry, quoteSell, sellToNpcCarry, resolveBuyInId } from "../../domain/rules/npc/npcTradeFlow.js";
import { unlockPeddlerSecret, peddlerUnlockFailText } from "../../domain/rules/npc/dailyShop.js";
import { narrateBeat } from "../../app/hooks/narrativeBeat.js";
import { findTradeTarget, tradeWithNpc, updateCompanionCarriedItems } from "../../features/npc/exchange.js";
import { buyStockFromShop, refreshTradingShop } from "../../features/npc/verbalBuy.js";
import { loadCopy } from "../../copy/loadCopy.js";
import { gameStore } from "../../store/gameStore.js";
import { getBuildingInstanceKey } from "./buildingInstanceKey.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import NarrativeLogFeed from "./center/NarrativeLogFeed.jsx";
import { TakeoverCenterBar, TakeoverCenterOverlay, TakeoverMobileBar, useTakeoverMode } from "./takeover/TakeoverColumns.jsx";
import { KitchenAffairsScreen } from "../screens/kitchenAffairs/KitchenAffairsScreen.jsx";
import { useKitchenLineHandlers } from "../../app/hooks/kitchen/useKitchenLineHandlers.js";
import { CampStoveBar } from "./kitchen/CampStoveBar.jsx";
import { StableScreen } from "../screens/stable/StableScreen.jsx";
import { WorldHubDrawer } from "../screens/worldHub/WorldHubDrawer.jsx";
import { CeremonyHostGate, OrganizerHostGate, VenueHostGate } from "../screens/ceremony/CeremonyEntry.jsx";
import { RomanticCgHost } from "../screens/cg/RomanticCgHost.jsx";
import JuanzongView from "./center/JuanzongView.jsx";
import LettersView from "./center/LettersView.jsx";
import MemoryBookView from "./center/MemoryBookView.jsx";
import CenterFooterBar from "./center/CenterFooterBar.jsx";

const TradingScreen = lazy(() => import("../screens/TradingScreen.jsx"));
const DebugPanel = lazy(() => import("./DebugPanel.jsx"));
const BasementScreen = lazy(() => import("../screens/buildings/ServiceScreen.jsx").then(m => ({ default: m.BasementScreen })));
const SeaOfMindScreen = lazy(() => import("./SeaOfMindScreen.jsx"));
const BuildingScreens = lazy(async () => {
  const { renderBuildingScreen } = await import("./buildingScreens.jsx");
  return { default: ({ type, ctx }) => renderBuildingScreen(type, ctx) };
});

function ScreenFallback() {
  return <div style={{ padding: "12px 16px", fontSize: "var(--fs-sm)", color: "var(--text-dim)" }}>载入中…</div>;
}

export default function CenterPanel({ ui, derived, turn, handlers, addLog, jotNote, setVarTree }) {
  const {  S,
    isDayMode, clr,
    logEnd,
  } = ui;
  const collapsedGroups = useSessionUi(s => s.collapsedGroups);
  const centerView = useSessionUi(s => s.centerView);
  const unreadLetters = useGameStore(s => (s.varTree?.世界?.来信箱 || []).filter((l) => !l.read).length);
  const dialoguePortraitMode = useSessionUi(s => s.dialoguePortraitMode);
  const annoteMode = useSessionUi(s => s.annoteMode || "brief");
  const isMobile = useSessionUi(s => s.isMobile);
  const mobileColumn = useSessionUi(s => s.mobileColumn);
  const loading = useSessionUi(s => s.loading);
  const mainBusyLabel = useSessionUi(s => s.mainBusyLabel); // 元朵朵开蛋等后台叙事的主栏加载提示
  const queueCount = useSessionUi(s => s.queueCount);
  const pendingTalks = useSessionUi(s => s.pendingTalks);
  const duelPending = useSessionUi(s => s.duelPending);
  const activeBuilding = useSessionUi(s => s.activeBuilding);
  const tradingShop = useSessionUi(s => s.tradingShop);
  const nsfwOn = useSessionUi(s => s.nsfwOn);
  const buildingPanelMinimized = useSessionUi(s => s.buildingPanelMinimized);
  const gambleNegotiation = useSessionUi(s => s.gambleNegotiation);
  const {
    duelHandlers, buildingHandlers, craftingAI, pigeonHandlers,
    playerActionHandlers, aiInspect,
  } = handlers;
  // 灶事簿食业网页的急报「记为已阅」走既有飞鸽处理器（按写信人记已读）
  // 起灶外壳三处（顶条、下拉面板、手机行动条）拿各线合并后的处理器，与左右栏同一份口径
  const stoveHandlers = useKitchenLineHandlers(buildingHandlers);
  const kitchenAffairsHandlers = useMemo(() => ({ ...buildingHandlers, markLettersRead: pigeonHandlers?.markLettersRead }), [buildingHandlers, pigeonHandlers]);

  const char = useGameStore(s => s.char);
  const paomaFestival = useGameStore(s => s.paomaFestival);
  const pot = useGameStore(s => s.pot);
  const exp = useGameStore(s => s.exp);
  const dao = useGameStore(s => s.dao);
  const varTree = useGameStore(s => s.varTree);
  const narrator = useGameStore(s => s.narrator);
  const room = useGameStore(s => s.room);
  const innerRoomName = useGameStore(s => s.innerRoomName);
  const mapData = useGameStore(s => s.mapData);
  const skills = useGameStore(s => s.skills);
  const time = useGameStore(s => s.time);
  const inv = useGameStore(s => s.inv);
  const flags = useGameStore(s => s.flags);
  const questProgress = useGameStore(s => s.questProgress);
  const deposit = useGameStore(s => s.deposit);
  const depositedAt = useGameStore(s => s.depositedAt);
  const pledgedItems = useGameStore(s => s.pledgedItems);

  const {
    setChar, setPot, setExp, setDao, setNarrator,
    setMapData, setRoom, setInnerRoomName, setSkills, setInv, setNpcState, setCompanionState,
  } = gameActions;

  const runCommand = (id, fn) => turn.dispatchCommand ? turn.dispatchCommand(id, fn) : fn();
  const [craftTab, setCraftTab] = useState("shop");
  const [gambleStoneMinimized, setGambleStoneMinimized] = useState(false);
  useEffect(() => { setCraftTab("shop"); }, [activeBuilding?.id]);
  useEffect(() => { setGambleStoneMinimized(false); }, [activeBuilding?.id]);
  const isJade = activeBuilding?.craft === "jade";
  const tab = (key, label) => (
    <span key={key} className="mobile-touch-target craft-tab" data-on={craftTab === key} onClick={() => setCraftTab(key)}>{label}</span>
  );
  const tabs = (className) => (
    <div className={className} style={{ display: "flex", gap: 6, padding: "2px 16px 8px" }}>
      {tab("shop", "现货")}
      {tab("craft", isJade ? "玉器定制" : "拿料定制")}
    </div>
  );
  const showDebug = useOverlay(OVERLAY.DEBUG);
  const showBasement = useOverlay(OVERLAY.BASEMENT);
  // 地宫共屏：地宫屏只占顶部态势卡，主聊天框（正文流 + 底部输入栏）照常显示——地宫里的事全落进正文。
  const dungeonCohab = activeBuilding?.type === BUILDING_TYPE.DUNGEON && !tradingShop;
  const hideNarrative = Boolean((activeBuilding || tradingShop) && !buildingPanelMinimized && !dungeonCohab);
  const feedHidden = hideNarrative || centerView === "journal" || centerView === "letters" || centerView === "memory";
  const feedAsideMode = useTakeoverMode("FeedAside");
  const FeedAside = !feedHidden && feedAsideMode ? feedAsideMode.FeedAside : null;

  // WO-27D 小贩掀夹层：公共叙事先行通道（narrativeBeat）——过闸→AI 演抽夹板→重裁→成功才扣银置旗。
  const unlockPeddler = (free) => runCommand("peddlerUnlock", async () => {
    const liveNpc = () => {
      const st = gameStore.getState();
      return (st.room?.npcs || []).find((n) => (tradingShop.npcId && n.id === tradingShop.npcId) || n.name === tradingShop.npcName);
    };
    if (!liveNpc()) { addLog([{ t: "sys", text: "  对方已经不在此地了。" }]); return; }
    const section = loadCopy("peddlerUnlock.txt").split(/^@@/m).map((x) => x.trim())
      .find((x) => x.startsWith(nsfwOn ? "inner" : "surface"));
    const paidClause = free ? "凭机敏切口对上行规" : "塞了5两看茶钱";
    const promptText = (section || "").replace(/^\w+\n/, "").replace("{paidClause}", paidClause);
    await narrateBeat({
      addLog,
      captureUndo: turn.captureUndo,
      adjudicate: () => {
        const cur = liveNpc();
        return cur ? unlockPeddlerSecret(gameStore.getState(), cur, { free }) : { changes: {}, logs: [] };
      },
      narrate: () => turn.act("掀开小贩货担夹层", [], {
        forcedEvent: promptText,
        forcedEventNpc: tradingShop.npcName,
        keepUndo: true,
      }),
      failText: peddlerUnlockFailText(free),
      notYetText: "  小贩眼珠一转，笑着把话岔开了——掀夹层这事儿还没到时候。",
    });
    // 落旗成功则货架原地重开：暗格货已注入 carriedItems，交易屏快照换源
    const st = gameStore.getState();
    if ((st.flags || []).includes("peddler_trusted")) {
      const cur = liveNpc();
      if (cur) {
        const reopened = tradeWithNpc(st, cur);
        if (reopened.shop) setTradingShop(reopened.shop);
      }
    }
  });
  const peddlerBar = tradingShop?.isPeddler && !tradingShop?.peddlerSecretOpen ? (
    <div className="peddler-secret-bar">
      <div className="peddler-secret-title">小贩的扁担沉甸甸的，面上却只有糖饼杂货——夹层底下怕是另有乾坤。</div>
      <div className="peddler-secret-actions">
        <span className="peddler-secret-btn" data-off={(char.money || 0) < 5 ? "true" : "false"}
          onClick={() => { if ((char.money || 0) >= 5) unlockPeddler(false); }}>【塞 5 两看茶钱·掀开夹层】</span>
        {((turn.effectiveSpecialNow?.智谋 ?? 5) >= 6 || (turn.effectiveSpecialNow?.魅力 ?? 5) >= 6) && (
          <span className="peddler-secret-btn" onClick={() => unlockPeddler(true)}>【对江湖春点·免钱验看】</span>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div className={`center-panel-col${isMobile && mobileColumn !== "center" ? " mobile-col-hidden" : ""}`} data-mobile={Boolean(isMobile)}>
      <div className="mobile-hide panel-col-head center-header">
        <span className="center-view-head">
          <span className="center-view-title" title="江湖" aria-label="江湖"><Icon name="江湖" size={17} /></span>
          <span className="center-view-switch" role="group" aria-label="江湖栏视图">
            <button type="button" className="center-view-tab" data-on={centerView === "story"} aria-pressed={centerView === "story"} onClick={() => setCenterView("story")}>正文</button>
            <button type="button" className="center-view-tab" data-on={centerView === "journal"} aria-pressed={centerView === "journal"} onClick={() => setCenterView("journal")}>卷宗</button>
            <button type="button" className="center-view-tab" data-on={centerView === "memory"} aria-pressed={centerView === "memory"} onClick={() => setCenterView("memory")} title="谁记了什么：心账、知晓、低语合在一处">记忆</button>
            <button type="button" className="center-view-tab" data-on={centerView === "letters"} aria-pressed={centerView === "letters"} onClick={() => setCenterView("letters")}>
              书信{unreadLetters > 0 ? <span className="center-view-badge">{unreadLetters}</span> : null}
            </button>
          </span>
        </span>
        <span className="center-header-tools">
          {centerView === "story" && !hideNarrative && (
            <span className="center-portrait-switch" role="group" aria-label="中栏头像">
              {[
                ["gutter", "书页像", "对白头像落在书页左侧"],
                ["inline", "行内像", "对白头像缩成行首小像"],
                ["off", "纯文", "不显示头像，只留文字"],
              ].map(([key, label, hint]) => (
                <button
                  key={key}
                  type="button"
                  className="center-portrait-tab"
                  data-on={dialoguePortraitMode === key}
                  aria-pressed={dialoguePortraitMode === key}
                  aria-label={label}
                  title={`${label}：${hint}`}
                  onClick={() => setDialoguePortraitMode(key)}
                >
                  <Icon name={label} size={15} />
                </button>
              ))}
            </span>
          )}
          {centerView === "story" && !hideNarrative && (
            <span className="center-portrait-switch" role="group" aria-label="批语栏档位">
              {[["off", "合"], ["brief", "略"], ["detail", "详"]].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="center-portrait-tab"
                  data-on={annoteMode === key}
                  aria-pressed={annoteMode === key}
                  aria-label={`批语·${label}`}
                  title={`批语栏·${label}${key === "off" ? "：不显示" : key === "brief" ? "：好感/心账/数值/队友/事实/威望/起居" : "：略批全类加听意/定案/授信/体感/活人等"}`}
                  onClick={() => setAnnoteMode(key)}
                >{label}</button>
              ))}
            </span>
          )}
          {centerView === "story" && !hideNarrative && <span className="center-tool-sep" aria-hidden="true" />}
          <TurnControls theme={THEME_VARS} loading={loading} stopRunning={turn.stopRunning} rollbackBlocked={turn.rollbackBlocked} rollbackOneStep={turn.rollbackOneStep} onMeditate={handlers.progressionHandlers?.meditate} />
          <span className="center-tool-sep" aria-hidden="true" />
          <DevControls theme={THEME_VARS} addLog={addLog} />
        </span>
      </div>
      {isMobile && !hideNarrative && (
        <div className="mobile-center-view-bar" role="group" aria-label="江湖栏视图">
          <button type="button" className="center-view-tab" data-on={centerView === "story"} aria-pressed={centerView === "story"} onClick={() => setCenterView("story")}>正文</button>
          <button type="button" className="center-view-tab" data-on={centerView === "journal"} aria-pressed={centerView === "journal"} onClick={() => setCenterView("journal")}>卷宗</button>
          <button type="button" className="center-view-tab" data-on={centerView === "memory"} aria-pressed={centerView === "memory"} onClick={() => setCenterView("memory")}>记忆</button>
          <button type="button" className="center-view-tab" data-on={centerView === "letters"} aria-pressed={centerView === "letters"} onClick={() => setCenterView("letters")}>
            书信{unreadLetters > 0 ? <span className="center-view-badge">{unreadLetters}</span> : null}
          </button>
        </div>
      )}

      {showDebug && (
        <Suspense fallback={<ScreenFallback />}>
          <DebugPanel
            isMobile={isMobile}
            char={char} setChar={setChar} pot={pot} setPot={setPot} exp={exp} setExp={setExp}
            dao={dao} setDao={setDao} varTree={varTree} setVarTree={setVarTree}
            narrator={narrator} setNarrator={setNarrator}
            room={room} innerRoomName={innerRoomName}
            mapData={mapData} setMapData={setMapData} setRoom={setRoom} setInnerRoomName={setInnerRoomName}
            addLog={addLog} setInteractMode={setInteractMode} act={turn.act}
            teleportLookRef={turn.teleportLookRef} setSkills={setSkills} setInv={setInv}
          />
        </Suspense>
      )}

      {derived.seaTraumaActive && (
        <Suspense fallback={null}>
          <SeaOfMindScreen
            narratorVars={derived.narratorVarsNow} invNames={derived.invNames}
            onComfort={playerActionHandlers.handleComfort} onResolve={playerActionHandlers.handleResolveTrauma}
          />
        </Suspense>
      )}

      <IntentConfirmBar />
      <RoadEventBar onChoose={(label) => turn.act(label)} />
      <CampStoveBar onLight={stoveHandlers.handleCampLight} />
      {duelPending && (
        <div className="center-confirm-bar center-confirm-bar--duel">
          <span className="center-confirm-text">{duelPending.lethal
            ? `是否与「${duelPending.name}」生死相搏？既分高下，也决生死——这一战没有点到为止。`
            : `是否与「${duelPending.name}」正式切磋？一旦开打，就要见真章了。`}</span>
          <span className="duel-confirm-btn" onClick={duelHandlers.confirmDuel}>{duelPending.lethal ? "决生死" : "确认切磋"}</span>
          <span className="duel-cancel-btn" onClick={duelHandlers.cancelDuel}>算了</span>
        </div>
      )}

      {(activeBuilding || tradingShop) && buildingPanelMinimized && (
        <div
          onClick={() => setBuildingPanelMinimized(false)}
          style={{ flexShrink: 0, padding: "6px 16px", borderBottom: `1px solid var(--border)`, background: "rgba(255,255,255,0.03)", cursor: "pointer", fontSize: "var(--fs-sm)", color: "var(--info)", display: "flex", alignItems: "center", gap: 6 }}
        >
          <span>▸ {activeBuilding?.name || tradingShop?.shopName}（已最小化，点击展开）</span>
        </div>
      )}

      {(activeBuilding || tradingShop) && (
        <div
          key={getBuildingInstanceKey(activeBuilding, tradingShop)}
          className={`mobile-building-root${gambleStoneMinimized ? " mobile-building-minimized-root" : ""}${buildingPanelMinimized ? " mobile-building-hidden" : ""}`}
          data-cohab={dungeonCohab ? "dungeon" : undefined}
          style={{
            // 地宫共屏：态势卡按内容高度、封顶半屏（样式见 dungeonCohab.css），下方让给正文流
            flex: dungeonCohab ? "0 0 auto" : 1, minHeight: 0, height: dungeonCohab ? "auto" : "100%", overflowY: "auto",
            borderBottom: `1px solid var(--border)`, background: "rgba(255,255,255,0.02)",
            display: buildingPanelMinimized ? "none" : "flex", flexDirection: "column",
            visibility: buildingPanelMinimized ? "hidden" : undefined,
            pointerEvents: buildingPanelMinimized ? "none" : undefined,
          }}
        >
          {/* 最小化入口：跟每个面板自己的"× 关闭"平级，点击收起渲染区但保留 activeBuilding 状态 */}
          <div className="mobile-building-minimize"
            onClick={() => setBuildingPanelMinimized(true)}
            style={{ padding: "4px 16px", fontSize: "var(--fs-xs)", color: "var(--text-dim)", cursor: "pointer", textAlign: "right" }}
          >
            ▾ 最小化
          </div>
          {queueCount > 0 && !gambleStoneMinimized && !activeBuilding?.shopKey && !tradingShop && (
              <div role="status" aria-live="polite"
                style={{ ...chromeBtn(THEME_VARS), alignSelf: "flex-start", flexShrink: 0, margin: "4px 12px", cursor: "default" }}>
                排队中 {queueCount} · 等待落盘后执行
              </div>
          )}
          {isMobile && activeBuilding?.craft && craftTab !== "shop" && tabs("mobile-trading-tabs-building")}
          {(() => {
            if (!activeBuilding) return null;
            if (showBasement && (activeBuilding.type === BUILDING_TYPE.RESTAURANT || activeBuilding.type === BUILDING_TYPE.THEATER)) return null;
            const ctx = {
              building: activeBuilding, char, time, inv, skills, flags, questProgress, paomaFestival,
              dao, mapData, room, innerRoomName, varTree, queueCount, effectiveSpecialNow: turn.effectiveSpecialNow,
              craftTab, tabs, isJade, runCommand, act: turn.act, captureUndo: turn.captureUndo, setDao, setChar, setInv, addLog, jotNote,
              inspectItem: aiInspect.inspectItem, setGambleStoneMinimized, gambleNegotiation,
              deposit, depositedAt, pledgedItems,
              sectMasterAffection: derived.sectMasterAffection,
              closeBuilding: () => setActiveBuilding(null),
              openBasement: () => openOverlay(OVERLAY.BASEMENT),
              ...buildingHandlers,
              // 起灶各线合并后的处理器（灶房面板里老孙学灶帖等用）
              kitchenHandlers: stoveHandlers,
              ...craftingAI,
              handleCollectPigeons: pigeonHandlers.handleCollectPigeons,
              buyPigeon: pigeonHandlers.buyPigeon,
              handlePostSend: pigeonHandlers.handlePostSend,
              handleGoldenEgg: handlers?.screenHandlers?.handleGoldenEgg,
            };
            return (
              <Suspense fallback={<ScreenFallback />}>
                <BuildingScreens type={activeBuilding.type} ctx={ctx} />
              </Suspense>
            );
          })()}
          {showBasement && (
            <Suspense fallback={<ScreenFallback />}>
              <BasementScreen char={char} time={time} inline
                onClose={() => closeOverlay(OVERLAY.BASEMENT)} onOrder={buildingHandlers.handleServiceOrder} />
            </Suspense>
          )}
          {tradingShop && (
            <Suspense fallback={<ScreenFallback />}>
              <TradingScreen inline queueCount={queueCount} shopName={tradingShop.shopName} shopItems={tradingShop.items} priceNotes={tradingShop.priceNotes}
                playerInv={inv} playerMoney={char.money || 0} playerWit={turn.effectiveSpecialNow?.智谋 ?? 5} repCoef={factionShopCoef(varTree, tradingShop.district ?? room?.name)} onInspect={aiInspect.inspectItem}
                onClose={() => setTradingShop(null)}
                onBuy={(item) => runCommand("shopBuy", () => { if (item.displayOnly || item.notForSale) return; if (item.stock) { const res = buyStockFromShop(gameStore.getState(), tradingShop, item); if (!res.ok) { addLog(res.logs); return; } turn.captureUndo(); setChar(c => ({ ...c, money: c.money - res.price })); setInv(prev => [...prev, ...res.items]); setNpcState(() => res.npcState); addLog(res.logs); jotNote({ text: `购得「${item.name}」，花${res.price}两。`, source: NOTE_SOURCE.DUMB }); setTradingShop(refreshTradingShop(gameStore.getState(), tradingShop)); return; } const aff = varTree?.角色?.[tradingShop.npcName]?.好感度 ?? 0; const target = findTradeTarget(gameStore.getState(), tradingShop); const npc = target?.npc || null; const isComp = Boolean(tradingShop.isCompanion || target?.isCompanion); const res = npc ? buyFromNpcCarry(npc, item, { affection: aff, money: char.money || 0, priceMod: tradingShop.priceMod || null, isCompanion: isComp }) : { ok: false, logs: [{ t: "sys", text: "  对方已经不在此地了。" }] }; if (!res.ok) { if (res.logs) addLog(res.logs); return; } turn.captureUndo(); setChar(c => ({ ...c, money: c.money - res.price })); setInv(prev => [...prev, { ...item, id: resolveBuyInId(item, prev), equipped: false }]); if (npc && res.nextCarriedItems) { if (target?.source === "companion" && target.companionKey) { setCompanionState(cs => updateCompanionCarriedItems(cs, target.companionKey, res.nextCarriedItems)); } else { setRoom(r => ({ ...r, npcs: r.npcs.map(n => n === npc || n.id === npc.id ? { ...n, carriedItems: res.nextCarriedItems } : n) })); } setNpcState(s => applyTradeToNpcState(s, npc, res.tradeDelta)); } addLog(res.logs || [{ t: "item", text: `  你花费${res.price}两，购得「${item.name}」。` }]); jotNote({ text: `购得「${item.name}」，花${res.price}两。`, source: NOTE_SOURCE.DUMB }); setTradingShop(refreshTradingShop(gameStore.getState(), tradingShop)); })}
                onSell={(item) => runCommand("shopSell", () => { if (item.equipped) return; const questHeld = questPropNeededByProgress(questProgress, item?.name); if (questHeld) { addLog([{ t: "sys", text: `  「${item.name}」是「${questHeld.title}」还要用的东西，掌柜的摆手不收——先紧着任务用。` }]); return; } const aff = varTree?.角色?.[tradingShop.npcName]?.好感度 ?? 0; const target = findTradeTarget(gameStore.getState(), tradingShop); const npc = target?.npc || null; const isComp = Boolean(tradingShop.isCompanion || target?.isCompanion); const res = npc ? sellToNpcCarry(npc, item, { affection: aff, isCompanion: isComp, priceMod: tradingShop.priceMod || null }) : { ok: false, logs: [{ t: "sys", text: "  对方已经不在此地了。" }] }; if (!res.ok) { if (res.logs) addLog(res.logs); return; } turn.captureUndo(); setInv(prev => prev.filter(i => (typeof i === "object" ? i.id : i) !== item.id)); setChar(c => ({ ...c, money: (c.money || 0) + res.price })); if (npc && res.nextCarriedItems) { if (target?.source === "companion" && target.companionKey) { setCompanionState(cs => updateCompanionCarriedItems(cs, target.companionKey, res.nextCarriedItems)); } else { setRoom(r => ({ ...r, npcs: r.npcs.map(n => n === npc || n.id === npc.id ? { ...n, carriedItems: res.nextCarriedItems } : n) })); } setNpcState(s => applyTradeToNpcState(s, npc, res.tradeDelta)); } if (res.karmaDelta) setDao(d => ({ ...(d || {}), karma: ((d?.karma || 0) + res.karmaDelta) })); addLog(res.logs || [{ t: "item", text: `  你卖出「${item.name}」，得银两${res.price}两。` }]); jotNote({ text: `卖出「${item.name}」，得银${res.price}两。`, source: NOTE_SOURCE.DUMB }); setTradingShop(refreshTradingShop(gameStore.getState(), tradingShop)); })}
                footer={peddlerBar}
                carrySections={tradingShop.sections}
                sellCoef={tradingShop.sellCoef}
                quoteSellItem={(item) => { const aff = varTree?.角色?.[tradingShop.npcName]?.好感度 ?? 0; const target = findTradeTarget(gameStore.getState(), tradingShop); return quoteSell(target?.npc || { name: tradingShop.npcName }, item, aff, { isCompanion: Boolean(tradingShop.isCompanion || target?.isCompanion), priceMod: tradingShop.priceMod || null }); }}
                promo={tradingShop.promo}
                discountSummary={tradingShop.discountSummary}
              />
            </Suspense>
          )}
        </div>
      )}

      {/* 切片 1·驻灶营业：开灶时江湖栏顶上多一条驻灶条，正文照常流（原生无缝，不弹窗） */}
      {!hideNarrative && <TakeoverCenterBar ctx={{ handlers: stoveHandlers }} />}
      {/* COOK-7/8 灶事簿：溪边酒窖 / 食材袋与定星 / 请厨差事与围炉夜话（开合态在 sessionUiStore） */}
      <KitchenAffairsScreen handlers={kitchenAffairsHandlers} />
      {/* PAOMA-2 马厩面板（开合态在 sessionUiStore，动作走 buildingHandlers.handlePaomaStable） */}
      <StableScreen handlers={buildingHandlers} />
      {/* ARC-5 局势枢纽详情（开合态在 sessionUiStore.worldHubOpenId，动作走 buildingHandlers.handleWorldHub） */}
      <WorldHubDrawer handlers={buildingHandlers} />
      {/* 切片 3·盛事仪程：从江湖栏原位拉起（开合态在 ceremonyNav，动作走 buildingHandlers） */}
      <CeremonyHostGate handlers={buildingHandlers} />
      {/* K7 专属浪漫 CG（开合态在 sessionUiStore.cgOpen，回看不写存档） */}
      <RomanticCgHost />
      {/* C5 跑马会期与厨艺大赛：开着时左右栏交给副本外壳，中栏只留一条会期条 */}
      <VenueHostGate handlers={buildingHandlers} />
      <OrganizerHostGate handlers={buildingHandlers} />
      <JuanzongView hidden={hideNarrative || centerView !== "journal"} />
      <LettersView hidden={hideNarrative || centerView !== "letters"} pigeonHandlers={pigeonHandlers} />
      <MemoryBookView hidden={hideNarrative || centerView !== "memory"} />
      {/* 起灶统一 QZ-1.2：正文区外包一层，三栏接管时可并排第二条日志（苏唐栏）、顶部下拉面板 */}
      <div className="takeover-feed-wrap" data-hidden={feedHidden || undefined}>
      {!feedHidden && <TakeoverCenterOverlay ctx={{ handlers: stoveHandlers }} />}
      <NarrativeLogFeed
        hidden={hideNarrative || centerView === "journal" || centerView === "letters" || centerView === "memory"} clr={clr} isDayMode={isDayMode} act={turn.act}
        excludeChannel={FeedAside ? feedAsideMode.feedChannel : null}
        collapsedGroups={collapsedGroups} setCollapsedGroups={setCollapsedGroups}
        loading={loading} queueCount={queueCount} pendingTalks={pendingTalks}
        inspecting={aiInspect.inspecting} busyLabel={mainBusyLabel} logEnd={logEnd} playerAvatar={ui.playerAvatar}
        isNpcHere={(npc) => isNpcVisibleInInnerRoom(room?.name, innerRoomName, npc)}
      />
      {FeedAside && <FeedAside />}
      </div>
      {isMobile && !hideNarrative && <TakeoverMobileBar ctx={{ handlers: stoveHandlers }} />}

      {/* 书信有自己的写信栏，主输入栏让位，免得两个输入框同屏 */}
      {centerView !== "letters" && <CenterFooterBar ui={ui} turn={turn} handlers={handlers} />}
    </div>
  );
}
