// 副本三栏外壳（设计稿《全副本前端统一与人物隔离》第一、五、七节；画布原型「曲措 · 副本整备区」）。
//   DungeonLeftColumn   左栏：当前同处 / 随行同伴两段 + 副本小地图（迷雾格与方向）
//   DungeonRightColumn  右栏：顶开关「当前：某某 ⇄ 退出 / 暂离」、战备段（默认折叠）、事件段（吃剩余高度）
// 中栏仍是主叙事流与底部输入，地宫屏只在中栏留交手与结算。外壳只认 dungeonViewOf 一份只读视图，
// 动作一律调地宫屏登记在 shellStore 里的处理器，不在这里另写一套规则。
// 战备段的三个模块是主干的，主干经 renderGear(lock) 传进来，插件不 import 主干面板。
import React, { useMemo, useState } from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";
import { ExitConfirm, GearSection, PeopleGroups, SwitchRow, gearSummaryOf } from "./ShellParts.jsx";
import { CeremonyLeftColumn, CeremonyRightColumn } from "./CeremonyShell.jsx";
import { VenueLeftColumn, VenueRightColumn } from "./VenueShell.jsx";
import { dungeonViewOf } from "./dungeonView.js";
import { useDungeonShell } from "./shellStore.js";
import "./dungeonShell.css";

function useShellView() {
  const dungeonRun = useGameStore((s) => s.dungeonRun);
  const companionState = useGameStore((s) => s.companionState);
  const room = useGameStore((s) => s.room);
  return useMemo(() => dungeonViewOf({ dungeonRun, companionState, room }), [dungeonRun, companionState, room]);
}

export function DungeonLeftColumn() {
  const mode = useDungeonShell((s) => s.mode);
  if (mode === "ceremony") return <CeremonyLeftColumn />;
  if (mode === "venue") return <VenueLeftColumn />;
  return <MapLeftColumn />;
}

function MapLeftColumn() {
  const view = useShellView();
  const actions = useDungeonShell((s) => s.actions);
  const busy = useDungeonShell((s) => s.busy);
  const run = useGameStore((s) => s.dungeonRun?.active);
  if (!view || !run) return null;
  const room = run.map.rooms[run.current] || {};
  const locked = view.exitPolicy.inCombat;
  return (
    <section className="dsh-col dsh-left" aria-label="副本人物与地图">
      {/* 房名与藏宝、出口、检点标记在下面地图块的抬头里，这里只写副本名与性质 */}
      <header className="dsh-left-head">
        <h2 className="dsh-cell">{view.meta.name}</h2>
        <span className="dsh-kind">{view.meta.kind === "venue" ? "开放会场" : "封闭探险"}</span>
      </header>
      <PeopleGroups people={view.people} />
      <div className="dsh-group dsh-map" data-locked={locked ? "" : undefined}>
        <DungeonMapPanel
          room={{ name: run.current, ...room }}
          runState={run}
          onMove={(dir) => actions.onMove?.(dir)}
          sections="map"
          showInput={false}
          showDesc={false}
          busy={busy || locked}
        />
      </div>
    </section>
  );
}

function EventSection({ view, run, actions, busy }) {
  const ev = view.events;
  const room = run.map.rooms[run.current] || {};
  return (
    <div className="dsh-events">
      <div className="dsh-events-head"><span className="dsh-events-title">{ev.title}</span>{ev.sub && <span className="dsh-events-sub">{ev.sub}</span>}</div>
      <ul className="dsh-gauges">
        {ev.gauges.map((g) => (
          <li key={g.n} className="dsh-gauge">
            <span className="dsh-gauge-name">{g.n}</span>
            {g.ratio != null && <meter className="dsh-gauge-bar" min={0} max={1} value={Math.max(0, Math.min(1, g.ratio))}>{g.v}</meter>}
            <span className="dsh-gauge-val">{g.v}</span>
          </li>
        ))}
      </ul>
      {run.status !== "combat" && (
        <DungeonMapPanel
          room={{ name: run.current, ...room }}
          runState={run}
          onAction={(label) => actions.onAction?.(label)}
          onText={(t) => actions.onText?.(t)}
          onEntity={(e) => actions.onEntity?.(e)}
          sections="events"
          showInput={false}
          showDesc={false}
          busy={busy}
        />
      )}
    </div>
  );
}

export function DungeonRightColumn({ renderGear }) {
  const mode = useDungeonShell((s) => s.mode);
  if (mode === "ceremony") return <CeremonyRightColumn renderGear={renderGear} />;
  if (mode === "venue") return <VenueRightColumn renderGear={renderGear} />;
  return <MapRightColumn renderGear={renderGear} />;
}

function MapRightColumn({ renderGear }) {
  const view = useShellView();
  const actions = useDungeonShell((s) => s.actions);
  const busy = useDungeonShell((s) => s.busy);
  const run = useGameStore((s) => s.dungeonRun?.active);
  const companionState = useGameStore((s) => s.companionState);
  const inv = useGameStore((s) => s.inv);
  const skills = useGameStore((s) => s.skills);
  const [confirming, setConfirming] = useState(false);
  if (!view || !run) return null;
  const lock = { active: true, inCombat: view.exitPolicy.inCombat };
  // 新捡物事或交手结束都会改这一串，战备段据此自动展开一次
  const openSignal = `${run.loot?.items?.length || 0}|${run.status === "combat" ? "c" : "x"}`;
  const leave = () => {
    setConfirming(false);
    if (view.exitPolicy.mode === "pause") actions.onPause?.();
    else actions.onRetreat?.();
  };
  return (
    <section className="dsh-col dsh-right" aria-label="副本开关、战备与事件">
      <SwitchRow view={view} onExit={() => setConfirming(true)} />
      <GearSection lock={lock} summary={gearSummaryOf({ inv, skills }, companionState)} renderGear={renderGear} openSignal={openSignal} />
      <EventSection view={view} run={run} actions={actions} busy={busy} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={leave} />}
    </section>
  );
}
