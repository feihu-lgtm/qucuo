// BATTLE-3 第二期 破境的界面件：心火五盏、相名角标、破境按钮与选相卡、入相过场。
// 只吃上层（useDuelBattle）给的数据，零内联样式；样式在 battleGates.css。
import { useState } from "react";
import "./battleGates.css";

const LAMPS = [0, 1, 2, 3, 4];

// 心火：五盏菱灯，每盏二十点；满了整排转金慢呼吸
export function HeartFire({ value = 0, right = false, form = null, omen = false }) {
  const lit = Math.floor((Number(value) || 0) / 20);
  return (
    <div className="bt-heart" data-right={right} data-full={lit >= 5} data-omen={omen} aria-label={`心火${lit}盏${form ? `，${form}` : ""}`}>
      {form ? <span className="bt-form">{form}</span> : LAMPS.map((i) => <span key={i} className="bt-lamp" data-lit={i < lit} />)}
    </div>
  );
}

// 破境按钮：心火满时亮；点开换成选相卡，点一张选中、再点才入相
export function BreakthroughBar({ canBreak = false, formOptions = [], onBreak, jingHongPending = false }) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(null);
  if (jingHongPending) return <div className="bt-hint">已破境：这一招化为惊鸿一式</div>;
  if (!canBreak) return null;
  if (!open) return <button type="button" className="bt-break" onClick={() => setOpen(true)}>破 境</button>;
  return (
    <div className="bt-choose">
      <button type="button" className="bg-back" onClick={() => { setOpen(false); setArmed(null); }} aria-label="收回">回</button>
      {formOptions.map((f) => (
        <button key={f.id} type="button" className="bg-card bt-card" data-form={f.id} data-armed={armed === f.id}
          onClick={() => { if (armed !== f.id) { setArmed(f.id); return; } setOpen(false); setArmed(null); onBreak?.(f.id); }}>
          <span className="bg-card-name">{f.name}</span>
          <span className="bg-card-eff">得：{f.gain}</span>
          <span className="bg-card-foot">{armed === f.id ? "再点一下入相" : `失：${f.loss}`}</span>
        </button>
      ))}
    </div>
  );
}

// 入相过场：压暗、墨晕开、相名落下；点一下跳过
export function BreakthroughCutIn({ cutIn, onDone }) {
  if (!cutIn) return null;
  return (
    <div className="bt-cutin" data-side={cutIn.side} role="presentation" onClick={onDone}
      onAnimationEnd={(e) => { if (e.target === e.currentTarget) onDone?.(); }}>
      <span className="bt-cutin-ink" aria-hidden="true" />
      <span className="bt-cutin-name">{cutIn.name}</span>
    </div>
  );
}
