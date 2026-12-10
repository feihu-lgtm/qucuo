// 副本三栏外壳的共用零件：人物行、顶开关、退出确认、战备段。地宫与盛事两种外壳都用这一套，
// 只有地图块与事件段各换各的内容（设计稿第七节修订二：外框不变，事件段换内容）。
import React, { useEffect, useRef, useState } from "react";
import { ModalShell } from "../../../../ui/primitives/index.js";

function PersonRow({ p }) {
  return (
    <li className="dsh-person" data-hostile={p.hostile ? "" : undefined}>
      <span className="dsh-person-name">{p.name}</span>
      {p.tag && <span className="dsh-person-tag">{p.tag}</span>}
      {p.checkedIn && <span className="dsh-person-checkin">游走签入</span>}
    </li>
  );
}

export function ExitConfirm({ policy, name, onStay, onLeave }) {
  const verb = policy.mode === "pause" ? "暂离" : "撤退结算";
  return (
    <ModalShell title={`离开${name}`} onClose={onStay} layer="top" panelClassName="dsh-exit-panel">
      <dl className="dsh-exit-lines">
        {policy.consequences.map((l) => (
          <div key={l.k} className="dsh-exit-line"><dt>{l.k}</dt><dd>{l.v}</dd></div>
        ))}
      </dl>
      <div className="dsh-exit-actions">
        <button type="button" className="dsh-btn" onClick={onStay}>留下</button>
        <button type="button" className="dsh-btn" data-primary="" onClick={onLeave}>{verb}</button>
      </div>
    </ModalShell>
  );
}

export function SwitchRow({ view, onExit }) {
  const { exitPolicy: policy, meta } = view;
  const label = policy.mode === "pause" ? "暂离" : "退出";
  const blocked = policy.inCombat || !policy.canLeaveHere;
  return (
    <div className="dsh-switch" data-blocked={blocked ? "" : undefined}>
      <div className="dsh-switch-row">
        <span className="dsh-switch-cur">当前</span>
        <span className="dsh-switch-name">{meta.name}</span>
        <button type="button" className="dsh-switch-exit" disabled={blocked} onClick={onExit}>{label}</button>
      </div>
      <span className="dsh-switch-note" data-warn={policy.inCombat ? "" : undefined}>
        {policy.inCombat ? "战局未了，脱身不得"
          : !policy.canLeaveHere ? "走到入口或已通的出口才能撤出"
          : policy.mode === "pause" ? "暂离后进度保留，随时可再进" : "撤出即按撤退结算这一趟"}
      </span>
    </div>
  );
}

export function GearSection({ lock, summary, renderGear, openSignal }) {
  const [open, setOpen] = useState(false);
  // 捡到新装备或打完一场后自动展开一次（设计稿第七节修订二）
  const seen = useRef(openSignal);
  useEffect(() => {
    if (openSignal !== seen.current) { seen.current = openSignal; setOpen(true); }
  }, [openSignal]);
  return (
    <div className="dsh-gear" data-open={open ? "" : undefined}>
      <button type="button" className="dsh-gear-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="dsh-gear-label">战备</span>
        {lock.inCombat && <span className="dsh-seal" aria-hidden="true">封</span>}
        <span className="dsh-gear-summary">{summary}</span>
        <span className="dsh-gear-more">{open ? "收起" : "展开"}</span>
      </button>
      {open && (
        <div className="dsh-gear-body">
          {lock.inCombat && <p className="dsh-seal-note">这一合打完之前，阵容、武学与行头都动不得。收刀后自己解封。</p>}
          {renderGear?.(lock)}
        </div>
      )}
    </div>
  );
}

// 战备摘要一行：出战的人 · 攻击那一门武学 · 兵器（设计稿第七节修订二）
export const gearSummaryOf = ({ inv = [], skills = [] } = {}, companionState) => {
  const mate = Object.values(companionState || {}).find((c) => c?.unlocked && c?.active && !c?.stationed)?.label;
  const attack = (skills || []).find((sk) => sk?.active && sk?.moveType === "攻击")?.name;
  const weapon = (inv || []).find?.((it) => it?.equipped && it?.category === "weapon")?.name;
  return [mate ? `${mate}出战` : "独自上阵", attack, weapon].filter(Boolean).join(" · ");
};


/** 当前同处 / 随行同伴两段（留守的同伴另写一行）：地宫与盛事共用 */
export function PeopleGroups({ people, emptyHere = "这一格眼下没有别人" }) {
  return (
    <>
      <div className="dsh-group">
        <span className="dsh-label">当前同处</span>
        {people.here.length
          ? <ul className="dsh-people">{people.here.map((p) => <PersonRow key={p.name} p={p} />)}</ul>
          : <p className="dsh-empty">{emptyHere}</p>}
      </div>
      <div className="dsh-group">
        <span className="dsh-label">随行同伴</span>
        {people.party.length
          ? <ul className="dsh-people">{people.party.map((p) => <PersonRow key={p.name} p={p} />)}</ul>
          : <p className="dsh-empty">孤身一人</p>}
        {people.left.map((l) => <p key={l.name} className="dsh-note">{l.name}留守{l.where}，副本里召不回来</p>)}
      </div>
    </>
  );
}
