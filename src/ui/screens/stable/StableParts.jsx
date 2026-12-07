// PAOMA-2 马厩面板（纯展示，喂 paomaStableView 一帧即可渲染、可单测）：坐骑卡（六维细条、伤病、记仇与惊马、
// 借期、今日已喂/已歇）、选料喂马、歇蹄、换出赛马；三来源入手（相马买马、驯野马、暂借）。
// 动作一律走 handlePaomaStable(kind, payload)；禁用原因取视图（与后端 stableAction 同源）。
// 夜色精修：细线、SVG 细条、零内联 style、颜色只取 tokens；组件写成普通 function、文件末尾统一导出。
import React, { useState } from "react";
import { GRUDGE_MAX, SPOOK_RACE_PENALTY, STABLE_ROOMS } from "../../../store/paomaStableView.js";

function Bar({ value, max = 100, tone }) {
  const pct = Math.max(0, Math.min(100, Math.round((Number(value) / max) * 100)));
  return (
    <svg className="st-bar" data-tone={tone} viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
      <rect className="st-bar-track" width="100" height="3" />
      <rect className="st-bar-fill" width={pct} height="3" />
    </svg>
  );
}

function Act({ label, block, onClick, primary = false }) {
  return (
    <span className="st-act">
      <button type="button" className="st-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="st-dim">{block}</small>}
    </span>
  );
}

const gainText = (gain) => Object.entries(gain).map(([k, v]) => `${k}+${v}`).join(" ");

function HorseCard({ horse, onStable }) {
  // 选中的饲料吃完后会从 feed 里消失：按有效回退重算——先认原选，没了退到第一份可喂的，再退到第一份
  const [selectedItem, setItem] = useState(horse.feed.find((f) => !f.block)?.item || horse.feed[0]?.item || "");
  const pick = horse.feed.find((f) => f.item === selectedItem) || horse.feed.find((f) => !f.block) || horse.feed[0];
  const item = pick?.item ?? "";
  return (
    <div className="st-horse" data-active={horse.active}>
      <div className="st-row-h">
        <span className="st-name">{horse.label}{horse.active ? " · 出赛马" : ""}</span>
        <span className="st-dim">{horse.sourceLabel}{horse.loanDaysLeft !== null ? ` · 借期余 ${horse.loanDaysLeft} 日` : ""}</span>
      </div>
      <div className="st-dims">
        <span>速度 {horse.速度}</span><Bar value={horse.速度} tone="info" />
        <span>耐力 {horse.耐力}</span><Bar value={horse.耐力} tone="good" />
        <span>胆气 {horse.胆气}</span><Bar value={horse.胆气} tone="warn" />
        <span>心情 {horse.心情}</span><Bar value={horse.心情} tone="good" />
        <span>伤病 {horse.伤病}/5</span><Bar value={horse.伤病} max={5} tone="danger" />
      </div>
      <div className="st-sub">性子「{horse.性子}」：{horse.temperNote} · 赛马加成 {horse.raceBonus >= 0 ? "+" : ""}{horse.raceBonus}</div>
      {horse.grudges.length > 0 && (
        <div className="st-grudge" role="note">
          {horse.grudges.map(g => (
            <div key={g.rider}>记仇 {g.rider} {g.count}/{GRUDGE_MAX}：再同场惊马 {g.spookChance}%（惊了总分 {SPOOK_RACE_PENALTY}）</div>
          ))}
        </div>
      )}
      <div className="st-line">
        {horse.feed.length > 0 ? (
          <>
            <select className="st-select" aria-label={`给${horse.label}喂什么`} value={item} onChange={(e) => setItem(e.target.value)}>
              {horse.feed.map(f => <option key={f.item} value={f.item}>{f.item} ×{f.count}（{gainText(f.gain)}）</option>)}
            </select>
            <Act label={horse.fedToday ? "今日已喂" : "喂料"} block={pick?.block || null} onClick={() => onStable?.("feed", { horseId: horse.id, itemName: item })} />
          </>
        ) : <span className="st-dim">包里没有草料（黑豆健蹄料、青稞精料、苜蓿草、野蜂蜜）</span>}
        <Act label={horse.restedToday ? "今日已歇" : "歇蹄（伤病 -1 心情 +10）"} block={horse.rest} onClick={() => onStable?.("rest", { horseId: horse.id })} />
        {!horse.active && <Act label="换作出赛马" block={horse.setActive} onClick={() => onStable?.("setActive", { horseId: horse.id })} primary />}
      </div>
    </div>
  );
}

function StableHorses({ view, onStable }) {
  return (
    <section className="st-sec" aria-label="马厩坐骑">
      <h3 className="st-sec-label">马厩 · {view.count} / {view.cap} 匹<span>{view.inStable ? `在${view.roomName}` : `喂料、歇蹄、换马得回${STABLE_ROOMS.join("或")}`}</span></h3>
      {view.horses.length === 0 && <p className="st-dim">马厩还空着。去打箭炉找兰措相马，去大草甸套野马，或找扎巴借一匹跑马山的马。</p>}
      {view.horses.map(h => <HorseCard key={h.id} horse={h} onStable={onStable} />)}
    </section>
  );
}

function StableSources({ view, onStable }) {
  const s = view.sources;
  return (
    <section className="st-sec" aria-label="入手坐骑">
      <h3 className="st-sec-label">入手坐骑<span>身上 {view.money} 两</span></h3>
      <div className="st-source">
        <div className="st-row-h"><span className="st-name">{s.buy.label}</span><span className="st-dim">{s.buy.district} · {s.buy.npcName}</span></div>
        <div className="st-sub">{s.buy.priceHint}；当日货源固定。</div>
        <Act label="相马买马" block={s.buy.block} onClick={() => onStable?.("buy")} primary />
      </div>
      <div className="st-source">
        <div className="st-row-h"><span className="st-name">{s.tame.label}</span><span className="st-dim">{s.tame.rooms.join("、")}</span></div>
        <div className="st-sub">身法、体魄、气运对上马的性子与胆气；每片野地每日只套一次，套不住也耗两个时辰。</div>
        <Act label="套野马" block={s.tame.block} onClick={() => onStable?.("tame")} />
      </div>
      <div className="st-source">
        <div className="st-row-h"><span className="st-name">{s.borrow.label}</span><span className="st-dim">{s.borrow.district} · {s.borrow.npcName}</span></div>
        <div className="st-sub">每届跑马会借一次，借期 {s.borrow.loanDays} 日，到期自动牵回。</div>
        <Act label="借马" block={s.borrow.block} onClick={() => onStable?.("borrow")} />
      </div>
      <div className="st-source">
        <div className="st-row-h"><span className="st-name">{s.prize.label}</span><span className="st-dim">{s.prize.district}</span></div>
        <div className="st-sub">赛马夺魁的彩头名驹，每届一匹；马厩满了领不到。</div>
      </div>
    </section>
  );
}

export { StableHorses, StableSources };
