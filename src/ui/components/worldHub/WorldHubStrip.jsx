// ARC-5 局势总览条（大地图顶部）：活跃枢纽按严重度排好逐条列出，点哪条开哪条的详情。无活跃枢纽不占位。
import React from "react";
import "../../screens/worldHub/worldHub.css";

export default function WorldHubStrip({ hubs = [], onOpen }) {
  if (!Array.isArray(hubs) || hubs.length === 0) return null;
  return (
    <div className="whub-strip" role="list" aria-label="局势总览">
      {hubs.map((h) => (
        <button key={h.id} type="button" role="listitem" className="whub-strip-item" data-severity={h.severity} onClick={() => onOpen?.(h.id)}>
          {h.brief}
        </button>
      ))}
    </div>
  );
}
