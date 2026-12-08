// MAIL-1 任务栏行程（设计稿 §六）：顶部「待赴约 / 邀约会面」分组与「行程」页签（纯展示，喂 itineraryView 一帧即可渲染）。
// 色调：soon 黄（6 时辰内开始）、late 红（等候时段内人不在约定处）、arrived 绿（人在等 / 已在场）、missed 灰。
// 零内联样式，颜色只取令牌；组件写成普通 function、文件末尾统一导出。
import React from "react";
import "./itinerary.css";

const TONE_NOTE = Object.freeze({ late: "再不去就误了", arrived: "人在等", soon: "快到时辰了", missed: "没赶上", normal: "" });

function timeNote(item) {
  if (item.ongoing) return "正在办";
  if (item.status === "pending") return item.hoursLeft === 0 ? "此刻开始" : `还有 ${item.hoursLeft} 时辰`;
  if (item.status === "arrived") return `再等 ${item.hoursToEnd} 时辰`;
  if (item.status === "met") return "已见上";
  if (item.status === "missed") return "已错过";
  return "";
}

function ItineraryRow({ item }) {
  return (
    <div className="itin-row" data-tone={item.tone} data-kind={item.kind}>
      <span className="itin-kind">{item.kindLabel}</span>
      <span className="itin-main">
        <span className="itin-who">{item.npcName || item.note}</span>
        <span className="itin-place">{item.place}</span>
      </span>
      <span className="itin-time">
        {timeNote(item)}
        {TONE_NOTE[item.tone] && item.tone !== "missed" && <small>{TONE_NOTE[item.tone]}</small>}
      </span>
    </div>
  );
}

function ItineraryTop({ view, onShowAll }) {
  if (!view.top.length) return null;
  return (
    <div className="itin-top" aria-label="待赴约与邀约会面">
      <div className="panel-sec-label">待赴约 / 邀约会面</div>
      {view.top.map(item => <ItineraryRow key={item.id} item={item} />)}
      {view.topOverflow > 0 && (
        <button type="button" className="itin-more" onClick={onShowAll}>另有 {view.topOverflow} 条，见行程</button>
      )}
    </div>
  );
}

function ItineraryList({ view }) {
  if (!view.all.length) return <div className="quest-empty-hint">眼下没有约下的行程。飞鸽约人、应下邀约或赶赴盛事，都会记在这里。</div>;
  return (
    <div className="itin-list" aria-label="行程">
      {view.all.map(item => <ItineraryRow key={item.id} item={item} />)}
    </div>
  );
}

export { ItineraryTop, ItineraryList };
