import React, { useEffect, useState } from "react";
import { Overlay, Header, Btn } from "./buildings/common.jsx";
import { Icon } from "../primitives/index.js";
import NpcAvatar from "../components/NpcAvatar.jsx";
import { questArtUrl } from "../art/art.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { SNOW_QUEST_ID, SNOW_SPIRITS, snowSpiritCount } from "../../domain/rules/quests/snowLeopardQuest.js";
import { getCurrentStage } from "../../domain/rules/quests/questEngine.js";
import { questStageBrief } from "../../domain/rules/quests/stageBrief.js";
import { useGameStore } from "../../store/gameStore.js";
import { itineraryView } from "../../store/itineraryView.js";
import { ItineraryList, ItineraryTop } from "./itinerary/ItineraryParts.jsx";
import { NudgeBadge } from "./itinerary/NudgeBadge.jsx";
import { questNudgeBadgesOf } from "../../store/letterView.js";
import { companionQuestCardsOf } from "../../store/companionQuestView.js";

// 本阶段说明：目标、要满足的条件默认展开；剧情、要点概括默认收起。每块都可点标题折叠。
function StageBrief({ brief }) {
  const met = brief.conditions.filter((entry) => entry.met).length;
  return (
    <div className="quest-brief">
      <details className="quest-brief-sec" open>
        <summary>目标</summary>
        <div className="quest-card-desc">{brief.goal}</div>
      </details>
      {brief.conditions.length > 0 && (
        <details className="quest-brief-sec" open>
          <summary>要满足的条件（{met}/{brief.conditions.length}）</summary>
          <ul className="quest-brief-conds">
            {brief.conditions.map((entry) => (
              <li key={entry.label} data-met={entry.met}>
                {entry.met ? "✓" : "○"} {entry.label}
                {entry.hint && <div className="quest-brief-hint">{entry.hint}</div>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {brief.story && (
        <details className="quest-brief-sec">
          <summary>剧情</summary>
          <div className="quest-card-desc">{brief.story}</div>
        </details>
      )}
      <details className="quest-brief-sec">
        <summary>要点概括</summary>
        <ul className="quest-brief-summary">
          {brief.summary.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </details>
    </div>
  );
}

// 任务面板——分三组：进行中 / 已完成 / 被锁定（互斥线用），附带委托人小像与任务插图。
// freshIds：这一眼里新出现（或推进了一段）的任务 id，卡片标题旁点一粒朱砂；任务日志弹窗不传，不打点。
const FreshDot = () => (
  <span className="quest-card-fresh" role="img" aria-label="新进展" />
);

// onTabChange：任务面据此判断任务卡片是否真在眼前（切到「行程」时不算看过新进展）。
// commissions：手头接着的民间委托卡（任务面传；任务日志弹窗不传，不列）
export function QuestList({ questProgress, flags = [], scene, freshIds = null, onTabChange, commissions = [] }) {
  const [hiddenArt, setHiddenArt] = useState({});
  const inv = useGameStore((s) => s.inv);
  const room = useGameStore((s) => s.room);
  const innerRoomName = useGameStore((s) => s.innerRoomName);
  const char = useGameStore((s) => s.char);
  const varTree = useGameStore((s) => s.varTree);
  const time = useGameStore((s) => s.time);
  const here = scene || { inv, room, innerRoomName, char, flags, questProgress, varTree };
  // MAIL-1：顶部「待赴约 / 邀约会面」分组（至多 3 条）+「任务 / 行程」页签，共用 itineraryView 一个数据源
  const [tab, setTab] = useState("quests");
  useEffect(() => { onTabChange?.(tab); }, [tab, onTabChange]);
  const itinerary = itineraryView({ varTree, room, innerRoomName, time });
  // MAIL-3：信箱里该任务当前段的催办信 → 卡片「来信催促」角标（封次越高颜色越深），推进一段即消
  const nudges = questNudgeBadgesOf(varTree, questProgress);
  const stageQuests = QUCUO_QUESTS.filter(q => q.stages?.length);
  const active = stageQuests.filter(q => questProgress[q.id]?.status === "active");
  const completed = stageQuests.filter(q => questProgress[q.id]?.status === "completed");
  const locked = stageQuests.filter(q => questProgress[q.id]?.status === "locked_by_exclusive");
  // 已接的随从个人支线（COMP-3）：不在普通任务表里，单独列一组
  const companionQuests = companionQuestCardsOf(questProgress);

  const tabs = (
    <div className="quest-tabs" role="tablist" aria-label="任务栏页签">
      <button type="button" role="tab" className="quest-tab" aria-selected={tab === "quests"} onClick={() => setTab("quests")}>任务（{active.length}）</button>
      <button type="button" role="tab" className="quest-tab" aria-selected={tab === "itinerary"} onClick={() => setTab("itinerary")}>行程（{itinerary.count}）</button>
    </div>
  );
  if (tab === "itinerary") return <>{tabs}<ItineraryList view={itinerary} /></>;

  return (
    <>
      {tabs}
      <ItineraryTop view={itinerary} onShowAll={() => setTab("itinerary")} />
      {commissions.length > 0 && (
        <div className="quest-group" aria-label="民间委托">
          <div className="panel-sec-label">民间委托（{commissions.length}）</div>
          {commissions.map(c => (
            <div key={c.id} className="quest-card" data-kind="commission" data-ready={c.ready || undefined}>
              <div className="quest-card-head">
                <span className="quest-card-title">{c.title}{freshIds?.has(c.id) && <FreshDot />}</span>
                <span className="quest-card-count">{c.giver}</span>
              </div>
              <div className="quest-card-desc">{c.fact}</div>
              <div className="quest-card-desc">{c.status}</div>
            </div>
          ))}
        </div>
      )}
      {companionQuests.length > 0 && (
        <div className="quest-group" aria-label="随从支线">
          <div className="panel-sec-label">随从支线（{companionQuests.length}）</div>
          {companionQuests.map(cq => (
            <div key={cq.id} className="quest-card" data-kind="companion">
              <div className="quest-card-head">
                <span className="quest-card-title">{cq.title}{freshIds?.has(cq.id) && <FreshDot />}</span>
                <span className="quest-card-count">{cq.actIndex}/{cq.actCount}</span>
              </div>
              <div className="quest-card-desc">{cq.companionName} · {cq.act}</div>
              {nudges[cq.id] && <NudgeBadge nudge={nudges[cq.id]} />}
            </div>
          ))}
        </div>
      )}
      {!active.length && !completed.length && !locked.length && !companionQuests.length && (
        <div className="quest-empty-hint">尚无已接取的任务。与故事中的人物深入交谈，也许会有委托。</div>
      )}

      {active.length > 0 && (
        <div className="quest-group">
          <div className="panel-sec-label"><Icon name="进行中" size={12} /> 进行中（{active.length}）</div>
          {active.map(q => {
            const prog = questProgress[q.id];
            const stage = getCurrentStage(q, prog);
            const idx = (prog.currentStageIndex ?? 0) + 1;
            const art = questArtUrl(q.id);
            const artOpen = art && !hiddenArt[q.id];
            return (
              <details key={q.id} className="quest-card" open>
                <summary className="quest-card-head">
                  <span className="quest-card-title">{q.title}{freshIds?.has(q.id) && <FreshDot />}</span>
                  <span className="quest-card-count">{idx}/{q.stages.length}</span>
                </summary>
                {nudges[q.id] && <NudgeBadge nudge={nudges[q.id]} />}
                {q.id === SNOW_QUEST_ID && (
                  <div className="quest-snow-block">
                    <div>{stage?.title} · {snowSpiritCount(flags)}/5</div>
                    {SNOW_SPIRITS.map(({ flag, label }) => <div key={flag}>{flags.includes(flag) ? "✓" : "○"} {label}</div>)}
                  </div>
                )}
                {q.giver && (
                  <div className="quest-giver-row">
                    <NpcAvatar name={q.giver} size="xs" />
                    <Icon name="委托人" size={12} />
                    <span>委托人：{q.giver}</span>
                  </div>
                )}
                {stage && <StageBrief brief={questStageBrief(q, stage, here, idx - 1)} />}
                {art && (
                  <div className="quest-art-wrap">
                    <button
                      type="button"
                      className="quest-art-toggle"
                      onClick={() => setHiddenArt(prev => ({ ...prev, [q.id]: !prev[q.id] }))}
                    >
                      {artOpen ? "收起插图 ▴" : "查看插图 ▾"}
                    </button>
                    {artOpen && <img src={art} alt={q.title} className="quest-art-banner" loading="lazy" />}
                  </div>
                )}
              </details>
            );
          })}
        </div>
      )}

      {completed.length > 0 && (
        <div className="quest-group">
          <div className="panel-sec-label"><Icon name="已成" size={12} /> 已完成（{completed.length}）</div>
          {completed.map(q => {
            const negative = questProgress[q.id]?.outcome === "negative";
            return (
              <div key={q.id} className="quest-card quest-card--done" data-negative={Boolean(negative)}>
                <div className="quest-done-title" data-negative={Boolean(negative)}>
                  <Icon name={negative ? "已了" : "已成"} size={12} /> {q.title}
                </div>
                {q.rewardText && <div className="quest-done-reward">{q.rewardText}</div>}
              </div>
            );
          })}
        </div>
      )}

      {locked.length > 0 && (
        <div>
          <div className="panel-sec-label"><Icon name="已错过" size={12} /> 已错过（{locked.length}）</div>
          {locked.map(q => (
            <div key={q.id} className="quest-card quest-card--locked">
              <div className="quest-locked-title">{q.title}</div>
              <div className="quest-locked-desc">因其他抉择而不再可行。</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function QuestLogScreen({ questProgress, flags = [], onClose, inline }) {
  return (
    <Overlay onClose={onClose} inline={inline}>
      <Header name="任务" onClose={onClose} />
      <div className="mobile-overlay-content" style={{ padding: 16 }}>
        <QuestList questProgress={questProgress} flags={flags} />
        <div style={{ marginTop: 14, textAlign: "right" }}>
          <Btn label="关闭" onClick={onClose} secondary />
        </div>
      </div>
    </Overlay>
  );
}
