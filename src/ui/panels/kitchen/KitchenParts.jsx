// 起灶外壳借用的驻灶小件（纯展示，喂一帧视图即可渲染、可单测）：
//   KitchenBar     中栏顶条：驻灶地点、辰正开灶→酉正收功、已接客数与营收、今日厨武潜能、熄火出灶
//   CampBar        野炊顶条：篝火地点、架的锅、火边来客、收灶
//   KitchenGuests  左栏「灶房」面的在座食客：⟦心愿⟧ 提示（楷体）、点将明日
// 旧侠客栏「灶台」（呈菜上席与苏唐并行通道）已由备餐、副厨面板取代，起灶统一 W4-1 撤除。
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
        {!view.martialV2 && <span className="km-chip">今日厨武潜能 <span className="km-gold">{view.potToday} / {view.potCap}</span></span>}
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
      {view.guests.length > 0 && <p className="km-note">点选一位食客后，到右栏「备餐」上菜。</p>}
    </section>
  );
}

// 野炊顶条（起灶统一 W4-1）：篝火这一摊没有营业时辰与营收，只写在哪、架的哪口锅、火边坐着谁，收灶走野炊处理器
function CampBar({ camp, onExtinguish }) {
  return (
    <div className="km-strip" role="region" aria-label="野炊">
      <div className="km-strip-row">
        <span className="km-strip-label">野炊</span>
        <span className="km-strip-venue">{camp.place || "荒野"}</span>
        {camp.potName && <span className="km-chip">架着{camp.potName}</span>}
        <span className="km-chip">火边 {camp.guests.length} / {camp.guestCap} 位来客</span>
        {camp.away && <span className="km-chip" data-tone="warn">人已离开篝火</span>}
        {onExtinguish && <button type="button" className="km-btn" onClick={onExtinguish}><Icon name="主菜单" size={14} />收灶</button>}
      </div>
    </div>
  );
}

export { CampBar, KitchenBar, KitchenGuests };
