// 切片 2·组织者后台界面（地宫插件内；主干经门面 dungeonPlugin.loadScreen 懒加载 OrganizerHost）：
// 「红白喜事总管（8 维）」与「跑马会首（8+3 维）」切换；单行条状配置器 + 右栏认购簿 + 底部盈亏与暗流总账条。
// 定后台与招商唱账走处理器（handleOrganizerSetup/Vendors、handlePaomaFair 的 organizerSetup/Vendors），
// 判门与落账在后端重裁；这里的数字全部是同函数预演。
import React, { useMemo, useState } from "react";
import { ModalShell } from "../../../../../ui/primitives/index.js";
import { useGameStore } from "../../../../../store/gameStore.js";
import { closeOrganizer, openOrganizer, useSessionUi } from "../../../../../store/sessionUiStore.js";
import { draftConfig, feastDraftFor, organizerTargets, previewOrganizer } from "./organizerView.js";
import { BuyerBook, LedgerBar, OrganizerConfigurator } from "./OrganizerParts.jsx";
import "./organizer.css";

function OrganizerBody({ mode, target, state, handlers, onMode, onTarget }) {
  // 换类别或换场次时由外层按 key 重挂本组件，草稿随之重起
  const [config, setConfig] = useState(() => (mode === "paoma" ? draftConfig("paoma") : feastDraftFor(state, target?.id)));
  const preview = useMemo(() => (target ? previewOrganizer(state, { mode, id: target.id, config, monthIndex: target.monthIndex }) : null), [state, mode, target, config]);
  const targets = organizerTargets(state);
  const record = target;
  // 已定后台：配置器展示存档里的配置并锁住；只有未定时才用本地草稿（Review 修）
  const locked = preview ? preview.source !== "draft" : true;
  const shown = locked && preview ? preview.config : config;
  const setup = () => (mode === "paoma" ? handlers.handlePaomaFair?.("organizerSetup", { config }) : handlers.handleOrganizerSetup?.(target.id, config));
  const vendors = () => (mode === "paoma" ? handlers.handlePaomaFair?.("organizerVendors", { monthIndex: target.monthIndex }) : handlers.handleOrganizerVendors?.(target.id));
  const setupBlock = locked ? "后台已经定过了——一言既出，驷马难追"
    : mode === "paoma" && !target?.current ? "往届会期已过，只能补结招商账"
      : !preview?.valid ? preview?.errors[0] : !preview.affordable ? `垫付加聘金共 ${preview.dueNow} 两，腰包掏不出` : null;
  return (
    <div className="og-body">
      <div className="og-modes" role="tablist" aria-label="后台类别">
        <button type="button" role="tab" className="og-mode" aria-selected={mode === "feast"} onClick={() => onMode("feast")}>红白喜事总管 · 8 维</button>
        <button type="button" role="tab" className="og-mode" aria-selected={mode === "paoma"} onClick={() => onMode("paoma")}>跑马会首 · 8+3 维</button>
      </div>
      {mode === "feast" && (
        <div className="og-targets">
          {targets.feasts.length === 0 && <span className="og-dim">眼下没有正在办的红白喜事。</span>}
          {targets.feasts.map(f => (
            <button type="button" key={f.id} className="og-op" data-on={f.id === target?.id} onClick={() => onTarget(f.id)}>
              {f.district}{f.kindLabel}{f.configured ? " · 已定" : ""}{f.here ? "" : " · 不在场"}
            </button>
          ))}
        </div>
      )}
      {mode === "paoma" && (
        <div className="og-targets">
          {targets.editions.map(e => (
            <button type="button" key={e.id} className="og-op" data-on={e.id === target?.id} onClick={() => onTarget(e.id)}>
              第 {e.monthIndex} 届{e.current ? "（当届）" : "（往届未结账）"}{e.configured ? " · 已定" : ""}{e.ended ? " · 已散" : ""}
            </button>
          ))}
        </div>
      )}
      {preview && (
        <>
          <div className="og-main">
            <OrganizerConfigurator mode={mode} config={shown} preview={preview} money={state.char?.money ?? 0} onChange={setConfig} locked={locked} />
            <BuyerBook preview={preview} />
          </div>
          <LedgerBar preview={preview} />
          <div className="og-actions">
            <span className="og-act">
              <button type="button" className="og-btn" data-variant="primary" disabled={Boolean(setupBlock)} onClick={setup}>定下后台</button>
              <small className="og-dim">{setupBlock || `耗 2 时辰；垫付 ${preview.advance} 两${preview.judgeFee ? `、聘金 ${preview.judgeFee} 两` : ""}即刻从腰包扣；定下不可再改`}</small>
            </span>
            <span className="og-act">
              <button type="button" className="og-btn" disabled={!locked || record?.settled} onClick={vendors}>招商唱账结算</button>
              <small className="og-dim">{record?.settled ? "招商已结算（认购簿为存档实账）" : locked ? (preview?.ended ? "会期已散：不再招新，只按垫付与拨银对冲硬开支清账" : "认购簿一出即定；结余归你，超支自掏腰包") : "先定后台"}</small>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function OrganizerScreen({ handlers = {} }) {
  const open = useSessionUi((s) => s.organizerOpen);
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const char = useGameStore((s) => s.char);
  const time = useGameStore((s) => s.time);
  const paomaFestival = useGameStore((s) => s.paomaFestival);
  const state = useMemo(() => ({ varTree, room, char, time, paomaFestival }), [varTree, room, char, time, paomaFestival]);
  if (!open) return null;
  const targets = organizerTargets(state);
  const target = open.mode === "feast"
    ? (targets.feasts.find((f) => f.id === open.id) || targets.feasts[0] || null)
    : (targets.editions.find((e) => e.id === open.id) || targets.editions[0]);
  // 类别页签守卫：点当前已激活的类别不动——否则选中场次被清空、非首场盛事跳回第一场、组件重挂丢掉未保存的编辑（Review 修）
  return (
    <ModalShell title="组织者后台" onClose={closeOrganizer} layer="screen" panelClassName="organizer-panel">
      <OrganizerBody key={`${open.mode}|${target?.id || ""}`} mode={open.mode} target={target} state={state} handlers={handlers}
        onMode={(mode) => { if (mode !== open.mode) openOrganizer(mode, null); }}
        onTarget={(id) => openOrganizer(open.mode, id)} />
    </ModalShell>
  );
}

export { OrganizerBody, OrganizerScreen };
