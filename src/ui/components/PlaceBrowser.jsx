// 选址浏览（约见、派人留守共用）：顶上一排据点（外层小图、名字、离你多远），下面一张据点横幅，
// 再下面是该据点里能去的房间卡片（有房间图就配图，没有就是字卡），每张卡都标从你这里走过去要几个时辰。
// 纯展示：清单与路程由 app/letters.js 的 usePlacePickerPlaces 算好传进来。
import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { placeArtUrl, roomArtUrl } from "../art/art.js";

// 选址菜单可能从侧栏里点开（队伍面板的「留守」）：侧栏自成层叠上下文，弹层若留在原地，
// 手机上会被顶栏、底栏压住、底部按钮点不到。挂到 body 上，层级与定位按整页算；没有 document（服务端渲染、测试）时原地渲染。
export function toBody(node) {
  return typeof document !== "undefined" && document.body ? createPortal(node, document.body) : node;
}

function clip(text, n) {
  const t = String(text || "").replace(/\s+/g, "");
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

export default function PlaceBrowser({ places = [], hint = "", selected = null, onSelect, initialDistrict = null }) {
  const [district, setDistrict] = useState(initialDistrict || selected?.district || places[0]?.district || null);
  const current = useMemo(() => places.find((p) => p.district === district) || places[0] || null, [places, district]);
  const banner = current ? placeArtUrl(current.district) : null;
  return (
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
              onClick={() => setDistrict(p.district)}
            >
              {art ? <img src={art} alt="" className="rdv-district-art" /> : <span className="rdv-district-art rdv-district-art--blank" />}
              <span className="rdv-district-name">{p.district}</span>
              <span className="rdv-district-count">
                {p.rooms.length}处　{p.here || p.ticks === 0 ? "你在这里" : `离你${p.distance}`}
              </span>
            </button>
          );
        })}
      </div>

      {current && (
        <div className="rdv-banner">
          {banner && <img src={banner} alt="" className="rdv-banner-art" />}
          <div className="rdv-banner-text">
            <span className="rdv-banner-name">{current.district}</span>
            {hint && <span className="rdv-banner-hint">{hint}</span>}
          </div>
        </div>
      )}

      <div className="rdv-rooms" role="listbox" aria-label={`${current?.district || ""}可选的地方`}>
        {(current?.rooms || []).map((r) => {
          const art = roomArtUrl(current.district, r.name);
          const on = selected?.district === current.district && selected?.inner === r.name;
          return (
            <button
              key={r.name}
              type="button"
              role="option"
              aria-selected={on}
              className="rdv-room"
              data-art={art ? "" : undefined}
              onClick={() => onSelect?.({ district: current.district, inner: r.name, distance: r.distance })}
            >
              {art && <img src={art} alt="" className="rdv-room-art" />}
              <span className="rdv-room-body">
                <span className="rdv-room-name">
                  {r.name}
                  {r.name === current.anchor && <span className="rdv-room-tag">门户</span>}
                </span>
                <span className="rdv-room-dist" data-here={r.ticks === 0 ? "" : undefined}>
                  {r.ticks === 0 ? "你就在这里" : `离你${r.distance}`}
                </span>
                <span className="rdv-room-desc">{clip(r.desc, 60)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
