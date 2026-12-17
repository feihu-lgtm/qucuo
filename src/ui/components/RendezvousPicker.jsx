// 书信「约会」：挑一处你走得到的内层房间（全图已开启的据点都可选），定几日后见、对方在那里等几日，
// 托信鸽送去。版式：选址浏览（PlaceBrowser，每处标离你几个时辰）→ 底栏选日子、附一句话、写明约在哪几时到等多久。
import React, { useState } from "react";
import { ModalShell } from "../primitives/index.js";
import { getTimeStr } from "../../utils/mudHelpers.js";
import PlaceBrowser, { toBody } from "./PlaceBrowser.jsx";

const TICKS_PER_DAY = 24;
const CN = ["零", "一", "两", "三", "四", "五", "六", "七"];
const RDV_DAY_CHOICES = Object.freeze([1, 2, 3, 4, 5, 6, 7]); // 几日后见
const RDV_STAY_CHOICES = Object.freeze([1, 2, 3]); // 在那里等几日

function DayChip({ count, on, onPick, text }) {
  return (
    <button type="button" className="rdv-day" aria-pressed={on} onClick={() => onPick(count)}>{text}</button>
  );
}

function DayChips({ label, choices, value, onPick, unit }) {
  return (
    <div className="rdv-days" role="group" aria-label={label}>
      <span className="rdv-days-label">{label}</span>
      {choices.map((count) => <DayChip key={count} count={count} on={value === count} onPick={onPick} text={unit(count)} />)}
    </div>
  );
}

export default function RendezvousPicker({ name, places = [], now = 0, pigeons = 0, onPick, onClose }) {
  const [spot, setSpot] = useState(null);
  const [note, setNote] = useState("");
  const [days, setDays] = useState(1);
  const [stay, setStay] = useState(1);
  const arriveStr = getTimeStr(now + days * TICKS_PER_DAY).split("·").slice(0, 2).join("　");
  const canSend = Boolean(spot) && pigeons > 0;
  const whenWord = days === 1 ? "一日后" : `${CN[days]}日后`;

  return toBody(
    <ModalShell onClose={onClose} layer="dialog" backdrop="soft" mobile="sheet" showClose={false} ariaLabel={`约${name}相见`} panelClassName="rdv-panel">
      <div className="rdv-head">
        <div className="rdv-title">约{name}相见</div>
        <div className="rdv-sub">一封约信送去，{name}{whenWord}到你选的地方，在那里等你{CN[stay]}日。</div>
      </div>

      {places.length === 0
        ? <div className="rdv-empty">还没有能约的地方。</div>
        : <PlaceBrowser places={places} hint={`挑一处与${name}相见`} selected={spot} onSelect={setSpot} />}

      <div className="rdv-foot">
        <DayChips label="几日后见" choices={RDV_DAY_CHOICES} value={days} onPick={setDays} unit={(n) => `${CN[n]}日后`} />
        <DayChips label="等你几日" choices={RDV_STAY_CHOICES} value={stay} onPick={setStay} unit={(n) => `${CN[n]}日`} />
        <input
          className="rdv-note"
          value={note}
          maxLength={60}
          onChange={(e) => setNote(e.target.value)}
          placeholder="附一句话，可留空"
        />
        <div className="rdv-summary">
          {spot
            ? <>约在<span className="rdv-summary-place">{spot.district}·{spot.inner}</span>　{arriveStr}到，等你{CN[stay]}日　离你{spot.distance}</>
            : <span className="rdv-summary-dim">还没选地方</span>}
          {pigeons <= 0 && <span className="rdv-summary-warn">　没有信鸽</span>}
        </div>
        <div className="rdv-actions">
          <button type="button" className="entry-btn" onClick={onClose}>取消</button>
          <button
            type="button"
            className="entry-btn"
            data-variant="primary"
            disabled={!canSend}
            onClick={() => canSend && onPick({ district: spot.district, inner: spot.inner, note, days, stay })}
          >
            放飞信鸽约见
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
