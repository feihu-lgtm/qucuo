import GiftPicker from "../components/GiftPicker.jsx";
import { openLetters } from "../../store/sessionUiStore.js";
import React, { useState } from "react";
import { listCharacters, npcAffectionLabel } from "../../domain/rules/prompt/mvu.js";
import { getAvailableMilestone, getAllMilestonesForChar } from "../../domain/data/character/characterMilestones.js";
import {
  HEART_LEDGER_TAGS,
  normalizeLedgerEntries,
  groupHeartLedgerByTag,
} from "../../domain/rules/memory/npcLedger.js";
import ModalShell from "../primitives/ModalShell.jsx";
import { Button } from "../primitives/index.js";
import { openLedgerFromCharacterPage } from "./jianghuLife/jianghuLifeNav.js";
import NpcAvatar from "../components/NpcAvatar.jsx";
import KeyStar from "../components/KeyStar.jsx";
import { giftableItems } from "../../store/bagView.js";
import { gameStore } from "../../store/gameStore.js";

const cardStyle = {
  background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 0,
  padding: 14, cursor: "pointer", transition: "border-color 0.2s",
};

export default function CharacterPage({ varTree, claimedMilestones, onClaimMilestone, onClose, onGift, inv = [], isPresent = () => true, initialSelected }) {
  // 遮罩、防拖选误关、Esc 由 ModalShell 负责。
  const [selected, setSelected] = useState(initialSelected || null); // 当前打开详情的角色名；左侧"面板"按钮可以指定直接打开谁
  const characters = listCharacters(varTree).filter(c => typeof c.attrs.好感度 === "number");

  const selectedChar = selected ? characters.find(c => c.name === selected) : null;

  // 标题栏沿用自己的（下边距 14）；详情弹窗与本页平级、后挂载在模态栈顶，按 Esc 先关详情、再关本页。
  return (
    <>
    <ModalShell onClose={onClose} layer="screen-high" showClose={false} ariaLabel="人物关系"
      panelClassName="mobile-character-panel" panelStyle={{ width: 640, maxWidth: "92vw" }}>
      <div className="mobile-overlay-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <span style={{ color: "var(--accent)", fontSize: "var(--fs-base)" }}>人物关系</span>
        <Button variant="chrome" type="button" className="char-page-life-entry" title="人情账与名号、武学厨艺、天烹录总账"
          onClick={openLedgerFromCharacterPage}>江湖一生 · 总账</Button>
        <span className="mobile-overlay-close" style={{ color: "var(--text-dim)", fontSize: "var(--fs-xs)", cursor: "pointer" }} onClick={onClose}>× 关闭</span>
      </div>

      {characters.length === 0 && (
        <div style={{ color: "var(--ink-dim-deep)", textAlign: "center", padding: "40px 0" }}>尚未结识任何人，先去游戏里闯闯吧</div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
        {characters.map(({ name, attrs }) => {
          const affection = attrs.好感度 ?? 0;
          const milestone = getAvailableMilestone(name, affection, claimedMilestones);
          return (
            <div
              key={name}
              style={{ ...cardStyle, borderColor: milestone ? "var(--ember)" : "var(--ink-border)" }}
              onClick={() => setSelected(name)}
            >
              <div className="char-card-head">
                <NpcAvatar name={name} size="md" />
                <div className="char-card-meta">
                  <div className="char-card-name">
                    <span>{name}<KeyStar name={name} /></span>
                    {milestone && <span className="char-card-milestone">● 任务</span>}
                  </div>
                  <div className="char-card-aff">{npcAffectionLabel(affection)}</div>
                </div>
              </div>
              <div className="night-bar"><div className="night-bar-fill night-bar-fill--accent" style={{ width: `${Math.min(100, affection)}%` }} /></div>
              <div className="char-card-num">{affection}/100</div>
            </div>
          );
        })}
      </div>


    </ModalShell>
      {/* 详情与人物页弹窗平级渲染，不放进人物页面板里：面板入场动画的 transform 会让里层 fixed 定位
          相对面板、被面板边界裁掉——人物少时面板矮，详情只剩一条缝，标题行被挤出可视区。
          平级后外层只有透明度淡入，不改 fixed 的定位基准，也仍在同一棵（暗夜）子树里。 */}
      {selectedChar && (
        <CharacterDetail
          name={selectedChar.name}
          attrs={selectedChar.attrs}
          claimedMilestones={claimedMilestones}
          onClaimMilestone={onClaimMilestone}
          onGift={onGift}
          inv={inv}
          present={isPresent(selectedChar.name)}
          onClosePage={onClose}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}

function CharacterDetail({ name, attrs, claimedMilestones, onClaimMilestone, onGift, inv = [], present = true, onClosePage, onClose }) {
  const [pickingGift, setPickingGift] = useState(false);
  const affection = attrs.好感度 ?? 0;
  const allMilestones = getAllMilestonesForChar(name);
  const [viewingMilestone, setViewingMilestone] = useState(null);
  const [ledgerTagFilter, setLedgerTagFilter] = useState("全部");

  const ledgerEntries = normalizeLedgerEntries(attrs.心账);
  const { groups, unknown } = groupHeartLedgerByTag(ledgerEntries);
  const visibleLedger = ledgerTagFilter === "全部"
    ? ledgerEntries
    : ledgerTagFilter === "旧类"
      ? unknown
      : (groups[ledgerTagFilter] || []);

  const handleClaim = (m) => {
    setViewingMilestone(m);
    onClaimMilestone(name, m.threshold);
  };

  // 原 z 400、遮罩 0.85，并入 dialog 档与 --ink-overlay；它挂在人物页面板内部，层级只在人物页里比较。
  return (
    <ModalShell onClose={onClose} layer="dialog" showClose={false} ariaLabel={name}
      panelClassName="character-detail-panel" panelStyle={{ width: 460, maxHeight: "80vh" }}>
      {!viewingMilestone ? (
        <>
          <div className="char-detail-head">
            <NpcAvatar name={name} size="lg" />
            <div className="char-detail-meta">
              <div className="mobile-overlay-header char-detail-title-row">
                <span className="char-detail-title">{name}</span>
                <span className="mobile-overlay-close char-detail-close" onClick={onClose}>× 关闭</span>
              </div>
              <div className="char-detail-aff-row">
                <span className="char-card-aff">{npcAffectionLabel(affection)}</span>
                <span className="char-card-num">{affection}/100</span>
              </div>
              <div className="night-bar"><div className="night-bar-fill night-bar-fill--accent" style={{ width: `${Math.min(100, affection)}%` }} /></div>
            </div>
          </div>

          {attrs.态度 && (
            <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginBottom: 14, fontStyle: "italic" }}>「{attrs.态度}」</div>
          )}

          <div className="char-detail-actions">
            <button type="button" onClick={() => setPickingGift(true)} className="char-detail-gift">
              {present ? "送礼" : "寄礼"}
            </button>
            {!present && <span className="char-detail-hint">不在此地，礼随书信寄去</span>}
          </div>
          {pickingGift && (
            <GiftPicker
              title={present ? `送给${name}` : `寄给${name}`}
              note={present ? "当面交到对方手上。" : `${name}不在此地。挑好的礼会带进书信，写几句再放飞信鸽，礼随信送到。`}
              inv={present ? giftableItems(inv, gameStore.getState().varTree) : inv}
              confirmLabel={present ? "送出" : "随信寄去"}
              onClose={() => setPickingGift(false)}
              onPick={(item) => {
                setPickingGift(false);
                if (present) { onGift(name, item); return; }
                openLetters(name, { gift: item });
                onClosePage?.();
              }}
            />
          )}

          {/* 心账：类别筛选 + 细线分隔的列表——左类别签（各类一色）、中事由、右回合与地点 */}
          <section className="char-detail-section">
            <div className="char-detail-sec-head">
              <span className="panel-sec-label">心账</span>
              <div className="char-ledger-filters" role="group" aria-label="按类别筛选心账">
                {["全部", ...HEART_LEDGER_TAGS, ...(unknown.length ? ["旧类"] : [])].map((tab) => {
                  const count = tab === "全部" ? ledgerEntries.length : tab === "旧类" ? unknown.length : (groups[tab]?.length || 0);
                  const active = ledgerTagFilter === tab;
                  return (
                    <button type="button" key={tab} aria-pressed={active}
                      onClick={() => setLedgerTagFilter(tab)} className="char-ledger-filter" data-on={Boolean(active)}
                      disabled={count === 0 && tab !== "全部"}>
                      {tab}{count > 0 && <span className="char-ledger-count">{` ${count}`}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            {visibleLedger.length === 0 ? (
              <div className="char-detail-empty">此项下暂无心账记录</div>
            ) : (
              <ul className="char-ledger-list">
                {visibleLedger.map((entry) => (
                  <li key={entry.id} data-ledger-id={entry.id} className="char-ledger-row">
                    <span className="char-ledger-tag" data-tag={entry.tag}>{entry.tag}</span>
                    <span className="char-ledger-summary">{entry.summary || "（无摘要）"}{entry.detail && <span className="char-ledger-detail">{entry.detail}</span>}</span>
                    <span className="char-ledger-meta">
                      {entry.turn > 0 && <span>第{entry.turn}回合</span>}
                      {entry.place && <span>{entry.place}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="char-detail-section">
            <div className="char-detail-sec-head"><span className="panel-sec-label">专属任务</span></div>
            {allMilestones.length === 0 && (
              <div className="char-detail-empty">此人暂无专属任务</div>
            )}
            {allMilestones.map(m => {
              const key = `${name}:${m.threshold}`;
              const claimed = claimedMilestones.has(key);
              const unlocked = affection >= m.threshold;
              return (
                <div
                  key={m.threshold}
                  style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "8px 10px", marginBottom: 6, borderRadius: 0,
                    background: unlocked && !claimed ? "rgba(240,192,96,0.1)" : "var(--bg-panel)",
                    border: `1px solid ${unlocked && !claimed ? "var(--gold-deep)" : "var(--ink-divider)"}`,
                  }}
                >
                  <div>
                    <div style={{ color: unlocked ? "var(--text)" : "var(--building-disabled-text)" }}>
                      好感度{m.threshold} · {m.title}
                    </div>
                    <div style={{ fontSize: "var(--fs-2xs)", color: "var(--text-dim)" }}>{m.brief}</div>
                  </div>
                  {claimed ? (
                    <span
                      onClick={() => setViewingMilestone(m)}
                      style={{ fontSize: "var(--fs-xs)", color: "var(--good)", cursor: "pointer", whiteSpace: "nowrap" }}
                    >已领取 · 重看</span>
                  ) : unlocked ? (
                    <span
                      onClick={() => handleClaim(m)} className="character-page-3"
                    >领取</span>
                  ) : (
                    <span style={{ fontSize: "var(--fs-xs)", color: "var(--ink-dim-deep)", whiteSpace: "nowrap" }}>未解锁</span>
                  )}
                </div>
              );
            })}
          </section>
        </>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <span style={{ color: "var(--ember)", fontSize: "var(--fs-base)" }}>{viewingMilestone.title}</span>
            <span style={{ color: "var(--text-dim)", fontSize: "var(--fs-xs)", cursor: "pointer" }} onClick={() => setViewingMilestone(null)}>← 返回</span>
          </div>
          <div style={{ lineHeight: 1.9, color: "var(--text)" }}>
            {viewingMilestone.text.map((line, i) => (
              <p key={i} style={{ marginBottom: 10 }}>{line}</p>
            ))}
          </div>
        </>
      )}
    </ModalShell>
  );
}
