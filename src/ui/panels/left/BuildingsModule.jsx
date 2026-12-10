import { useEffect, useRef, useState } from "react";
import { BUILDING_TYPE_LABEL } from "../../../domain/data/buildings/qucuoBuildings.js";
import { visibleBuildingsAt } from "../../../domain/rules/map/placeIntent.js";
import { useSessionUi, setActiveBuilding } from "../../../store/sessionUiStore.js";
import { buildingArtUrl } from "../../art/art.js";

// 可见口径收在 domain（文字指令「进某某」与左栏卡片同源，#670）。
export function visibleBuildings(room, innerRoomName) {
  return visibleBuildingsAt(room.name, innerRoomName);
}

function BuildingCard({ b, room, activeBuilding, single }) {
  const artSrc = buildingArtUrl(b);
  const isSelected = Boolean(activeBuilding?.id === b.id);
  const typeLabel = BUILDING_TYPE_LABEL[b.type];
  return (
    <button
      type="button"
      className={`left-building-card${single ? " is-single" : ""}`}
      data-on={isSelected}
      data-has-art={Boolean(artSrc)}
      onClick={() => setActiveBuilding(isSelected ? null : { ...b, district: room.name })}
    >
      {artSrc && (
        <>
          <img src={artSrc} alt={b.name} className="left-thumb-img" loading="lazy" decoding="async" />
          <span className="left-thumb-scrim" aria-hidden="true" />
        </>
      )}
      <span className="left-building-meta">
        {typeLabel && <span className="left-building-type">{typeLabel}</span>}
        <span className="left-building-name">{b.name}</span>
      </span>
    </button>
  );
}

// 下半区窄条：卡位只露一张，其余上下滑动逐张对齐；多于一处时标题旁写总数与当前第几张。
function BuildingReel({ list, room, activeBuilding }) {
  const reelRef = useRef(null);
  const [index, setIndex] = useState(0);
  const activeIndex = list.findIndex(b => b.id === activeBuilding?.id);
  useEffect(() => {
    const reel = reelRef.current;
    if (!reel || activeIndex < 0) return;
    reel.scrollTop = activeIndex * reel.clientHeight;
    setIndex(activeIndex);
  }, [activeIndex]);
  const onScroll = (e) => {
    const el = e.currentTarget;
    if (el.clientHeight > 0) setIndex(Math.min(list.length - 1, Math.round(el.scrollTop / el.clientHeight)));
  };
  const more = list.length > 1;
  return (
    <div className="left-buildings" data-slot="bottom">
      <div className="panel-sec-label left-buildings-head">
        <span>此地建筑</span>
        {more && (
          <span className="left-buildings-more" aria-live="polite">
            {index + 1} / {list.length} · 上下滑动看其余
          </span>
        )}
      </div>
      <div className="left-building-reel" ref={reelRef} onScroll={more ? onScroll : undefined}
        data-more={more} tabIndex={more ? 0 : undefined} aria-label={more ? `此地建筑共 ${list.length} 处，上下滑动切换` : undefined}>
        {list.map(b => <BuildingCard key={b.id} b={b} room={room} activeBuilding={activeBuilding} single />)}
      </div>
    </div>
  );
}

export default function BuildingsModule({ room, innerRoomName, slot }) {
  const activeBuilding = useSessionUi(s => s.activeBuilding);
  const list = visibleBuildings(room, innerRoomName);

  if (slot === "bottom" && list.length > 0) {
    return <BuildingReel list={list} room={room} activeBuilding={activeBuilding} />;
  }
  return (
    <div className="left-buildings" data-slot={slot}>
      <div className="panel-sec-label">此地建筑</div>
      {list.length > 0 ? (
        <div className="left-building-grid">
          {list.map(b => <BuildingCard key={b.id} b={b} room={room} activeBuilding={activeBuilding} single={list.length === 1} />)}
        </div>
      ) : (
        <div className="panel-empty-dim">此处暂无建筑</div>
      )}
    </div>
  );
}
