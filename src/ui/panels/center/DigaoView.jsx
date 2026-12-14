// 底稿：主栏次级菜单里紧挨正文的一档，看每一次 AI 调用「发出去什么、收回来什么」的全文拼凑。
// 两个过滤（正文 / 全部）和一个检索框；点一次调用展开全文（提示词按需从本机读），可复制单次或整回合。
// 记录与输出随存档走；提示词全文只在本机、只留最近 PROMPT_KEEP_TURNS 个回合。
import { useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { PROMPT_KEEP_TURNS, getAiPrompt, useAiGenRecords } from "../../hooks/useTurnTrace.js";
import { copyTextAfterWork } from "../../clipboard.js";
import { DIGAO_FILTERS, assembleCall, buildDigao } from "./digaoModel.js";

const secs = (ms) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s` : "");

async function fullTextOf(record) {
  return assembleCall(record, await getAiPrompt(record.id), { keepTurns: PROMPT_KEEP_TURNS });
}

export default function DigaoView({ hidden }) {
  const lineage = useGameStore((s) => s.proseLineage);
  const time = useGameStore((s) => s.time);
  const records = useAiGenRecords({ lineage, currentTurn: time, enabled: !hidden });
  const [filter, setFilter] = useState("main");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(() => new Set());
  const [texts, setTexts] = useState({});
  const [copied, setCopied] = useState("");
  const bodyRef = useRef(null);
  const searchRef = useRef(null);

  const blocks = useMemo(
    () => buildDigao(records, { filter, query, limit: query.trim() ? 200 : PROMPT_KEEP_TURNS }),
    [records, filter, query],
  );

  useEffect(() => {
    if (hidden) return;
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [hidden, filter, query, blocks.length]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(""), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (hidden) return null;

  const toggle = (record) => {
    const id = record.id;
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    if (!(id in texts)) {
      fullTextOf(record).then((text) => setTexts((prev) => ({ ...prev, [id]: text })), () => {});
    }
  };

  const copy = (key, work) => {
    copyTextAfterWork(work).then(() => setCopied(key), () => setCopied(`${key}:fail`));
  };
  const copyLabel = (key, idle) => (copied === key ? "已复制" : copied === `${key}:fail` ? "复制失败" : idle);

  const sections = blocks.map((block) => (
    <section key={block.key} className="journal-block">
      <div className="journal-head digao-head">
        <span className="journal-clock">{block.clock || "时辰不明"}</span>
        <span className="digao-count">{block.calls.length} 次调用</span>
        <button
          type="button"
          className="journal-chip digao-copy"
          onClick={() => copy(block.key, async () => (await Promise.all(block.calls.map(fullTextOf))).join("\n\n\n"))}
        >
          {copyLabel(block.key, "复制本回合")}
        </button>
      </div>
      {block.calls.map((record) => {
        const isOpen = open.has(record.id);
        const names = Array.isArray(record.names) ? record.names.slice(0, 2).join("、") : "";
        return (
          <div key={record.id} className="journal-row-wrap">
            <button
              type="button"
              className="journal-row"
              data-src={record.ok === false ? "error" : "gen"}
              aria-expanded={isOpen}
              onClick={() => toggle(record)}
            >
              <span className="journal-label">{record.category || "生成"}</span>
              <span className="journal-text">{record.label || record.route}</span>
              <span className="journal-meta">{[names, secs(record.ms), record.ok === false ? "失败" : ""].filter(Boolean).join(" · ")}</span>
            </button>
            {isOpen && (
              <div className="digao-full">
                <button type="button" className="journal-chip digao-copy" onClick={() => copy(record.id, () => fullTextOf(record))}>
                  {copyLabel(record.id, "复制全文")}
                </button>
                <pre className="journal-detail digao-text">{texts[record.id] ?? "读取中……"}</pre>
              </div>
            )}
          </div>
        );
      })}
    </section>
  ));

  const empty = query.trim()
    ? `没有找到「${query.trim()}」。`
    : filter === "main" ? "还没有正文回合的调用记录。切到「全部」可以看心账、书信、端详等其他调用。" : "还没有调用记录。";

  return (
    <div className="journal digao" data-testid="digao-view">
      <div className="journal-bar">
        <div className="journal-filters" role="group" aria-label="底稿过滤">
          {DIGAO_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="journal-chip"
              data-on={filter === item.id}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="journal-tools">
          <input
            ref={searchRef}
            type="search"
            className="journal-search"
            value={query}
            placeholder="检索 人名 类别 输出"
            aria-label="检索底稿"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") { event.preventDefault(); setQuery(""); }
            }}
          />
        </div>
      </div>
      <div
        ref={bodyRef}
        className="journal-body"
        tabIndex={0}
        aria-label="底稿"
        onKeyDown={(event) => {
          if (event.key === "/") { event.preventDefault(); searchRef.current?.focus(); }
        }}
      >
        {sections.length ? sections : <div className="journal-empty">{empty}</div>}
      </div>
      <div className="journal-keys">点一次调用展开全文　/ 检索　提示词全文只在本机保留最近 {PROMPT_KEEP_TURNS} 个回合</div>
    </div>
  );
}
