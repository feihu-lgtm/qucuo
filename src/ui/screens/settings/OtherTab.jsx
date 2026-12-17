import React from "react";
import MusicSettings from "./MusicSettings.jsx";
import { useSessionUi, setNsfwOn } from "../../../store/sessionUiStore.js";
import { Button } from "../../primitives/index.js";

// 其他 tab：左栏显示（字号、字体）与成人内容开关，右栏背景音乐。
// NSFW 低频开关：底栏按钮已撤，默认恒开，收在这里兜底。
export default function OtherTab({ uiScale = 1, setUiScale, font, setFont }) {
  const nsfwOn = useSessionUi(s => s.nsfwOn);
  return (
    <div className="set-page">
      <div className="set-cols">
        <div className="set-col">
          <section className="set-sec">
            <div className="set-sec-head"><h3 className="set-sec-title">显示</h3></div>
            <div className="set-row">
              <span className="set-row-label">字号</span>
              <input className="set-row-grow" type="range" min="0.7" max="1.6" step="0.05" aria-label="字号"
                value={uiScale} onChange={e => setUiScale(parseFloat(e.target.value))} />
              <span className="set-row-value">{Math.round(uiScale * 100)}%</span>
              <Button variant="settings" data-size="sm" disabled={uiScale === 1} onClick={() => setUiScale(1)}>重置</Button>
            </div>
            <div className="set-row">
              <span className="set-row-label">字体</span>
              <div className="set-seg set-row-grow" data-fill role="group" aria-label="字体">
                <button type="button" className="set-seg-btn" aria-pressed={font === "pixel"} onClick={() => setFont("pixel")}>缝合像素</button>
                <button type="button" className="set-seg-btn" aria-pressed={font === "song"} onClick={() => setFont("song")}>宋体</button>
              </div>
            </div>
            <p className="set-note">字号作用于整个界面，正文、面板与按钮一起缩放。</p>
          </section>

          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">成人内容</h3>
              <span className="set-sec-aside">{nsfwOn ? <b>已开启</b> : "已关闭"}</span>
            </div>
            <div className="set-seg" data-fill role="group" aria-label="成人内容">
              <button type="button" className="set-seg-btn" aria-pressed={nsfwOn} data-settings-nsfw="true" onClick={() => setNsfwOn(true)}>开启</button>
              <button type="button" className="set-seg-btn" aria-pressed={!nsfwOn} onClick={() => setNsfwOn(false)}>关闭</button>
            </div>
            <p className="set-note">默认常开；关闭后不再注入成人写作规则。</p>
          </section>
        </div>

        <div className="set-col">
          <MusicSettings />
        </div>
      </div>
    </div>
  );
}
