// 红白喜事的外壳两栏（C4）：外框与地宫同一套（顶开关、战备、事件段、退出确认），
// 左栏换成主家宾客与 13×13 会场图（三入口切视角），事件段换成仪程钟、场面与礼数两条计量、
// 当前入口的面板与压轴四路。动作一律走盛事界面登记的处理器（app 层 buildingHandlers），这里不另写规则。
import React, { useMemo, useState } from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import { openOrganizer, setCeremonyEntrance, useSessionUi } from "../../../../store/sessionUiStore.js";
import {
  ArtisanPanel, CeremonyClock, CeremonyGrid, ClimaxBar, CustomsTags, EntranceTabs, MeterBar, OrganizerPanel, ParticipantPanel, RitePanel,
} from "../screens/ceremony/CeremonyParts.jsx";
import { ceremonyShellViewOf } from "./ceremonyShellView.js";
import { ExitConfirm, GearSection, PeopleGroups, SwitchRow, gearSummaryOf } from "./ShellParts.jsx";
import { updateDungeonShell, useDungeonShell } from "./shellStore.js";
import "../screens/ceremony/ceremony.css";

function useCeremonyShellView() {
  const id = useDungeonShell((s) => s.ceremonyId);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const companionState = useGameStore((s) => s.companionState);
  // 交手中：切磋屏开着，或盛事里自动结算的那一场从点下到落账之间（说书人落笔时也算），开关与战备都锁住
  const dueling = useSessionUi((s) => Boolean(s.duelingNpc || s.forcedDuelNpc));
  const pending = useDungeonShell((s) => s.fighting);
  const fighting = dueling || pending;
  return useMemo(
    () => (id ? ceremonyShellViewOf({ varTree, room, char, time, inv, companionState }, id, { inCombat: fighting }) : null),
    [id, varTree, room, char, time, inv, companionState, fighting],
  );
}

export function CeremonyLeftColumn() {
  const view = useCeremonyShellView();
  const entrance = useSessionUi((s) => s.ceremonyEntrance);
  if (!view) return null;
  const c = view.ceremony;
  return (
    <section className="dsh-col dsh-left" aria-label="盛事人物与会场">
      <header className="dsh-left-head">
        <h2 className="dsh-cell">{view.meta.name}</h2>
        <span className="dsh-kind">开放会场 · {c.district}</span>
      </header>
      {c.host && <p className="dsh-note">{c.host}</p>}
      <PeopleGroups people={view.people} emptyHere="宾客还没到齐" />
      <div className="dsh-group dsh-venue">
        <EntranceTabs view={c} entrance={entrance} onEntrance={(key) => setCeremonyEntrance(key)} />
        <CeremonyGrid view={c} entrance={entrance} />
        <CustomsTags view={c} />
      </div>
    </section>
  );
}

// 盛事里自动结算的三种打斗：先算胜负、等说书人写完再按最新状态落账。这期间改了行头，
// 落账就会和刚写出来的胜负对不上，所以从点下到落账（或失败）都锁着战备（Devin Review，PR 998）
const AUTO_FIGHTS = new Set(["handleClimaxFight", "handleFeudFight", "handleBiwuChallenge"]);
export function withFightLock(handlers, owner) {
  return new Proxy({}, {
    get: (_, key) => {
      const fn = handlers?.[key];
      if (!AUTO_FIGHTS.has(key) || typeof fn !== "function") return fn;
      return (...args) => {
        updateDungeonShell({ fighting: true }, owner);
        let out;
        try { out = fn(...args); } catch (e) { updateDungeonShell({ fighting: false }, owner); throw e; }
        Promise.resolve(out).finally(() => updateDungeonShell({ fighting: false }, owner));
        return out;
      };
    },
  });
}

function CeremonyEvents({ view, handlers: rawHandlers, entrance, onPause }) {
  const c = view.ceremony;
  const handlers = useMemo(() => withFightLock(rawHandlers, `ceremony:${c.id}`), [rawHandlers, c.id]);
  const onRite = (riteId) => (c.kind === "wedding" ? handlers.handleWeddingRite?.(c.id, riteId) : handlers.handleVariantRite?.(c.id, riteId));
  return (
    <div className="dsh-events dsh-ceremony">
      <CeremonyClock view={c} />
      {c.meters.map(m => <MeterBar key={m.key} meter={m} />)}
      <RitePanel view={c} onRite={onRite} onBiwu={() => handlers.handleBiwuChallenge?.(c.id)} />
      {entrance === "participant" && <ParticipantPanel view={c} handlers={handlers} />}
      {/* 会场里没有灶：掌勺要暂离回本据点灶台，做好再回来（设计稿第七节第 3、5 小节） */}
      {entrance === "artisan" && (
        <ArtisanPanel view={c} handlers={handlers} kitchenLabel="暂离去灶台"
          onKitchen={() => { handlers.handleKitchenEnter?.(); onPause(); }} />
      )}
      {entrance === "organizer" && <OrganizerPanel view={c} onOrganizer={() => { openOrganizer("feast", c.id); }} />}
      <ClimaxBar view={c} handlers={handlers} onLeave={onPause} />
    </div>
  );
}

export function CeremonyRightColumn({ renderGear }) {
  const view = useCeremonyShellView();
  const actions = useDungeonShell((s) => s.actions);
  const entrance = useSessionUi((s) => s.ceremonyEntrance);
  const companionState = useGameStore((s) => s.companionState);
  const inv = useGameStore((s) => s.inv);
  const [confirming, setConfirming] = useState(false);
  if (!view) return null;
  const lock = { active: true, inCombat: view.exitPolicy.inCombat };
  const pause = () => { setConfirming(false); actions.onPause?.(); };
  return (
    <section className="dsh-col dsh-right" aria-label="盛事开关、战备与事件">
      <SwitchRow view={view} onExit={() => setConfirming(true)} />
      <GearSection lock={lock} summary={gearSummaryOf({ inv }, companionState)} renderGear={renderGear} openSignal={view.exitPolicy.inCombat ? "c" : "x"} />
      <CeremonyEvents view={view} handlers={actions.handlers || {}} entrance={entrance} onPause={pause} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={pause} />}
    </section>
  );
}
