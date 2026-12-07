// PR-4 灶台「已学菜谱」：背包里研读学会的菜谱列在这里——用料缺几样、技法会不会、这口锅开不开得了这火；
// 「照方配料」把齐全的用料放进料槽并切到对应技法（仍由玩家点开火，结算照旧走灶台）。零内联样式。
import React from "react";
import "./learnedRecipes.css";

function LearnedRecipes({ cards = [], onApply }) {
  if (!cards.length) {
    return <div className="lr-box"><div className="lr-title">已学菜谱</div><div className="lr-empty">还没学会可学菜谱。铺子里买来的配方、路上拾得的配方纸，在包袱里点「研读」就能学会。</div></div>;
  }
  return (
    <div className="lr-box">
      <div className="lr-title">已学菜谱（{cards.length}）</div>
      {cards.map(card => {
        const block = card.missing.length ? `缺${card.missing.join("、")}`
          : !card.techKnown ? `还不会「${card.technique}」`
            : !card.potOk ? `这口锅开不了「${card.technique}」` : "";
        return (
          <div key={card.name} className="lr-row" data-ready={!block}>
            <span className="lr-name">{card.name}</span>
            <span className="lr-meta">{card.materials.join("、")} · {card.technique}</span>
            {block
              ? <span className="lr-block">{block}</span>
              : <button type="button" className="lr-apply" onClick={() => onApply?.(card)}>照方配料</button>}
          </div>
        );
      })}
    </div>
  );
}

export default LearnedRecipes;
