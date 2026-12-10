// 跑马会期与三城厨艺大赛的外壳两栏（C5 / K3 后半）：外框与地宫、盛事同一套（顶开关、战备、事件段、退出确认），
// 左栏换成 3×3 会场分区图，事件段换成会期或赛程、计量条与能办的事。动作一律走会场界面登记的处理器：
// 跑马 handlePaomaFair(kind, payload)，厨艺大赛 handleCookoffEntry(id)，这里不另写规则。
import React, { useMemo, useState } from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import { ExitConfirm, GearSection, PeopleGroups, SwitchRow, gearSummaryOf } from "./ShellParts.jsx";
import { cookoffShellViewOf, paomaShellViewOf } from "./venueShellView.js";
import { useDungeonShell } from "./shellStore.js";

const DIR_LABEL = { n: "北", w: "西", e: "东", s: "南" };
const moveLabel = ([d, to]) => (to ? `往${DIR_LABEL[d]}去${to}` : `${DIR_LABEL[d]}边没路`);

function useVenueView() {
  const venueKind = useDungeonShell((s) => s.venueKind);
  const venueId = useDungeonShell((s) => s.ceremonyId);
  const time = useGameStore((s) => s.time);
  const room = useGameStore((s) => s.room);
  const varTree = useGameStore((s) => s.varTree);
  const paomaFestival = useGameStore((s) => s.paomaFestival);
  const companionState = useGameStore((s) => s.companionState);
  const inv = useGameStore((s) => s.inv);
  const char = useGameStore((s) => s.char);
  return useMemo(() => {
    const state = { time, room, varTree, paomaFestival, companionState, inv, char };
    return venueKind === "paoma" ? paomaShellViewOf(state) : venueKind === "cookoff" ? cookoffShellViewOf(state, venueId) : null;
  }, [venueKind, venueId, time, room, varTree, paomaFestival, companionState, inv, char]);
}

/** 3×3 会场分区图：每格写区名，开着的亮、你在的那格描金；跑马会期另有四向键在分区之间走动 */
function ZoneMap({ view, onMove }) {
  const grid = [...view.map.cells.slice(0, 9)];
  while (grid.length < 9) grid.push(null);
  const moves = Object.entries(view.map.moves || {});
  return (
    <div className="dsh-zones-wrap">
      <ol className="dsh-zones" aria-label="会场分区">
        {grid.map((c, i) => (c ? (
          <li key={c.name} className="dsh-zone" data-open={c.open || undefined} data-here={c.here || undefined}>
            <span className="dsh-zone-name">{c.name}</span>
            <span className="dsh-zone-sub">{c.here ? "你在这" : c.sub || (c.open ? "开着" : "未开")}</span>
          </li>
        ) : <li key={`gap${i}`} className="dsh-zone" data-empty="" aria-hidden="true" />))}
      </ol>
      {moves.length > 0 && (
        <div className="dsh-zone-moves" role="group" aria-label="移动">
          {moves.map(m => (
            <button type="button" key={m[0]} className="dungeon-map-cross-btn" data-dir={m[0]} disabled={!m[1]} aria-label={moveLabel(m)} onClick={() => m[1] && onMove?.(m[0])}>{DIR_LABEL[m[0]]}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function VenueLeftColumn() {
  const view = useVenueView();
  const actions = useDungeonShell((s) => s.actions);
  if (!view) return null;
  const h = actions.handlers || {};
  return (
    <section className="dsh-col dsh-left" aria-label="会场人物与分区">
      <header className="dsh-left-head">
        <h2 className="dsh-cell">{view.meta.name}</h2>
        <span className="dsh-kind">开放会场 · {view.meta.district}</span>
      </header>
      <PeopleGroups people={view.people} emptyHere="场上还没认得的人" />
      <div className="dsh-group dsh-venue">
        <ZoneMap view={view} onMove={(dir) => h.handlePaomaFair?.("move", { dir })} />
      </div>
    </section>
  );
}

function ActionRow({ item, onRun }) {
  return (
    <div className="dsh-venue-act">
      <button type="button" className="dsh-btn" disabled={Boolean(item.block) || item.done} onClick={onRun}>
        {item.label}{item.where ? `（${item.where}）` : ""}
      </button>
      {item.done ? <span className="dsh-venue-note">办过了</span> : item.block && <span className="dsh-venue-note">{item.block}</span>}
    </div>
  );
}

function runItem(handlers, item) {
  if (item.kind === "rite") handlers.handlePaomaFair?.("rite", { riteId: item.id });
  else if (item.kind === "act") handlers.handlePaomaFair?.("act", { act: item.id });
  else handlers.handleCookoffEntry?.(item.id);
}

function VenueEvents({ view, handlers }) {
  const ev = view.events;
  const isPaoma = view.meta.venueKind === "paoma";
  return (
    <div className="dsh-events">
      <ol className="dsh-rite" aria-label={isPaoma ? "会期" : "赛程"}>
        {ev.rite.map((r) => <li key={r.id} className="dsh-rite-step" data-phase={r.phase}>{r.label}</li>)}
      </ol>
      <div className="dsh-events-head"><span className="dsh-events-title">{ev.title}</span><span className="dsh-events-sub">{ev.sub}</span></div>
      <ul className="dsh-gauges">
        {ev.gauges.map((g) => (
          <li key={g.n} className="dsh-gauge">
            <span className="dsh-gauge-name">{g.n}</span>
            {g.ratio != null && <meter className="dsh-gauge-bar" min={0} max={1} value={Math.max(0, Math.min(1, g.ratio))}>{g.v}</meter>}
            <span className="dsh-gauge-val">{g.v}</span>
          </li>
        ))}
      </ul>
      {!view.atVenue && <p className="dsh-venue-note">人不在{view.meta.district}，会场里的事得本人到场才办得了。</p>}
      {isPaoma && !view.entered && view.atVenue && (
        <div className="dsh-venue-acts" role="group" aria-label="从哪个门进场">
          {view.entrances.map((e) => (
            <button type="button" key={e.id} className="dsh-btn" onClick={() => handlers.handlePaomaFair?.("enter", { entrance: e.id })}>以{e.label}身份进场（{e.room}）</button>
          ))}
        </div>
      )}
      {(view.entered || !isPaoma) && (
        <div className="dsh-venue-acts">
          {ev.items.map(item => <ActionRow key={`${item.kind}:${item.id}`} item={item} onRun={() => runItem(handlers, item)} />)}
        </div>
      )}
      {ev.board?.length > 0 && (
        <table className="dsh-venue-board">
          <caption>你的成绩</caption>
          <thead><tr><th scope="col">场次</th><th scope="col">菜</th><th scope="col">席评</th><th scope="col">名次</th></tr></thead>
          <tbody>{ev.board.map((b) => <tr key={b.stage}><td>{b.stage}</td><td>{b.dish}</td><td>{b.score}</td><td>{b.rank}</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

export function VenueRightColumn({ renderGear }) {
  const view = useVenueView();
  const actions = useDungeonShell((s) => s.actions);
  const companionState = useGameStore((s) => s.companionState);
  const inv = useGameStore((s) => s.inv);
  const skills = useGameStore((s) => s.skills);
  const [confirming, setConfirming] = useState(false);
  if (!view) return null;
  const lock = { active: true, inCombat: false };
  const pause = () => { setConfirming(false); actions.onPause?.(); };
  return (
    <section className="dsh-col dsh-right" aria-label="会场开关、战备与事件">
      <SwitchRow view={view} onExit={() => setConfirming(true)} />
      <GearSection lock={lock} summary={gearSummaryOf({ inv, skills }, companionState)} renderGear={renderGear} openSignal="x" />
      <VenueEvents view={view} handlers={actions.handlers || {}} />
      {confirming && <ExitConfirm policy={view.exitPolicy} name={view.meta.name} onStay={() => setConfirming(false)} onLeave={pause} />}
    </section>
  );
}
