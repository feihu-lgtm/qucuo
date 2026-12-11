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
import { ENTRANCE_LABELS } from "../screens/ceremony/ceremonyView.js";
import { ExitConfirm, GearSection, PeopleGroups, SwitchRow, gearSummaryOf } from "./ShellParts.jsx";
import { updateDungeonShell, useDungeonShell } from "./shellStore.js";
import "../screens/ceremony/ceremony.css";

function useCeremonyShellView() {
  const id = useDungeonShell((s) => s.ceremonyId);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const inv = useGameStore((s) => s.inv);
  const companionState = useGameStore((s) => s.companionState);
  // 交手中：切磋屏开着，或盛事里自动结算的那一场从点下到落账之间（说书人落笔时也算），开关与战备都锁住
  const dueling = useSessionUi((s) => Boolean(s.duelingNpc || s.forcedDuelNpc));
  const pending = useDungeonShell((s) => s.fighting);
  const fighting = dueling || pending;
  return useMemo(
    () => (id ? ceremonyShellViewOf({ varTree, room, innerRoomName, char, time, inv, companionState }, id, { inCombat: fighting }) : null),
    [id, varTree, room, innerRoomName, char, time, inv, companionState, fighting],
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
      <p className="dsh-note">你以{ENTRANCE_LABELS[entrance] || "宾客"}身份在{c.venueRoom || c.district}。要走动：右上「暂离」回到{c.district}，或直接说去哪儿，人一离开会场就自动收起。</p>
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
// 头一场接下的打斗独占这把锁直到落账：说书人还没写完时再点一次，第二下直接作废，不会提前解锁（Devin Review，PR 998）
const pendingFights = new Set();
export const fightPending = (owner) => pendingFights.has(owner);
export function withFightLock(handlers, owner) {
  return new Proxy({}, {
    get: (_, key) => {
      const fn = handlers?.[key];
      if (!AUTO_FIGHTS.has(key) || typeof fn !== "function") return fn;
      return (...args) => {
        if (pendingFights.has(owner)) return undefined;
        pendingFights.add(owner);
        updateDungeonShell({ fighting: true }, owner);
        const release = () => { pendingFights.delete(owner); updateDungeonShell({ fighting: false }, owner); };
        let out;
        try { out = fn(...args); } catch (e) { release(); throw e; }
        Promise.resolve(out).finally(release);
        return out;
      };
    },
  });
}

// 打斗没落账之前：三种开打按钮置灰，离席、暂离去灶台也不放人走——走了就不锁战备，落账会和写出来的胜负对不上
const FIGHT_WAIT = "这一场还没打完";
export function lockedView(c) {
  const a = c.actions || {};
  return {
    ...c,
    actions: {
      ...a,
      ...(a.climaxFight !== undefined ? { climaxFight: FIGHT_WAIT } : {}),
      ...(a.feud !== undefined ? { feud: FIGHT_WAIT } : {}),
      // challenge 为 null 在 RitePanel 里表示「可以挑战」：打斗没落账时一律写成等待，不再当作可点（Devin Review，PR 998）
      ...(a.biwu && !a.biwu.won ? { biwu: { ...a.biwu, challenge: a.biwu.challenge ?? FIGHT_WAIT } } : {}),
    },
  };
}

function CeremonyEvents({ view, handlers: rawHandlers, entrance, onPause: rawPause, fighting }) {
  const c = fighting ? lockedView(view.ceremony) : view.ceremony;
  const owner = `ceremony:${c.id}`;
  const handlers = useMemo(() => withFightLock(rawHandlers, owner), [rawHandlers, owner]);
  const onPause = () => { if (!fightPending(owner)) rawPause(); };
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
          onKitchen={() => { if (fightPending(owner)) return; handlers.handleKitchenEnter?.(); onPause(); }} />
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
  const skills = useGameStore((s) => s.skills);
  const [confirming, setConfirming] = useState(false);
  if (!view) return null;
  const lock = { active: true, inCombat: view.exitPolicy.inCombat };
  const pause = () => { setConfirming(false); actions.onPause?.(); };
  return (
    <section className="dsh-col dsh-right" aria-label="盛事开关、战备与事件">
      <SwitchRow view={view} onExit={() => setConfirming(true)} />
      <GearSection lock={lock} summary={gearSummaryOf({ inv, skills }, companionState)} renderGear={renderGear} openSignal={view.exitPolicy.inCombat ? "c" : "x"} />
      <CeremonyEvents view={view} handlers={actions.handlers || {}} entrance={entrance} onPause={pause} fighting={view.exitPolicy.inCombat} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={pause} />}
    </section>
  );
}
