// COOK-9 食业网 · 分号盘店与主打菜、徒弟带教与出师、账房与钱庄回款（纯展示，喂 foodNetworkView 一帧即可渲染、可单测）。
// 动作一律走 handleFoodNetwork（叙事先行、后端重裁）：open / reclaim / collect / delegate / recruit / train。
// 夜色精修：细线、SVG 细条（零内联 style）、颜色只取 tokens；组件写成普通 function、文件末尾统一导出。
import React, { useState } from "react";
import {
  GRADUATE_MIN, NETWORK_DAILY_CAP, PANTRY_MAX, SHOP_CAP, SHOP_DISHES, SHOP_POTS_MAX, SHOP_POTS_MIN, TRAIN_GAIN,
  openShopBlock, openShopOptions,
} from "../../../store/foodNetworkView.js";

function Bar({ value, max, tone }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((Number(value) / max) * 100))) : 0;
  return (
    <svg className="fn-bar" data-tone={tone} viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
      <rect className="fn-bar-track" width="100" height="3" />
      <rect className="fn-bar-fill" width={pct} height="3" />
    </svg>
  );
}

function Act({ label, block, onClick, primary = false }) {
  return (
    <span className="fn-act">
      <button type="button" className="fn-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="fn-dim">{block}</small>}
    </span>
  );
}

// 盘店草案：掌柜（出师、未掌店、人还在）、1–2 口闲置锅、3 道不同主打菜；判门取后端 probeOpenShop。
function OpenShopForm({ state, onFood }) {
  const opts = openShopOptions(state);
  const [managerId, setManager] = useState(opts.managers[0]?.npcId || "");
  // 选中的是背包槽位（同名两口锅各自可勾），提交时换回锅名串
  const [potSlots, setPotSlots] = useState([]);
  const [dishes, setDishes] = useState([]);
  const togglePot = (slot) => setPotSlots((s) => (s.includes(slot) ? s.filter((x) => x !== slot) : s.length < SHOP_POTS_MAX ? [...s, slot] : s));
  const pots = potSlots.map((slot) => opts.pots.find((p) => p.slot === slot)?.name).filter(Boolean);
  const toggleDish = (d) => setDishes((s) => (s.includes(d) ? s.filter((x) => x !== d) : s.length < SHOP_DISHES ? [...s, d] : s));
  const payload = { managerId, pots, dishes };
  const block = openShopBlock(state, payload);
  return (
    <div className="fn-form" aria-label="盘店">
      <div className="fn-row"><span className="fn-label">掌柜</span><span className="fn-opts">
        {opts.managers.length === 0 && <span className="fn-dim">没有出师且空闲的徒弟</span>}
        {opts.managers.map(m => <button type="button" key={m.npcId} className="fn-op" aria-pressed={m.npcId === managerId} onClick={() => setManager(m.npcId)}>{m.name}</button>)}
      </span></div>
      <div className="fn-row"><span className="fn-label">挂锅 {pots.length}/{SHOP_POTS_MAX}</span><span className="fn-opts">
        {opts.pots.length === 0 && <span className="fn-dim">包里没有可挂出去的闲置锅（随身旧铁锅不外借）</span>}
        {opts.pots.map(p => <button type="button" key={p.slot} className="fn-op" aria-pressed={potSlots.includes(p.slot)} onClick={() => togglePot(p.slot)}>{p.name}</button>)}
      </span></div>
      <div className="fn-row"><span className="fn-label">主打 {dishes.length}/{SHOP_DISHES}</span><span className="fn-opts fn-dishes">
        {opts.dishes.map(d => <button type="button" key={d} className="fn-op" aria-pressed={dishes.includes(d)} onClick={() => toggleDish(d)}>{d}</button>)}
      </span></div>
      <Act label={`付本金 ${opts.site?.capital ?? 0} 两盘下${opts.site?.room || ""}`} block={block} onClick={() => onFood?.("open", payload)} primary />
    </div>
  );
}

function ShopCard({ shop, state, view, onFood }) {
  const [budget, setBudget] = useState(20);
  if (!shop.owned) {
    return (
      <div className="fn-shop" data-owned="false" data-here={shop.here}>
        <div className="fn-row-h"><span className="fn-shop-name">{shop.district} · {shop.room}</span><span className="fn-dim">本金 {shop.capital} 两</span></div>
        <div className="fn-sub">铺租 {shop.rent}/日 · 客流 {shop.traffic} · 价 ×{shop.price} · 拿手 {shop.techs.join("、")}{shop.meatless ? " · 香客斋堂忌荤" : ""}</div>
        {shop.here
          ? (view.ownedCount < SHOP_CAP ? <OpenShopForm state={state} onFood={onFood} /> : <p className="fn-dim">分号已满 {SHOP_CAP} 家。</p>)
          : <p className="fn-dim">到{shop.room}当面谈盘店。</p>}
      </div>
    );
  }
  const inc = shop.incident;
  const delegateBlock = view.delegateBlockFor(budget);
  return (
    <div className="fn-shop" data-owned="true" data-here={shop.here} data-alert={Boolean((inc && inc.status === "open") || shop.needsHelp)}>
      <div className="fn-row-h"><span className="fn-shop-name">{shop.district} · {shop.room}</span><span className="fn-gold">分号 · 第 {shop.openedDay} 日盘下</span></div>
      <div className="fn-sub">掌柜 {shop.managerName || "—"}{shop.managerStatusLabel ? `（${shop.managerStatusLabel}，店里暂无人坐镇）` : shop.pinned ? " · 驻店" : ""}</div>
      <div className="fn-sub">主打：{shop.dishes.join("、") || "—"} · 挂锅：{shop.pots.join("、") || "—"}</div>
      {shop.preview && (
        <div className="fn-sub">今日估算：{shop.preview.cutoff ? "当地势力断供，只赔铺租" : `客 ${shop.preview.customers} · 伙计 ${shop.preview.helpers} · 净 ${shop.preview.net} 两`}</div>
      )}
      <div className="fn-row-h fn-till"><span>账房 {shop.till} / {shop.tillCap} 两</span><span className={shop.arrears ? "fn-danger" : "fn-dim"}>{shop.arrears ? `欠租 ${shop.arrears} 两 · 连欠 ${shop.arrearsDays} 日${shop.needsHelp ? " · 求援" : ""}` : "不欠租"}</span></div>
      <Bar value={shop.till} max={shop.tillCap} tone={shop.arrears ? "danger" : "good"} />
      {inc && <div className="fn-incident" data-status={inc.status}>风控「{inc.kind}」{inc.effect ? `（${inc.effect}）` : ""} · {inc.statusLabel}{inc.live ? "" : " · 已过风波期"}</div>}
      <div className="fn-line">
        <Act label="当面收账" block={shop.collectedToday ? "今天已经结过账了。" : shop.collect} onClick={() => onFood?.("collect", {})} />
        {shop.reclaim.map(r => <Act key={r.key} label={`收回${r.pot}`} block={r.block} onClick={() => onFood?.("reclaim", { potName: r.pot })} />)}
      </div>
      {shop.here && (
        <div className="fn-line">
          <span className="fn-label">代厨补料</span>
          <span className="fn-price">
            <button type="button" className="fn-step" aria-label="预算减" disabled={budget <= 10} onClick={() => setBudget((b) => Math.max(10, b - 10))}>-</button>
            {budget} 两
            <button type="button" className="fn-step" aria-label="预算加" disabled={budget + 10 > Math.min(view.money, PANTRY_MAX - view.pantry)} onClick={() => setBudget((b) => b + 10)}>+</button>
          </span>
          <Act label="托同伴补料" block={delegateBlock} onClick={() => onFood?.("delegate", { budget })} />
          <span className="fn-dim">料仓 {view.pantry} / {PANTRY_MAX} 两</span>
        </div>
      )}
    </div>
  );
}

function ShopsSection({ view, state, onFood }) {
  return (
    <section className="fn-sec" aria-label="分号">
      <h3 className="fn-sec-label">分号 · 盘店与主打菜<span>{view.ownedCount} / {SHOP_CAP} 家 · 全网日净利封顶 {NETWORK_DAILY_CAP} 两</span></h3>
      <div className="fn-shops">{view.shops.map(s => <ShopCard key={s.key} shop={s} state={state} view={view} onFood={onFood} />)}</div>
    </section>
  );
}

function ApprenticeRow({ a, onFood }) {
  const [recipe, setRecipe] = useState(a.train.抄本.find((r) => !r.block)?.recipe || a.train.抄本[0]?.recipe || "");
  const pick = a.train.抄本.find((r) => r.recipe === recipe);
  return (
    <div className="fn-app" data-status={a.status}>
      <div className="fn-row-h"><span className="fn-shop-name">{a.name}</span>
        <span className={a.graduated ? "fn-good" : "fn-dim"}>{a.statusLabel || (a.shopKey ? "出师 · 已掌店" : a.graduated ? "已出师 · 可当掌柜" : `离出师差 厨艺 ${a.need.厨艺} / 掌柜 ${a.need.掌柜}`)}</span></div>
      <div className="fn-dims">
        <span>厨艺 {a.厨艺}</span><Bar value={a.厨艺} max={100} tone={a.厨艺 >= GRADUATE_MIN.厨艺 ? "good" : "info"} />
        <span>掌柜 {a.掌柜}</span><Bar value={a.掌柜} max={100} tone={a.掌柜 >= GRADUATE_MIN.掌柜 ? "good" : "info"} />
        <span>胆气 {a.胆气}</span><Bar value={a.胆气} max={100} tone="warn" />
      </div>
      {a.status === "ok" && (
        <div className="fn-line">
          <Act label={`观摩（厨艺+${TRAIN_GAIN.观摩.厨艺} 掌柜+${TRAIN_GAIN.观摩.掌柜}）`} block={a.train.观摩} onClick={() => onFood?.("train", { npcId: a.npcId, mode: "观摩" })} />
          {a.train.抄本.length > 0 && (
            <>
              <select className="fn-select" aria-label={`${a.name}抄哪道私房菜`} value={recipe} onChange={(e) => setRecipe(e.target.value)}>
                {a.train.抄本.map(r => <option key={r.recipe} value={r.recipe}>{r.recipe}{a.copied.includes(r.recipe) ? "（已抄）" : ""}</option>)}
              </select>
              <Act label={`传抄私房（厨艺+${TRAIN_GAIN.抄本.厨艺} 掌柜+${TRAIN_GAIN.抄本.掌柜}）`} block={pick?.block || null} onClick={() => onFood?.("train", { npcId: a.npcId, mode: "抄本", recipeName: recipe })} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ApprenticesSection({ view, onFood }) {
  return (
    <section className="fn-sec" aria-label="徒弟">
      <h3 className="fn-sec-label">徒弟 · 带教与出师<span>{view.apprentices.length} / 6 · 出师线 厨艺 {GRADUATE_MIN.厨艺} · 掌柜 {GRADUATE_MIN.掌柜}</span></h3>
      {view.apprentices.length === 0 && <p className="fn-dim">还没收徒。与本房人物好感到 {view.recruitFavorMin} 后可当面收徒。</p>}
      {view.apprentices.map(a => <ApprenticeRow key={a.npcId} a={a} onFood={onFood} />)}
      {view.recruit.length > 0 && (
        <div className="fn-recruit">
          <span className="fn-label">本房可收</span>
          {view.recruit.map(r => <Act key={r.npcId} label={`收${r.name}为徒（好感 ${r.favor}）`} block={r.block} onClick={() => onFood?.("recruit", { npcId: r.npcId })} />)}
        </div>
      )}
    </section>
  );
}

function LedgerSection({ view }) {
  return (
    <section className="fn-sec" aria-label="账房与钱庄">
      <h3 className="fn-sec-label">账房 · 永盛钱庄汇票<span>第 {view.day} 日</span></h3>
      <div className="fn-ledger">
        <div className="fn-row-h"><span>各分号账房合计</span><b className="fn-gold">{view.remit.tillTotal} 两</b></div>
        <div className="fn-row-h"><span>下一张汇票（每 7 日全数划入钱庄存款）</span><span>第 {view.remit.nextDay} 日</span></div>
        <div className="fn-row-h"><span>钱庄存款</span><span>{view.deposit} 两</span></div>
        <div className="fn-row-h"><span>身上银两</span><span>{view.money} 两</span></div>
        <div className="fn-row-h"><span>同伴代厨料仓</span><span>{view.pantry} 两</span></div>
      </div>
      <p className="fn-note">账房每店至多存 15 日（封顶 600 两）；收账只能当面、每店每日一次，结余进身上；没收走的到汇票日自动划进钱庄。亏损先扣账房，扣不动记欠租，连欠三日掌柜飞鸽求援。</p>
      {view.shops.filter((s) => s.owned).map(s => (
        <div key={s.key} className="fn-row-h fn-ledger-row"><span>{s.room}</span><span>{s.till} 两{s.arrears ? ` · 欠 ${s.arrears}` : ""}{s.preview && !s.preview.cutoff ? ` · 今估 ${s.preview.net >= 0 ? "+" : ""}${s.preview.net}` : ""}</span></div>
      ))}
    </section>
  );
}

export { ShopsSection, ApprenticesSection, LedgerSection };
