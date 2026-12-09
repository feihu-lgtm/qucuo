// 副本三栏外壳（设计稿《全副本前端统一与人物隔离》第一、五、七节；画布原型「曲措 · 副本整备区」）。
//   DungeonLeftColumn   左栏：当前同处 / 随行同伴两段 + 副本小地图（迷雾格与方向）
//   DungeonRightColumn  右栏：顶开关「当前：某某 ⇄ 退出 / 暂离」、战备段（默认折叠）、事件段（吃剩余高度）
// 中栏仍是主叙事流与底部输入，地宫屏只在中栏留交手与结算。外壳只认 dungeonViewOf 一份只读视图，
// 动作一律调地宫屏登记在 shellStore 里的处理器，不在这里另写一套规则。
// 战备段的三个模块是主干的，主干经 renderGear(lock) 传进来，插件不 import 主干面板。
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import { ModalShell } from "../../../../ui/primitives/index.js";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";
import { dungeonViewOf } from "./dungeonView.js";
import { useDungeonShell } from "./shellStore.js";
import "./dungeonShell.css";

function useShellView() {
  const dungeonRun = useGameStore((s) => s.dungeonRun);
  const companionState = useGameStore((s) => s.companionState);
  const room = useGameStore((s) => s.room);
  return useMemo(() => dungeonViewOf({ dungeonRun, companionState, room }), [dungeonRun, companionState, room]);
}

function PersonRow({ p }) {
  return (
    <li className="dsh-person" data-hostile={p.hostile ? "" : undefined}>
      <span className="dsh-person-name">{p.name}</span>
      {p.tag && <span className="dsh-person-tag">{p.tag}</span>}
      {p.checkedIn && <span className="dsh-person-checkin">游走签入</span>}
    </li>
  );
}

export function DungeonLeftColumn() {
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
      <div className="dsh-group">
        <span className="dsh-label">当前同处</span>
        {view.people.here.length
          ? <ul className="dsh-people">{view.people.here.map((p) => <PersonRow key={p.name} p={p} />)}</ul>
          : <p className="dsh-empty">这一格眼下没有别人</p>}
      </div>
      <div className="dsh-group">
        <span className="dsh-label">随行同伴</span>
        {view.people.party.length
          ? <ul className="dsh-people">{view.people.party.map((p) => <PersonRow key={p.name} p={p} />)}</ul>
          : <p className="dsh-empty">孤身一人</p>}
        {view.people.left.map((l) => <p key={l.name} className="dsh-note">{l.name}留守{l.where}，副本里召不回来</p>)}
      </div>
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

function ExitConfirm({ policy, name, onStay, onLeave }) {
  const verb = policy.mode === "pause" ? "暂离" : "撤退结算";
  return (
    <ModalShell title={`离开${name}`} onClose={onStay} layer="top" panelClassName="dsh-exit-panel">
      <dl className="dsh-exit-lines">
        {policy.consequences.map((l) => (
          <div key={l.k} className="dsh-exit-line"><dt>{l.k}</dt><dd>{l.v}</dd></div>
        ))}
      </dl>
      <div className="dsh-exit-actions">
        <button type="button" className="dsh-btn" onClick={onStay}>留下</button>
        <button type="button" className="dsh-btn" data-primary="" onClick={onLeave}>{verb}</button>
      </div>
    </ModalShell>
  );
}

function SwitchRow({ view, onExit }) {
  const { exitPolicy: policy, meta } = view;
  const label = policy.mode === "pause" ? "暂离" : "退出";
  const blocked = policy.inCombat || !policy.canLeaveHere;
  return (
    <div className="dsh-switch" data-blocked={blocked ? "" : undefined}>
      <div className="dsh-switch-row">
        <span className="dsh-switch-cur">当前</span>
        <span className="dsh-switch-name">{meta.name}</span>
        <button type="button" className="dsh-switch-exit" disabled={blocked} onClick={onExit}>{label}</button>
      </div>
      <span className="dsh-switch-note" data-warn={policy.inCombat ? "" : undefined}>
        {policy.inCombat ? "战局未了，脱身不得"
          : !policy.canLeaveHere ? "走到入口或已通的出口才能撤出"
          : policy.mode === "pause" ? "暂离后进度保留，随时可再进" : "撤出即按撤退结算这一趟"}
      </span>
    </div>
  );
}

function GearSection({ lock, summary, renderGear, openSignal }) {
  const [open, setOpen] = useState(false);
  // 捡到新装备或打完一场后自动展开一次（设计稿第七节修订二）
  const seen = useRef(openSignal);
  useEffect(() => {
    if (openSignal !== seen.current) { seen.current = openSignal; setOpen(true); }
  }, [openSignal]);
  return (
    <div className="dsh-gear" data-open={open ? "" : undefined}>
      <button type="button" className="dsh-gear-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="dsh-gear-label">战备</span>
        {lock.inCombat && <span className="dsh-seal" aria-hidden="true">封</span>}
        <span className="dsh-gear-summary">{summary}</span>
        <span className="dsh-gear-more">{open ? "收起" : "展开"}</span>
      </button>
      {open && (
        <div className="dsh-gear-body">
          {lock.inCombat && <p className="dsh-seal-note">这一合打完之前，阵容、武学与行头都动不得。收刀后自己解封。</p>}
          {renderGear?.(lock)}
        </div>
      )}
    </div>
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

const gearSummaryOf = (char, companionState) => {
  const mate = Object.values(companionState || {}).find((c) => c?.unlocked && c?.active && !c?.stationed)?.label;
  const weapon = (char?.inv || []).find?.((it) => it?.equipped && it?.category === "weapon")?.name;
  return [mate ? `${mate}出战` : "独自上阵", weapon].filter(Boolean).join(" · ");
};

export function DungeonRightColumn({ renderGear }) {
  const view = useShellView();
  const actions = useDungeonShell((s) => s.actions);
  const busy = useDungeonShell((s) => s.busy);
  const run = useGameStore((s) => s.dungeonRun?.active);
  const companionState = useGameStore((s) => s.companionState);
  const inv = useGameStore((s) => s.inv);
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
      <GearSection lock={lock} summary={gearSummaryOf({ inv }, companionState)} renderGear={renderGear} openSignal={openSignal} />
      <EventSection view={view} run={run} actions={actions} busy={busy} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={leave} />}
    </section>
  );
}
