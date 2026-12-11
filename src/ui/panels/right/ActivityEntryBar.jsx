// 「此地可入」入口条（设计稿《全副本前端统一与人物隔离》第二节：进出同位开关的外头一侧）。
// 并进右栏「行程」面顶端（小狐狸钦定）：当前据点有可进的地宫、大集或正在办的盛事时列出；一样都没有就不渲染，零占位。
// 去处名用人名金、按钮只描金边，朱红只留给「新开」那一粒点（口径同来信未读：点开即消）。
// 多个活动并存时并排成签条；建筑不在眼前（另一间内层房）只写在哪，不假装能一键进。
import { useEffect } from "react";
import { openCeremonyDoor, openVenue, setActiveBuilding, useSessionUi } from "../../../store/sessionUiStore.js";
import { markActivitySeen } from "../../../store/activitySeenStore.js";
import { useActivityFresh } from "../../hooks/useActivityFresh.js";
import "./activityEntry.css";

function FreshMark({ on }) {
  if (!on) return null;
  return (
    <>
      <span className="activity-dot" aria-hidden="true" />
      <span className="activity-sr">新开</span>
    </>
  );
}

function stateText(item) {
  if (item.inside) return "此刻在内";
  if (!item.atHand) return `在「${item.where}」`;
  return "";
}

function SoloEntry({ item, onEnter }) {
  const state = stateText(item);
  return (
    <div className="activity-entry-solo">
      <div className="activity-entry-text">
        <span className="activity-entry-name">{item.name}<FreshMark on={item.fresh} /></span>
        <span className="activity-entry-sub">{item.sub}</span>
      </div>
      {state
        ? <span className="activity-entry-state">{item.inside ? state : `${state}门前可入`}</span>
        : <button type="button" className="activity-entry-go" onClick={() => onEnter(item)}>进入</button>}
    </div>
  );
}

function TagEntry({ item, onEnter }) {
  const state = stateText(item);
  const body = (
    <>
      <span className="activity-entry-tag-name">{item.name}</span>
      <span className="activity-entry-tag-sub">{state || item.sub}</span>
      <FreshMark on={item.fresh} />
    </>
  );
  if (state) return <span className="activity-entry-tag" data-state={item.inside ? "inside" : "away"}>{body}</span>;
  return <button type="button" className="activity-entry-tag" onClick={() => onEnter(item)}>{body}</button>;
}

// 眼下人在哪个入口里头；进去即记看过。行程面不在眼前时右栏也调用它——
// 从左栏建筑、文字指令「进某某」或江湖面进去的也算看过，红点只问「点开过没有」，不问从哪进。
export function useActivityInside() {
  const fresh = useActivityFresh();
  const activeBuildingId = useSessionUi((s) => s.activeBuilding?.id);
  const ceremonyOpenId = useSessionUi((s) => s.ceremonyOpenId);
  const venueOpen = useSessionUi((s) => s.venueOpen);
  const inside = fresh.entries.find((e) => (e.building && e.building.id === activeBuildingId)
    || (e.ceremonyId && e.ceremonyId === ceremonyOpenId)
    || (e.venue && venueOpen && e.venue.kind === venueOpen.kind && (e.venue.id || null) === (venueOpen.id || null)));
  const insideKey = inside?.key || null;
  useEffect(() => { if (insideKey) markActivitySeen([insideKey]); }, [insideKey]);
  return { ...fresh, insideKey };
}

export default function ActivityEntryBar() {
  const { entries, freshEntryKeys, district, insideKey } = useActivityInside();

  if (!entries.length) return null;
  const fresh = new Set(freshEntryKeys);
  const items = entries.map((e) => ({ ...e, fresh: fresh.has(e.key), inside: e.key === insideKey }));
  const enter = (item) => {
    markActivitySeen([item.key]);
    if (item.ceremonyId) openCeremonyDoor(item.ceremonyId);
    else if (item.venue) openVenue(item.venue.kind, item.venue.id);
    else setActiveBuilding(item.building);
  };
  const many = items.length > 1;
  const label = many ? `${district}此刻可入` : "此地可入";

  return (
    <section className="activity-entry" aria-label={label} data-count={many ? "many" : "one"}>
      <span className="activity-entry-label">{label}</span>
      {many
        ? <div className="activity-entry-tags">{items.map((item) => <TagEntry key={item.key} item={item} onEnter={enter} />)}</div>
        : <SoloEntry item={items[0]} onEnter={enter} />}
    </section>
  );
}
