// 派队友留守：和约见同一个选址菜单（全图已开启的据点都可选，每处标离你几个时辰），挑好一处，
// 队友即刻去那里守着；已在留守的可在这里唤回随行。
import React, { useState } from "react";
import { ModalShell } from "../primitives/index.js";
import PlaceBrowser, { toBody } from "./PlaceBrowser.jsx";

export default function StationPicker({ name, places = [], stationedAt = null, onPick, onRecall, onClose }) {
  const [spot, setSpot] = useState(null);
  const where = stationedAt ? (stationedAt.roomName && stationedAt.roomName !== stationedAt.district
    ? `${stationedAt.district}·${stationedAt.roomName}` : stationedAt.district) : "";
  return toBody(
    <ModalShell onClose={onClose} layer="dialog" backdrop="soft" mobile="sheet" showClose={false} ariaLabel={`让${name}留守何处`} panelClassName="rdv-panel">
      <div className="rdv-head">
        <div className="rdv-title">让{name}留守何处</div>
        <div className="rdv-sub">
          {stationedAt ? `${name}眼下留守在${where}。另挑一处，${name}即刻挪过去；或唤回随行。` : `挑一处，${name}即刻动身去那里守着，等你回来唤。`}
        </div>
      </div>

      {places.length === 0
        ? <div className="rdv-empty">眼下没有能去的地方。</div>
        : <PlaceBrowser places={places} hint={`挑一处让${name}守着`} selected={spot} onSelect={setSpot}
          initialDistrict={stationedAt?.district || null} />}

      <div className="rdv-foot">
        <div className="rdv-summary">
          {spot
            ? <>守在<span className="rdv-summary-place">{spot.district}·{spot.inner}</span>　离你{spot.distance}</>
            : <span className="rdv-summary-dim">还没选地方</span>}
        </div>
        <div className="rdv-actions">
          <button type="button" className="entry-btn" onClick={onClose}>取消</button>
          {stationedAt && onRecall && <button type="button" className="entry-btn" onClick={onRecall}>唤回随行</button>}
          <button
            type="button"
            className="entry-btn"
            data-variant="primary"
            disabled={!spot}
            onClick={() => spot && onPick({ district: spot.district, roomId: spot.inner, roomName: spot.inner })}
          >
            就守在这里
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
