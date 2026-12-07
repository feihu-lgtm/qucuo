// ARC-5「狼曲与熊山口走走廊」等局势枢纽详情弹窗：阶段摘要、张力/阻滞、余几日决断、各方立场、可选路线，
// 突出第四野路子 o_player_broker（可行性、预估抽水、可牵线与缺席人物、两种斡旋模式按钮或受阻说明）。
// 数据只走 store/worldHubView.js；动作只走 buildingHandlers.handleWorldHub({hubId, optionId, brokerMode})。
// 手机端压过建筑全屏容器与大地图（worldHub.css 的 .whub-modal-root），关掉只撤这一层。
import React, { useMemo } from "react";
import ModalShell from "../../primitives/ModalShell.jsx";
import { gameStore, useGameStore } from "../../../store/gameStore.js";
import { closeWorldHub, useSessionUi } from "../../../store/sessionUiStore.js";
import { selectWorldHubs } from "../../../store/worldHubView.js";
import { SEVERITY_LABEL } from "../../components/worldHub/HubBadgeMark.jsx";
import "./worldHub.css";

const names = (list) => (list || []).map((a) => a?.name).filter(Boolean).join("、");

function SideCard({ side }) {
  return (
    <div className="whub-card">
      <div className="whub-card-title">{side.label}</div>
      {side.factions?.length > 0 && <div className="whub-line whub-dim">{side.factions.join("、")}</div>}
      {side.stance && <div className="whub-line">{side.stance}</div>}
      {side.activeActors?.length > 0 && <div className="whub-line whub-dim">出面的人：{names(side.activeActors)}</div>}
    </div>
  );
}

function OptionCard({ option, hubId, resolved, onAct }) {
  const go = () => onAct?.({ hubId, optionId: option.id });
  return (
    <div className="whub-card" data-done={option.done ? "true" : "false"}>
      <div className="whub-card-title">{option.label}</div>
      {option.summary && <div className="whub-line">{option.summary}</div>}
      {option.done ? <div className="whub-line">本轮已由这条路落锤。</div>
        : option.available && !resolved ? (
          <div className="whub-actions"><button type="button" className="whub-btn" onClick={go}>走这条路</button></div>
        ) : <div className="whub-line whub-block">{resolved ? "局势已定，无从再插手" : option.blockedReason || "条件还没齐"}</div>}
    </div>
  );
}

function BrokerCard({ broker, hubId, resolved, onAct }) {
  const state = broker.done ? "done" : broker.available && !resolved ? "ready" : "blocked";
  const modes = broker.modes?.length ? broker.modes : [{ id: null, label: broker.label, summary: "" }];
  return (
    <div className="whub-card whub-broker" data-done={broker.done ? "true" : "false"} data-state={state}>
      <div className="whub-card-title">{broker.label}<span className="whub-feas">{broker.feasibilityLabel}</span></div>
      <div className="whub-line">{broker.hint}</div>
      {modes.some((m) => Number.isFinite(m.cutEstimate)) ? modes.map((m) => (
        <div key={`quote-${m.id || "default"}`} className="whub-line whub-dim">{m.label}：预估抽水 {Number.isFinite(m.cutEstimate) ? m.cutEstimate : broker.cutEstimate} 两</div>
      )) : <div className="whub-line whub-dim">预估抽水 {broker.cutEstimate} 两</div>}
      {broker.activeActors?.length > 0 && <div className="whub-line whub-dim">可居中牵线：{names(broker.activeActors)}</div>}
      {broker.unavailableActors?.length > 0 && <div className="whub-line whub-block">缺席：{names(broker.unavailableActors)}</div>}
      {state === "ready" && (
        <div className="whub-actions">
          {modes.map((m) => (
            <button key={m.id || "default"} type="button" className="whub-btn" title={m.summary || undefined}
              onClick={() => onAct?.({ hubId, optionId: broker.optionId, ...(m.id ? { brokerMode: m.id } : {}) })}>
              {m.label}{Number.isFinite(m.cutEstimate) ? `（约 ${m.cutEstimate} 两）` : ""}
            </button>
          ))}
        </div>
      )}
      {state === "blocked" && <div className="whub-line whub-block">{resolved ? "局势已定，无从再插手" : broker.blockedReason || broker.hint}</div>}
    </div>
  );
}

// 纯展示（可单测）：hub 为 worldHubView 的枢纽视图模型
export function WorldHubDetail({ hub, onAct }) {
  if (!hub) return <div className="whub-body"><div className="whub-line whub-dim">这处局势已经散了。</div></div>;
  const resolved = !!hub.isResolved;
  const regular = (hub.options || []).filter((o) => o.kind !== "broker");
  return (
    <div className="whub-body" data-part="world-hub-detail">
      <div className="whub-head">
        <span className="whub-stage">{hub.stageLabel}</span>
        <span className="whub-sev" data-severity={hub.severity}>{SEVERITY_LABEL[hub.severity] || hub.severity}</span>
        {resolved && <span className="whub-dim">{hub.resolutionLabel || "已定局"}</span>}
      </div>
      {hub.stageSummary && <div className="whub-summary">{hub.stageSummary}</div>}
      <div className="whub-metrics">
        <span>张力 {hub.tensionScore}</span>
        <span>阻滞 {hub.blockageScore}</span>
        {!resolved && Number.isFinite(hub.daysRemaining) && <span>余 {hub.daysRemaining} 日决断</span>}
        {hub.brokerCutSilver > 0 && <span>已落袋抽水 {hub.brokerCutSilver} 两</span>}
      </div>
      <div>
        <div className="whub-section-title">第四条路</div>
        <BrokerCard broker={hub.broker} hubId={hub.id} resolved={resolved} onAct={onAct} />
      </div>
      {hub.sides?.length > 0 && (
        <div>
          <div className="whub-section-title">各方立场</div>
          {hub.sides.map((side) => <SideCard key={side.id} side={side} />)}
        </div>
      )}
      {regular.length > 0 && (
        <div>
          <div className="whub-section-title">可选路线</div>
          {regular.map((option) => <OptionCard key={option.id} option={option} hubId={hub.id} resolved={resolved} onAct={onAct} />)}
        </div>
      )}
    </div>
  );
}

export function WorldHubDrawer({ handlers = {} }) {
  const hubId = useSessionUi((s) => s.worldHubOpenId);
  const varTree = useGameStore((s) => s.varTree);
  const flags = useGameStore((s) => s.flags);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const hub = useMemo(() => (hubId ? selectWorldHubs(gameStore.getState()).find((h) => h.id === hubId) || null : null),
    [hubId, varTree, flags, char, time]);
  if (!hubId) return null;
  return (
    <ModalShell title={hub?.name || "局势"} onClose={closeWorldHub} layer="top" className="whub-modal-root" panelClassName="whub-panel">
      <WorldHubDetail hub={hub} onAct={handlers.handleWorldHub} />
    </ModalShell>
  );
}

export default WorldHubDrawer;
