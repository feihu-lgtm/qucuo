import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getAiUsageSnapshot, subscribeAiUsage, todayUsage, weekModelTotals } from "../../infra/aiUsage.js";
import { PG_TIERS, pgQuotaOf } from "../../content/pgQuota.js";
import "./aiUsageOrb.css";

// 主界面右下角的调用球：球心是今天（谷歌额度日）已发出的调用次数，外圈金为主模型、蓝为小模型；
// 有调用等回复时外圈转动，上一次失败亮红点。点开看今天的分项、每个型号今天与近 7 日各调用了多少
// （选了 PG 账号档位就画额度条），以及最近每一次调用的 token 与耗时。可拖到任意边贴边，位置记在本地。

const POS_KEY = "qucuo_ai_orb_pos";
const TIER_KEY = "qucuo_pg_tier";

function readLocal(key) {
  try { return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null; } catch { return null; }
}
function writeLocal(key, value) {
  try { localStorage.setItem(key, value); } catch { /* 记不住也无妨 */ }
}

function loadPos() {
  try {
    const p = JSON.parse(readLocal(POS_KEY) || "null");
    return p && Number.isFinite(p.y) && (p.side === "left" || p.side === "right") ? p : null;
  } catch {
    return null;
  }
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
  return [d.getHours(), d.getMinutes()].map((v) => String(v).padStart(2, "0")).join(":");
}

// gemini-3.5-flash-lite → Gemini 3.5 Flash Lite；别家型号原样
export function prettyModel(key) {
  if (!/^gemini-/i.test(key)) return key;
  return key.replace(/^gemini-/i, "Gemini ").split(/[-\s]/).map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
}

function Ring({ main, small, r = 20, size = 48, width = 2.4 }) {
  const c = 2 * Math.PI * r;
  const total = main + small;
  const mainLen = total ? (main / total) * c : 0;
  const smallLen = total ? (small / total) * c : 0;
  const mid = size / 2;
  return (
    <svg className="ai-orb-ring" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="ai-orb-ring-track" cx={mid} cy={mid} r={r} strokeWidth={width} />
      {total > 0 && (
        <>
          <circle className="ai-orb-ring-main" cx={mid} cy={mid} r={r} strokeWidth={width} strokeDasharray={`${mainLen} ${c}`} />
          <circle className="ai-orb-ring-small" cx={mid} cy={mid} r={r} strokeWidth={width} strokeDasharray={`${smallLen} ${c}`} strokeDashoffset={-mainLen} />
        </>
      )}
    </svg>
  );
}

function ModelRow({ name, today, week, tier, scaleMax }) {
  const quota = pgQuotaOf(name, tier);
  const used = today?.calls || 0;
  const hasQuota = quota && quota.calls;
  const pct = hasQuota ? Math.min(100, (used / quota.calls) * 100) : (scaleMax ? (used / scaleMax) * 100 : 0);
  const level = hasQuota ? (used >= quota.calls ? "full" : used / quota.calls >= 0.8 ? "warn" : "ok") : "plain";
  return (
    <li className="ai-orb-model" data-level={level}>
      <div className="ai-orb-model-top">
        <span className="ai-orb-model-name" title={name}>{prettyModel(name)}</span>
        <span className="ai-orb-model-count">
          <b>{used}</b>
          {hasQuota ? <span className="ai-orb-model-quota"> / {quota.calls}</span> : <span className="ai-orb-model-quota"> 次</span>}
        </span>
      </div>
      {quota === null ? (
        <div className="ai-orb-model-na">这一档用不了这个型号</div>
      ) : (
        <div className="ai-orb-bar" style={{ "--orb-bar-pct": `${pct}%` }}><i /></div>
      )}
      <div className="ai-orb-model-meta">
        近 7 日 {week?.calls || 0} 次 · token {formatTokens(today?.tokensIn || 0)} → {formatTokens(today?.tokensOut || 0)}
        {today?.failed ? <span className="ai-orb-model-fail"> · 失败 {today.failed}</span> : null}
      </div>
    </li>
  );
}

function UsagePanel({ snap, onClose, tier, setTier }) {
  const today = todayUsage(snap);
  const week = weekModelTotals(snap);
  const names = [...new Set([...Object.keys(today.models || {}), ...Object.keys(week)])]
    .sort((a, b) => ((today.models?.[b]?.calls || 0) - (today.models?.[a]?.calls || 0)) || ((week[b]?.calls || 0) - (week[a]?.calls || 0)));
  const scaleMax = Math.max(1, ...names.map((n) => today.models?.[n]?.calls || 0));
  return (
    <div className="ai-orb-panel" role="dialog" aria-label="调用账">
      <header className="ai-orb-panel-head">
        <div>
          <div className="ai-orb-panel-title">调用账</div>
          <div className="ai-orb-panel-sub">额度日 · 北京时间约下午四点换日</div>
        </div>
        <button type="button" className="ai-orb-close" aria-label="收起调用账" onClick={onClose}>×</button>
      </header>

      <section className="ai-orb-hero">
        <div className="ai-orb-hero-ring">
          <Ring main={today.main} small={today.small} r={32} size={76} width={4} />
          <div className="ai-orb-hero-num"><b>{today.calls}</b><span>今日</span></div>
        </div>
        <div className="ai-orb-hero-side">
          <div className="ai-orb-chips">
            <span className="ai-orb-chip" data-tone="main"><i />主钥匙 <b>{today.main}</b></span>
            <span className="ai-orb-chip" data-tone="small"><i />其他钥匙 <b>{today.small}</b></span>
            <span className="ai-orb-chip" data-tone="bg"><i />后台 <b>{today.background}</b></span>
            <span className="ai-orb-chip" data-tone="fail"><i />失败 <b>{today.failed}</b></span>
          </div>
          <div className="ai-orb-hero-turns">
            今天写了 <b>{today.types?.main || 0}</b> 回合正文{today.types?.main ? `，平均每回合 ${(today.calls / today.types.main).toFixed(1)} 次` : ""}
          </div>
          <div className="ai-orb-hero-tok">
            token {formatTokens(today.tokensIn)} → {formatTokens(today.tokensOut)}
            {today.reasoning > 0 ? `（思考 ${formatTokens(today.reasoning)}）` : ""}
          </div>
        </div>
      </section>

      <section className="ai-orb-section">
        <div className="ai-orb-section-head">
          <span>按型号</span>
          <div className="ai-orb-tiers" role="group" aria-label="PG 账号档位">
            {PG_TIERS.map((t) => (
              <button key={t.id || "none"} type="button" className="ai-orb-tier" aria-pressed={tier === t.id} onClick={() => setTier(t.id)}>{t.name}</button>
            ))}
          </div>
        </div>
        {names.length === 0 ? (
          <div className="ai-orb-empty">还没有调用</div>
        ) : (
          <ul className="ai-orb-models">
            {names.map((n) => <ModelRow key={n} name={n} today={today.models?.[n]} week={week[n]} tier={tier} scaleMax={scaleMax} />)}
          </ul>
        )}
        {tier && <div className="ai-orb-note">额度按 12 月中旬 PG 社区实测表，同一 Google 账号每分钟另限 12 次。</div>}
      </section>

      <details className="ai-orb-section ai-orb-recent">
        <summary>最近调用 <span>本次打开以来 {snap.session.calls} 次</span></summary>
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
                </span>
                <span className="ai-orb-row-tok">{row.tokensIn == null && row.tokensOut == null ? "—" : `${formatTokens(row.tokensIn)}→${formatTokens(row.tokensOut)}`}</span>
                <span className="ai-orb-row-ms">{formatMs(row.ms)}</span>
              </li>
            ))}
          </ol>
        )}
      </details>
    </div>
  );
}

export default function AiUsageOrb() {
  const snap = useSyncExternalStore(subscribeAiUsage, getAiUsageSnapshot, getAiUsageSnapshot);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(() => loadPos() || { side: "right", y: 0.62 });
  const [tier, setTierState] = useState(() => readLocal(TIER_KEY) || "");
  const [dragXY, setDragXY] = useState(null);
  const drag = useRef(null);
  const today = todayUsage(snap);
  const lastFailed = snap.recent[0] && !snap.recent[0].ok;
  const setTier = useCallback((id) => { setTierState(id); writeLocal(TIER_KEY, id); }, []);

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
    writeLocal(POS_KEY, JSON.stringify(next));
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
      {open && <UsagePanel snap={snap} onClose={() => setOpen(false)} tier={tier} setTier={setTier} />}
    </div>
  );
}
