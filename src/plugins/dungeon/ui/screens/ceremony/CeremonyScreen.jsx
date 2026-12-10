// 切片 3·盛事仪程与 13×13 副本界面（地宫插件内；主干经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost）：
// 原为 ModalShell screen 档；C4 起收编进副本三栏外壳（CenterPanel 仍挂宿主，
// 动作走 buildingHandlers：仪程/随礼/敬酒/吊唁/分家/压轴文武解/掌勺三巡/开灶，处理器内判门落账）。
// 顶部仪程钟与限时房开闭；三入口同图切视角；13×13 细线网格 + 3px 共享双计量细条 + 风俗禁忌签；
// 底部明暗双线压轴区与 A/B/C/D 四路抉择。
import React, { useEffect, useMemo, useRef } from "react";
import { useGameStore } from "../../../../../store/gameStore.js";
import { closeCeremony, openCeremony, useSessionUi } from "../../../../../store/sessionUiStore.js";
import { closeDungeonShell, openDungeonShell, useDungeonShell } from "../../shell/shellStore.js";
import { fightPending } from "../../shell/CeremonyShell.jsx";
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

// C4：盛事不再弹全屏 ModalShell。打开即把左右栏交给副本外壳（主家宾客与会场图在左，仪程、计量、
// 入口面板与压轴在右），中栏只留一条所在与切场条，正文照常在主叙事流里走。退出即暂离：仪程照走，
// 回到右栏入口再进接着办；掌勺「暂离去灶台」开灶下厨，做好再回来。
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
  // 处理器每轮可能换新对象：外壳拿到的是一层转手，永远调到这一刻的那一份
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  // 只有还在办的盛事才接管两栏：仪程走完（status 变 ended）就交还，中栏落「已经散了」（Devin Review，PR 998）
  const live = Boolean(openId && view && view.status === "running");
  // 打斗没落账之前不许换到别的盛事：换走就交还战备，落账会和写出来的胜负对不上
  const fighting = useDungeonShell((st) => st.fighting);
  useEffect(() => {
    if (!live) return undefined;
    const relay = new Proxy({}, { get: (_, key) => handlersRef.current?.[key] });
    const owner = openDungeonShell({ mode: "ceremony", ceremonyId: openId, building: { id: openId, name: view.title }, actions: { handlers: relay, onPause: () => closeCeremony() } });
    return () => closeDungeonShell(owner);
  }, [live, openId]);
  if (!openId) return null;
  if (!live) {
    return (
      <div className="cm-centerbar" data-part="ceremony-gone">
        <span className="cm-dim">这场盛事已经散了。</span>
        <button type="button" className="cm-btn" onClick={() => closeCeremony()}>回江湖</button>
      </div>
    );
  }
  return (
    <div className="cm-centerbar" data-part="ceremony-bar">
      {list.length > 1 && (
        <div className="cm-switch" role="tablist" aria-label="正在办的盛事">
          {list.map(c => (
            <button type="button" role="tab" key={c.id} className="cm-op" aria-selected={c.id === openId} data-on={c.id === openId}
              disabled={fighting && c.id !== openId}
              onClick={() => { if (!fightPending(`ceremony:${openId}`)) openCeremony(c.id, entrance); }}>{c.district}{c.kindLabel}</button>
          ))}
        </div>
      )}
      <span className="cm-centerbar-line">{view.title} · 「{view.stageLabel}」余 {view.clock.hoursLeft} 时辰 · {view.here ? "人在会场" : `人在别处，${view.district}的仪程照走`}</span>
    </div>
  );
}

export { CeremonyBody, CeremonyScreen };
