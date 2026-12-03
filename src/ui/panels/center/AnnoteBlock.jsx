// 批语栏（夜色精修 §四·暗线）：只展示 roundNotes 里的真实回合数据——
// 差值（前→后）与判官/听意/场记摘要，楷体、两字类名起头、数字增减照色板上色。
// 数据源只有一个：gameStore.roundNotes[turn]（commitRound 同事务落盘）。

import { useGameStore } from "../../../store/gameStore.js";
import { useSessionUi } from "../../../store/sessionUiStore.js";

const BRIEF_SET = new Set(["好感", "心账", "数值", "队友", "事实", "威望", "起居"]);

function Delta({ from, to }) {
  if (typeof from !== "number" || typeof to !== "number") return null;
  const diff = to - from;
  if (!diff) return null;
  return (
    <span className={diff > 0 ? "annote-delta annote-delta--up" : "annote-delta annote-delta--dn"}>
      {`${from}→${to}`}
    </span>
  );
}

function BriefRow({ note }) {
  return (
    <div className="annote-row">
      <span className="annote-cls">{note.cls}</span>
      <span className="annote-label">{note.label}</span>
      <Delta from={note.from} to={note.to} />
      {typeof note.from !== "number" && <span className="annote-text">{note.text}</span>}
    </div>
  );
}

function DetailRows({ detail }) {
  const rows = [];
  const intake = detail?.["听意"];
  if (intake?.actions?.length) {
    rows.push(
      <div className="annote-row" key="听意">
        <span className="annote-cls">听意</span>
        <span className="annote-text">{intake.actions.map((a) => `${a.kind}${a.target && a.target !== "无" ? `·${a.target}` : ""}`).join("、")}</span>
      </div>,
    );
  }
  const verdict = detail?.["定案"];
  if (verdict) {
    const bits = [];
    if (verdict.causalTier != null) bits.push(`因果档 ${verdict.causalTier}`);
    bits.push(`事实 ${verdict.facts?.length || 0} 条`);
    if (verdict.warrantsCount) bits.push(`券 ${verdict.warrantsCount} 张`);
    rows.push(
      <div className="annote-row" key="定案">
        <span className="annote-cls">定案</span>
        <span className="annote-text">{bits.join("，")}</span>
      </div>,
    );
  }
  const budget = detail?.["授信"];
  if (budget) {
    rows.push(
      <div className="annote-row" key="授信">
        <span className="annote-cls">授信</span>
        <span className="annote-text">{Object.entries(budget).map(([k, v]) => `${k} ${v}`).join("，")}</span>
      </div>,
    );
  }
  const body = detail?.["体感"];
  if (body && (body.hp != null || body.money != null)) {
    const bits = [];
    if (body.hp != null) bits.push(`气血 ${body.hp}${body.maxHp != null ? `/${body.maxHp}` : ""}`);
    if (body.money != null) bits.push(`囊中 ${body.money} 两`);
    if (body.attire?.length) bits.push(`穿戴 ${body.attire.join("、")}`);
    rows.push(
      <div className="annote-row" key="体感">
        <span className="annote-cls">体感</span>
        <span className="annote-text">{bits.join("，")}</span>
      </div>,
    );
  }
  const souls = detail?.["活人"];
  if (souls?.length) {
    rows.push(
      <div className="annote-row" key="活人">
        <span className="annote-cls">活人</span>
        <span className="annote-text">{souls.map((s) => `${s.name}${s.favor != null ? ` ${s.favor}` : ""}`).join("、")}</span>
      </div>,
    );
  }
  const known = detail?.["知晓"];
  if (known?.length) {
    rows.push(
      <div className="annote-row" key="知晓">
        <span className="annote-cls">知晓</span>
        <span className="annote-text">{known.map((k) => k.witnesses.join("、")).join("；")}</span>
      </div>,
    );
  }
  return rows.length ? <>{rows}</> : null;
}

export function useAnnoteForTurn(turn) {
  const roundNotes = useGameStore((s) => s.roundNotes);
  const annoteMode = useSessionUi((s) => s.annoteMode);
  if (annoteMode === "off" || !Number.isFinite(turn)) return null;
  return roundNotes?.[turn] || null;
}

// count 给手机端「批 · N」用：档内实际会渲染的行数。
export function annoteCount(note, mode) {
  if (!note) return 0;
  const brief = (note.brief || []).filter((n) => BRIEF_SET.has(n.cls));
  if (mode !== "detail") return brief.length;
  let extra = 0;
  const d = note.detail || {};
  if (d["听意"]?.actions?.length) extra += 1;
  if (d["定案"]) extra += 1;
  if (d["授信"]) extra += 1;
  if (d["体感"]) extra += 1;
  if (d["活人"]?.length) extra += 1;
  if (d["知晓"]?.length) extra += 1;
  return brief.length + extra;
}

export default function AnnoteBlock({ note, mode, onHover }) {
  if (!note || mode === "off") return null;
  const brief = (note.brief || []).filter((n) => BRIEF_SET.has(n.cls));
  if (!brief.length && !(mode === "detail" && note.detail && Object.keys(note.detail).length)) return null;
  return (
    <div
      className="annote-block"
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
    >
      {brief.map((n, i) => <BriefRow key={`${n.cls}-${n.label}-${i}`} note={n} />)}
      {mode === "detail" && <DetailRows detail={note.detail} />}
    </div>
  );
}
