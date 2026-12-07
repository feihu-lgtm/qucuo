// ARC-5 大地图局势枢纽徽章（SVG 片段，挂在 ClickableMap 的据点节点上方）：严重度色点 + 阶段名，锚点据点加粗描边并标「锚」。
// 不压据点名（画在节点框上方），点它只开局势详情、不触发赶路（stopPropagation）；外圈透明热区便于手机点按。
// 挂 ClickableMap 的免拖拽标记 data-map-node-hit-target，按下时也不冒泡，否则地图会在 pointerDown 抢走指针进入拖拽、点不开。
// 键盘可达：Tab 聚焦，Enter / 空格打开。
import React from "react";

export const SEVERITY_LABEL = Object.freeze({ critical: "危急", tense: "紧张", watch: "留意", settled: "已定", calm: "平静" });

export function badgeLabelOf(badge) {
  if (!badge) return "";
  return badge.isAnchor ? `${badge.stageLabel}·锚` : String(badge.stageLabel || "");
}

export default function HubBadgeMark({ badge, pos = {}, onOpen }) {
  if (!badge) return null;
  const { cx = 0, cy = 0, ph = 0 } = pos;
  const label = badgeLabelOf(badge);
  const w = Math.max(40, label.length * 11 + 18);
  const h = 16;
  const x = cx - w / 2;
  const y = cy - ph / 2 - h - 4;
  const open = (e) => { e.stopPropagation(); onOpen?.(badge.hubId); };
  const onKeyDown = (e) => {
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
    e.preventDefault();
    open(e);
  };
  return (
    <g className="whub-badge" data-severity={badge.severity} data-anchor={badge.isAnchor ? "true" : "false"} data-map-node-hit-target=""
      role="button" tabIndex={0} aria-label={`局势 ${badge.shortName}：${badge.stageLabel}（${SEVERITY_LABEL[badge.severity] || badge.severity}）`}
      onClick={open} onKeyDown={onKeyDown} onPointerDown={(e) => e.stopPropagation()}>
      <rect className="whub-badge-hit" x={x - 6} y={y - 8} width={w + 12} height={h + 14} />
      <rect className="whub-badge-pill" x={x} y={y} width={w} height={h} rx="8" />
      <circle className="whub-badge-dot" cx={x + 9} cy={y + h / 2} r="3.5" />
      <text className="whub-badge-text" x={x + 16} y={y + h / 2 + 1} dominantBaseline="middle">{label}</text>
    </g>
  );
}
