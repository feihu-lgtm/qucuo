import SwapText from "./SwapText.jsx";
import React from "react";
import LootCard from "./LootCard.jsx";
import EffectReceiptCard from "./EffectReceiptCard.jsx";
import NpcAvatar from "./NpcAvatar.jsx";
import { LOG_T } from "../../domain/data/log/logTypes.js";
import { parseDuelOpponent, splitNarrativeParagraphs } from "../panels/center/dialogueModel.js";
import TierName from "./TierName.jsx";
import { useGameStore } from "../../store/gameStore.js";
import { tierNameIndexView } from "../../store/tierNameIndexView.js";

const ARRIVE_LINE_RE = /^[\s\u3000]*你自「[^」]+」向[^，]+，来到此处。?$/;

// 参照酒馆预设的视觉层级：叙述是底色，对话高亮跳出，心理*斜体*
const DIALOGUE_COLOR = { night: "var(--log-dialogue)", day: "var(--log-dialogue)" };
const QUOTE_COLOR = { night: "var(--warn)", day: "var(--warn)" };
const EMPTY_SPEAKERS = [];

// 正文里叫得出名字的人、物、菜与档位名，直接按六档品阶上色（第六档流光）；索引见 store/tierNameIndexView.js。
function withTierNames(text, baseColor, index, key) {
  const base = { color: baseColor };
  if (!index?.re || !text) return [<span key={key} style={base}>{text}</span>];
  return String(text).split(index.re).map((part, k) => {
    if (!part) return null;
    const hit = k % 2 === 1 ? index.byName.get(part) : null;
    return hit
      ? <TierName key={`${key}-${k}`} tier={hit.tier} glow={hit.glow} mark={hit.mark}>{part}</TierName>
      : <span key={`${key}-${k}`} style={base}>{part}</span>;
  });
}

// 单独一个名字（如新人物出现行）：在索引里就按档上色，不在就原样
function tierLabel(name, index) {
  const hit = index?.byName?.get(name);
  return hit ? <TierName tier={hit.tier} glow={hit.glow} mark={hit.mark}>{name}</TierName> : name;
}

function renderMixed(text, baseColor, isDayMode, tierIndex = null) {
  if (!text) return text;
  const dialogueColor = isDayMode ? DIALOGUE_COLOR.day : DIALOGUE_COLOR.night;
  const quoteColor = isDayMode ? QUOTE_COLOR.day : QUOTE_COLOR.night;
  // 先按「...」分割
  const segments = text.split(/(「[^」]+」)/g);
  return segments.flatMap((seg, i) => {
    if (seg.startsWith("「") && seg.endsWith("」")) {
      // 「」里正好是一个叫得出名字的物或人（如拾起「霜刃」）：名字按档上色，不当对白
      const inner = seg.slice(1, -1);
      const hit = tierIndex?.byName?.get(inner);
      if (hit) {
        const base = { color: baseColor };
        return [
          <span key={`${i}-l`} style={base}>「</span>,
          <TierName key={`${i}-n`} tier={hit.tier} glow={hit.glow} mark={hit.mark}>{inner}</TierName>,
          <span key={`${i}-r`} style={base}>」</span>,
        ];
      }
      // 「」对话：亮粉/亮字加粗，最抢眼
      return <span key={i} style={{ color: dialogueColor, fontWeight: 600 }}>{seg}</span>;
    }
    // 普通叙述中再拆 "*...*" 心理描写 和 "..." 引语
    const subs = seg.split(/(\*[^*]+\*|"[^"]+")/g);
    return subs.flatMap((sub, j) => {
      if (sub.startsWith('*') && sub.endsWith('*')) {
        return <span key={`${i}-${j}`} style={{ color: baseColor, fontStyle: "italic" }}>{sub}</span>;
      }
      if (sub.startsWith('"') && sub.endsWith('"')) {
        return <span key={`${i}-${j}`} style={{ color: quoteColor }}>{sub}</span>;
      }
      return withTierNames(sub, baseColor, tierIndex, `${i}-${j}`);
    });
  });
}

// WO-14：日志项携带 receipts（WO-11 判官落盘回执）时，在正文下方逐条渲染水墨竹简天机落账卡。
function ReceiptStrip({ receipts, onAction }) {
  if (!Array.isArray(receipts) || receipts.length === 0) return null;
  const cards = receipts.map((r, i) => (
    <EffectReceiptCard key={r?.factId || i} receipt={r} onAction={onAction} />
  ));
  return (
    <div className="effect-receipt-strip">{cards}</div>
  );
}

export function isNarrativePlaceholder(entry) {
  if (!entry?.streaming) return false;
  const text = (entry.text || "").trim();
  return text === "▌" || text === "「旁白」▌";
}

export function NarrativeSkeleton({ narratorPrefix = false }) {
  return (
    <div className="narrative-skeleton" role="status" aria-label="叙事生成中">
      {narratorPrefix && <span className="narrative-skeleton-tag">「旁白」</span>}
      <span className="narrative-skeleton-bar" />
      <span className="narrative-skeleton-bar" />
      <span className="narrative-skeleton-bar" />
    </div>
  );
}

function stripLeadingSpace(text) {
  return String(text || "").replace(/^[\s\u3000]+/, "");
}

const DUEL_BANNER_RE = /^[\s\u3000]*──\s*(.+?)\s*──[\s\u3000]*$/;
const SETTLE_BANNER_RE = /^[\s\u3000]*◈\s*.+?·\s*战斗结算[\s\u3000]*$/;
const LETTER_LINE_RE = /^[\s\u3000]*「([^」]+)来信」([\s\S]*)$/;
const NARRATOR_PREFIX_RE = /^[\s\u3000]*「旁白」/;
const escapeRe = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NEW_FACE_RE = /^(?:※\s*)?新人物出现\s+(.+?)（(.*)）$/;

// ── 中栏制式：事件行一律「记号列 + 文字」 ──
// 写日志的各处习惯在文字前自带前导符号（❖ ※ ✦ ⚑ ↳ 等）和两格空格当缩进，六七种各不相同。
// 这里在渲染时统一剥掉，按类型重配记号：任务类 ◆，其他事件 ◇；承接上一行的（下一步、整行〔…〕提示）
// 不配记号，文字与上一行对齐。旧存档里的日志一样按此显示。「+」「＋」等带含义的开头不动。
export const FACT_MARK = Object.freeze({ major: "◆", minor: "◇", sub: "" });
const MARKED_TYPES = new Set([
  LOG_T.SYS, LOG_T.QUEST, LOG_T.ITEM, LOG_T.STAT, LOG_T.SKILL, LOG_T.AFFECTION, LOG_T.CHOICE, LOG_T.ERR, LOG_T.CONFESS,
]);
const LEGACY_MARK_RE = /^[\s\u3000]*(?:[※❖✦⚑↳◆◇◈▸]\uFE0F?[\s\u3000]*)*/u;
export function factLine(entry) {
  const raw = String(entry?.text || "");
  const continued = /^[\s\u3000]*↳/.test(raw);
  const text = raw.replace(LEGACY_MARK_RE, "");
  const bracketOnly = text.match(/^〔([^〔〕]+)〕$/);
  if (bracketOnly) return { mark: "sub", text: bracketOnly[1] };
  if (continued || /^下一步/.test(text)) return { mark: "sub", text };
  return { mark: entry?.t === LOG_T.QUEST ? "major" : "minor", text };
}
const isMarkedEntry = (entry) => MARKED_TYPES.has(entry?.t);

// 正文统一排版：每段去掉前导空白，缩进只交给样式表的 text-indent（2em），不再叠加原文里的空格。
function proseParagraphs(text) {
  return String(text || "").split(/\n+/).map(stripLeadingSpace).filter((p) => p.trim());
}

export default function LogEntry({
  entry, color, onAction, isDayMode = false, onOpenLetters, onOpenJournal, onOpenSettings,
  dialoguePortraitMode = "gutter", knownSpeakers = EMPTY_SPEAKERS, onOpenNpc, narratorPortraitSrc = null, playerAvatar = null,
  lookName = null,
}) {
  const tierIndex = useGameStore(tierNameIndexView);
  if (entry.t === LOG_T.LOOT && (entry.item || entry.skill)) {
    return (
      <div className="log-entry log-entry--loot">
        <LootCard entry={entry} />
        <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
      </div>
    );
  }
  const rawText = entry.text || "";
  const isDesc = entry.t === LOG_T.DESC;
  const isRoom = entry.t === LOG_T.ROOM;
  const isCmd = entry.t === LOG_T.CMD;
  const kindCls = isRoom
    ? "log-entry--room"
    : isCmd
      ? "log-entry--cmd"
      : isDesc
        ? "log-entry--prose"
        : "log-entry--fact";
  const baseCls = entry.streaming
    ? "log-entry log-streaming"
    : entry.streamed
      ? "log-entry log-entry-streamed"
      : "log-entry";
  const cls = `${baseCls} ${kindCls}`;

  if (isNarrativePlaceholder(entry)) {
    return (
      <div className={cls} style={{ color }}>
        <NarrativeSkeleton narratorPrefix={rawText.trim().startsWith("「旁白」")} />
      </div>
    );
  }

  // 主栏信件卡片：NPC 来信统一折成素笺信卡，附寄信人小像
  const letterMatch = entry.t === LOG_T.NARRATOR ? rawText.match(LETTER_LINE_RE) : null;
  if (entry.letterFrom || letterMatch) {
    const sender = entry.letterFrom || letterMatch[1];
    const body = (entry.letterBody ?? letterMatch?.[2] ?? rawText).trim();
    return (
      <div className={`${baseCls} log-letter-card log-letter-card--with-ava`}>
        {dialoguePortraitMode !== "off" && (
          <NpcAvatar name={sender} size="lg" onClick={onOpenNpc ? () => onOpenNpc(sender) : undefined} title={sender} />
        )}
        <div className="log-letter-card-main">
          <div className="log-letter-card-head">
            <span className="log-letter-card-sender">✉ {sender} 来信</span>
            {onOpenLetters && (
              <button type="button" className="log-letter-card-link" onClick={() => onOpenLetters(sender)}>
                书信
              </button>
            )}
          </div>
          <div className="log-letter-card-body">{renderMixed(body, "var(--center-letter-body)", isDayMode, tierIndex)}</div>
          <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
        </div>
      </div>
    );
  }

  // 旁白私聊回应：按对白模式落像
  if (entry.t === LOG_T.NARRATOR && dialoguePortraitMode !== "off" && NARRATOR_PREFIX_RE.test(rawText)) {
    const cleanNarrator = rawText.replace(NARRATOR_PREFIX_RE, "").trim().replace(/\s*▌\s*$/, "");
    const openNarrator = onOpenNpc ? () => onOpenNpc("旁白") : undefined;
    if (dialoguePortraitMode === "inline") {
      return (
        <div className={`${cls} log-dlg-inline log-dlg-inline--lotus`} style={{ color }}>
          <NpcAvatar name="旁白" src={narratorPortraitSrc} size="xs" lotus onClick={openNarrator} title="点名私聊旁白" />
          <span className="log-dlg-speaker is-lotus" onClick={openNarrator}>旁白　</span>
          <span>{renderMixed(cleanNarrator, color, isDayMode, tierIndex)}</span>
          {entry.streaming && <span className="log-stream-caret" aria-hidden="true" />}
          <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
        </div>
      );
    }
    return (
      <div className={`${cls} log-dlg-gutter log-dlg-gutter--lotus`} style={{ color }}>
        <NpcAvatar name="旁白" src={narratorPortraitSrc} size="lg" lotus onClick={openNarrator} title="点名私聊旁白" />
        <div className="log-dlg-gutter-body">
          <div className="log-dlg-speaker-row">
            <span className="log-dlg-speaker is-lotus" onClick={openNarrator}>旁白</span>
          </div>
          <div className="log-dlg-text">
            {renderMixed(cleanNarrator, color, isDayMode, tierIndex)}
            {entry.streaming && <span className="log-stream-caret" aria-hidden="true" />}
          </div>
          <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
        </div>
      </div>
    );
  }

  // 接口/系统故障（带 kind）
  // 进房的「你自某处向某方，来到此处」是一行说明，不是正文：小字、标签色，不缩进（旧档按文字认）。
  if (entry.t === LOG_T.DESC && (entry.mapNote === "arrive" || ARRIVE_LINE_RE.test(rawText))) {
    return <div className={`${baseCls} log-map-arrive`}>{stripLeadingSpace(rawText)}</div>;
  }

  // BATTLE-2：回填到位后的带点数占位账行。和正文段配上对的由主栏合成「正文 ⇄ 招式账」变换单元；
  // 落单的（旧档或正文缺段）原样一行带「招式账」标签，不做可收起的折叠。
  if (entry.folded) {
    return (
      <div className={`${baseCls} log-ledger-fold`}>
        <span className="log-ledger-fold-tag">招式账</span>
        <span className="log-ledger-fold-text">{stripLeadingSpace(rawText)}</span>
      </div>
    );
  }

  // 同屋低语等占位行：点一下变成真正说的内容（reveal），再点变回来
  if (entry.reveal) {
    return (
      <SwapText
        className={`${baseCls} log-reveal`}
        faces={[stripLeadingSpace(rawText), String(entry.reveal)]}
        labels={["低语", "原话"]}
      />
    );
  }

  if (entry.t === LOG_T.ERR && entry.kind) {
    const count = Number(entry.count) || 1;
    return (
      <div className={`${baseCls} log-turn-error`}>
        <span className="log-turn-error-text">{stripLeadingSpace(rawText)}</span>
        {count > 1 && <span key={count} className="log-turn-error-count">×{count}</span>}
        <span className="log-turn-error-actions">
          {entry.retryable === false && onOpenSettings && (
            <button type="button" className="log-inline-link" onClick={onOpenSettings}>接口设置</button>
          )}
          {onOpenJournal && (
            <button type="button" className="log-inline-link" onClick={onOpenJournal}>看卷宗</button>
          )}
        </span>
      </div>
    );
  }

  // 切磋分割条「── 与XX切磋 ──」：双方头像落于分隔标两侧
  const duelMatch = entry.t === LOG_T.SYS ? rawText.match(DUEL_BANNER_RE) : null;
  if (duelMatch) {
    const opp = parseDuelOpponent(duelMatch[1]);
    return (
      <div className={`${cls} log-duel-banner`} style={{ color }}>
        <span className="log-duel-rule" />
        {dialoguePortraitMode !== "off" && opp && playerAvatar && (
          <NpcAvatar name="你" src={playerAvatar} size="sm" />
        )}
        <span className="log-duel-label">{duelMatch[1]}</span>
        {dialoguePortraitMode !== "off" && opp && (
          <NpcAvatar name={opp} size="sm" onClick={onOpenNpc ? () => onOpenNpc(opp) : undefined} title={opp} />
        )}
        <span className="log-duel-rule" />
      </div>
    );
  }

  // 战斗结算小标题
  if (entry.t === LOG_T.AFFECTION && SETTLE_BANNER_RE.test(rawText)) {
    return (
      <div className={`${cls} log-settle-banner`} style={{ color }}>
        <span>{stripLeadingSpace(rawText)}</span>
        <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
      </div>
    );
  }

  // 细看卡片的头一行「名字 来历」：名字用人名色，来历用次要色，不当正文段落缩进。
  // 只认「名字」或「名字 + 空白 + 来历」这一种形状；补写的描写（fillProse）就算以名字开头也照常落正文。
  const lookHeadText = lookName && isDesc && !entry.fillProse ? stripLeadingSpace(rawText).trim() : "";
  if (lookHeadText && (lookHeadText === lookName || new RegExp(`^${escapeRe(lookName)}[\\s\u3000]`).test(lookHeadText))) {
    const brief = lookHeadText.slice(lookName.length).trim();
    return (
      <div className={`${baseCls} log-entry--fact log-look-head`}>
        <span className="log-npc-name">{tierLabel(lookName, tierIndex)}</span>
        {brief && <span className="log-look-brief">{brief}</span>}
      </div>
    );
  }

  const trimmedForDisplay = (isRoom || isCmd)
    ? rawText
    : stripLeadingSpace(rawText);
  const displayText = entry.streaming
    ? trimmedForDisplay.replace(/\s*▌\s*$/, "")
    : trimmedForDisplay;

  // 正文叙事段落切分：只有识别到明确说话人且未切成纯文时才给对白段挂头像，其余照常居中/缩进渲染。
  // 战报回填段（duel- 回填键的 fillProse）是战斗叙事，段首是同伴名也不挂对白头像框，保持整段流畅排版。
  const isBattleProse = !!entry.fillProse && /^duel-/.test(String(entry.fillKey || ""));
  if (isDesc && dialoguePortraitMode !== "off" && knownSpeakers.length > 0 && !isBattleProse) {
    const blocks = splitNarrativeParagraphs(displayText, knownSpeakers);
    if (blocks.some((b) => b.kind === "dialogue")) {
      return (
        <div className={`${cls} log-dlg-group`} style={{ color }}>
          {blocks.map((block, bi) => {
            const isLast = bi === blocks.length - 1;
            const caret = isLast && entry.streaming ? <span className="log-stream-caret" aria-hidden="true" /> : null;
            if (block.kind === "dialogue") {
              const openSp = onOpenNpc ? () => onOpenNpc(block.speaker) : undefined;
              const cleanPara = block.text.trim();
              if (dialoguePortraitMode === "inline") {
                return (
                  <div key={bi} className="log-dlg-inline">
                    <NpcAvatar name={block.speaker} size="xs" onClick={openSp} title={block.speaker} />
                    <span>{renderMixed(cleanPara, color, isDayMode, tierIndex)}{caret}</span>
                  </div>
                );
              }
              return (
                <div key={bi} className="log-dlg-gutter">
                  <NpcAvatar name={block.speaker} size="lg" onClick={openSp} title={`互动 · ${block.speaker}`} />
                  <div className="log-dlg-gutter-body">
                    <div className="log-dlg-speaker-row">
                      <span className="log-dlg-speaker" onClick={openSp}>{tierLabel(block.speaker, tierIndex)}</span>
                    </div>
                    <div className="log-dlg-text">
                      {renderMixed(cleanPara, color, isDayMode, tierIndex)}
                      {caret}
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <div key={bi} className="log-dlg-prose-line log-para">
                {renderMixed(stripLeadingSpace(block.text), color, isDayMode, tierIndex)}
                {caret}
              </div>
            );
          })}
          <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
        </div>
      );
    }
  }

  const caret = entry.streaming ? <span className="log-stream-caret" aria-hidden="true" /> : null;

  // 正文：逐段落成 .log-para，段首缩进统一由样式表给。
  if (isDesc) {
    const paras = proseParagraphs(displayText);
    return (
      <div className={cls} style={{ color }}>
        {paras.map((para, pi) => (
          <div key={pi} className="log-para">
            {renderMixed(para, color, isDayMode, tierIndex)}
            {pi === paras.length - 1 && caret}
          </div>
        ))}
        {paras.length === 0 && caret}
        <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
      </div>
    );
  }

  const marked = !isCmd && !isRoom && isMarkedEntry(entry);
  const fact = marked ? factLine({ ...entry, text: displayText }) : null;
  const factText = fact ? fact.text : displayText;
  const newFace = entry.t === LOG_T.SYS ? factText.trim().match(NEW_FACE_RE) : null;
  const renderedContent = newFace
    ? (
      <>
        新人物出现{" "}
        {onOpenNpc
          ? <button type="button" className="log-npc-name log-npc-link" onClick={() => onOpenNpc(newFace[1])}>{tierLabel(newFace[1], tierIndex)}</button>
          : <span className="log-npc-name">{tierLabel(newFace[1], tierIndex)}</span>}
        <span className="log-fact-note">（{newFace[2]}）</span>
      </>
    )
    : isCmd
      ? (() => {
          const clean = displayText.replace(/^>\s*/, "");
          return clean.startsWith("你") ? clean : <><span className="log-cmd-actor">你　</span>{clean}</>;
        })()
      : isRoom && displayText.trim()
        ? `— ${displayText.trim()} —`
        : withTierNames(factText, color, tierIndex, "f");

  const body = (
    <span style={{ cursor: entry.action ? "pointer" : undefined }} onClick={entry.action ? () => onAction(entry.action) : undefined}>
      {renderedContent}
      {caret}
    </span>
  );
  if (fact) {
    return (
      <div className={`${cls} log-entry--marked`} data-mark={fact.mark} style={{ color }}>
        <span className="log-mark" aria-hidden="true">{FACT_MARK[fact.mark]}</span>
        <span className="log-mark-body">{body}</span>
        <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
      </div>
    );
  }
  return (
    <div className={cls} style={{ color }}>
      {body}
      <ReceiptStrip receipts={entry.receipts} onAction={onAction} />
    </div>
  );
}
