// 切片 3·盛事仪程与 13×13 副本界面（地宫插件内；主干经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost）：
// 原为 ModalShell screen 档；C4 起收编进副本三栏外壳（CenterPanel 仍挂宿主，
// 动作走 buildingHandlers：仪程/随礼/敬酒/吊唁/分家/压轴文武解/掌勺三巡/开灶，处理器内判门落账）。
// 顶部仪程钟与限时房开闭；三入口同图切视角；13×13 细线网格 + 3px 共享双计量细条 + 风俗禁忌签；
// 底部明暗双线压轴区与 A/B/C/D 四路抉择。
import React, { useEffect, useMemo, useRef } from "react";
import { useGameStore } from "../../../../../store/gameStore.js";
import { closeCeremony, openCeremony, setCeremonyEntrance, useSessionUi } from "../../../../../store/sessionUiStore.js";
import { addLog } from "../../../../../app/runtime/gameRuntime.js";
import { closeDungeonShell, openDungeonShell, useDungeonShell } from "../../shell/shellStore.js";
import { fightPending } from "../../shell/CeremonyShell.jsx";
import { ceremonyView, ENTRANCE_LABELS, runningCeremonies } from "./ceremonyView.js";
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

// 门前一步（小狐狸实测反馈：点进去直接被塞进宾客席，既不知道以什么身份来的，也没得选）：
// 走到会场门口先停下，写明主家给没给你请帖，三种身份各能做什么，选了才进门接管两栏；也可以掉头不进。
const INVITE_LINE = Object.freeze({
  none: "主家没给你发请帖，进门算不请自来。",
  wordOnly: "主家只捎信请你随礼，没给你留座。",
  normalSeat: "主家给你留了普通席。",
  upperSeat: "主家给你留了上席。",
  hireCook: "主家请你来掌勺。",
  hireSteward: "主家请你来当总管。",
});
const DOOR_ROLES = Object.freeze([
  { key: "participant", label: "以宾客身份进门", role: "宾客", desc: "随礼、敬酒，跟着主家把仪程一件件办完；压轴有事也能出头。" },
  { key: "artisan", label: "进灶棚帮厨", role: "帮厨", desc: "掌勺三巡：回灶台把菜做好端上席，席面好坏关乎主家脸面。" },
  { key: "organizer", label: "去礼账台帮着张罗", role: "帮办", desc: "替主家记礼账、请摊贩、张罗场面。" },
]);
const SUGGESTED = Object.freeze({ hireCook: "artisan", hireSteward: "organizer" });

function CeremonyDoor({ view }) {
  const tier = view.invitation || "none";
  const suggested = SUGGESTED[tier] || "participant";
  const enter = (r) => {
    setCeremonyEntrance(r.key);
    addLog([{ t: "sys", text: `你以${r.role}身份进了${view.title}（${view.venueRoom || view.district}）。` }]);
  };
  return (
    <div className="cm-centerbar cm-door" data-part="ceremony-door">
      <div className="cm-door-head">
        <span className="cm-door-title">{view.title}</span>
        <span className="cm-centerbar-line">{view.venueRoom || view.district} · 「{view.stageLabel}」余 {view.clock.hoursLeft} 时辰 · {view.host}</span>
      </div>
      <p className="cm-dim">{INVITE_LINE[tier] || INVITE_LINE.none}以什么身份进门？进去以后左右两栏换成会场；要走动，右上「暂离」或直接说去哪儿都行。</p>
      <div className="cm-door-roles">
        {DOOR_ROLES.map((r) => (
          <button type="button" key={r.key} className="cm-btn cm-door-role" data-variant={r.key === suggested ? "primary" : undefined}
            aria-label={`${r.label}（${ENTRANCE_LABELS[r.key]}）`} onClick={() => enter(r)}>
            <span className="cm-door-role-name">{r.label}</span>
            <small className="cm-door-role-desc">{r.desc}</small>
          </button>
        ))}
        <button type="button" className="cm-btn" onClick={() => closeCeremony()}>不进去了</button>
      </div>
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
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const state = useMemo(() => ({ varTree, room, innerRoomName, char, time, inv }), [varTree, room, innerRoomName, char, time, inv]);
  // 只列人此刻就站在门前的场次：别处的盛事不在这里切换进去（不全知，也不远程接管）
  const list = useMemo(() => runningCeremonies(state).filter((c) => c.here), [state]);
  const view = useMemo(() => (openId ? ceremonyView(state, openId) : null), [state, openId]);
  // 处理器每轮可能换新对象：外壳拿到的是一层转手，永远调到这一刻的那一份
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  // 只有还在办的盛事才接管两栏：仪程走完（status 变 ended）就交还，中栏落「已经散了」（Devin Review，PR 998）
  const live = Boolean(openId && view && view.status === "running");
  // 人离了会场那间房（说一句「回家」、走去别处、出了据点）：会场自动收起交还两栏，不让界面停在人不在的地方
  const left = live && !view.here;
  useEffect(() => { if (left) closeCeremony(); }, [left]);
  // 还站在门口没选身份：不接管两栏，只在中栏给门前一步
  const atDoor = live && view.here && !entrance;
  // 打斗没落账之前不许换到别的盛事：换走就交还战备，落账会和写出来的胜负对不上
  const fighting = useDungeonShell((st) => st.fighting);
  useEffect(() => {
    if (!live || left || atDoor) return undefined;
    const relay = new Proxy({}, { get: (_, key) => handlersRef.current?.[key] });
    const owner = openDungeonShell({ mode: "ceremony", ceremonyId: openId, building: { id: openId, name: view.title }, actions: { handlers: relay, onPause: () => closeCeremony() } });
    return () => closeDungeonShell(owner);
  }, [live, left, atDoor, openId]);
  if (!openId || left) return null;
  if (atDoor) return <CeremonyDoor view={view} />;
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
      <span className="cm-centerbar-line">{view.title} · 「{view.stageLabel}」余 {view.clock.hoursLeft} 时辰 · 你以{ENTRANCE_LABELS[entrance] || "宾客"}身份在{view.venueRoom || view.district}</span>
    </div>
  );
}

export { CeremonyBody, CeremonyScreen };
