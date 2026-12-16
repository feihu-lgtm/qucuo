import React from "react";
import { smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import { perTurnOnly, usesPerRequestQuota } from "../../../content/perTurn.js";
import "./callMode.css";

// API 设置最前面的一问：一回车一次、单调用还是双调用。
// 一回车一次：像酒馆一样按回车才推进，一回车只请一次，不按回车一次都不请；按次计额度的渠道默认选它。
// 选着单调用时，底下直接写推荐（双调用 + 免费小模型）并给「改用双调用」；选了双调用，
// 钥匙在第二步「钥匙匣」里配。单调用而配过小钥匙时，提一句它仍在替零碎判断出力。
const MODES = Object.freeze([
  {
    id: "perTurn",
    name: "一回车一次",
    motto: "按回车才推进",
    desc: "像酒馆一样：你写一句、按回车，说书人才写下一回合。不按回车，一次都不请；地图、端详、备料这些后台描写都停。",
    cost: "按次计额度的渠道首选",
  },
  {
    id: "single",
    name: "单调用",
    motto: "一笔成章",
    desc: "说书人独自执笔，叙事与判定一并写就。每回合少一次判断，打字说话时偶尔会误会你的意思。",
    cost: "正文一次 · 记账端详另计",
  },
  {
    id: "dual",
    name: "双调用",
    motto: "文判两分",
    desc: "大模型专心写正文；听意、判定、记账另交小模型裁处。判得准，账记得清。",
    cost: "判断与后台交给小模型",
    badge: "推荐",
  },
]);

export default function CallModeChooser({ cfg, patch }) {
  const perTurn = perTurnOnly(cfg);
  const dual = !perTurn && !!cfg.extractionEnabled;
  const current = perTurn ? "perTurn" : dual ? "dual" : "single";
  const smallModel = smallChannelReady(cfg) ? smallChannelOf(cfg).model : "";
  const perRequest = usesPerRequestQuota(cfg);
  const choose = (id) => {
    if (id === current) return;
    patch(id === "perTurn" ? { perTurnOnly: true, extractionEnabled: false } : { perTurnOnly: false, extractionEnabled: id === "dual" });
  };
  return (
    <section className="call-mode" aria-label="调用方式">
      <div className="call-mode-head">
        <span className="call-mode-seal" aria-hidden="true">章法</span>
        <span className="call-mode-title">先定说书的章法</span>
        <span className="call-mode-hint">选定之后，下一步配钥匙</span>
      </div>
      <div className="call-mode-cards" data-count={MODES.length} role="radiogroup" aria-label="调用方式">
        {MODES.map((mode) => {
          const on = mode.id === current;
          return (
            <button key={mode.id} type="button" role="radio" aria-checked={on}
              className="call-mode-card" data-mode={mode.id} data-on={on ? "" : undefined}
              onClick={() => choose(mode.id)}>
              {(mode.id === "perTurn" ? perRequest : mode.badge && !perRequest) && <span className="call-mode-badge">{mode.id === "perTurn" ? "荐 · 按次渠道" : mode.badge}</span>}
              <span className="call-mode-name">{mode.name}<span className="call-mode-motto">{mode.motto}</span></span>
              <span className="call-mode-desc">{mode.desc}</span>
              <span className="call-mode-cost">{mode.cost}</span>
              <span className="call-mode-stamp" aria-hidden="true">已定</span>
            </button>
          );
        })}
      </div>
      {current === "single" && (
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
