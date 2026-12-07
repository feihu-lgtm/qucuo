// 切片 3·盛事仪程与 13×13 副本界面（地宫插件内；主干经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost）：
// ModalShell screen 档，从江湖栏原位拉起（CenterPanel 挂宿主，
// 动作走 buildingHandlers：仪程/随礼/敬酒/吊唁/分家/压轴文武解/掌勺三巡/开灶，处理器内判门落账）。
// 顶部仪程钟与限时房开闭；三入口同图切视角；13×13 细线网格 + 3px 共享双计量细条 + 风俗禁忌签；
// 底部明暗双线压轴区与 A/B/C/D 四路抉择。
import React, { useMemo } from "react";
import { ModalShell } from "../../../../../ui/primitives/index.js";
import { useGameStore } from "../../../../../store/gameStore.js";
import { closeCeremony, openCeremony, openOrganizer, setCeremonyEntrance, useSessionUi } from "../../../../../store/sessionUiStore.js";
import { ceremonyView, runningCeremonies } from "./ceremonyView.js";
import {
  ArtisanPanel, CeremonyClock, CeremonyGrid, ClimaxBar, CustomsTags, EntranceTabs, MeterBar, OrganizerPanel, ParticipantPanel, RitePanel,
} from "./CeremonyParts.jsx";
import "./ceremony.css";

function CeremonyBody({ view, entrance, handlers, onEntrance, onKitchen, onLeave, onOrganizer }) {
  const onRite = (riteId) => (view.kind === "wedding" ? handlers.handleWeddingRite?.(view.id, riteId) : handlers.handleVariantRite?.(view.id, riteId));
  return (
    <div className="cm-body">
      <CeremonyClock view={view} />
      <EntranceTabs view={view} entrance={entrance} onEntrance={onEntrance} />
      <div className="cm-main">
        <div className="cm-left">
          <CeremonyGrid view={view} entrance={entrance} />
          {view.meters.map(m => <MeterBar key={m.key} meter={m} />)}
          <CustomsTags view={view} />
        </div>
        <div className="cm-right">
          <RitePanel view={view} onRite={onRite} onBiwu={() => handlers.handleBiwuChallenge?.(view.id)} />
          {entrance === "participant" && <ParticipantPanel view={view} handlers={handlers} />}
          {entrance === "artisan" && <ArtisanPanel view={view} handlers={handlers} onKitchen={onKitchen} />}
          {entrance === "organizer" && <OrganizerPanel view={view} onOrganizer={onOrganizer} />}
        </div>
      </div>
      <ClimaxBar view={view} handlers={handlers} onLeave={onLeave} />
    </div>
  );
}

function CeremonyScreen({ handlers = {} }) {
  const openId = useSessionUi((s) => s.ceremonyOpenId);
  const entrance = useSessionUi((s) => s.ceremonyEntrance);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const state = useMemo(() => ({ varTree, room, char, time, inv }), [varTree, room, char, time, inv]);
  const list = useMemo(() => runningCeremonies(state), [state]);
  const view = useMemo(() => (openId ? ceremonyView(state, openId) : null), [state, openId]);
  if (!openId) return null;
  const close = () => closeCeremony();
  const switcher = list.length > 1 && (
    <div className="cm-switch">
      {list.map(c => (
        <button type="button" key={c.id} className="cm-op" data-on={c.id === openId} onClick={() => openCeremony(c.id, entrance)}>{c.district}{c.kindLabel}</button>
      ))}
    </div>
  );
  return (
    <ModalShell title={view ? view.title : "盛事"} onClose={close} layer="screen" panelClassName="ceremony-panel" headerExtra={switcher}>
      {view
        ? <CeremonyBody view={view} entrance={entrance} handlers={handlers}
            onEntrance={(key) => setCeremonyEntrance(key)}
            onKitchen={() => { handlers.handleKitchenEnter?.(); close(); }}
            onLeave={close}
            onOrganizer={() => { openOrganizer("feast", view.id); close(); }} />
        : <p className="cm-dim">这场盛事已经散了。</p>}
    </ModalShell>
  );
}

export { CeremonyBody, CeremonyScreen };
