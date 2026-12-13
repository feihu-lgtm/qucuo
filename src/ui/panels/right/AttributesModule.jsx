import { Icon } from "../../primitives/index.js";
import SpecialHint from "../../components/SpecialHint.jsx";
import HoverCard from "../../components/HoverCard.jsx";
import { useState } from "react";
import { gongHintOf, martialPanelOf, postnatalNoteOf } from "../../../store/martialView.js";

// 十七功逐项：与七维同一网格、同一行样式；悬停一项说清怎么练、练了长什么
function MartialGrid({ martial }) {
  return (
    <div className="attr-special-grid">
      {[...martial.dims, ...martial.arts].map((item) => (
        <HoverCard key={item.key} as="div" className="attr-special-item special-hint-trigger" cardClassName="special-hint-card"
          card={<><div className="special-hint-head"><span className="special-hint-name">{item.key}</span></div><p className="special-hint-gist">{gongHintOf(item.key)}</p></>}>
          <span className="attr-special-key">{item.key}</span>
          <span className="attr-special-val">{item.value}</span>
        </HoverCard>
      ))}
    </div>
  );
}

export default function AttributesModule({ char, trainNeigong, trainWaigong, trainCost, pot, effectiveSpecialNow, activeBuffs, activeConditions = [] }) {
  const nei = char.neigong ?? 0;
  const wai = char.waigong ?? 0;
  const martial = martialPanelOf(char);
  const [face, setFace] = useState("七维");
  const showGong = !!martial && face === "十七功";
  return (
    <div className="right-section attr-grid-wrap">
      <div className="attr-col" data-hover-align>
        <div className="panel-sec-label">内功外功</div>
        <div className="attr-gong-block">
          <div className="attr-gong-head">
            <span className="attr-gong-name"><Icon name="内功" size={13} /> 内功 <span className="attr-gong-num">{nei}</span></span>
            {!martial && <span
              onClick={trainNeigong}
              title={`运气打坐：消耗${trainCost(nei)}点潜能，内功+1（现有潜能${pot}）`} className="attr-train-neigong"
            >+1（{trainCost(nei)}潜能）</span>}
          </div>
          <div className="night-bar"><div className="night-bar-fill night-bar-fill--neigong" style={{ width: `${Math.min(100, Math.max(0, nei))}%` }} /></div>
        </div>
        <div className="attr-gong-block">
          <div className="attr-gong-head">
            <span className="attr-gong-name"><Icon name="外功" size={13} /> 外功 <span className="attr-gong-num">{wai}</span></span>
            {!martial && <span
              onClick={trainWaigong}
              title={`拆招练武：消耗${trainCost(wai)}点潜能，外功+1（现有潜能${pot}）`} className="attr-train-waigong"
            >+1（{trainCost(wai)}潜能）</span>}
          </div>
          <div className="night-bar"><div className="night-bar-fill night-bar-fill--waigong" style={{ width: `${Math.min(100, Math.max(0, wai))}%` }} /></div>
        </div>
      </div>
      <div className="attr-col" data-hover-align>
        {martial ? (
          <div className="panel-sec-label attr-face-tabs" role="tablist">
            {["七维", "十七功"].map((f) => (
              <button type="button" key={f} role="tab" aria-selected={face === f} data-on={face === f}
                className="attr-face-tab" onClick={() => setFace(f)}>{f}</button>
            ))}
          </div>
        ) : <div className="panel-sec-label">七维</div>}
        {showGong ? <MartialGrid martial={martial} /> : <div className="attr-special-grid">
          {Object.entries(char.special || {}).map(([k, v]) => {
            const eff = effectiveSpecialNow?.[k];
            const buffed = typeof eff === "number" && eff !== v;
            return (
              <SpecialHint key={k} as="div" stat={k} base={v} effective={eff} note={postnatalNoteOf(char, k)} className="attr-special-item">
                <span className="attr-special-key"><Icon name={k} size={13} /> {k}</span>
                <span className={`attr-special-val${buffed ? " is-buffed" : ""}`}>{buffed ? eff : v}</span>
                {buffed && <span className="attr-special-delta">({v}+{eff - v})</span>}
              </SpecialHint>
            );
          })}
        </div>}
        {activeBuffs.length > 0 && (
          <div className="attr-buff-list">
            {activeBuffs.map((b, i) => (
              <div key={i}>药力·{b.attr}+{b.val}（余{b.remaining}）</div>
            ))}
          </div>
        )}
        {activeConditions.length > 0 && (
          <div className="attr-buff-list">
            {activeConditions.map((c, i) => (
              <div key={`c${i}`} className={c.negative ? "is-condition-negative" : "is-condition-positive"}>
                {c.negative ? "缠身" : "护持"}·{c.name}（余{c.remaining}）
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
