// 全局弹层——所有 position:fixed 浮层的挂载点，集中一处。
// ---------------------------------------------------------------------------
// 从 MudRPG.jsx 抽出。原先这些弹层的"要不要显示"判断散在主渲染的头尾两段
// （一段在三栏之前、一段在三栏之后），组件本身却早已各自独立成文件；这里把
// 那两段判断合并进同一个组件。因为它们全都是 position:fixed + 高 zIndex 的
// 浮层，DOM 里挂在哪一层不影响最终呈现，合并不改变任何视觉行为。
//
// 收录（按 zIndex 大致由低到高）：
//   TraceViewer(70) · PersuasionScreen(60) · Duel/TeamDuelScreen
//   CharacterPage/QuestLogScreen/LoreScreen/PortraitManager/CodexScreen(300)
//   BugReportModal(400) · NpcActionMenu/ItemActionMenu（ModalShell dialog 档，
//   ItemActionMenu 排在后面，同档压在上面）
//   TutorialOverlay(500) · VersionHistoryPanel（ModalShell top 档）
//
// 弹层可见性读 uiStore，游戏数据与业务回调经 props 下传。切磋界面额外包了一层
// ErrorBoundary——战斗引擎报错时不该把整局游戏拖崩，能退回房间重来。
//
// 结构：下面 entries 是一张有序条目表，每行 = {show, render}。新增浮层只需
// 在表尾登记一行；数组顺序即 DOM 顺序（与原条件分支的书写顺序一致）。
// 已迁到 ModalShell 的弹层同档之间靠 DOM 顺序决定上下，所以这张表的顺序不能随意调。
import { unlockedCompanionKeyByName } from "../../domain/rules/companion/companion.js";
import { companionEquipmentOf } from "../../domain/rules/companion/companionEquip.js";
import CompanionGearSection from "./right/CompanionGearSection.jsx";
import StationPickerHost from "./StationPickerHost.jsx";
import { Fragment, lazy, Suspense, useCallback, useMemo } from "react";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { isPresentPerson } from "../../domain/rules/companion/presentPeople.js";
import { getWorldOverview } from "../../domain/rules/livingWorld/projectWorld.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { listCharacters } from "../../domain/rules/prompt/mvu.js";
import { getTimeStr } from "../../utils/mudHelpers.js";
import { getPipelineEntries, getTraceLog } from "../../infra/actionTrace.js";
import { companionInviteBlock, duelLineup, isCompanionUnlockedByName, ownTeamSparBlock } from "../../domain/rules/companion/companion.js";
import { OC_BY_NAME } from "../../domain/rules/npc/npcCarry.js";
import { ocMenuRoutes } from "../../features/npc/ocRecruit.js";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import { openCharacterFromLedger } from "../screens/jianghuLife/jianghuLifeNav.js";
import { tomeCopyOffer } from "../../store/tomeView.js";
import { manualCombatModsOf } from "../../store/culinaryManualView.js";

// WO-25F 江湖局势仪：活世界注册表单例——纯数据装配，零状态写入
const LIVING_WORLD_REGISTRY = buildDefaultRegistry();
import NpcActionMenu from "../components/NpcActionMenu.jsx";
import ItemActionMenu from "../components/ItemActionMenu.jsx";
import { awakenableWeapons } from "../../domain/rules/items/itemAwaken.js";
import { isActiveNemesisNpc, nemesisLethalBlockReason } from "../../domain/rules/nemesis/nemesisEngine.js";
import { OVERLAY, closeOverlay, openOverlay, useOverlay } from "../../store/uiStore.js";
import {
  useSessionUi, setActiveNpcMenu, setActiveItemMenu, setCharacterPageTarget,
} from "../../store/sessionUiStore.js";
import { THEME_VARS } from "../../utils/theme.js";

const TutorialOverlay = lazy(() => import("../screens/TutorialOverlay.jsx"));
const VersionHistoryPanel = lazy(() => import("../screens/VersionHistoryPanel.jsx"));
const CharacterPage = lazy(() => import("../screens/CharacterPage.jsx"));
const JianghuLifeScreen = lazy(() => import("../screens/jianghuLife/JianghuLifeScreen.jsx"));
const QuestLogScreen = lazy(() => import("../screens/QuestLogScreen.jsx"));
const PactPanel = lazy(() => import("../screens/PactPanel.jsx"));
const LoreScreen = lazy(() => import("../screens/LoreScreen.jsx"));
const QijuzhuScreen = lazy(() => import("../screens/QijuzhuScreen.jsx"));
const PortraitManager = lazy(() => import("../screens/PortraitManager.jsx"));
const TraceViewer = lazy(() => import("../screens/TraceViewer.jsx"));
const CodexScreen = lazy(() => import("../screens/CodexScreen.jsx"));
const BugReportModal = lazy(() => import("../screens/BugReportModal.jsx"));
const PersuasionScreen = lazy(() => import("../screens/PersuasionScreen.jsx"));
const DuelScreen = lazy(() => import("../screens/DuelScreen.jsx"));
const TeamDuelScreen = lazy(() => import("../screens/TeamDuelScreen.jsx"));
const CardImportScreen = lazy(() => import("../screens/CardImportScreen.jsx"));

export default function GlobalOverlays({
  char, inv, skills, varTree, room, innerRoomName, time,
  flags, questProgress, effectiveSpecialNow, companionState,
  onImportNpcs, onImportPlayer, onImportWorld,
  claimedMilestones, claimMilestone, giftToCharacter,
  narratorStage,
  portraits, setPortraits,
  buildBugReportTurns, debugSources,
  handleNpcLook, handleNpcTalk, handleNpcGift, handleNpcDuel, handleNpcSteal, handleNpcCopyTome,
  handleNpcLearnSkill, handleNpcTrade, handleInviteCompanion, handleRecruitNemesis,
  handleOcRecruit, handleRecallCompanion, handleGoldenEgg, handleCompanionEquip, handleStationCompanion,
  inspectItem, handleConsumeItem, handleCollectGround, handleToggleEquip, handleInscribeWeapon,
  persuasionProgress, savePersuasionProgress, finishPersuasion,
  resetDuel, duelFinishHandler,
}) {
  // COOK-12：已学厨艺功法的战斗修正挂到切磋界面的玩家角色上（只读视图层，账本未变不重算）
  const manualCombatMods = useMemo(() => manualCombatModsOf(varTree), [varTree]);
  const activePersuasion = useSessionUi(s => s.activePersuasion);
  const duelingNpc = useSessionUi(s => s.duelingNpc);
  const isDayMode = useSessionUi(s => s.isDayMode);
  const apiCfg = useSessionUi(s => s.apiCfg);
  const rawNpcMenu = useSessionUi(s => s.activeNpcMenu);
  // 原 ui.liveNpcMenu：NPC 已离场时退回快照菜单对象
  const activeNpcMenu = rawNpcMenu ? (room.npcs.find(n => n.name === rawNpcMenu.name) || rawNpcMenu) : null;
  // 详情菜单里的装备三槽：只给已入队的队友（房里那份可能换了 id，按名字认回队伍槽位）
  const gearKey = activeNpcMenu?.companion || rawNpcMenu?.companion
    ? (companionState?.[rawNpcMenu?.id]?.unlocked ? rawNpcMenu.id : unlockedCompanionKeyByName(companionState, activeNpcMenu.name))
    : null;
  const activeItemMenu = useSessionUi(s => s.activeItemMenu);
  const stationPickerFor = useSessionUi(s => s.stationPickerFor);
  const characterPageTarget = useSessionUi(s => s.characterPageTarget);
  const showTutorial = useOverlay(OVERLAY.TUTORIAL);
  const showVersionHistory = useOverlay(OVERLAY.VERSION_HISTORY);
  const showCharacterPage = useOverlay(OVERLAY.CHARACTER_PAGE);
  const showJianghuLife = useOverlay(OVERLAY.JIANGHU_LIFE);
  const showCardImport = useOverlay(OVERLAY.CARD_IMPORT);
  const showQuestLog = useOverlay(OVERLAY.QUEST_LOG);
  const showPacts = useOverlay(OVERLAY.PACTS);
  const showLore = useOverlay(OVERLAY.LORE);
  const showQijuzhu = useOverlay(OVERLAY.QIJUZHU);
  const showPortraitManager = useOverlay(OVERLAY.PORTRAIT_MANAGER);
  const showTrace = useOverlay(OVERLAY.TRACE);
  const showCodex = useOverlay(OVERLAY.CODEX);
  const showBugReport = useOverlay(OVERLAY.BUG_REPORT);
  const closeTutorial = useCallback(() => {
    closeOverlay(OVERLAY.TUTORIAL);
    try { localStorage.setItem("qucuo_tutorial_seen", "1"); } catch { /* ignore */ }
  }, []);

  // 有序浮层条目表：{show, render}，顺序即原条件分支的书写顺序。
  const entries = [
    { show: showTutorial, render: () => <TutorialOverlay onClose={closeTutorial} /> },
    { show: showVersionHistory, render: () => (
      <VersionHistoryPanel onClose={() => closeOverlay(OVERLAY.VERSION_HISTORY)} accentDim={"var(--accent-dim)"} />
    )},
    { show: showCardImport, render: () => (
      <Suspense fallback={null}>
      <CardImportScreen
        onClose={() => closeOverlay(OVERLAY.CARD_IMPORT)}
        apiCfg={apiCfg}
        playerName={char.name}
        onImportNpcs={onImportNpcs}
        onImportPlayer={onImportPlayer}
        onImportWorld={onImportWorld}
        currentDistrict={room.name}
      />
      </Suspense>
    )},
    // 江湖一生总账排在人物关系之前：总账里点「备礼登门」会叠开人物关系页（同档靠 DOM 顺序压在上面）。
    { show: showJianghuLife, render: () => (
      <JianghuLifeScreen
        onClose={() => closeOverlay(OVERLAY.JIANGHU_LIFE)}
        onRepay={openCharacterFromLedger}
      />
    )},
    { show: showCharacterPage, render: () => (
      <CharacterPage
        varTree={varTree}
        claimedMilestones={claimedMilestones}
        onClaimMilestone={claimMilestone}
        onGift={giftToCharacter}
        inv={inv}
        isPresent={(name) => isPresentPerson({ room, innerRoomName, companionState }, name)}
        initialSelected={characterPageTarget}
        onClose={() => { closeOverlay(OVERLAY.CHARACTER_PAGE); setCharacterPageTarget(null); }}
      />
    )},
    { show: showQuestLog, render: () => (
      <QuestLogScreen
        questProgress={questProgress} flags={flags}
        onClose={() => closeOverlay(OVERLAY.QUEST_LOG)}
      />
    )},
    { show: showPacts, render: () => (
      <PactPanel
        onClose={() => closeOverlay(OVERLAY.PACTS)}
        onRecruitNemesis={handleRecruitNemesis}
      />
    )},
    { show: showLore, render: () => (
      <LoreScreen
        varTree={varTree}
        time={time}
        turnToStr={getTimeStr}
        worldOverview={getWorldOverview({ varTree, time, room }, LIVING_WORLD_REGISTRY)}
        onClose={() => closeOverlay(OVERLAY.LORE)}
      />
    )},
    { show: showQijuzhu, render: () => (
      <QijuzhuScreen
        varTree={varTree}
        time={time}
        narratorStage={narratorStage}
        onClose={() => closeOverlay(OVERLAY.QIJUZHU)}
      />
    )},
    { show: showPortraitManager, render: () => (
      <PortraitManager
        portraits={portraits}
        onChange={setPortraits}
        knownNames={["旁白", "你", ...listCharacters(varTree).map(c => c.name), ...room.npcs.map(n => n.name)]}
        onClose={() => closeOverlay(OVERLAY.PORTRAIT_MANAGER)}
      />
    )},
    { show: showTrace, render: () => (
      <TraceViewer theme={THEME_VARS} onClose={() => closeOverlay(OVERLAY.TRACE)} onReport={() => openOverlay(OVERLAY.BUG_REPORT)} />
    )},
    { show: showCodex, render: () => (
      <CodexScreen inv={inv} skills={skills} varTree={varTree} onClose={() => closeOverlay(OVERLAY.CODEX)} />
    )},
    { show: showBugReport, render: () => (
      <BugReportModal
        isDayMode={isDayMode}
        turns={buildBugReportTurns()}
        pipelineData={getPipelineEntries()}
        actionTrees={getTraceLog()}
        debugSources={{ ...debugSources, apiConfig: apiCfg }}
        getGameState={() => ({
          room: room.name, inner: innerRoomName, time,
          hp: char.hp, money: char.money,
          flags, questProgress,
          invNames: inv.map(i => typeof i === "string" ? i : i.name),
          skillNames: skills.map(s => s.name),
        })}
        onClose={() => closeOverlay(OVERLAY.BUG_REPORT)}
      />
    )},
    { show: activeNpcMenu, render: () => (
      <NpcActionMenu
        key={activeNpcMenu.name}
        npc={activeNpcMenu}
        initialZoom={Boolean(rawNpcMenu?.zoom)}
        inv={inv}
        onClose={() => setActiveNpcMenu(null)}
        onLook={handleNpcLook}
        onTalk={handleNpcTalk}
        onGift={handleNpcGift}
        onDuel={handleNpcDuel}
        onSteal={handleNpcSteal}
        onCopyTome={handleNpcCopyTome}
        tomeCopy={tomeCopyOffer({ varTree }, activeNpcMenu)}
        onLearnSkill={handleNpcLearnSkill}
        onTrade={handleNpcTrade}
        onInviteCompanion={handleInviteCompanion}
        onOcRecruit={handleOcRecruit}
        onRecallCompanion={handleRecallCompanion}
        onGoldenEgg={handleGoldenEgg}
        ocRoutes={OC_BY_NAME[activeNpcMenu.name] ? ocMenuRoutes({ flags, varTree, companionState }, OC_BY_NAME[activeNpcMenu.name]) : []}
        companionUnlocked={isCompanionUnlockedByName(companionState, activeNpcMenu.name)}
        inviteBlocked={!!companionInviteBlock(flags, activeNpcMenu.name)}
        nemesisActive={isActiveNemesisNpc(varTree, activeNpcMenu)}
        lethalBlockReason={nemesisLethalBlockReason({ varTree, questProgress }, activeNpcMenu)}
        sparBlockReason={ownTeamSparBlock({ companionState }, activeNpcMenu)}
        extra={gearKey ? (
          <CompanionGearSection companionKey={gearKey} name={activeNpcMenu.name} companionState={companionState}
            equipment={companionEquipmentOf(companionState?.[gearKey]?.data)}
            inv={inv} room={room} dueling={Boolean(duelingNpc)} onEquip={handleCompanionEquip} />
        ) : null}
      />
    )},
    { show: stationPickerFor, render: () => (
      <StationPickerHost companionState={companionState} onStationCompanion={handleStationCompanion} />
    )},
    { show: activeItemMenu, render: () => (
      <ItemActionMenu
        item={activeItemMenu.item}
        initialZoom={Boolean(activeItemMenu.zoom)}
        mode={activeItemMenu.mode}
        canConsume={activeItemMenu.canConsume}
        roomNpcs={(room.npcs || []).filter((npc) => isNpcVisibleInInnerRoom(room.name, innerRoomName, npc))}
        onClose={() => setActiveItemMenu(null)}
        onInspect={(it) => inspectItem("item", typeof it === "object" ? it.name : it, null, typeof it === "object" ? it : null, { worldLook: true })}
        onConsume={handleConsumeItem}
        onGive={(npc, it) => handleNpcGift(npc, it)}
        onSell={(npc) => handleNpcTrade(npc)}
        onCollect={handleCollectGround}
        onEquip={handleToggleEquip}
        awakenReady={typeof activeItemMenu.item === "object" && awakenableWeapons({ inv, varTree }).some((w) => w.id === activeItemMenu.item?.id)}
        onInscribe={handleInscribeWeapon}
      />
    )},
    { show: activePersuasion, render: () => {
      const pkey = `${activePersuasion.questId}|${activePersuasion.flag}`;
      return (
      <PersuasionScreen
        persuade={activePersuasion.persuade}
        apiCfg={apiCfg}
        ownedFlags={flags}
        playerMoney={char.money || 0}
        playerIdentities={[]}
        playerSpecial={effectiveSpecialNow}
        savedProgress={persuasionProgress[pkey] || null}
        onProgress={(prog) => savePersuasionProgress(pkey, prog)}
        onFinish={(result) => finishPersuasion(activePersuasion, result)}
      />
      );
    }},
    { show: duelingNpc, render: () => {
      // 1v1 还是团战统一由 duelLineup 裁决：己方=出战伙伴+同主仆组随从（朵朵+铁伯），
      // 敌方=对手+其随从（打元朵朵时铁伯陪着迎战）；玩家无伙伴时单挑两人也走团战。
      // 对手就是出战伙伴本人时没有己方上场，走 1v1。
      // 借刀·与他同去：说动的旁人作临时随从排在最前，单挑也改走团战
      const tempAllies = duelingNpc.tempAllies || [];
      const baseLineup = duelLineup(companionState, duelingNpc);
      const lineup = tempAllies.length
        ? { ...baseLineup, team: true, enemies: baseLineup.team ? baseLineup.enemies : [duelingNpc], allies: [...tempAllies.map((data) => ({ data })), ...baseLineup.allies] }
        : baseLineup;
      return (
      <ErrorBoundary label="切磋界面" onReset={resetDuel}>
      {lineup.team ? (
        <TeamDuelScreen
          enemies={lineup.enemies}
          companions={lineup.allies.map(a => a.data)}
          playerChar={{ ...char, special: effectiveSpecialNow, manualMods: manualCombatMods }}
          pendingCombatBuff={char.pendingCombatBuff}
          playerInv={inv}
          playerMoveset={char.moveset}
          playerSkills={skills}
          onFinish={duelFinishHandler}
        />
      ) : (
        <DuelScreen
          npc={duelingNpc}
          playerChar={{ ...char, special: effectiveSpecialNow, manualMods: manualCombatMods }}
          pendingCombatBuff={char.pendingCombatBuff}
          playerInv={inv}
          playerMoveset={char.moveset}
          playerSkills={skills}
          onFinish={duelFinishHandler}
        />
      )}
      </ErrorBoundary>
    );}},
  ];

  return (
    <>
      {/* 每个浮层各包一层 Suspense、占位为空：浮层都是 fixed 定位，哪个分块慢只误它自己——
          旧版整表共用一层、占位是一行进正常排版的「载入中」，一个分块卡住就把三栏整体往下挤（12-11 实测）。 */}
      {entries.map((e, i) => e.show && <Suspense key={i} fallback={null}><Fragment>{e.render()}</Fragment></Suspense>)}
    </>
  );
}
