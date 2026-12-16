import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getAiUsageSnapshot, subscribeAiUsage, todayUsage } from "../../infra/aiUsage.js";
import "./aiUsageOrb.css";

// 主界面右下角的调用球：球心是今天（谷歌额度日）已发出的调用次数，外圈金色是主模型、青色是小模型；
// 有调用正在等回复时外圈转动。点开看今天与本次打开以来的分项，以及最近每一次调用的 token 与耗时。
// 可以拖到屏幕任意边，松手贴边，位置记在本地。

const POS_KEY = "qucuo_ai_orb_pos";
const RING_R = 20;
const RING_C = 2 * Math.PI * RING_R;

function loadPos() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(POS_KEY) : null;
    const p = raw ? JSON.parse(raw) : null;
    return p && Number.isFinite(p.y) && (p.side === "left" || p.side === "right") ? p : null;
  } catch {
    return null;
  }
}

function savePos(pos) {
  try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* 记不住位置也无妨 */ }
}

export function formatTokens(n) {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`;
  return String(n);
}

function formatMs(ms) {
  if (!Number.isFinite(ms)) return "";
  return ms >= 1000 ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s` : `${ms}ms`;
}

function clock(ts) {
  const d = new Date(ts);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((v) => String(v).padStart(2, "0")).join(":");
}

function Ring({ main, small }) {
  const total = Math.max(1, main + small);
  const mainLen = total ? (main / total) * RING_C : 0;
  const smallLen = total ? (small / total) * RING_C : 0;
  return (
    <svg className="ai-orb-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle className="ai-orb-ring-track" cx="24" cy="24" r={RING_R} />
      {main + small > 0 && (
        <>
          <circle className="ai-orb-ring-main" cx="24" cy="24" r={RING_R} strokeDasharray={`${mainLen} ${RING_C}`} />
          <circle className="ai-orb-ring-small" cx="24" cy="24" r={RING_R} strokeDasharray={`${smallLen} ${RING_C}`} strokeDashoffset={-mainLen} />
        </>
      )}
    </svg>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="ai-orb-stat" data-tone={tone}>
      <span className="ai-orb-stat-value">{value}</span>
      <span className="ai-orb-stat-label">{label}</span>
    </div>
  );
}

function UsagePanel({ snap, onClose }) {
  const today = todayUsage(snap);
  const session = snap.session;
  return (
    <div className="ai-orb-panel" role="dialog" aria-label="调用账">
      <header className="ai-orb-panel-head">
        <div>
          <div className="ai-orb-panel-title">调用账</div>
          <div className="ai-orb-panel-sub">今天按谷歌额度日计，北京时间约下午四点换日</div>
        </div>
        <button type="button" className="ai-orb-close" aria-label="收起调用账" onClick={onClose}>×</button>
      </header>
      <div className="ai-orb-stats">
        <Stat label="今天共" value={today.calls} tone="total" />
        <Stat label="主模型" value={today.main} tone="main" />
        <Stat label="小模型" value={today.small} tone="small" />
        <Stat label="后台" value={today.background} tone="bg" />
        <Stat label="失败" value={today.failed} tone="fail" />
      </div>
      <div className="ai-orb-tokens">
        token 输入 {formatTokens(today.tokensIn)} · 输出 {formatTokens(today.tokensOut)}
        {today.reasoning > 0 ? ` · 其中思考 ${formatTokens(today.reasoning)}` : ""}
      </div>
      <div className="ai-orb-session">本次打开以来 {session.calls} 次（后台 {session.background}）</div>
      <div className="ai-orb-list-head">最近调用</div>
      {snap.recent.length === 0 ? (
        <div className="ai-orb-empty">还没有调用</div>
      ) : (
        <ol className="ai-orb-list">
          {snap.recent.slice(0, 40).map((row) => (
            <li key={row.id} className="ai-orb-row" data-ok={row.ok ? "" : undefined} title={row.error || row.model || undefined}>
              <span className="ai-orb-row-time">{clock(row.ts)}</span>
              <span className="ai-orb-row-label">
                {row.label}
                <span className="ai-orb-tag" data-channel={row.channel}>{row.channel === "small" ? "小" : row.channel === "other" ? "他" : "主"}</span>
                {row.background && <span className="ai-orb-tag" data-bg="">后台</span>}
                {!row.ok && <span className="ai-orb-tag" data-fail="">失败</span>}
              </span>
              <span className="ai-orb-row-tok">{row.tokensIn == null && row.tokensOut == null ? "—" : `${formatTokens(row.tokensIn)}→${formatTokens(row.tokensOut)}`}</span>
              <span className="ai-orb-row-ms">{formatMs(row.ms)}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="ai-orb-foot">后台指不在你这一回合里发生的调用，如端详预跑、地图预跑、回合记账。</div>
    </div>
  );
}

export default function AiUsageOrb() {
  const snap = useSyncExternalStore(subscribeAiUsage, getAiUsageSnapshot, getAiUsageSnapshot);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(() => loadPos() || { side: "right", y: 0.62 });
  const [dragXY, setDragXY] = useState(null);
  const drag = useRef(null);
  const today = todayUsage(snap);
  const lastFailed = snap.recent[0] && !snap.recent[0].ok;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const onPointerDown = useCallback((e) => {
    drag.current = { x0: e.clientX, y0: e.clientY, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, []);
  const onPointerMove = useCallback((e) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    d.moved = true;
    setDragXY({ x: e.clientX, y: e.clientY });
  }, []);
  const onPointerUp = useCallback((e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) { setOpen((v) => !v); return; }
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const next = { side: e.clientX < w / 2 ? "left" : "right", y: Math.min(0.92, Math.max(0.08, e.clientY / h)) };
    setDragXY(null);
    setPos(next);
    savePos(next);
  }, []);

  // 面板朝有空的一侧展开，高度不超过那一侧剩下的地方
  const place = dragXY
    ? { "--orb-left": `${dragXY.x}px`, "--orb-top": `${dragXY.y}px` }
    : { "--orb-top": `${pos.y * 100}%`, "--orb-room-up": `calc(${pos.y * 100}vh - 76px)`, "--orb-room-down": `calc(${(1 - pos.y) * 100}vh - 76px)` };

  return (
    <div className="ai-orb-anchor" data-side={dragXY ? "free" : pos.side} data-up={pos.y > 0.5 ? "" : undefined} data-open={open ? "" : undefined} style={place}>
      <button
        type="button"
        className="ai-orb"
        data-busy={snap.inflight > 0 ? "" : undefined}
        data-fail={lastFailed ? "" : undefined}
        aria-label={`今天已调用 ${today.calls} 次，点开看明细`}
        aria-expanded={open}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null; setDragXY(null); }}
        onClick={(e) => { if (e.detail === 0) setOpen((v) => !v); }}
      >
        <Ring main={today.main} small={today.small} />
        <span className="ai-orb-count" key={today.calls}>{today.calls}</span>
        <span className="ai-orb-unit">次</span>
      </button>
      {open && <UsagePanel snap={snap} onClose={() => setOpen(false)} />}
    </div>
  );
}
