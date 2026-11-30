import React, { useState, useEffect } from "react";
import { getAllMemories } from "../../infra/memoryStore.js";
import ModalShell from "../primitives/ModalShell.jsx";
import { THEME_VARS } from "../../utils/theme.js";

// 见闻录：把两套记忆系统可视化——玩家可打开查看。
// ① 事实账本（knowledge.js，varTree.世界.知识域）：什么时候·什么事·谁知道·怎么知道的·能记多少·传闻怎么演变
// ② 记忆碎片（小纸条，IndexedDB 向量库）：AI 记下的≤50字往事，公共/私有
//
// props: varTree（读账本）、time（当前回合，算淡忘倒计时）、turnToStr（回合→"第X日·时辰"）、onClose；颜色取 CSS 变量

const 途径色 = { 亲历: "var(--clay)", 目击: "var(--ink-accent)", 告知: "var(--lore-gold)", 传闻: "var(--lore-amber)", 剧本: "var(--lore-script)" };

// WO-25F 江湖态势页样式（模块级常量化——不新增内联 style={{ 债务，颜色全走既有 CSS token）
const WORLD_STYLES = {
  sectionTitle: { fontSize: "var(--fs-md)", color: "var(--lore-gold)", fontWeight: "bold", marginBottom: 8, marginTop: 18, letterSpacing: 1 },
  row: { fontSize: "var(--fs-sm)", color: "var(--lore-note-text)", lineHeight: 1.8, paddingLeft: 10 },
  dim: { fontSize: "var(--fs-xs)", color: "var(--ink-moss)", paddingLeft: 10, lineHeight: 1.7 },
  tensionUp: { color: "var(--clay)" },
  tensionDown: { color: "var(--ink-moss)" },
};
const 途径说明 = { 亲历: "亲身经历", 目击: "当场看见", 告知: "有人明说", 传闻: "道听途说", 剧本: "夙来知晓" };

export default function LoreScreen({ varTree, time = 0, turnToStr, worldOverview = null, onClose }) {
  const [tab, setTab] = useState("account"); // account=事实账本 | notes=记忆碎片
  const [notes, setNotes] = useState(null);
  const T = THEME_VARS;
  const accent = T.accent || "var(--lore-gold)";
  const border = T.border || "var(--ink-edge-quest)";
  const bgPanel = T.bgPanel || "var(--lore-panel)";
  const textDim = T.textDim || "var(--ink-moss)";
  const fmtTurn = (t) => (turnToStr ? turnToStr(t) : `第${Math.floor(t / 24) + 1}日`);

  useEffect(() => {
    if (tab === "notes" && notes === null) {
      getAllMemories().then(list => setNotes(list || [])).catch(() => setNotes([]));
    }
  }, [tab, notes]);

  // 事实账本数据
  const 领域 = varTree?.世界?.知识领域 || {};
  const facts = Object.values(领域.事实 || {}).sort((a, b) => (b.诞生回合 || 0) - (a.诞生回合 || 0));

  const card = { width: "100%", maxWidth: 720, maxHeight: "86vh", background: "var(--bg-panel)", border: `1px solid ${border}`, borderRadius: 0, display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: "var(--font-body)", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" };

  // 遮罩原 rgba(4,4,8,0.9)，并入 --ink-overlay；面板自带版式，去壳后沿用原 card 样式。
  return (
    <ModalShell onClose={onClose} layer="screen-high" mobile="none" chrome={false} showClose={false} ariaLabel="见闻录"
      rootStyle={{ padding: 20 }} panelStyle={card}>
      {/* 顶栏 */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", borderBottom: `1px solid ${border}`, background: `linear-gradient(180deg, ${bgPanel}, transparent)` }}>
        <span style={{ fontSize: "var(--fs-lg)", color: accent, fontWeight: "bold", letterSpacing: 2 }}>📖 见闻录</span>
        <span style={{ fontSize: "var(--fs-xs)", color: textDim }}>江湖之事，谁人知晓，几时淡忘</span>
        <span style={{ flex: 1 }} />
        <span onClick={onClose} style={{ cursor: "pointer", color: textDim, fontSize: "var(--fs-md)", padding: "2px 8px" }}>✕ 收起</span>
      </div>

      {/* Tab 切换 */}
      <div style={{ display: "flex", gap: 4, padding: "10px 20px 0" }}>
        {[["account", "事实账本", facts.length], ["notes", "记忆碎片", notes?.length], ["world", "江湖态势", worldOverview ? worldOverview.eventCount : null]].map(([k, label, n]) => (
          <span key={k} onClick={() => setTab(k)}
            style={{ cursor: "pointer", padding: "6px 16px", borderRadius: 0, fontSize: "var(--fs-md)",
              color: tab === k ? "var(--bg-panel)" : accent, background: tab === k ? accent : "transparent",
              border: `1px solid ${tab === k ? accent : border}`, borderBottom: "none", fontWeight: tab === k ? "bold" : "normal" }}>
            {label}{n != null ? ` · ${n}` : ""}
          </span>
        ))}
      </div>

      {/* 内容区 */}
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", borderTop: `1px solid ${border}`, marginTop: -1 }}>
        {tab === "account" && (
          facts.length === 0
            ? <Empty text="江湖尚且平静，还没有值得记下的事。" textDim={textDim} />
            : facts.map(f => <FactCard key={f.id} fact={f} time={time} fmtTurn={fmtTurn} accent={accent} border={border} bgPanel={bgPanel} textDim={textDim} />)
        )}
        {tab === "world" && <WorldOverviewTab overview={worldOverview} textDim={textDim} day={Math.floor(time / 24)} />}
        {tab === "notes" && (
          notes === null
            ? <Empty text="正在翻检记忆……" textDim={textDim} />
            : notes.length === 0
              ? <Empty text="还没有记下的往事碎片。（需在设置里开启向量记忆才会积累）" textDim={textDim} />
              : [...notes].sort((a, b) => (b.turn || 0) - (a.turn || 0)).map(n =>
                  <NoteCard key={n.id} note={n} fmtTurn={fmtTurn} accent={accent} border={border} bgPanel={bgPanel} textDim={textDim} />)
        )}
      </div>
    </ModalShell>
  );
}

function Empty({ text, textDim }) {
  return <div style={{ textAlign: "center", color: textDim, fontSize: "var(--fs-md)", padding: "48px 20px", lineHeight: 2 }}>{text}</div>;
}

// 一条事实：什么时候 · 什么事 · 谁知道(怎么知道的·何时) · 能记多少(传闻淡忘倒计时)
function FactCard({ fact, time, fmtTurn, accent, border, bgPanel, textDim }) {
  const knowers = Object.entries(fact.知晓者 || {});
  return (
    <div style={{ background: bgPanel, border: `1px solid ${border}`, borderRadius: 0, padding: "12px 14px", marginBottom: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: "var(--fs-xs)", color: accent, flexShrink: 0 }}>{fmtTurn(fact.诞生回合 || 0)}</span>
        {fact.标签 && <span style={{ fontSize: "var(--fs-2xs)", color: textDim, border: `1px solid ${border}`, borderRadius: 0, padding: "0 5px" }}>{fact.标签}</span>}
      </div>
      <div style={{ fontSize: "var(--fs-base)", color: "var(--lore-summary)", lineHeight: 1.7, marginBottom: 8 }}>{fact.摘要 || "（此事尚无定论）"}</div>
      {/* 谁知道 */}
      <div style={{ borderTop: `1px dashed ${border}`, paddingTop: 8 }}>
        <div style={{ fontSize: "var(--fs-2xs)", color: textDim, marginBottom: 5 }}>谁知道这事（{knowers.length} 人）</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {knowers.length === 0 && <span style={{ fontSize: "var(--fs-xs)", color: textDim }}>无人知晓</span>}
          {knowers.map(([name, info]) => {
            const 途 = info.途径 || "剧本";
            const 会淡忘 = 途 === "传闻" && fact.忘却回合数 != null;
            const 剩余 = 会淡忘 ? (info.得知回合 + fact.忘却回合数 - time) : null;
            return (
              <span key={name} title={`${途径说明[途] || 途}｜${fmtTurn(info.得知回合 || 0)}得知${会淡忘 ? `｜再过约 ${Math.max(0, 剩余)} 回合若无人再提便淡忘` : "｜记牢不忘"}`}
                style={{ fontSize: "var(--fs-xs)", padding: "2px 8px", borderRadius: 0, background: "rgba(255,255,255,0.02)",
                  border: `1px solid color-mix(in srgb, ${途径色[途] || border} 33%, transparent)`, color: "var(--text)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                <span>{name}</span>
                <span style={{ fontSize: "var(--fs-2xs)", color: 途径色[途] || textDim }}>{途}</span>
                {会淡忘 && <span style={{ fontSize: "var(--fs-2xs)", color: 剩余 <= 10 ? "var(--lore-amber)" : textDim }}>◷{Math.max(0, 剩余)}</span>}
              </span>
            );
          })}
        </div>
        {/* 传闻演变说明 */}
        {knowers.some(([, i]) => (i.途径 || "") === "传闻") && (
          <div style={{ fontSize: "var(--fs-2xs)", color: textDim, marginTop: 6, fontStyle: "italic" }}>
            ◷ 传闻会随时日淡忘；同处一地时，知情者也可能把它讲给旁人（越传越广，或悄然湮没）。
          </div>
        )}
      </div>
    </div>
  );
}

// 一条记忆碎片（小纸条）
function NoteCard({ note, fmtTurn, accent, border, bgPanel, textDim }) {
  const priv = note.visibility === "private";
  return (
    <div style={{ background: bgPanel, border: `1px solid ${border}`, borderRadius: 0, padding: "10px 14px", marginBottom: 8 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 5 }}>
        <span style={{ fontSize: "var(--fs-xs)", color: accent }}>{fmtTurn(note.turn || 0)}</span>
        <span style={{ fontSize: "var(--fs-2xs)", padding: "0 6px", borderRadius: 0, border: `1px solid ${border}`, color: priv ? "var(--lore-private)" : "var(--clay)" }}>
          {priv ? "私己心事" : "公开见闻"}
        </span>
        {note.requiredFlag && <span style={{ fontSize: "var(--fs-2xs)", color: textDim }}>🔒需机缘</span>}
      </div>
      <div style={{ fontSize: "var(--fs-md)", color: "var(--lore-note-text)", lineHeight: 1.7 }}>{note.text}</div>
      {note.entities?.length > 0 && (
        <div style={{ fontSize: "var(--fs-2xs)", color: textDim, marginTop: 5 }}>牵涉：{note.entities.join("、")}</div>
      )}
    </div>
  );
}


// ── WO-25F 江湖态势（只读投影，零状态写入）────────────────────────────────
// 数据全部来自 projectWorld.getWorldOverview——激活的世界状态、全图局势与编队坐标、
// 偏离基线的势力张力对子（Kenshi Reactive World Checker 的可观测性：不让玩家对着暗门猜条件）。
function WorldOverviewTab({ overview, textDim, day = 0 }) {
  if (!overview) return <Empty text="江湖态势仪尚未接通。" textDim={textDim} />;
  const { states = [], situations = [], squads = [], tensionPairs = [], eventCount = 0, drama = [] } = overview;
  const quiet = states.length === 0 && situations.length === 0 && squads.length === 0 && tensionPairs.length === 0 && drama.length === 0;
  if (quiet) return <Empty text="江湖尚且平静——各方按兵不动，没有值得在意的异动。" textDim={textDim} />;
  return (
    <div>
      {states.length > 0 && (
        <div>
          <div style={WORLD_STYLES.sectionTitle}>天下大势</div>
          {states.map((ws) => <div key={ws.id} style={WORLD_STYLES.row}>◆ {ws.label}</div>)}
        </div>
      )}
      {squads.length > 0 && (
        <div>
          <div style={WORLD_STYLES.sectionTitle}>四方行人</div>
          {squads.map((sq) => (
            <div key={sq.id} style={WORLD_STYLES.row}>
              ➤ {sq.name}{sq.faction ? `（${sq.faction}）` : ""}——现于{sq.node}
            </div>
          ))}
        </div>
      )}
      {situations.length > 0 && (
        <div>
          <div style={WORLD_STYLES.sectionTitle}>各地局势</div>
          {situations.map((sit) => (
            <div key={`${sit.district}-${sit.id}`} style={WORLD_STYLES.row}>
              ◇ {sit.district}·{sit.label}{sit.expireDay != null ? `（约莫再持续${Math.max(0, sit.expireDay - day + 1)}日）` : ""}
            </div>
          ))}
        </div>
      )}
      {tensionPairs.length > 0 && (
        <div>
          <div style={WORLD_STYLES.sectionTitle}>势力恩怨</div>
          {tensionPairs.map((tp) => (
            <div key={tp.pair} style={WORLD_STYLES.row}>
              <span style={tp.delta > 0 ? WORLD_STYLES.tensionUp : WORLD_STYLES.tensionDown}>
                {tp.delta > 0 ? "⚔" : "🕊"} {tp.pair.replace("|", " ↔ ")}：{tp.current}
              </span>
              <span style={WORLD_STYLES.dim}>（常势 {tp.base}）</span>
            </div>
          ))}
        </div>
      )}
      {drama.length > 0 && (
        <div>
          <div style={WORLD_STYLES.sectionTitle}>人际风声</div>
          {drama.map((d) => (
            <div key={d.id} style={WORLD_STYLES.row}>
              {d.tone === "rumor" ? "🍵" : "👁"} {d.text}
              <span style={WORLD_STYLES.dim}>（第{d.day}日）</span>
            </div>
          ))}
        </div>
      )}
      <div style={WORLD_STYLES.dim}>江湖传闻已录 {eventCount} 桩，事发地临近处自会传入耳中。</div>
    </div>
  );
}
