// SMITHY 进阶：铁匠铺「本地改造 + 镇店锻造」面板（挂在铁匠铺商店屏下方）。
// 纯展示：数据来自 store/smithyServiceView.js，动作交 buildingHandlers.handleSmithyService；零内联样式。
import React, { useState } from "react";
import "./smithyServices.css";
import { itemTier } from "../../../domain/data/items/tierNames.js";

export default function SmithyServicesPanel({ view, onService }) {
  const [itemId, setItemId] = useState("");
  const [engraveName, setEngraveName] = useState("");
  if (!view) return null;
  const { service, forge, smith, favor } = view;
  const picked = service.items.find((it) => it.id === itemId) ? itemId : service.items[0]?.id || "";
  const cost = (money, mats, n = 1) => `${money} 两${mats.length ? ` + ${mats.map((m) => `${m}×${n}`).join("、")}` : ""}`;
  return (
    <div className="smithy-svc" data-part="smithy-services">
      <div className="smithy-svc-head">{smith}的手艺 <span className="smithy-svc-dim">好感 {favor}</span></div>
      <div className="smithy-svc-card">
        <div className="smithy-svc-title">本地改造 · {service.name}</div>
        <div className="smithy-svc-desc">{service.desc}</div>
        <div className="smithy-svc-dim">工钱 {cost(service.money, service.materials)}{service.minFavor ? ` · 好感需 ${service.minFavor}` : ""} · 每件每铺只改一次</div>
        {service.items.length === 0 ? <div className="smithy-svc-dim">包里没有合这门手艺的装备。</div> : (
          <div className="smithy-svc-row">
            <select className="smithy-svc-select" value={picked} onChange={(e) => setItemId(e.target.value)} aria-label="选一件装备">
              {service.items.map((it) => <option key={it.id} value={it.id}>{it.name}（{itemTier(it).name}）</option>)}
            </select>
            {service.engrave && (
              <input className="smithy-svc-input" value={engraveName} maxLength={8} placeholder="铭名（2–8 字）" onChange={(e) => setEngraveName(e.target.value)} />
            )}
            <button type="button" className="smithy-svc-btn" onClick={() => onService?.({ action: "service", itemId: picked, ...(service.engrave ? { engraveName } : {}) })}>请{smith}动手</button>
          </div>
        )}
      </div>
      {forge.map((f) => (
        <div key={f.tier} className="smithy-svc-card" data-tier={f.tier}>
          <div className="smithy-svc-title">镇店锻造 · {f.tier}品「{f.name}」</div>
          <div className="smithy-svc-dim">好感需 {f.minFavor} · {cost(f.money, f.materials, f.matCount)} · 终身限锻一把</div>
          {f.done ? <div className="smithy-svc-dim">已经锻给你了。</div> : (
            <button type="button" className="smithy-svc-btn" onClick={() => onService?.({ action: "forge", tier: f.tier })}>请{smith}开镇店炉</button>
          )}
        </div>
      ))}
    </div>
  );
}
