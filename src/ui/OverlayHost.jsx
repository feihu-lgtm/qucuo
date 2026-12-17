import { lazy, Suspense } from "react";
import { emptyBodyProfile } from "../domain/rules/character/bodyProfile.js";
import MusicPanel from "./screens/MusicPanel.jsx";
import { getHomestead } from "../domain/rules/map/homestead.js";
import GlobalOverlays from "./panels/GlobalOverlays.jsx";
import { loadSettingsPanel } from "./entry/transition.js";
import { OVERLAY, closeOverlay, openOverlay } from "../store/uiStore.js";
import LoadingEmblem from "./components/LoadingEmblem.jsx";
import {
  useSessionUi, setApiCfg, setSettingsInitialTab, setUiScale, setFont,
} from "../store/sessionUiStore.js";

const SettingsPanel = lazy(loadSettingsPanel);
const BodyProfilePanel = lazy(() => import("./screens/BodyProfilePanel.jsx"));
const HomesteadPanel = lazy(() => import("./screens/buildings/HomesteadPanel.jsx"));
const CharacterCreate = lazy(() => import("./screens/CharacterCreate.jsx"));
const OpeningSequence = lazy(() => import("./screens/OpeningSequence.jsx"));

export default function OverlayHost({ ctx, apiReady, apiStepWalked = false, onCloseInitialSettings, beforeCloseSettings, onReturnToStart }) {
  const apiCfg = useSessionUi(s => s.apiCfg);
  const settingsInitialTab = useSessionUi(s => s.settingsInitialTab);
  const uiScale = useSessionUi(s => s.uiScale);
  const font = useSessionUi(s => s.font);
  const nsfwOn = useSessionUi(s => s.nsfwOn);
  const closeSettings = () => {
    const finish = () => {
      closeOverlay(OVERLAY.SETTINGS);
      // 关闭即清上次停留的子页——下次打开回到设置主页（挂载 effect 复位晚于面板首读，这里兜底）
      ctx.dispatchCommand("settings", () => setSettingsInitialTab(null));
      onCloseInitialSettings?.();
    };
    // 从首页进来的设置：外层先播退场（面板沉下、CG 退回夜色），播完再真正关闭并回首页。
    if (beforeCloseSettings) beforeCloseSettings(finish);
    else finish();
  };
  if (!apiReady) {
    return ctx.showSettings && (
      <Suspense>
        <SettingsPanel
          onOpenCardImport={() => { closeOverlay(OVERLAY.SETTINGS); openOverlay(OVERLAY.CARD_IMPORT); }}
          cfg={apiCfg}
          setCfg={(update) => ctx.dispatchCommand("settings", () => setApiCfg(update))}
          dispatchCommand={ctx.dispatchCommand}
          onClose={closeSettings}
          currentSnapshot={ctx.buildCurrentSnapshot}
          onLoadSnapshot={ctx.applySnapshot}
          varTree={ctx.varTree}
          setVarTree={(update) => ctx.dispatchCommand("settings", () => ctx.setVarTree(update))}
          initialTab={settingsInitialTab}
          onSelectTab={setSettingsInitialTab}
          uiScale={uiScale}
          setUiScale={setUiScale}
          font={font}
          setFont={setFont}
          narrator={ctx.narrator}
          setNarrator={(update) => ctx.dispatchCommand("settings", () => ctx.setNarrator(update))}
        />
      </Suspense>
    );
  }

  if (ctx.showCharCreate) {
    return (
      <Suspense fallback={null}>
        <CharacterCreate onConfirm={ctx.handleCreateCharacter} onExit={onReturnToStart} apiStepDone={apiStepWalked} />
      </Suspense>
    );
  }

  if (ctx.showOpening) {
    return (
      <Suspense fallback={<LoadingEmblem caption="展卷中" label="开场卷首载入中" />}>
        <OpeningSequence onFinish={ctx.handleOpeningFinish} playerName={ctx.char.name} />
      </Suspense>
    );
  }

  return (
    <>
      {ctx.showMusicPanel && <MusicPanel onClose={() => closeOverlay(OVERLAY.MUSIC_PANEL)} />}
      {ctx.showHomestead && ctx.innerRoomName && getHomestead(ctx.innerRoomName) && (
        <Suspense fallback={null}>
        <HomesteadPanel
          roomName={ctx.innerRoomName}
          inv={ctx.inv}
          setInv={ctx.setInv}
          char={ctx.char}
          setChar={ctx.setChar}
          onClose={() => closeOverlay(OVERLAY.HOMESTEAD)}
          addLog={ctx.addLog}
          dispatchCommand={ctx.dispatchCommand}
        />
        </Suspense>
      )}
      <GlobalOverlays {...ctx.globalOverlays} />
      {ctx.showSettings && (
        <Suspense>
          <SettingsPanel
            onOpenCardImport={() => { closeOverlay(OVERLAY.SETTINGS); openOverlay(OVERLAY.CARD_IMPORT); }}
            cfg={apiCfg}
            setCfg={(update) => ctx.dispatchCommand("settings", () => setApiCfg(update))}
            dispatchCommand={ctx.dispatchCommand}
            onClose={closeSettings}
            currentSnapshot={ctx.buildCurrentSnapshot}
            onLoadSnapshot={ctx.applySnapshot}
            varTree={ctx.varTree}
            setVarTree={(update) => ctx.dispatchCommand("settings", () => ctx.setVarTree(update))}
            initialTab={settingsInitialTab}
            onSelectTab={setSettingsInitialTab}
            uiScale={uiScale}
            setUiScale={setUiScale}
            font={font}
            setFont={setFont}
            narrator={ctx.narrator}
            setNarrator={(update) => ctx.dispatchCommand("settings", () => ctx.setNarrator(update))}
            getLiveBlockText={ctx.getLiveBlockText}
          />
        </Suspense>
      )}
      {ctx.showBody && (
        <Suspense fallback={null}>
          <BodyProfilePanel
            profile={ctx.char.bodyProfile || emptyBodyProfile()}
            onChange={ctx.handleBodyProfileChange}
            onClose={() => closeOverlay(OVERLAY.BODY)}
            nsfwOn={nsfwOn}
            onRecommend={ctx.recommendOutfit}
            recommendState={ctx.outfitState}
          />
        </Suspense>
      )}
    </>
  );
}
