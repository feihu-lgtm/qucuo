// MAIL-3 任务卡「来信催促」角标（设计稿 §四）：封次越高颜色越深；点开见催信摘要与「回信」入口（跳到与写信人的书信往来）。
// 零内联样式，颜色只取令牌。
import React from "react";
import { setCenterView, setLetterContact } from "../../../store/sessionUiStore.js";
import "./itinerary.css";

const LEVEL_LABEL = ["", "提醒", "着急", "最后通牒"];

function NudgeBadge({ nudge }) {
  const reply = () => { setCenterView("letters"); setLetterContact(nudge.npcName); };
  return (
    <details className="nudge-badge" data-level={nudge.level}>
      <summary className="nudge-badge-head">
        <span className="nudge-badge-tag">来信催促 · {LEVEL_LABEL[nudge.level] || `第${nudge.level}封`}</span>
        <span className="nudge-badge-who">{nudge.npcName}{nudge.read ? "" : " · 未读"}</span>
      </summary>
      <div className="nudge-badge-body">
        <p>{nudge.summary}</p>
        <button type="button" className="nudge-badge-reply" onClick={reply}>回信</button>
      </div>
    </details>
  );
}

export { NudgeBadge };
