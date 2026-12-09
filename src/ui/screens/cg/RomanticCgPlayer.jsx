// 专属浪漫 CG 演出（设计稿第五节，K7）。C9 拍板：默认方案 A 典藏剧本（src/copy/cg/<cgId>.txt，豁免为固定演出），
// 工具条可切到方案 B 现写演绎（只预制提示词，写不成就只落事实）。duoduo_yaochi 挂首页同一个 YuanDuoduoLiveStage，
// 减少动效或没有 WebGL 时舞台自己退成静图。点文字框或空白处翻页；工具条随时可收尾跳过。回看不写存档。
import React, { useEffect, useMemo, useRef, useState } from "react";
import YuanDuoduoLiveStage from "../YuanDuoduoLiveStage.jsx";
import OptionalLayerBoundary from "../OptionalLayerBoundary.jsx";
import { layoutForViewport, stageBgVars, webglAvailable } from "../yuanStageLayout.js";
import { startBgStyle } from "../startBgMode.js";
import { useViewport } from "../../hooks/useViewport.js";
import { prefersReducedMotion } from "../../../utils/viewport.js";
import { cgFrames, parseCgScript } from "../../../domain/rules/cg/parseCgScript.js";
import { loadCgCopy } from "../../../copy/cg/loadCgCopy.js";
import { writeLiveCg } from "../../../app/calls/romanticCgLive.js";
import "./romanticCg.css";

const LIVE_STAGES = new Set(["duoduo_yaochi"]);
// CG 里哪些点按归舞台出涟漪：落在播放器里、又不在工具条、文字框、回顾面板上的
const CG_UI = ".cg-toolbar, .cg-textbox, .cg-review";
export const isCgStageTarget = (t) => Boolean(t?.closest?.(".cg-player")) && !t.closest(CG_UI);

// 瑶池舞台与首页同一套构图：静态首图垫底（减少动效、没有 WebGL、加载失败时就停在这张），动态层按同一份布局画在上面。
// 布局变量与背景图经 ref 写到节点上，不走 JSX 内联样式（Devin Review，PR 1005：原先没给布局，引擎一帧都不画）
const CLASSIC_BG = startBgStyle("classic");
function CgLiveStage() {
  const viewport = useViewport();
  const stage = useMemo(() => layoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  const layout = stage.layout.cw > 0 && stage.layout.ch > 0 ? stage.layout : null;
  const [live] = useState(() => webglAvailable() && !prefersReducedMotion());
  const rootRef = useRef(null);
  const bgRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (root) for (const [k, v] of Object.entries(stageBgVars(stage.layout))) root.style.setProperty(k, String(v));
    if (bgRef.current) Object.assign(bgRef.current.style, CLASSIC_BG);
  }, [stage]);
  return (
    <div ref={rootRef} className="cg-stage-root">
      <div ref={bgRef} className="entry-backdrop start-screen-backdrop cg-backdrop" data-bg="classic" data-on="true" />
      {live && layout && (
        <OptionalLayerBoundary>
          <YuanDuoduoLiveStage active layout={layout} isTarget={isCgStageTarget} />
        </OptionalLayerBoundary>
      )}
    </div>
  );
}

// 打开即把焦点交给工具条，Tab 只在播放器里转，收尾后还给原来的按钮（与 ModalShell 同一套行为）
function useDialogFocus(rootRef, onClose) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const before = typeof document !== "undefined" ? document.activeElement : null;
    const focusables = () => [...root.querySelectorAll("button:not([disabled]), [tabindex]:not([tabindex='-1'])")];
    focusables()[0]?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose?.(); return; }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!root.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (before && typeof before.focus === "function" && document.contains(before)) before.focus();
    };
  }, [rootRef, onClose]);
}

export function cgScriptOf(cgId) {
  const raw = cgId ? loadCgCopy(`${cgId}.txt`) : null;
  return raw ? parseCgScript(raw) : null;
}

// 定情记录里的胜景按冻结接口只认 { district, room }（或「据点·房间」字样），不 import 胜景数据（K6 另开 PR）
function spotOf(sceneAt) {
  if (!sceneAt) return null;
  const [district, room] = typeof sceneAt === "string" ? sceneAt.split("·") : [sceneAt.district, sceneAt.room];
  return district && room ? { district, room } : null;
}

// script：缺省按 cgId 读 src/copy/cg/<cgId>.txt；测试或画廊预载时可直接传解析好的剧本
export default function RomanticCgPlayer({ cgId, record = {}, hoard = [], onClose, write = writeLiveCg, script: given = null }) {
  const script = useMemo(() => given || cgScriptOf(cgId), [given, cgId]);
  const [picks, setPicks] = useState([]);
  const [pos, setPos] = useState(0);
  const [mode, setMode] = useState("canon"); // canon = 方案 A 典藏剧本；live = 方案 B 现写演绎
  const [live, setLive] = useState({ status: "idle", paras: null });
  const [bare, setBare] = useState(false);
  const [review, setReview] = useState(false);
  const rootRef = useRef(null);
  useDialogFocus(rootRef, onClose);
  const context = useMemo(() => ({ heistMethod: record.heistMethod || "" }), [record.heistMethod]);
  const canonFrames = useMemo(() => (script ? cgFrames(script, context, picks) : []), [script, context, picks]);
  const frames = mode === "live" && live.paras ? live.paras.map((text, i) => ({ type: "beat", id: `live_${i}`, speaker: "", text })) : canonFrames;
  if (!script) return null;
  const frame = frames[Math.min(pos, frames.length - 1)];
  const atEnd = pos >= frames.length - 1 && frame?.type !== "choice";
  const next = () => { if (frame?.type !== "choice" && !atEnd) setPos((p) => p + 1); };
  const pick = (opt) => { setPicks((prev) => { const out = [...prev]; out[frame.index] = opt.next; return out; }); setPos((p) => p + 1); };
  const toLive = async () => {
    if (mode === "live") { setMode("canon"); setPos(0); return; }
    setMode("live");
    setPos(0);
    if (live.paras || live.status === "pending") return;
    setLive({ status: "pending", paras: null });
    const paras = await write({ cgId, record, hoard, spot: spotOf(record.sceneAt) });
    setLive(paras ? { status: "done", paras } : { status: "failed", paras: null });
  };
  const showingLive = mode === "live" && live.paras;
  return (
    // 点原画空白处：舞台出涟漪的同时翻到下一段（设计稿第五节第 1 小节）；键盘照旧点文字框翻页
    <div ref={rootRef} className="cg-player" role="dialog" aria-modal="true" aria-label={record.label ? `专属 CG · ${record.label}` : "专属 CG"} data-bare={bare || undefined}
      onClick={(e) => { if (isCgStageTarget(e.target)) next(); }}>
      <div className="cg-stage" aria-hidden="true">
        {LIVE_STAGES.has(cgId) ? <CgLiveStage /> : <div className="cg-stage-plain" />}
      </div>
      <div className="cg-toolbar" role="group" aria-label="CG 工具">
        <button type="button" className="cg-tool" aria-pressed={mode === "live"} onClick={toLive}>{mode === "live" ? "现写演绎" : "典藏剧本"}</button>
        <button type="button" className="cg-tool" aria-pressed={bare} onClick={() => setBare((v) => !v)}>纯赏画</button>
        <button type="button" className="cg-tool" aria-pressed={review} onClick={() => setReview((v) => !v)}>回顾</button>
        <button type="button" className="cg-tool" data-primary="" onClick={onClose}>收尾</button>
      </div>
      {!bare && (
        <div className="cg-textbox">
          {mode === "live" && live.status === "pending" && <p className="cg-note" role="status">说书人落笔中……</p>}
          {mode === "live" && live.status === "failed" && <p className="cg-note" role="status">现写没写成，这一回仍按典藏剧本走。</p>}
          {(mode === "canon" || showingLive || live.status === "failed") && frame?.type === "beat" && (
            // 正文单独一块、读屏随翻页播报；翻页按钮只说自己做什么，并指向这块正文（Devin Review，PR 1005）
            <div className="cg-beat-wrap">
              <div id={`cg-passage-${frame.id}`} className="cg-passage" aria-live="polite">
                {frame.speaker && frame.speaker !== "旁白" && <span className="cg-speaker">{frame.speaker}</span>}
                <span className="cg-text">{frame.text}</span>
              </div>
              <button type="button" className="cg-beat" data-fx={frame.fx || undefined} onClick={next} disabled={atEnd}
                aria-describedby={`cg-passage-${frame.id}`}>
                <span className="cg-more">{atEnd ? "终" : "翻到下一段 ▾"}</span>
              </button>
            </div>
          )}
          {frame?.type === "choice" && (mode === "canon" || live.status === "failed") && (
            <div className="cg-choices" role="group" aria-label="你的回应">
              {frame.opts.map((o) => <button type="button" key={o.next} className="cg-opt" onClick={() => pick(o)}>{o.label}</button>)}
            </div>
          )}
        </div>
      )}
      {review && (
        <div className="cg-review" aria-label="回顾">
          {frames.slice(0, pos + 1).filter((f) => f.type === "beat").map((f) => (
            <p key={f.id} className="cg-review-line">{f.speaker && f.speaker !== "旁白" ? `${f.speaker}　` : ""}{f.text}</p>
          ))}
        </div>
      )}
    </div>
  );
}
