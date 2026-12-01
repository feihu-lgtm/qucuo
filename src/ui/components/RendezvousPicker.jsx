// 书信「约会」：挑一处你解锁了的内层房间，托信鸽约对方一日后在那里相见。
// 版式：顶上一排据点（带外层据点小图），下面一张据点横幅，再下面是该据点里能约的房间卡片
// （有房间图就配图，没有就是一张字卡：名字加一句地貌）；底栏写明约在哪、几时到、等多久。
import React, { useMemo, useState } from "react";
import { ModalShell } from "../primitives/index.js";
import { placeArtUrl, roomArtUrl } from "../art/art.js";
import { getTimeStr } from "../../utils/mudHelpers.js";

function clip(text, n) {
  const t = String(text || "").replace(/\s+/g, "");
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

export default function RendezvousPicker({ name, places = [], now = 0, travelTurns = 24, pigeons = 0, onPick, onClose }) {
  const [district, setDistrict] = useState(places[0]?.district || null);
  const [room, setRoom] = useState(null);
  const [note, setNote] = useState("");
  const current = useMemo(() => places.find((p) => p.district === district) || places[0] || null, [places, district]);
  const arriveStr = getTimeStr(now + travelTurns).split("·").slice(0, 2).join("　");
  const canSend = !!(current && room) && pigeons > 0;
  const banner = current ? placeArtUrl(current.district) : null;

  return (
    <ModalShell onClose={onClose} layer="dialog" backdrop="soft" mobile="sheet" showClose={false} ariaLabel={`约${name}相见`} panelClassName="rdv-panel">
      <div className="rdv-head">
        <div className="rdv-title">约{name}相见</div>
        <div className="rdv-sub">一封约信送去，{name}一日后到你选的地方，在那里等你一日。</div>
      </div>

      {places.length === 0 ? (
        <div className="rdv-empty">还没有能约的地方。走到有内层的据点里看看，解锁的房间都会列在这里。</div>
      ) : (
        <>
          <div className="rdv-districts" role="tablist" aria-label="据点">
            {places.map((p) => {
              const art = placeArtUrl(p.district);
              return (
                <button
                  key={p.district}
                  type="button"
                  role="tab"
                  aria-selected={p.district === current?.district}
                  className="rdv-district"
                  onClick={() => { setDistrict(p.district); setRoom(null); }}
                >
                  {art ? <img src={art} alt="" className="rdv-district-art" /> : <span className="rdv-district-art rdv-district-art--blank" />}
                  <span className="rdv-district-name">{p.district}</span>
                  <span className="rdv-district-count">{p.rooms.length}处</span>
                </button>
              );
            })}
          </div>

          {current && (
            <div className="rdv-banner">
              {banner && <img src={banner} alt="" className="rdv-banner-art" />}
              <div className="rdv-banner-text">
                <span className="rdv-banner-name">{current.district}</span>
                <span className="rdv-banner-hint">挑一处与{name}相见</span>
              </div>
            </div>
          )}

          <div className="rdv-rooms" role="listbox" aria-label={`${current?.district || ""}可约的地方`}>
            {(current?.rooms || []).map((r) => {
              const art = roomArtUrl(current.district, r.name);
              return (
                <button
                  key={r.name}
                  type="button"
                  role="option"
                  aria-selected={room === r.name}
                  className="rdv-room"
                  data-art={art ? "" : undefined}
                  onClick={() => setRoom(r.name)}
                >
                  {art && <img src={art} alt="" className="rdv-room-art" />}
                  <span className="rdv-room-body">
                    <span className="rdv-room-name">
                      {r.name}
                      {r.name === current.anchor && <span className="rdv-room-tag">门户</span>}
                    </span>
                    <span className="rdv-room-desc">{clip(r.desc, 60)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="rdv-foot">
        <input
          className="rdv-note"
          value={note}
          maxLength={60}
          onChange={(e) => setNote(e.target.value)}
          placeholder="附一句话，可留空"
        />
        <div className="rdv-summary">
          {room
            ? <>约在<span className="rdv-summary-place">{current.district}·{room}</span>　{arriveStr}到，等你一日</>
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
            onClick={() => canSend && onPick({ district: current.district, inner: room, note })}
          >
            放飞信鸽约见
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
