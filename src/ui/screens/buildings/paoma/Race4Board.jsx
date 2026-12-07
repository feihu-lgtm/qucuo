// 切片 5·跑马大会 2.0 四段策略板：起跑 → 河滩 → 山弯 → 冲刺，每段四选一（抢道/跟风/护马/冲刺）。
// 逐段显示所选打法靠哪一维、成功率阈值、段后体力；体力见底、冲刺体力不足、河滩撒瓦、
// 同场骑手使绊子都提前写明。预估与正式结算同一入参同一函数（store/paomaRaceView.js），只算不写。
// 零内联 style：体力条用 SVG 属性画；颜色只取 tokens。
import React from "react";
import {
  RACE4_EXHAUSTED, RACE4_SEGMENT_NAMES, RACE4_SPRINT_MIN, RACE4_TACTIC_IDS, RACE4_TACTIC_INFO,
} from "../../../../store/paomaRaceView.js";
import "./paoma.css";

function StaminaBar({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <svg className="pm-bar" data-low={pct < RACE4_EXHAUSTED} viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
      <rect className="pm-bar-track" width="100" height="3" />
      <rect className="pm-bar-fill" width={pct} height="3" />
    </svg>
  );
}

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

function SegmentRow({ index, seg, tactic, onPick }) {
  const info = RACE4_TACTIC_INFO[tactic];
  const notes = [];
  if (seg.forcedFail) notes.push(`体力不足 ${RACE4_SPRINT_MIN}，冲刺必失手`);
  else if (seg.staminaAfter < RACE4_EXHAUSTED) notes.push(`段后体力不足 ${RACE4_EXHAUSTED}，下一段判定 -20`);
  if (seg.scatterRisk) notes.push(`河滩撒瓦 ${seg.scatterRisk}% · 护马可避`);
  if (seg.tripRisk) notes.push(`对抗段被使绊子 ${seg.tripRisk}%（吃绊体力 -10）`);
  // 条件告警：前序对抗段真吃了绊，本段会怎样（同一结算函数重跑得出，不是估摸）
  for (const w of seg.tripWarnings || []) {
    notes.push(w.kind === "sprintFail"
      ? `若${w.from}段被使绊子（${w.chance}%），到这段体力不足 ${RACE4_SPRINT_MIN}，冲刺必失手`
      : `若${w.from}段被使绊子（${w.chance}%），这段后体力跌破 ${RACE4_EXHAUSTED}，下一段判定 -20`);
  }
  return (
    <div className="pm-seg">
      <div className="pm-seg-h">
        <span className="pm-seg-name">{index + 1} · {RACE4_SEGMENT_NAMES[index]}</span>
        <span className="pm-dim">{info.label}靠{info.stat} · 得手 {signed(info.gain)} / 失手 {signed(info.fail)} · 体力 {signed(info.stamina)}</span>
      </div>
      <div className="pm-opts" role="radiogroup" aria-label={`${RACE4_SEGMENT_NAMES[index]}打法`}>
        {RACE4_TACTIC_IDS.map(id => (
          <button type="button" key={id} role="radio" aria-checked={id === tactic} className="pm-op" data-on={id === tactic}
            onClick={() => onPick(index, id)}>{RACE4_TACTIC_INFO[id].label}</button>
        ))}
      </div>
      <div className="pm-seg-foot">
        <span className="pm-tag">无绊估算</span>
        <span>成功率 <b className={seg.forcedFail ? "pm-danger" : "pm-gold"}>{seg.rate}%</b></span>
        <span>段后体力 {seg.staminaAfter}</span>
        <StaminaBar value={seg.staminaAfter} />
      </div>
      {notes.length > 0 && <div className="pm-warn">{notes.join("；")}</div>}
    </div>
  );
}

function Race4Board({ plan, tactics, onPick }) {
  if (!plan) return null;
  return (
    <div className="pm-board" aria-label="四段策略赛">
      <div className="pm-board-h">
        <span>坐骑 {plan.horse ? `${plan.horse.label}（坐骑加成 ${signed(plan.horse.bonus)}）` : "未备"}</span>
        <span>起跑体力 {plan.startStamina}</span>
        <span>{plan.horseFed ? "已喂料 +6" : "未喂料"}</span>
        {plan.meiduoPrepDone && <span>梅朵备赛 · 起跑 +10%</span>}
        <span>魁首线 {plan.championScore}</span>
      </div>
      <div className="pm-dim">逐段成功率与段后体力为{plan.estimate || "无绊估算"}：按不撒瓦、不被使绊子算；意外的几率与后果在各段下单列。</div>
      <div className="pm-dim">同场：{plan.field.join("、")}{plan.trippers.length ? `；会使绊子：${plan.trippers.join("、")}` : ""}{plan.spook ? `；${plan.spook}在场，坐骑记恨要惊` : ""}</div>
      {plan.segments.map((seg, i) => <SegmentRow key={RACE4_SEGMENT_NAMES[i]} index={i} seg={seg} tactic={tactics[i]} onPick={onPick} />)}
    </div>
  );
}

export { Race4Board };
