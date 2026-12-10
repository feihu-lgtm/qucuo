// 切片 3·盛事仪程与 13×13 副本（纯展示，喂 ceremonyView 一帧即可渲染、可单测）。
// 夜色精修：细线网格、3px 共享双计量细条、文字细线页签；零内联 style（条用 SVG 属性、格子用 data-*），
// 颜色只取 tokens（--hairline / --bg-item / --accent，即规格书指定的网格线、格底与朱红三色）。
// 组件写成普通 function、文件末尾统一导出。
import React from "react";
import { CEREMONY_ENTRANCES, ENTRANCE_LABELS } from "./ceremonyView.js";

function MeterBar({ meter }) {
  const pct = meter.max > 0 ? Math.max(0, Math.min(100, (meter.value / meter.max) * 100)) : 0;
  return (
    <div className="cm-meter">
      <div className="cm-row-h"><span>{meter.key}</span><span className="cm-num">{meter.value} / {meter.max}</span></div>
      <svg className="cm-bar" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
        <rect className="cm-bar-track" width="100" height="3" />
        <rect className="cm-bar-fill" width={pct} height="3" />
      </svg>
    </div>
  );
}

function CeremonyClock({ view }) {
  return (
    <div className="cm-clock" aria-label="仪程钟">
      <div className="cm-steps">
        {view.stages.map(stage => (
          <span key={stage.id} className="cm-step" data-phase={stage.phase}>{stage.label}<small>{stage.hours} 时辰</small></span>
        ))}
      </div>
      <div className="cm-row-h cm-dim">
        <span>当前「{view.stageLabel}」· 余 {view.clock.hoursLeft} 时辰到点；未办完的仪程每件扣礼数</span>
        <span>{view.status === "running" ? "仪程进行中" : "已散席"}</span>
      </div>
      <div className="cm-rooms">
        {view.stages.filter((stage) => stage.rooms.length > 0).map(stage => (
          <span key={stage.id} data-open={stage.phase === "current"}>{stage.rooms.join("、")}（{stage.label}段）{stage.phase === "current" ? "开" : "闭"}</span>
        ))}
      </div>
    </div>
  );
}

function EntranceTabs({ view, entrance, onEntrance }) {
  const room = (key) => view.grid.entrances[key];
  return (
    <div className="cm-tabs" role="tablist" aria-label="三入口视角">
      {CEREMONY_ENTRANCES.map(key => (
        <button type="button" role="tab" key={key} className="cm-tab" aria-selected={key === entrance} onClick={() => onEntrance(key)}>
          {ENTRANCE_LABELS[key]}<small>{room(key)}</small>
        </button>
      ))}
    </div>
  );
}

function CeremonyGrid({ view, entrance }) {
  const size = view.grid.size;
  const at = new Map(view.grid.cells.map((c) => [`${c.x},${c.y}`, c]));
  const rows = Array.from({ length: size }, (_, y) => y);
  return (
    <div className="cm-grid-wrap">
      <div className="cm-grid" role="grid" aria-label={`${size}×${size} 盛事副本`}>
        {rows.map(y => rows.map(x => {
          const cell = at.get(`${x},${y}`);
          if (!cell) return <i key={`${x},${y}`} data-kind="void" />;
          return (
            <i key={cell.name} data-kind={cell.kind} data-open={cell.open} data-boss={cell.boss} data-entrance={cell.entrance || undefined}
              data-here={cell.entrance === entrance} title={`${cell.name}${cell.stageLabel ? `（${cell.stageLabel}段限时）` : ""}${cell.open ? "" : " · 未开"}`} />
          );
        }))}
      </div>
      <div className="cm-legend">
        <span><i data-here="true" />你的入口</span><span><i data-entrance="participant" />三入口</span>
        <span><i data-boss="true" />压轴正堂</span><span><i data-kind="ceremony_stage" data-open="false" />限时房未开</span>
      </div>
    </div>
  );
}

function CustomsTags({ view }) {
  if (!view.customs) return null;
  return (
    <div className="cm-customs">
      <span className="cm-label">风俗 · {view.customs.faction}</span>
      {view.customs.taboos.length
        ? view.customs.taboos.map(t => <span key={t} className="cm-taboo">禁 · {t}</span>)
        : <span className="cm-dim">无忌口</span>}
      {view.customs.banquet.length > 0 && <span className="cm-dim">必备席面：{view.customs.banquet.join("、")}</span>}
    </div>
  );
}

function ActionButton({ label, block, onClick, primary = false }) {
  return (
    <span className="cm-act">
      <button type="button" className="cm-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="cm-dim">{block}</small>}
    </span>
  );
}

function RitePanel({ view, onRite, onBiwu }) {
  const biwu = view.actions.biwu;
  return (
    <section className="cm-sec" aria-label="本段仪程">
      <h3 className="cm-sec-label">本段仪程 · {view.stageLabel}</h3>
      {biwu && (biwu.won
        ? <span className="cm-done">擂台车轮战已胜 · 可办「擂台」</span>
        : <div className="cm-line"><ActionButton label="登台 · 车轮战挑擂" block={biwu.challenge} onClick={onBiwu} primary /></div>)}
      {view.actions.rites.length === 0 && <p className="cm-dim">这一段没有须办的仪程。</p>}
      {view.actions.rites.map(rite => (rite.done
        ? <span key={rite.id} className="cm-done">{rite.id} · 已办</span>
        : <ActionButton key={rite.id} label={`办「${rite.id}」`} block={rite.block} onClick={() => onRite(rite.id)} />))}
    </section>
  );
}

function ParticipantPanel({ view, handlers }) {
  const a = view.actions;
  return (
    <section className="cm-sec" aria-label="参与者">
      <h3 className="cm-sec-label">参与者 · {view.host}</h3>
      {a.sendRegards && <ActionButton label="人不到礼到 · 捎礼" onClick={() => handlers.handleSendRegards?.(view.id)} />}
      {a.gifts && (
        <div className="cm-line"><span className="cm-label">随礼（本场累计 {a.giftedTotal} / 100 两）</span>
          {a.gifts.map(g => <ActionButton key={g.label} label={`${g.label} ${g.amount} 两`} block={g.block} onClick={() => handlers.handleWeddingGift?.(view.id, g.amount)} />)}
        </div>
      )}
      {a.toasts && (
        <div className="cm-line"><span className="cm-label">敬酒</span>
          {a.toasts.map(t => (t.done
            ? <span key={t.name} className="cm-done">{t.name} · 已敬</span>
            : <ActionButton key={t.name} label={`敬${t.name}`} block={t.block} onClick={() => handlers.handleWeddingToast?.(view.id, t.name)} />))}
        </div>
      )}
      {view.funeral && (
        <div className="cm-line"><span className="cm-label">{view.funeral.burial ? `${view.funeral.burial} · ` : ""}逝者 {view.funeral.deceased}</span>
          {view.funeral.mourned ? <span className="cm-done">已吊唁</span> : <ActionButton label="灵前吊唁" block={a.mourn} onClick={() => handlers.handleFuneralMourn?.(view.id)} />}
          <ActionButton label="分家听遗嘱" block={a.inheritance} onClick={() => handlers.handleInheritance?.(view.id)} />
        </div>
      )}
    </section>
  );
}

// kitchenLabel：在副本外壳里会场没有灶，按钮写成「暂离去灶台」；旧弹窗沿用原名
function ArtisanPanel({ view, handlers, onKitchen, kitchenLabel = "去灶棚开灶（驻灶营业）" }) {
  return (
    <section className="cm-sec" aria-label="掌勺者">
      <h3 className="cm-sec-label">掌勺者 · 灶棚</h3>
      <div className="cm-line">
        <ActionButton label={kitchenLabel} onClick={onKitchen} primary />
        <ActionButton label="掌勺三巡" block={view.actions.banquet} onClick={() => handlers.handleBanquetRound?.(view.id)} />
      </div>
      {view.customs?.banquet.length > 0 && <p className="cm-dim">席面须上齐：{view.customs.banquet.join("、")}；缺一道扣礼数。</p>}
    </section>
  );
}

function OrganizerPanel({ view, onOrganizer }) {
  return (
    <section className="cm-sec" aria-label="组织者">
      <h3 className="cm-sec-label">组织者 · 礼账台</h3>
      {onOrganizer && <div className="cm-line"><ActionButton label="打开组织者 8 维后台" onClick={onOrganizer} primary /></div>}
      {view.meterLog.length === 0 && <p className="cm-dim">计量条还没动过。</p>}
      {view.meterLog.map(log => (
        <div key={`${log.hour}-${log.key}-${log.reason}`} className="cm-row-h cm-log">
          <span>{log.reason || "仪程"}</span><span className={log.delta >= 0 ? "cm-good" : "cm-danger"}>{log.key} {log.delta >= 0 ? "+" : ""}{log.delta}</span>
        </div>
      ))}
      <p className="cm-dim">三入口共用这两条计量：哪一边办砸了，场面与礼数一起掉。</p>
    </section>
  );
}

// 压轴四路：A 文解、B 武解为真实动作（处理器内重裁落账）；C 旁观、D 离席不落账，压轴按仪程钟自然走。
function ClimaxBar({ view, handlers, onLeave }) {
  const c = view.climax;
  if (!c) return null;
  const a = view.actions;
  const feud = c.type === "feud";
  return (
    <section className="cm-climax" aria-label="压轴冲突" data-live={c.live} data-resolved={c.resolved}>
      <div className="cm-climax-line" data-tone="bright">{c.title}{c.resolved ? " · 已了结" : c.live ? " · 正在压轴" : " · 未到压轴段"}</div>
      <div className="cm-climax-line" data-tone="dim">{c.line}</div>
      {!c.resolved && (
        <div className="cm-ways">
          <ActionButton label={feud ? "A 说退（血债说不退）" : c.type === "debt" ? `A 当众还清 ${c.demand} 两` : "A 文解 · 说退"} block={feud ? c.talkBlock.reason : a.climaxTalk}
            onClick={() => handlers.handleClimaxTalk?.(view.id)} />
          <ActionButton label={feud ? "B 血债血偿 · 动武" : "B 武解 · 车轮战"} block={feud ? a.feud : a.climaxFight} primary
            onClick={() => (feud ? handlers.handleFeudFight?.(view.id) : handlers.handleClimaxFight?.(view.id))} />
          <span className="cm-way-note">C 冷眼旁观：不出手，压轴随仪程钟走完</span>
          <ActionButton label="D 离席" onClick={onLeave} />
        </div>
      )}
    </section>
  );
}

export { MeterBar, CeremonyClock, EntranceTabs, CeremonyGrid, CustomsTags, RitePanel, ParticipantPanel, ArtisanPanel, OrganizerPanel, ClimaxBar };
