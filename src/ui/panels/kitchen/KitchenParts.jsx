// 切片 1·驻灶营业的三块界面（纯展示，喂 kitchenModeView 一帧即可渲染、可单测）：
//   KitchenBar     江湖栏顶条：驻灶地点、辰正开灶→酉正收功、已接客数与营收、今日厨武潜能、熄火出灶
//   KitchenGuests  天地栏「食客」：在座真客人卡、⟦心愿⟧ 提示（楷体）、点将明日
//   KitchenStove   侠客栏「灶台」：主灶（菜库/锅/味型/预估分/呈菜上席）+ 食材袋 + 苏唐副厨并行通道
// 零内联 style：进度条用 SVG 属性画；颜色只取 tokens。组件写成普通 function，文件末尾统一导出。
import React from "react";
import { Icon } from "../../primitives/index.js";

function KitchenBar({ view, onExit }) {
  return (
    <div className="km-strip" role="region" aria-label="驻灶营业">
      <div className="km-strip-row">
        <span className="km-strip-label">驻灶</span>
        <span className="km-strip-venue">{view.venueId || "灶房"}</span>
        <span className="km-chip">{view.clock.openLabel}开灶 → {view.clock.closeLabel}收功（每客推进 2 时辰）</span>
        <span className="km-chip" data-tone={view.open ? "info" : "dim"}>{view.open ? `当前 ${view.clock.label}` : `${view.clock.label} · 未到开灶时辰`}</span>
        {view.away && <span className="km-chip" data-tone="warn">已离开灶房 · 驻灶挂起</span>}
        <span className="km-chip">今日已接 {view.servedToday} 客 · 营收 <span className="km-gold">{view.earningsToday}</span> 两</span>
        <span className="km-chip">今日厨武潜能 <span className="km-gold">{view.potToday} / {view.potCap}</span></span>
        {onExit && <button type="button" className="km-btn" onClick={onExit}><Icon name="主菜单" size={14} />熄火出灶</button>}
      </div>
    </div>
  );
}

function KitchenGuests({ view, selected, onSelect, onDraft }) {
  const draft = view.draft;
  const toggleDraft = (name) => {
    const next = draft.includes(name) ? draft.filter((n) => n !== name) : [...draft, name].slice(0, view.draftCap);
    onDraft?.(next);
  };
  return (
    <section className="km-sec" aria-label="在座食客">
      <h3 className="km-sec-label">在座食客<span className="km-sec-sub">{view.guests.length} / {view.seatCap}</span></h3>
      {view.guests.length === 0 && <p className="km-empty">眼下没有客人落座。在场有人时开灶，会按当日次序请前三位入座。</p>}
      {view.guests.map((g) => (
        <div key={g.name} className="km-guest" data-on={g.name === selected} role="button" tabIndex={0}
          onClick={() => onSelect?.(g.name)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect?.(g.name); } }}>
          <div className="km-row-h"><span className="km-name">{g.name}</span><span className="km-dim">{g.favor === null ? "初见" : `好感 ${g.favor}`}</span></div>
          {g.brief && <div className="km-sub">{g.brief}</div>}
          {g.wish && <div className="km-wish">⟦心愿: {g.wish}⟧</div>}
          <button type="button" className="km-link" aria-pressed={g.drafted}
            onClick={(e) => { e.stopPropagation(); toggleDraft(g.name); }}>{g.drafted ? "已点将明日 · 撤回" : "点将明日"}</button>
        </div>
      ))}
      <p className="km-note">点将明日 {draft.length} / {view.draftCap}{draft.length ? `：${draft.join("、")}` : ""}</p>
      {view.guests.length > 0 && <p className="km-note">点选一位食客后，到「灶台」那一面上菜。</p>}
    </section>
  );
}

function SuTangLane({ su, onSnack }) {
  if (!su) return <p className="km-empty">苏唐还没入队，副厨通道空着。</p>;
  const canSnack = su.available && !su.snackBlocked;
  return (
    <>
      <div className="km-row-h"><span>busySnack · 今日一道</span><span className={su.snackDoneToday ? "km-good" : "km-dim"}>{su.snackDoneToday ? "今日已出" : su.available ? "可并行" : "不在灶边"}</span></div>
      <div className="km-sub">下一道「{su.nextSnack.name}」{su.nextSnack.pairsRiceWine ? "（配米酒甜）" : ""}：{su.nextSnack.desc}</div>
      <button type="button" className="km-btn" disabled={!canSnack} onClick={onSnack}>让苏唐并行出一道「{su.nextSnack.name}」</button>
      <div className="km-row km-row-h"><span>苏唐全包</span><span className={su.fullService ? "km-good" : "km-dim"}>{su.fullService ? "已解锁" : `好感 ${su.favor ?? "—"} / 40 解锁`}</span></div>
      <div className="km-row km-row-h"><span>酿酒</span><span>{su.brewing} / 100</span></div>
      <div className="km-pi">
        <div className="km-row-h"><span className="km-sec-sub">今日「苏唐批」</span><span className="km-lotus">{su.mood}</span></div>
        <p className="km-pi-text">批语随回合由后台补写，心情已落账。</p>
      </div>
    </>
  );
}

function KitchenStove({ view, selection, preview, onPick, onServe, onSnack }) {
  const dish = view.menu[selection.dish] || null;
  const guest = view.guests.find((g) => g.name === selection.guest) || null;
  const reason = view.away ? `人已离开开灶的${[view.location.district, view.location.innerRoom].filter(Boolean).join("·")}，回去才能上菜`
    : !view.open ? "未到开灶时辰"
    : !guest ? "先在天地栏点选一位食客"
      : !dish ? "菜库是空的"
        : dish.missing.length ? `缺料：${dish.missing.join("、")}`
          : preview?.blocked || null;
  return (
    <>
      <section className="km-sec" aria-label="主灶台">
        <h3 className="km-sec-label">主灶台 · 师兄掌勺<span className="km-sec-sub">技法 {view.techniques.length} · 味型 {view.flavors.length} · 锅 {view.cookware.length}</span></h3>
        <div className="km-row-h"><span>呈给</span><span className={guest ? "km-name" : "km-dim"}>{guest ? guest.name : "未选食客"}</span></div>
        <div className="km-label">菜库 · {view.menu.length} 道</div>
        <div className="km-grid">
          {view.menu.map((d, i) => (
            <button type="button" key={d.name} className="km-cell" data-on={i === selection.dish} data-missing={d.missing.length > 0}
              onClick={() => onPick?.({ dish: i })}>
              {d.name}<small>{d.techniqueId} · {d.materials.join("、")}</small>
            </button>
          ))}
        </div>
        <label className="km-field">锅具
          <select className="km-select" value={selection.cookwareId || view.cookware[0]?.id || ""} onChange={(e) => onPick?.({ cookwareId: e.target.value })}>
            {view.cookware.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.quality}）</option>)}
          </select>
        </label>
        <label className="km-field">味型
          <select className="km-select" value={selection.flavorId || ""} onChange={(e) => onPick?.({ flavorId: e.target.value || null })}>
            <option value="">不调味型</option>
            {view.flavors.map((f) => <option key={f.id} value={f.id}>{f.name}{f.ready ? "" : "（缺料）"}</option>)}
          </select>
        </label>
        {preview && !preview.blocked && (
          <div className="km-score">
            <span className="km-score-num">{preview.total}</span><span>{preview.tier} · 收银 {preview.pay} 两 · 好感 +{preview.favor}</span>
            <div className="km-sub">{preview.recipe ? `命中菜谱「${preview.recipe}」` : "自由组合"}{preview.patinaBonus ? ` · 锅具包浆配合 +${preview.patinaBonus}` : ""}{preview.flavorDropped ? " · 所选味型缺调料或未会，不算" : ""}</div>
            <div className="km-sub">外功 {preview.parts.external}×30% + 内功 {preview.parts.internal}×20% + 技法 {preview.parts.difficulty}×20% + 配合 {preview.parts.synergy}×20% + 炊具 {preview.parts.pot}×10%</div>
          </div>
        )}
        <button type="button" className="km-btn" data-variant="primary" disabled={Boolean(reason)} onClick={() => onServe?.({ guestName: guest.name, dish, cookwareId: selection.cookwareId || view.cookware[0]?.id, flavorId: selection.flavorId })}>
          <Icon name="银两" size={14} />上菜呈给{guest ? guest.name : "食客"}
        </button>
        {reason && <p className="km-note">{reason}</p>}
      </section>
      <section className="km-sec" aria-label="食材袋">
        <h3 className="km-sec-label">食材袋<span className="km-sec-sub">{view.pouch.used} / {view.pouch.capacity}{view.pouch.spoiling ? ` · 将坏 ${view.pouch.spoiling}` : ""}</span></h3>
        {view.pouch.cells.length === 0 && <p className="km-empty">袋里空着。</p>}
        {view.pouch.cells.slice(0, 12).map((c) => (
          <div key={c.key} className="km-row km-row-h" data-spoiling={c.spoiling}>
            <span>{c.name}{c.count > 1 ? ` ×${c.count}` : ""}</span><span className="km-dim">{c.fresh}{c.daysLeft !== null ? ` · 余 ${c.daysLeft} 日` : ""}</span>
          </div>
        ))}
      </section>
      <section className="km-sec" aria-label="苏唐副厨通道">
        <h3 className="km-sec-label">同伴副厨 · comp_su_tang<span className="km-sec-sub">并行 · 不阻塞主灶</span></h3>
        <SuTangLane su={view.suTang} onSnack={onSnack} />
      </section>
    </>
  );
}

export { KitchenBar, KitchenGuests, KitchenStove };
