// BATTLE-3 四门：出招 · 锦囊 · 易位 · 抽身（切磋时作「拱手」）。点哪一门，那一门原地变换成二级面板，
// 「回」字返回；锦囊与抽身的卡片点一下只是选中（看预估），再点同一张才算数，不会误吃误走。
// 只吃上层（useDuelBattle → store/battleGatesView）给的视图，不碰规则层；零内联样式。
import { useState } from "react";
import "./battleGates.css";

const TABS = ["丹药", "膳食"];
const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
export const oddsText = (odds) => (odds >= 1 ? "必成" : `约${Math.max(1, Math.round(odds * 10))}成`);
// 成算色调与恶行抉择条同一口径：七成以上泥金流光，四到七成暖黄
const oddsTone = (odds) => (odds >= 0.7 ? "gold" : odds >= 0.4 ? "warm" : "plain");

function effectBits(eff) {
  return [
    eff.hpRestore ? `气血 +${pct(eff.hpRestore)}` : "",
    eff.energyRestore ? `真气 +${eff.energyRestore}` : "",
    eff.dispel ? "解异常" : "",
    eff.armRebirth ? "假死保命" : "",
    eff.scale > 0 && eff.scale < 1 ? "丹毒·效半" : "",
    eff.qiluanChance ? `${Math.round(eff.qiluanChance * 10)}成气乱` : "",
  ].filter(Boolean);
}

export default function BattleGates({ moveCount = 0, renderMoves, satchel, onUseItem, withdraw, onWithdraw, swapHint = "单挑无人可易" }) {
  const [gate, setGate] = useState(null);
  const [tab, setTab] = useState("膳食");
  const [armed, setArmed] = useState(null);
  const open = (g) => { setGate(g); setArmed(null); };
  const tabs = satchel?.tabs || {};
  const bellyLeft = Math.max(0, (satchel?.bellyMax || 0) - (satchel?.bellyUsed || 0));
  const confirm = (key, act) => {
    if (armed !== key) { setArmed(key); return; }
    setArmed(null);
    setGate(null);
    act();
  };

  if (!gate) {
    const w = withdraw || {};
    const wSub = !w.allowed ? w.reason : w.label === "拱手" ? "当场认输收场" : oddsText(w.baseOdds);
    return (
      <div className="bg-gates" role="group" aria-label="四门">
        <button type="button" className="bg-gate" onClick={() => open("moves")}>
          <span className="bg-gate-name">出招</span><span className="bg-gate-sub">{moveCount}招可出</span>
        </button>
        <button type="button" className="bg-gate" onClick={() => open("satchel")}>
          <span className="bg-gate-name">锦囊</span>
          <span className="bg-gate-sub">{`丹${(tabs.丹药 || []).length} 膳${(tabs.膳食 || []).length} · 腹余${bellyLeft}`}</span>
        </button>
        <button type="button" className="bg-gate" disabled title={swapHint}>
          <span className="bg-gate-name">易位</span><span className="bg-gate-sub">{swapHint}</span>
        </button>
        <button type="button" className="bg-gate" disabled={!w.allowed} data-tone={w.allowed && w.label === "抽身" ? oddsTone(w.baseOdds) : undefined}
          onClick={() => open("withdraw")} title={w.allowed ? "" : w.reason}>
          <span className="bg-gate-name">{w.label || "抽身"}</span>
          <span className="bg-gate-sub"><span className="odds-text" data-tone={w.allowed && w.label === "抽身" ? oddsTone(w.baseOdds) : "plain"}>{wSub}</span></span>
        </button>
      </div>
    );
  }

  const head = (title, extra = null) => (
    <div className="bg-panel-head">
      <button type="button" className="bg-back" onClick={() => open(null)} aria-label="返回四门">回</button>
      <span className="bg-panel-title">{title}</span>
      {extra}
    </div>
  );

  if (gate === "moves") {
    return <div className="bg-panel" data-gate="moves">{head("出招")}{renderMoves?.()}</div>;
  }

  if (gate === "satchel") {
    const list = tabs[tab] || [];
    const tabNames = TABS.concat(Object.keys(tabs).filter((t) => !TABS.includes(t)));
    return (
      <div className="bg-panel" data-gate="satchel">
        {head("锦囊", <span className="bg-belly" aria-label={`腹余${bellyLeft}分`}>腹余 {bellyLeft} / {satchel?.bellyMax || 0}</span>)}
        <div className="bg-tabs" role="tablist">
          {tabNames.map((t) => (
            <button key={t} type="button" role="tab" className="bg-tab" aria-selected={tab === t} data-on={tab === t} onClick={() => { setTab(t); setArmed(null); }}>
              {t}（{(tabs[t] || []).length}）
            </button>
          ))}
        </div>
        {list.length === 0 ? <div className="bg-empty">{tab === "丹药" ? "身上没有能在战中服的丹药" : "身上没有能在战中吃的膳食"}</div> : (
          <div className="bg-cards">
            {list.map(({ item, total, ok, reason, eff }) => {
              const key = `item:${item.name}`;
              return (
                <button key={key} type="button" className="bg-card" disabled={!ok} data-armed={armed === key} title={item.desc || ""}
                  onClick={() => confirm(key, () => onUseItem?.(item))}>
                  <span className="bg-card-name">{item.name} ×{total}</span>
                  <span className="bg-card-eff">{effectBits(eff).join(" · ") || "照物件自带"}</span>
                  <span className="bg-card-foot">
                    {!ok ? reason : armed === key ? (eff.kind === "暗器" ? "再点一下掷出" : "再点一下吃下") : eff.kind === "暗器" ? "掷向对方" : eff.kind === "丹药" ? "不占腹余" : `${eff.kind} · 占${eff.bellyCost}分`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const w = withdraw || {};
  const cards = w.label === "拱手"
    ? [{ id: "yield", label: "拱手认输", odds: 1, cost: "当场认输收场，不伤人" }]
    : w.methods || [];
  return (
    <div className="bg-panel" data-gate="withdraw">
      {head(w.label || "抽身", w.attempts ? <span className="bg-belly">已试{w.attempts}次</span> : null)}
      <div className="bg-cards">
        {cards.map((m) => {
          const key = `w:${m.id}`;
          return (
            <button key={key} type="button" className="bg-card" data-armed={armed === key} data-tone={m.id === "yield" ? undefined : oddsTone(m.odds)}
              onClick={() => confirm(key, () => onWithdraw?.(m.id))}>
              <span className="bg-card-name">{m.label}</span>
              <span className="bg-card-eff"><span className="odds-text" data-tone={m.id === "yield" ? "plain" : oddsTone(m.odds)}>{m.id === "yield" ? "切磋点到为止" : `成算 ${oddsText(m.odds)}`}</span></span>
              <span className="bg-card-foot">{armed === key ? "再点一下动身" : m.cost}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
