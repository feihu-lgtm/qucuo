// 切片 5·2v2 车轮战接力条：场上始终 ≤ 2v2（gauntlet FIELD_MAX），有人倒下即原位接替补，
// 不退界面不重载；气血与已用道具跨波带着走。只在敌方总人数超过场上上限时出现（≤2 人旧行为不变）。
// fieldMax 由对战屏传入（它已按 gauntlet 的 FIELD_MAX 装配场上人数），本组件不另连规则层。
import React from "react";
import "./gauntletRelay.css";

// 纯函数：从对战屏的本地态推出接力条读数（可单测）。
function gauntletRelayOf({ total, field = [], queue = [], fieldMax = 2 }) {
  if (!(total > fieldMax)) return null;
  const onField = field.filter((u) => u.alive !== false).length;
  return {
    total, onField, fieldMax,
    down: Math.max(0, total - onField - queue.length),
    queue: queue.map((u) => u.name),
  };
}

function GauntletRelay({ total, field, queue, fieldMax }) {
  const relay = gauntletRelayOf({ total, field, queue, fieldMax });
  if (!relay) return null;
  return (
    <div className="gt-relay" role="status" aria-label="车轮战接力">
      <span className="gt-relay-label">车轮战</span>
      <span>场上 {relay.onField} / {relay.fieldMax}</span>
      <span>敌方共 {relay.total} 人 · 已倒下 {relay.down}</span>
      {relay.queue.length > 0
        ? <span>替补：<span className="gt-queue">{relay.queue.map(name => <span key={name}>{name}</span>)}</span></span>
        : <span>替补已尽</span>}
      <span>气血与已用道具跨波带着走</span>
    </div>
  );
}

export { GauntletRelay, gauntletRelayOf };
