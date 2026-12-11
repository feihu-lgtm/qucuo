// 记忆（账本）：谁记了什么，具体内容合在一处看。三类：心账（对你记下的恩怨人情，写具体内容、当时好感增减，
// 说开了的怨标「已说开」并写为什么）、知晓（谁知道了哪件事、怎么知道的）、低语（同屋两人凑一处说的话，点一下变成真正说的内容）。
// 可按类别（含「未解的怨」）、按人筛；只看某人时顶上一行总账。只读。
import { useMemo, useState } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { setCenterView } from "../../../store/sessionUiStore.js";
import { MEMORY_BOOK_FILTERS, memoryBookPeople, memoryBookRows, memoryBookTally } from "../../../store/memoryBookView.js";
import SwapText from "../../components/SwapText.jsx";

const KIND_TAG = { heart: "心账", know: "知晓", whisper: "低语" };

export default function MemoryBookView({ hidden }) {
  const varTree = useGameStore((s) => s.varTree);
  const playerName = useGameStore((s) => s.char?.name || "");
  const [filter, setFilter] = useState("all");
  const [who, setWho] = useState("");
  const rows = useMemo(() => memoryBookRows(varTree, { playerName, filter, who }), [varTree, playerName, filter, who]);
  const people = useMemo(() => memoryBookPeople(varTree, { playerName }), [varTree, playerName]);
  const tally = useMemo(() => memoryBookTally(varTree, who), [varTree, who]);
  if (hidden) return null;
  return (
    <div className="memory-book" data-part="memory-book">
      <div className="memory-book-bar">
        <span className="memory-book-filters" role="group" aria-label="记忆类别">
          {MEMORY_BOOK_FILTERS.map((f) => (
            <button key={f.id} type="button" className="center-view-tab" data-on={filter === f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </span>
        <select className="memory-book-who" value={who} onChange={(e) => setWho(e.target.value)} aria-label="只看某人">
          <option value="">所有人</option>
          {people.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <button type="button" className="entry-btn memory-book-back" data-variant="text" onClick={() => setCenterView("story")}>回到正文</button>
      </div>
      {tally && (
        <div className="memory-book-tally" data-part="memory-book-tally">
          <span className="memory-book-who-name">{tally.who}</span>
          {tally.affection != null && <span>好感 {tally.affection}</span>}
          <span data-tag="恩">恩 {tally.恩}</span>
          <span data-tag="怨">怨 {tally.怨}{tally.怨已说开 ? `（已说开 ${tally.怨已说开}）` : ""}</span>
          {["欠", "诺", "见"].filter((k) => tally[k]).map((k) => <span key={k} data-tag={k}>{k} {tally[k]}</span>)}
        </div>
      )}
      {rows.length === 0 ? (
        <div className="memory-book-empty">{filter === "grudge" ? "眼下没有压在谁心上的怨。" : "还没有人记下什么。和人搭话、办事、赴约之后，谁记了什么都会落在这里。"}</div>
      ) : (
        <ol className="memory-book-list">
          {rows.map((row) => (
            <li key={row.id} className="memory-book-row" data-kind={row.kind} data-tag={row.tag || undefined} data-resolved={row.resolved ? "true" : undefined}>
              <div className="memory-book-head">
                <span className="memory-book-kind">{KIND_TAG[row.kind]}</span>
                <span className="memory-book-who-name">{row.who}</span>
                {row.label && row.kind !== "whisper" && <span className="memory-book-label">{row.label}</span>}
                {row.kind === "heart" && row.delta != null && (
                  <span className="memory-book-delta" data-sign={row.delta > 0 ? "up" : "down"}>好感 {row.delta > 0 ? "+" : ""}{row.delta}</span>
                )}
                {row.resolved && <span className="memory-book-badge">已说开</span>}
                <span className="memory-book-when">{[row.when, row.place].filter(Boolean).join("　")}</span>
              </div>
              {row.kind === "whisper" && row.reveal
                ? <SwapText className="memory-book-text" faces={[row.text, row.reveal]} labels={["低语", "原话"]} />
                : <div className="memory-book-text">{row.text}</div>}
              {row.resolved && (
                <div className="memory-book-resolve">
                  {`${row.resolvedWhen ? `${row.resolvedWhen}说开` : "已说开"}${row.resolveWhy ? `：${row.resolveWhy}` : ""}${row.delta != null && row.delta < 0 ? `（好感回补 +${-row.delta}）` : ""}`}
                </div>
              )}
              {row.via && <div className="memory-book-via">{`知情：${row.via}`}</div>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
