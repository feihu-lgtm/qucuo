// 记忆：谁记了什么，具体内容合在一处看。三类：心账（对你记下的恩怨人情）、知晓（谁知道了哪件事、怎么知道的）、
// 低语（同屋两人凑一处说的话，点一下变成真正说的内容）。可按类别、按人筛。只读。
import { useMemo, useState } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { setCenterView } from "../../../store/sessionUiStore.js";
import { MEMORY_BOOK_FILTERS, memoryBookPeople, memoryBookRows } from "../../../store/memoryBookView.js";
import SwapText from "../../components/SwapText.jsx";

const KIND_TAG = { heart: "心账", know: "知晓", whisper: "低语" };

export default function MemoryBookView({ hidden }) {
  const varTree = useGameStore((s) => s.varTree);
  const playerName = useGameStore((s) => s.char?.name || "");
  const [filter, setFilter] = useState("all");
  const [who, setWho] = useState("");
  const rows = useMemo(() => memoryBookRows(varTree, { playerName, filter, who }), [varTree, playerName, filter, who]);
  const people = useMemo(() => memoryBookPeople(varTree, { playerName }), [varTree, playerName]);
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
      {rows.length === 0 ? (
        <div className="memory-book-empty">还没有人记下什么。和人搭话、办事、赴约之后，谁记了什么都会落在这里。</div>
      ) : (
        <ol className="memory-book-list">
          {rows.map((row) => (
            <li key={row.id} className="memory-book-row" data-kind={row.kind} data-resolved={row.resolved ? "true" : undefined}>
              <div className="memory-book-head">
                <span className="memory-book-kind">{KIND_TAG[row.kind]}</span>
                <span className="memory-book-who-name">{row.who}</span>
                {row.label && row.kind !== "whisper" && <span className="memory-book-label">{row.label}</span>}
                <span className="memory-book-when">{[row.when, row.place].filter(Boolean).join("　")}</span>
              </div>
              {row.kind === "whisper" && row.reveal
                ? <SwapText className="memory-book-text" faces={[row.text, row.reveal]} labels={["低语", "原话"]} />
                : <div className="memory-book-text">{row.text}</div>}
              {row.via && <div className="memory-book-via">{`知情：${row.via}`}</div>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
