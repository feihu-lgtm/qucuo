import React, { useState } from "react";
import { Overlay, Header, Btn } from "./common.jsx";
import { QUALITY_COLOR } from "../../../domain/data/items/qualityColor.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { pawnPledgeQuote, pawnRedeemQuote, pawnNote } from "../../../app/buildingWorld.js";
import { pawnRedeemMod } from "../../../domain/rules/livingWorld/buildingRules/finance.js";
import { pawnBlindShelf, unidentifiedIn } from "../../../features/bank/appraisal.js";
import { APPRAISAL_FEE, appraisalParams, hasTrueEye } from "../../../domain/rules/economy/appraisal.js";
import "./pawnAppraisal.css";

// K5 第三页签「鉴宝 / 淘绝当」：买当日绝当盲盒、请朝奉鉴定包里未鉴定的东西。
// 鉴出什么由 appraisal.js 的纯函数定（同一件东西同一状态下结果恒定），界面只摆货与眼力；朝奉的话由说书人照事实行写
function AppraiseTab({ shelf, unknown, money, eye, onBuy, onAppraise, covet, onCovet }) {
  return (
    <div className="pawn-appraise">
      {covet && (
        <section className="pawn-covet" aria-label="元朵朵看上了">
          <p className="pawn-covet-line">元朵朵盯着刚鉴出的{covet.quality}品「{covet.itemName}」不肯撒手。</p>
          <div className="pawn-appraise-act">
            <Btn label={`笑着让给她（铁伯付 ${covet.price} 两）`} onClick={() => onCovet?.("give")} />
            <Btn label="护住不给，哄她下次再找" onClick={() => onCovet?.("keep")} />
          </div>
        </section>
      )}
      <p className="pawn-appraise-odds" aria-label="眼力">
        <span>眼力 {eye.S.toFixed(1)}（气运、悟性、智谋合算）</span>
        <span>{eye.shift >= 0 ? "看高" : "看低"} {Math.abs(eye.shift).toFixed(2)} 档</span>
        <span>拿不准的幅度 ±{eye.sigma.toFixed(2)} 档</span>
        {eye.trueEye && <span>元朵朵在侧，眼力大涨</span>}
      </p>
      <section className="pawn-appraise-sec" aria-label="绝当盲盒">
        <span className="pawn-appraise-label">今日绝当（死当无主货，只看得见外观）</span>
        {shelf.length === 0 && <p className="pawn-appraise-empty">今日的绝当已经卖完了。</p>}
        {shelf.map((b) => (
          <div key={b.id} className="pawn-appraise-row">
            <span className="pawn-appraise-name">{b.name}<span className="pawn-appraise-sub">{b.appraisalSpec?.origin}</span></span>
            <span className="pawn-appraise-act">
              <span className="pawn-appraise-price">{b.buyPrice} 两</span>
              <Btn label="买下" disabled={money < b.buyPrice} onClick={() => onBuy?.(b.id)} />
            </span>
          </div>
        ))}
      </section>
      <section className="pawn-appraise-sec" aria-label="未鉴定物">
        <span className="pawn-appraise-label">包里未鉴定的东西（鉴定收茶水钱 {APPRAISAL_FEE} 两）</span>
        {unknown.length === 0 && <p className="pawn-appraise-empty">包里没有未鉴定的东西。</p>}
        {unknown.map((it) => (
          <div key={it.id} className="pawn-appraise-row">
            <span className="pawn-appraise-name">{it.name}<span className="pawn-appraise-sub">未鉴定</span></span>
            <Btn label="请朝奉鉴定" disabled={money < APPRAISAL_FEE} onClick={() => onAppraise?.(it.id)} />
          </div>
        ))}
      </section>
      <p className="pawn-appraise-note">同一件东西鉴几次都是同一个结果；眼力越好，越不容易看走眼。</p>
    </div>
  );
}

// 当铺：质押物品换银两，可以赎回
export default function PawnScreen({ building, char, inv, pledgedItems, onClose, inline, onPledge, onRedeem, time = 0, flags = [], companionState = {}, onBuyBlind, onAppraise, effectiveSpecial = null, covet = null, onCovet }) {
  const [tab, setTab] = useState("pledge");
  const money = char.money || 0;

  const pawnable = inv.filter(i => typeof i === "object" && !i.equipped && i.sellPrice && !i.unidentified);
  const lens = useBuildingLens(building);
  const district = building?.district || "";
  const appraiseState = { time, flags, char, inv, companionState };
  const shelf = pawnBlindShelf(appraiseState, district, { special: effectiveSpecial, priceMul: lens ? pawnRedeemMod(lens) : 1 });
  const unknown = unidentifiedIn(inv);
  const trueEye = hasTrueEye(appraiseState);
  // 眼力按生效七维显示（装备、增益都算），与鉴定结算同一份
  const eye = { ...appraisalParams(effectiveSpecial || char?.special || {}, { trueEye }), trueEye };
  const note = pawnNote(lens);

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name="聚宝当铺" onClose={onClose} />
      <div className="pawn-tabs" role="tablist" aria-label="当铺">
        {[["pledge", "质押物品"], ["redeem", `赎回（${pledgedItems.length}件）`], ["appraise", `鉴宝 / 淘绝当${unknown.length ? `（${unknown.length}件待鉴）` : ""}`]].map(([id, label]) => (
          <button type="button" role="tab" key={id} className="pawn-tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--ink-text-dim)", marginBottom: 12, fontSize: "var(--fs-xs)" }}>
          银两 {money} 两 · 质押价 = 卖价 × 0.8，赎金 = 质押价 × 1.1{note ? ` · ${note}` : ""}
        </div>

        {tab === "pledge" && (
          pawnable.length === 0
            ? <div style={{ color: "var(--ink-text-dim)" }}>背包里没有可质押的物品。</div>
            : pawnable.map(item => {
              const pledgeValue = pawnPledgeQuote(item, lens);
              return (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, padding: "8px 10px", background: "var(--bg-ink)", borderRadius: 0, border: `1px solid var(--border)` }}>
                  <div>
                    <span style={{ color: QUALITY_COLOR[item.quality] || "var(--ink-text)", fontSize: "var(--fs-sm)" }}>{item.name}</span>
                    <span style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-2xs)", marginLeft: 6 }}>({item.quality})</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ color: "var(--gold-bright)", fontSize: "var(--fs-xs)" }}>+{pledgeValue} 两</span>
                    <Btn label="质押" onClick={() => onPledge(item, pledgeValue)} />
                  </div>
                </div>
              );
            })
        )}

        {tab === "appraise" && (
          <AppraiseTab shelf={shelf} unknown={unknown} money={money} eye={eye} onBuy={onBuyBlind} onAppraise={onAppraise} covet={covet} onCovet={onCovet} />
        )}

        {tab === "redeem" && (
          pledgedItems.length === 0
            ? <div style={{ color: "var(--ink-text-dim)" }}>没有质押中的物品。</div>
            : pledgedItems.map((p, i) => {
              const redeemCost = pawnRedeemQuote(p.pledgeValue, lens);
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, padding: "8px 10px", background: "var(--bg-ink)", borderRadius: 0, border: `1px solid var(--border)` }}>
                  <div>
                    <span style={{ color: QUALITY_COLOR[p.item?.quality] || "var(--ink-text)", fontSize: "var(--fs-sm)" }}>{p.item?.name}</span>
                    <span style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-2xs)", marginLeft: 6 }}>质押了 {p.pledgeValue} 两</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ color: "var(--qb-versus)", fontSize: "var(--fs-xs)" }}>-{redeemCost} 两</span>
                    <Btn label="赎回" disabled={money < redeemCost} onClick={() => onRedeem(i, redeemCost)} />
                  </div>
                </div>
              );
            })
        )}
      </div>
    </Overlay>
  );
}
