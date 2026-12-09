import React from "react";
import { Overlay, Header, Btn } from "./common.jsx";
import { BOUNTY_QUESTS } from "../../../domain/data/quests/bountyQuests.js";
import { useBuildingLens } from "../../../app/hooks/useBuildingLens.js";
import { dynamicBountiesFor, raiderBountyClaimable } from "../../../app/buildingWorld.js";
import CommissionBoard from "./CommissionBoard.jsx";
import { useCommissionTexts } from "../../../store/commissionTextStore.js";
import { dynamicBountyCard, officialBountyCard } from "../../../store/boardCardsView.js";
export { BOUNTY_QUESTS } from "../../../domain/data/quests/bountyQuests.js";

// 悬赏任务列表：官府发布的通缉/清剿任务
// 完成条件通过 flags 判断（击败目标时由 DuelScreen 写入）
export default function BountyScreen({ building, flags, questProgress, onClose, inline, onAcceptBounty, onClaimBounty, onAcceptDynamicBounty, onClaimDynamicBounty, onAcceptCommission, onClaimCommission, varTree }) {
  const available = BOUNTY_QUESTS.filter(q => !flags.includes(`quest_done_${q.id}`) && !questProgress[q.id]?.active);
  // WO-26C：世界事件与马匪编队生成的动态悬赏（来由只写事实标签）
  const lens = useBuildingLens(building);
  const squadBook = varTree?.世界?.编队册 || {};
  const dynBounties = dynamicBountiesFor(lens, squadBook).filter(b => !flags.includes(`quest_done_${b.id}`));
  const dynAvailable = dynBounties.filter(b => !questProgress[b.id]?.active);
  const dynActive = dynBounties.filter(b => questProgress[b.id]?.active);
  const active = BOUNTY_QUESTS.filter(q => questProgress[q.id]?.active);
  // 告示上的事由一律说书人现写（与民间委托同一次请）；写成之前与写不出时显示事实行
  const texts = useCommissionTexts((s) => s.texts);
  const officialCards = Object.fromEntries(available.map((q) => [q.id, officialBountyCard(q)]));
  const dynCards = Object.fromEntries(dynAvailable.map((b) => [b.id, dynamicBountyCard(b)]));
  // 现写的事由只是补在事实行旁边：要击败几个、在哪出没这些硬条件恒在卡上，不会被事由盖掉（Devin Review #989）
  const reasonOf = (card) => texts[card.id]?.reason || "";
  const claimable = active.filter(q => {
    const prog = questProgress[q.id];
    return prog?.count >= (q.requiredCount || 1);
  });

  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name="官府告示栏" onClose={onClose} />
      <div style={{ padding: 16 }}>
        <div style={{ color: "var(--ink-text-dim)", fontSize: "var(--fs-xs)", marginBottom: 12 }}>
          官府发布的悬赏任务，完成后来此领赏。赏金丰厚，功德亦有增益。
        </div>

        <CommissionBoard district={building?.district} onAccept={onAcceptCommission} onClaim={onClaimCommission} extraCards={[...Object.values(officialCards), ...Object.values(dynCards)]} />

        {claimable.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ color: "var(--ink-fern)", fontSize: "var(--fs-xs)", marginBottom: 6 }}>可领取赏金：</div>
            {claimable.map(q => (
              <div key={q.id} style={{ padding: "8px 10px", background: "var(--quest-success-bg)", borderRadius: 0, border: "1px solid var(--ink-accent)", marginBottom: 6 }}>
                <div style={{ color: "var(--ink-leaf)", fontSize: "var(--fs-sm)" }}>{q.title} · {q.reward} 两{q.rewardItem ? ` · ${q.rewardItem.name}` : ` · +${q.karmaBonus} 功德`}</div>
                <Btn label="领取赏金" onClick={() => onClaimBounty(q)} />
              </div>
            ))}
          </div>
        )}

        {active.filter(q => !claimable.includes(q)).map(q => {
          const prog = questProgress[q.id];
          const cur = prog?.count || 0;
          const need = q.requiredCount || 1;
          return (
            <div key={q.id} className="world-bounty-card-active">
              <div style={{ color: "var(--ink-warn)", fontSize: "var(--fs-sm)" }}>{q.title}</div>
              <div style={{ color: "var(--bounty-progress)", fontSize: "var(--fs-xs)" }}>进度：{cur}/{need}</div>
            </div>
          );
        })}

        {dynBounties.length > 0 && (
          <>
            <div className="world-bounty-section">动态悬赏：</div>
            {dynActive.map(b => (
              <div key={b.id} className="world-bounty-card-active">
                <div className="world-bounty-active-title">{b.title}</div>
                <div className="world-rule-origin">{b.origin}</div>
                {raiderBountyClaimable(b, squadBook)
                  ? <Btn label="领取赏金" onClick={() => onClaimDynamicBounty && onClaimDynamicBounty(b)} />
                  : <div className="world-rule-reason">匪首还未伏法</div>}
              </div>
            ))}
            {dynAvailable.map(b => (
              <div key={b.id} className="world-bounty-card">
                <div className="world-bounty-head"><span className="world-bounty-title">{b.title}</span><span className="world-bounty-reward">{b.reward} 两 +{b.karmaBonus}功德</span></div>
                {reasonOf(dynCards[b.id]) && <div className="world-bounty-desc">{reasonOf(dynCards[b.id])}</div>}
                <div className="world-rule-origin">{b.origin}</div>
                <Btn label="接受" onClick={() => onAcceptDynamicBounty && onAcceptDynamicBounty(b)} />
              </div>
            ))}
          </>
        )}
        <div style={{ color: "var(--accent-dim)", fontSize: "var(--fs-xs)", marginBottom: 8 }}>
          可接任务（{available.length}）：
        </div>
        {available.map(q => (
          <div key={q.id} className="world-bounty-card">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "var(--ink-text)", fontSize: "var(--fs-md)" }}>{q.giver ? `${q.giver}私托 · ` : ""}{q.title}</span>
              <span style={{ color: "var(--ink-fern)", fontSize: "var(--fs-sm)" }}>{q.reward} 两{q.rewardItem ? ` · 箱底「${q.rewardItem.name}」` : ` +${q.karmaBonus}功德`}</span>
            </div>
            <div className="world-bounty-desc">
              <div>{officialCards[q.id].factLine}</div>
              {reasonOf(officialCards[q.id]) && <div>{reasonOf(officialCards[q.id])}</div>}
            </div>
            <Btn label="接受" onClick={() => onAcceptBounty(q)} />
          </div>
        ))}
      </div>
    </Overlay>
  );
}
