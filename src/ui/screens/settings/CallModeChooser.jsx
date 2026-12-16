import React from "react";
import { smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import "./callMode.css";

// API 设置最前面的一问：单调用还是双调用。
// 选着单调用时，底下直接写推荐（双调用 + 免费小模型）并给「改用双调用」；选了双调用，
// 小模型配置卡由 ApiTab 接在主模型卡下面。单调用而配过小模型渠道时，提一句它仍在替零碎判断出力。
const MODES = Object.freeze([
  {
    id: "single",
    name: "单调用",
    motto: "一笔成章",
    desc: "说书人独自执笔，叙事与判定一并写就。只请大模型一次，省事。",
    cost: "正文每回合一次，记账、端详等另计",
  },
  {
    id: "dual",
    name: "双调用",
    motto: "文判两分",
    desc: "大模型专心写正文；听意、判定、记账另交小模型裁处。判得准，账记得清。",
    cost: "判断与后台交小模型，主模型省下一大半",
    badge: "推荐",
  },
]);

export default function CallModeChooser({ cfg, patch }) {
  const dual = !!cfg.extractionEnabled;
  const current = dual ? "dual" : "single";
  const smallModel = smallChannelReady(cfg) ? smallChannelOf(cfg).model : "";
  const choose = (id) => { if (id !== current) patch({ extractionEnabled: id === "dual" }); };
  return (
    <section className="call-mode" aria-label="调用方式">
      <div className="call-mode-head">
        <span className="call-mode-seal" aria-hidden="true">章法</span>
        <span className="call-mode-title">先定说书的章法</span>
        <span className="call-mode-hint">选定之后，下面再配模型</span>
      </div>
      <div className="call-mode-cards" role="radiogroup" aria-label="单调用或双调用">
        {MODES.map((mode) => {
          const on = mode.id === current;
          return (
            <button key={mode.id} type="button" role="radio" aria-checked={on}
              className="call-mode-card" data-mode={mode.id} data-on={on ? "" : undefined}
              onClick={() => choose(mode.id)}>
              {mode.badge && <span className="call-mode-badge">{mode.badge}</span>}
              <span className="call-mode-name">{mode.name}<span className="call-mode-motto">{mode.motto}</span></span>
              <span className="call-mode-desc">{mode.desc}</span>
              <span className="call-mode-cost">{mode.cost}</span>
              <span className="call-mode-stamp" aria-hidden="true">已定</span>
            </button>
          );
        })}
      </div>
      {!dual && (
        <div className="call-mode-recommend" role="note">
          <span className="dual-call-advice-mark" aria-hidden="true">荐</span>
          <div className="call-mode-recommend-text">
            <p><b>荐用双调用，配一个免费小模型。</b>判断之事不需文采，交给小而快的模型即可；正文仍由大模型执笔，判得更准，花费几乎不增。</p>
            {smallModel
              ? <p className="call-mode-recommend-sub">眼下虽是单调用，记账、心账这些零碎判断仍交小模型「{smallModel}」代劳。</p>
              : <p className="call-mode-recommend-sub">初次上手、只想先跑起来，单调用也无妨，日后随时可改。</p>}
          </div>
          <button type="button" className="call-mode-recommend-go" onClick={() => choose("dual")}>改用双调用</button>
        </div>
      )}
    </section>
  );
}
