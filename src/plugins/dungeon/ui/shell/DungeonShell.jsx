// 副本三栏外壳（设计稿《全副本前端统一与人物隔离》第一、五、七节；画布原型「曲措 · 副本整备区」）。
//   DungeonLeftColumn   左栏：当前同处 / 随行同伴两段 + 副本小地图（自适应迷雾格、不折词图例与居中十字键）
//   DungeonRightColumn  右栏：顶开关「当前：某某 ⇄ 退出 / 暂离」、战备段（默认折叠）、事件段（仿起灶外壳细线竖排菜单）
// 中栏仍是主叙事流与底部输入，地宫屏只在中栏留交手与结算。外壳只认 dungeonViewOf 一份只读视图，
// 动作一律调地宫屏登记在 shellStore 里的处理器，不在这里另写一套规则。
// 战备段的三个模块是主干的，主干经 renderGear(lock) 传进来，插件不 import 主干面板。
import React, { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";
import { ExitConfirm, GearSection, PeopleGroups, SwitchRow, gearSummaryOf } from "./ShellParts.jsx";
import { CeremonyLeftColumn, CeremonyRightColumn } from "./CeremonyShell.jsx";
import { VenueLeftColumn, VenueRightColumn } from "./VenueShell.jsx";
import { dungeonViewOf } from "./dungeonView.js";
import { useDungeonShell } from "./shellStore.js";
import "./dungeonShell.css";

// 每组「单字＋释义」独立成块并禁折行，避免窄栏里把「门＝出入口」拆成两行。
const FOG_LEGEND = Object.freeze([
  { glyph: "你", label: "当前", tone: "cur" },
  { glyph: "?", label: "未至" },
  { glyph: "门", label: "出入口", tone: "gold" },
  { glyph: "商", label: "商贩" },
  { glyph: "宝", label: "宝箱" },
  { glyph: "敌", label: "拦路" },
]);

const entityNameOf = (item) => (typeof item === "string" ? item : item?.name || "");

function roomNpcsOf(room) {
  const raw = [
    ...(Array.isArray(room?.npcs) ? room.npcs : []),
    ...(room?.residentNpcName ? [room.residentNpcName] : []),
  ];
  return [...new Set(raw.map(entityNameOf).filter(Boolean))];
}

// 将「买「柳叶小刀」（18两）」尾部的全角括号拆到菜单行右列，对齐起灶外壳的菜目价签；点击仍回传完整原标签。
function splitActionLabel(label) {
  const text = String(label || "");
  const match = text.match(/^(.+?)（([^（）]+)）$/);
  if (!match) return { head: text, meta: "" };
  return { head: match[1].trim(), meta: match[2].trim() };
}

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
  const gridSize = Number(run.map?.gridSize) || 0;
  return (
    <section className="dsh-col dsh-left" aria-label="副本人物与地图">
      {/* 房名与藏宝、出口、检点标记在下面地图块的抬头里，这里只写副本名与性质 */}
      <header className="dsh-left-head">
        <h2 className="dsh-cell">{view.meta.name}</h2>
        <span className="dsh-kind">{view.meta.kind === "venue" ? "开放会场" : "封闭探险"}</span>
      </header>
      <PeopleGroups people={view.people} />
      <div className="dsh-group dsh-map" data-locked={locked ? "" : undefined} data-size={gridSize || undefined}>
        <DungeonMapPanel
          room={{ name: run.current, ...room }}
          runState={run}
          onMove={(dir) => actions.onMove?.(dir)}
          sections="map"
          showInput={false}
          showDesc={false}
          busy={busy || locked}
        />
        {gridSize > 0 && (
          <div className="dsh-fog-legend" aria-label="迷雾图例">
            <span className="dsh-legend-size">{gridSize}×{gridSize}</span>
            {FOG_LEGEND.map((item) => (
              <span key={item.glyph} className="dsh-legend-item">
                <span className="dsh-legend-glyph" data-tone={item.tone || undefined}>{item.glyph}</span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function EventSection({ view, run, actions, busy, confirming }) {
  const ev = view.events;
  const room = run.map.rooms[run.current] || {};
  const inCombat = run.status === "combat";
  const npcs = useMemo(() => roomNpcsOf(room), [room]);
  const rawLoot = room.groundLoot;
  const loot = useMemo(
    () => (Array.isArray(rawLoot) ? rawLoot.map(entityNameOf).filter(Boolean) : []),
    [rawLoot],
  );
  const rawOptions = room.roomEvent?.options;
  const options = useMemo(
    () => (Array.isArray(rawOptions) ? rawOptions.filter((o) => o?.label) : []),
    [rawOptions],
  );
  const hasPuzzle = Boolean(run.activePuzzle?.instance && run.activePuzzle.room === run.current);
  const entityCount = npcs.length + loot.length;

  // 数字键 1–9 对应「可行之事」竖排条目；输入态、交手中、有谜题或顶层弹窗开启时不拦截。
  useEffect(() => {
    if (typeof window === "undefined" || busy || confirming || inCombat || hasPuzzle || !options.length) {
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const target = e.target;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (typeof document !== "undefined" && document.querySelector(".ui-modal-root")) return;
      const chosen = options[Number(e.key) - 1];
      if (!chosen || chosen.disabled) return;
      e.preventDefault();
      actions.onAction?.(chosen.label);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, confirming, inCombat, hasPuzzle, options, actions]);

  return (
    <div className="dsh-events">
      <div className="dsh-events-head">
        <span className="dsh-events-title">{ev.title}</span>
        {ev.sub && <span className="dsh-events-sub">{ev.sub}</span>}
      </div>
      <ul className="dsh-gauges">
        {ev.gauges.map((g) => (
          <li key={g.n} className="dsh-gauge">
            <span className="dsh-gauge-name">{g.n}</span>
            {g.ratio != null && (
              <meter className="dsh-gauge-bar" min={0} max={1} value={Math.max(0, Math.min(1, g.ratio))}>
                {g.v}
              </meter>
            )}
            <span className="dsh-gauge-val">{g.v}</span>
          </li>
        ))}
      </ul>
      {!inCombat && (
        <>
          {entityCount > 0 && (
            <div data-part="room-entities" className="dsh-sec">
              <h3 className="dsh-sec-label">
                <span>眼前可见</span>
                <span className="dsh-sec-sub">{entityCount} 处</span>
              </h3>
              <ul className="dsh-menu" aria-label="眼前可见">
                {npcs.map((name) => (
                  <li key={`npc:${name}`}>
                    <button
                      type="button"
                      className="dsh-menu-item"
                      data-kind="npc"
                      disabled={busy}
                      title={`与${name}搭话`}
                      onClick={() => actions.onEntity?.({ kind: "npc", name })}
                    >
                      <span className="dsh-menu-label">{name}</span>
                      <span className="dsh-menu-side">
                        <span className="dsh-menu-key">搭话</span>
                      </span>
                    </button>
                  </li>
                ))}
                {loot.map((name) => (
                  <li key={`item:${name}`}>
                    <button
                      type="button"
                      className="dsh-menu-item"
                      data-kind="item"
                      disabled={busy}
                      title={`拾取${name}`}
                      onClick={() => actions.onEntity?.({ kind: "item", name })}
                    >
                      <span className="dsh-menu-label">{name}</span>
                      <span className="dsh-menu-side">
                        <span className="dsh-menu-key">拾取</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {options.length > 0 && (
            <div data-part="room-actions" className="dsh-sec">
              <h3 className="dsh-sec-label">
                <span>可行之事</span>
                <span className="dsh-sec-sub">{options.length} 项</span>
              </h3>
              <ul className="dsh-menu" aria-label="可行之事">
                {options.map((o, i) => {
                  const { head, meta } = splitActionLabel(o.label);
                  const hotkey = !hasPuzzle && i < 9 ? String(i + 1) : "";
                  return (
                    <li key={`${o.label}:${i}`}>
                      <button
                        type="button"
                        className="dsh-menu-item"
                        disabled={busy || Boolean(o.disabled)}
                        title={o.label}
                        onClick={() => actions.onAction?.(o.label)}
                      >
                        <span className="dsh-menu-label">{head}</span>
                        {(meta || hotkey) && (
                          <span className="dsh-menu-side">
                            {meta && <span className="dsh-menu-meta">{meta}</span>}
                            {hotkey && <span className="dsh-menu-key" aria-hidden="true">{hotkey}</span>}
                          </span>
                        )}
                      </button>
                      {o.disabled && o.reason && <p className="dsh-menu-reason">{o.reason}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {hasPuzzle && (
            <div className="dsh-puzzle-wrap">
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
            </div>
          )}
          {entityCount === 0 && options.length === 0 && !hasPuzzle && (
            <p className="dsh-empty-sec">这一格眼下暂无可办之事。</p>
          )}
        </>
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
      <EventSection view={view} run={run} actions={actions} busy={busy} confirming={confirming} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={leave} />}
    </section>
  );
}
