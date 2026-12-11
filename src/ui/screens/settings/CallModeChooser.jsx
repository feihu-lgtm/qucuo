import React from "react";
import { smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import "./callMode.css";

// API 设置最前面的一问：单调用还是双调用。选双调用才展开双调用的设置（children），收放带动画。
// 单调用时若早先配过小模型渠道，提一句它仍在替记账、心账这些零碎判断出力——那些小调用不归双调用管。
const MODES = Object.freeze([
  {
    id: "single",
    name: "单调用",
    motto: "一笔成章",
    desc: "说书人独自执笔，叙事与判定一并写就。一回合只请大模型一次，省钱省事，初入江湖者宜之。",
    cost: "每回合：大模型一次",
  },
  {
    id: "dual",
    name: "双调用",
    motto: "文判两分",
    desc: "大模型专心写正文；听意、判定、记账，另交小模型裁处。判得准，账记得清。",
    cost: "每回合：大模型一次，小模型一二次",
    badge: "宜配小模型",
  },
]);

export default function CallModeChooser({ cfg, patch, children }) {
  const dual = !!cfg.extractionEnabled;
  const current = dual ? "dual" : "single";
  const smallModel = smallChannelReady(cfg) ? smallChannelOf(cfg).model : "";
  return (
    <section className="call-mode" aria-label="调用方式">
      <div className="call-mode-head">
        <span className="call-mode-seal" aria-hidden="true">章法</span>
        <span className="call-mode-title">先定说书的章法</span>
      </div>
      <div className="call-mode-cards" role="radiogroup" aria-label="单调用或双调用">
        {MODES.map((mode) => {
          const on = mode.id === current;
          return (
            <button key={mode.id} type="button" role="radio" aria-checked={on}
              className="call-mode-card" data-mode={mode.id} data-on={on ? "" : undefined}
              onClick={() => { if (!on) patch({ extractionEnabled: mode.id === "dual" }); }}>
              {mode.badge && <span className="call-mode-badge">{mode.badge}</span>}
              <span className="call-mode-name">{mode.name}<span className="call-mode-motto">{mode.motto}</span></span>
              <span className="call-mode-desc">{mode.desc}</span>
              <span className="call-mode-cost">{mode.cost}</span>
              <span className="call-mode-stamp" aria-hidden="true">已定</span>
            </button>
          );
        })}
      </div>
      <div className="call-mode-reveal" data-open={dual ? "" : undefined} aria-hidden={!dual}>
        <div className="call-mode-reveal-inner" inert={!dual}>
          {children}
        </div>
      </div>
      {!dual && smallModel && (
        <div className="call-mode-aside">记账、心账这些零碎判断，仍交小模型「{smallModel}」代劳；要改，选双调用即可展开设置。</div>
      )}
    </section>
  );
}
