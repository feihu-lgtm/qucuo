// 专属浪漫 CG 演出（设计稿第五节，K7）。C9 拍板：默认方案 A 典藏剧本（src/copy/cg/<cgId>.txt，豁免为固定演出），
// 工具条可切到方案 B 现写演绎（只预制提示词，写不成就只落事实）。duoduo_yaochi 挂首页同一个 YuanDuoduoLiveStage，
// 减少动效或没有 WebGL 时舞台自己退成静图。点文字框或空白处翻页；工具条随时可收尾跳过。回看不写存档。
import React, { useMemo, useState } from "react";
import YuanDuoduoLiveStage from "../YuanDuoduoLiveStage.jsx";
import { cgFrames, parseCgScript } from "../../../domain/rules/cg/parseCgScript.js";
import { loadCgCopy } from "../../../copy/cg/loadCgCopy.js";
import { writeLiveCg } from "../../../app/calls/romanticCgLive.js";
import "./romanticCg.css";

const LIVE_STAGES = new Set(["duoduo_yaochi"]);
// CG 里哪些点按归舞台出涟漪：落在播放器里、又不在工具条、文字框、回顾面板上的
const CG_UI = ".cg-toolbar, .cg-textbox, .cg-review";
export const isCgStageTarget = (t) => Boolean(t?.closest?.(".cg-player")) && !t.closest(CG_UI);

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
    <div className="cg-player" role="dialog" aria-modal="true" aria-label={record.label ? `专属 CG · ${record.label}` : "专属 CG"} data-bare={bare || undefined}
      onClick={(e) => { if (isCgStageTarget(e.target)) next(); }}>
      <div className="cg-stage" aria-hidden="true">
        {LIVE_STAGES.has(cgId) ? <YuanDuoduoLiveStage active isTarget={isCgStageTarget} /> : <div className="cg-stage-plain" />}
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
            <button type="button" className="cg-beat" data-fx={frame.fx || undefined} onClick={next} aria-label={atEnd ? "已到尾声" : "翻到下一段"}>
              {frame.speaker && frame.speaker !== "旁白" && <span className="cg-speaker">{frame.speaker}</span>}
              <span className="cg-text">{frame.text}</span>
              <span className="cg-more" aria-hidden="true">{atEnd ? "终" : "▾"}</span>
            </button>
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
