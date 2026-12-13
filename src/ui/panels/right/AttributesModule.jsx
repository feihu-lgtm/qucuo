import { Icon } from "../../primitives/index.js";
import SpecialHint from "../../components/SpecialHint.jsx";
import HoverCard from "../../components/HoverCard.jsx";
import { martialPanelOf, postnatalNoteOf } from "../../../store/martialView.js";

// 十七功明细卡：六维基本功、十一路外功逐项列出（十七功开启后内外功只读，升级靠练功）
function MartialCard({ martial }) {
  const row = (item) => <li key={item.key}><span>{item.key}</span><span className="attr-martial-val">{item.value}</span></li>;
  return (
    <>
      <div className="special-hint-head"><span className="special-hint-name">十七功</span><span className="special-hint-title">练什么长什么</span></div>
      <div className="attr-martial-cols">
        <ul className="attr-martial-list">{martial.dims.map(row)}</ul>
        <ul className="attr-martial-list">{martial.arts.map(row)}</ul>
      </div>
    </>
  );
}

export default function AttributesModule({ char, trainNeigong, trainWaigong, trainCost, pot, effectiveSpecialNow, activeBuffs, activeConditions = [] }) {
  const nei = char.neigong ?? 0;
  const wai = char.waigong ?? 0;
  const martial = martialPanelOf(char);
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
        {martial && (
          <HoverCard className="attr-martial-trigger" cardClassName="special-hint-card attr-martial-card" card={<MartialCard martial={martial} />}>
            查看十七功
          </HoverCard>
        )}
      </div>
      <div className="attr-col" data-hover-align>
        <div className="panel-sec-label">七维</div>
        <div className="attr-special-grid">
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
        </div>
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
