// 切片 2·组织者 8+3 维后台（纯展示，喂预演即可渲染、可单测）。单行条状配置器、认购簿、盈亏与暗流总账条。
// 零内联 style、零 emoji；颜色只取 tokens；组件写成普通 function、文件末尾统一导出。
import React from "react";
import {
  CONTEST_LABEL, FEAST_MENUS, MUSIC_TROUPE, OPTIONS, PAOMA_JUDGES, SCHEDULE_MIN, SECURITY_TIERS, SPEC_TIERS, VENDOR_CATALOGS,
} from "./organizerView.js";

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

function DimRow({ label, hint, children }) {
  return (
    <div className="og-row">
      <span className="og-dim-label">{label}</span>
      <div className="og-dim-opts">{children}</div>
      {hint ? <span className="og-dim-hint">{hint}</span> : null}
    </div>
  );
}

function Opt({ on, onClick, tone, disabled = false, children }) {
  return <button type="button" className="og-op" data-on={on} data-tone={tone} disabled={disabled} aria-pressed={on} onClick={onClick}>{children}</button>;
}

function VendorRows({ catalog, offers, onChange }) {
  const has = (kind) => offers.find((o) => o.kind === kind);
  const toggle = (kind) => onChange(has(kind) ? offers.filter((o) => o.kind !== kind) : [...offers, { kind, price: catalog[kind].basePrice }]);
  const bump = (kind, d) => onChange(offers.map((o) => (o.kind === kind ? { ...o, price: Math.max(catalog[kind].basePrice, o.price + d) } : o)));
  return Object.entries(catalog).map(([kind, def]) => {
    const offer = has(kind);
    return (
      <span key={kind} className="og-vendor" data-on={Boolean(offer)}>
        <Opt on={Boolean(offer)} onClick={() => toggle(kind)}>{kind}</Opt>
        {offer
          ? <span className="og-price"><button type="button" className="og-step" aria-label={`${kind}降价`} onClick={() => bump(kind, -5)} disabled={offer.price <= def.basePrice}>-</button>{offer.price} 两<button type="button" className="og-step" aria-label={`${kind}加价`} onClick={() => bump(kind, 5)}>+</button></span>
          : <small className="og-dim">底价 {def.basePrice} · {def.slots} 位</small>}
      </span>
    );
  });
}

function OrganizerConfigurator({ mode, config, preview, money, onChange, locked }) {
  const set = (key, value) => onChange({ ...config, [key]: value });
  const pick = (key) => (value) => set(key, value);
  const advance = config.预算?.垫付 || 0;
  const seat = (name) => set("宾客座次", [name, ...config.宾客座次.filter((n) => n !== name)]);
  return (
    <fieldset className="og-config" disabled={locked}>
      <DimRow label="规格" hint={`${SPEC_TIERS[config.规格]?.capacity ?? 0} 席 · 排场 ${SPEC_TIERS[config.规格]?.prestige ?? 0}`}>
        {OPTIONS.规格.map(k => <Opt key={k} on={config.规格 === k} onClick={() => pick("规格")(k)}>{k}<small>{SPEC_TIERS[k].cost} 两</small></Opt>)}
      </DimRow>
      <DimRow label="预算" hint={`主家拨银 ${preview.hostGrant} 两（${preview.hostTierLabel}，非玩家可填）`}>
        <span className="og-price">垫付
          <button type="button" className="og-step" aria-label="垫付减" disabled={advance <= 0} onClick={() => set("预算", { 垫付: Math.max(0, advance - 10) })}>-</button>
          {advance} 两
          <button type="button" className="og-step" aria-label="垫付加" disabled={advance + 10 > money} onClick={() => set("预算", { 垫付: advance + 10 })}>+</button>
        </span>
      </DimRow>
      <DimRow label="规矩">{OPTIONS.规矩.map(k => <Opt key={k} on={config.规矩 === k} onClick={() => pick("规矩")(k)}>{k}</Opt>)}</DimRow>
      <DimRow label="席面">{OPTIONS.席面.map(k => <Opt key={k} on={config.席面 === k} onClick={() => pick("席面")(k)}>{k}<small>{FEAST_MENUS[k].cost} 两/十席</small></Opt>)}</DimRow>
      <DimRow label="礼乐">{OPTIONS.礼乐.map(k => <Opt key={k} on={config.礼乐 === k} onClick={() => pick("礼乐")(k)}>{k}<small>{MUSIC_TROUPE[k].funeral ? "白事 · " : ""}{MUSIC_TROUPE[k].cost} 两</small></Opt>)}</DimRow>
      <DimRow label="宾客座次" hint="点谁谁坐上首">
        {config.宾客座次.length === 0 ? <span className="og-dim">无在册宾客</span> : config.宾客座次.map(n => <Opt key={n} on={config.宾客座次.indexOf(n) === 0} onClick={() => seat(n)}>{config.宾客座次.indexOf(n) + 1} {n}</Opt>)}
      </DimRow>
      <DimRow label="安保" hint={`压乱 ${Math.round(preview.suppress * 100)}%`}>
        {OPTIONS.安保.map(k => (
          <Opt key={k} on={config.安保 === k} tone={SECURITY_TIERS[k].hongmen ? "danger" : undefined} onClick={() => pick("安保")(k)}>
            {SECURITY_TIERS[k].hongmen ? "撤空安保 · 设鸿门宴请君入瓮" : k}<small>{SECURITY_TIERS[k].needFavor ? "欠人情" : `${SECURITY_TIERS[k].cost} 两`}</small>
          </Opt>
        ))}
      </DimRow>
      <DimRow label="招商外售"><VendorRows catalog={VENDOR_CATALOGS.feast} offers={config.招商外售} onChange={pick("招商外售")} /></DimRow>
      {mode === "paoma" && (
        <>
          <DimRow label="赛程" hint={`至少 ${SCHEDULE_MIN} 项，${config.赛程.length} 项`}>
            {OPTIONS.赛程.map(id => (
              <Opt key={id} on={config.赛程.includes(id)}
                onClick={() => set("赛程", config.赛程.includes(id) ? config.赛程.filter((c) => c !== id) : [...config.赛程, id])}>{CONTEST_LABEL[id]}</Opt>
            ))}
          </DimRow>
          <DimRow label="裁判" hint={`聘金 ${preview.judgeFee} 两，腰包直付`}>
            {OPTIONS.裁判.map(name => (
              <Opt key={name} on={config.裁判 === name} disabled={!preview.hireableJudges.includes(name)} onClick={() => pick("裁判")(name)}>
                {name}<small>公正 {PAOMA_JUDGES[name].fairness}{PAOMA_JUDGES[name].bribable ? " · 易受贿" : ""}</small>
              </Opt>
            ))}
          </DimRow>
          <DimRow label="会期招商"><VendorRows catalog={VENDOR_CATALOGS.paoma} offers={config.会期招商} onChange={pick("会期招商")} /></DimRow>
        </>
      )}
    </fieldset>
  );
}

function BuyerBook({ preview }) {
  return (
    <section className="og-book" aria-label="招商认购簿">
      <h3 className="og-sec-label">招商认购簿<span>rollBuyers · 按今日种子确定</span></h3>
      {preview.buyers.length === 0 && <p className="og-dim">未开招商，或没人认购。</p>}
      {preview.buyers.map(b => (
        <div key={`${b.npc}-${b.kind}`} className="og-buyer" data-dark={b.dark}>
          <span>{b.npc}</span><span>{b.kind}</span><span className="og-num">{b.price} 两</span>
          {b.dark && <small>暗流高价买座 · 黑钱</small>}
        </div>
      ))}
      {preview.darkMoney > 0 && <p className="og-dim">暗流认购照底价一倍半出价，进账同时抬高劫账、下毒、火并的压轴风险。结算时认购簿一出即定，后端暂无对单个暗流拒售的通道。</p>}
    </section>
  );
}

function LedgerBar({ preview }) {
  const b = preview.budget;
  return (
    <section className="og-ledger" aria-label="盛事预估盈亏与暗流作乱率总账条">
      <div className="og-ledger-row">
        <span>主家拨银 {preview.hostGrant}</span><span>+ 垫付 {preview.advance}</span><span>+ 认购 {preview.revenue}</span>
        <span>− 硬开支 {preview.cost}</span>
        <b className={b.net >= 0 ? "og-good" : "og-danger"}>= {b.net >= 0 ? `结余 ${b.surplus}` : `超支 ${b.overrun}（自掏腰包）`} 两</b>
        {preview.judgeFee > 0 && <span>聘金 {preview.judgeFee} 两另付</span>}
      </div>
      <div className="og-ledger-row og-dim">
        <span>黑钱 {preview.darkMoney} 两</span>
        <span>劫账 {signed(preview.riskWeights.heist)} · 下毒 {signed(preview.riskWeights.poison)} · 火并 {signed(preview.riskWeights.feud)}</span>
        {preview.outlaws.map(o => <span key={o.id} data-buying={o.buying}>{o.label} 作乱率 ×{o.unrest}{o.buying ? " · 买了座" : ""}</span>)}
        {preview.opening && <span>开张 人气 {signed(preview.opening.人气)} · 秩序 {signed(preview.opening.秩序)}</span>}
      </div>
      {preview.hongmen && <div className="og-omen">险兆：安保撤空，这是一场鸿门宴——宿敌会顺着空门潜进压轴。</div>}
    </section>
  );
}

export { OrganizerConfigurator, BuyerBook, LedgerBar };
