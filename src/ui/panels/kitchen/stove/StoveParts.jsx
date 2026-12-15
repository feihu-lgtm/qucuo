// 起灶外壳的几块界面（起灶统一 QZ-1.2，照西蜀豆花庄的四栏放进曲措三栏）：
//   StoveLedger   左栏「灶房」面：灶房、客人、菜库、家什、手艺（西蜀 renderLeft 的版面）
//   StoveMenu     右栏「灶务」面：登记表里的菜单项，带单键快捷；下面是苏唐卡（西蜀 renderSide）
//   StoveDropdown 中栏顶部下拉：开着的那个面板位，盖住正文，选完即收
//   SuTangLog     正文旁并排的苏唐栏：只收 channel 为 sutang 的日志
//   StoveMobileBar 手机端正文下方的行动条：全部灶务与禁用原因
// 零内联样式、零 emoji，颜色只取 tokens。
import React from "react";
import { useGameStore } from "../../../../store/gameStore.js";
import NpcAvatar from "../../../components/NpcAvatar.jsx";
import { stovePanelOf } from "../stoveRegistry.js";
import { closeStovePanel, useStoveUi } from "./stoveUi.js";
import { tierNameOf, tierOfQuality } from "../../../../domain/data/items/tierNames.js";

const PANEL_TITLES = { cook: "主厨", serve: "备餐", snack: "副厨", workshop: "工坊", almanac: "黄历" };

/** 菜单项此刻能不能点：enabledOf 返回 true 可点；返回字符串就是灰着的原因；返回 false 灰着不写原因 */
export function menuItemState(item, ctx) {
  const verdict = item.enabledOf ? item.enabledOf(ctx) : true;
  if (verdict === true) return { enabled: true, reason: null };
  return { enabled: false, reason: typeof verdict === "string" ? verdict : null };
}

export function runMenuItem(item, ctx) {
  if (!menuItemState(item, ctx).enabled) return false;
  if (item.panel) ctx.openPanel(item.panel);
  else item.action(ctx);
  return true;
}

function Row({ label, children }) {
  return <div className="km-row km-row-h"><span className="km-dim">{label}</span><span>{children}</span></div>;
}

export function StoveLedger({ view, guests }) {
  return (
    <>
      <section className="km-sec" aria-label="灶房">
        <h3 className="km-sec-label">灶房<span className="km-sec-sub">{view.place}</span></h3>
        <Row label="时辰">{view.clockLabel}</Row>
        <Row label="银两"><span className="km-gold">{view.money}</span> 两</Row>
        <Row label="今日待客">{view.servedToday} 位 · 营收 <span className="km-gold">{view.earningsToday}</span> 两</Row>
      </section>
      {guests}
      <section className="km-sec" aria-label="菜库">
        <h3 className="km-sec-label">菜库<span className="km-sec-sub">{view.dishes.length} / {view.dishCapacity}</span></h3>
        {view.dishes.length === 0 && <p className="km-empty">菜库空着。做好的菜会存在这里，等着上桌。</p>}
        {view.dishes.map((d) => (
          <div key={`${d.seq}-${d.name}`} className="km-row">
            <div className="km-row-h"><span>{d.name || "无名菜"}</span><span className="km-dim">{d.portions > 1 ? `${d.portions} 份` : "1 份"}</span></div>
            <div className="km-sub">{[d.techniqueId, d.flavorId, d.by === "苏唐" ? "苏唐做" : null].filter(Boolean).join(" · ")}</div>
          </div>
        ))}
      </section>
      <section className="km-sec" aria-label="家什">
        <h3 className="km-sec-label">家什<span className="km-sec-sub">{view.cookware.length} 口</span></h3>
        {view.cookware.length === 0 && <p className="km-empty">身边没有锅。</p>}
        {view.cookware.map((c) => <div key={c.id} className="km-row km-row-h"><span>{c.name}</span><span className="km-dim">{tierNameOf("misc", tierOfQuality(c.quality))}</span></div>)}
      </section>
      <section className="km-sec" aria-label="手艺">
        <h3 className="km-sec-label">手艺</h3>
        <Row label="技法">{view.techniques.length} 门</Row>
        <div className="km-sub stove-wrap">{view.techniques.map((t) => t.id).join(" / ")}</div>
        <Row label="味型">{view.flavors.length} 种</Row>
        <div className="km-sub stove-wrap">{view.flavors.map((f) => f.name).join(" / ")}</div>
        {view.suTang.present && <Row label="苏唐好感">{view.suTang.favor ?? "初见"}</Row>}
      </section>
    </>
  );
}

export function StoveMenu({ items, ctx, openSlot }) {
  if (items.length === 0) return <p className="km-empty">这口灶上还没有能做的事。</p>;
  return (
    <ul className="stove-menu" aria-label="灶务">
      {items.map((item) => {
        const { enabled, reason } = menuItemState(item, ctx);
        return (
          <li key={item.key}>
            <button type="button" className="stove-menu-item" disabled={!enabled} data-open={Boolean(item.panel) && item.panel === openSlot}
              title={reason || undefined} aria-keyshortcuts={item.hotkey || undefined} onClick={() => runMenuItem(item, ctx)}>
              <span>{item.label}</span>
              {item.hotkey && <span className="stove-menu-key">{item.hotkey}</span>}
            </button>
            {!enabled && reason && <p className="stove-menu-reason">{reason}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export function SuTangCard({ su }) {
  if (!su.present) return null;
  return (
    <div className="stove-su-card" aria-label="苏唐">
      <div className="stove-su-head">
        <NpcAvatar name="苏唐" size="md" />
        <div className="stove-su-meta">
          <div className="km-row-h"><span className="km-name">苏唐</span><span className="km-lotus">{su.mood || "专注"}</span></div>
          <p className="km-sub">在灶边看火，批语写在正文旁的苏唐栏。</p>
        </div>
      </div>
    </div>
  );
}

export function StoveDropdown({ ctx }) {
  const openSlot = useStoveUi((s) => s.openSlot);
  const Panel = openSlot ? stovePanelOf(openSlot) : null;
  if (!Panel) return null;
  return (
    <div className="stove-dropdown" role="dialog" aria-label={PANEL_TITLES[openSlot]}>
      <div className="stove-dropdown-head">
        <span className="stove-dropdown-title">{PANEL_TITLES[openSlot]}</span>
        <button type="button" className="km-link" onClick={closeStovePanel}>返回</button>
      </div>
      <div className="stove-dropdown-body">
        <Panel ctx={ctx} onDone={closeStovePanel} />
      </div>
    </div>
  );
}

export const SUTANG_CHANNEL = "sutang";

export function SuTangLog() {
  const log = useGameStore((s) => s?.log) || [];
  const lines = log.filter((e) => e?.channel === SUTANG_CHANNEL && String(e.text || "").trim());
  return (
    <aside className="stove-sulog" aria-label="苏唐栏">
      <div className="stove-sulog-head">苏唐栏</div>
      {lines.length === 0 && <p className="km-empty">苏唐的批语、小吃和收功总评写在这一栏。</p>}
      {lines.map((e, i) => <p key={e.id || i} className="stove-sulog-line">{e.text}</p>)}
    </aside>
  );
}

export function StoveMobileBar({ items, ctx }) {
  const shown = items;
  const openSlot = useStoveUi((s) => s.openSlot);
  if (shown.length === 0) return null;
  return (
    <div className="stove-mobile-bar" role="toolbar" aria-label="灶务">
      {shown.map((item) => {
        const { enabled, reason } = menuItemState(item, ctx);
        return (
          <button type="button" key={item.key} className="stove-mobile-btn" disabled={!enabled}
            aria-pressed={Boolean(item.panel) && item.panel === openSlot} title={reason || undefined} onClick={() => runMenuItem(item, ctx)}>
            {item.label}{!enabled && reason && <small>{reason}</small>}
          </button>
        );
      })}
    </div>
  );
}
