import React, { useState } from "react";
import { setMusicEnabled, getState as getMusicState, setVolume as setMusicVolume, subscribe as subscribeMusic, toggleMusic, TRACKS } from "../../../infra/musicPlayer.js";
import { Button } from "../../primitives/index.js";

export default function MusicSettings() {
  // enabled 直接从播放器的 state 里读，不另存一份影子态（顶栏按钮与这里同步）。
  const [state, setState] = useState(getMusicState);
  React.useEffect(() => subscribeMusic(setState), []);
  const enabled = state.enabled;
  const currentTrack = TRACKS.find(t => t.id === state.trackId) || TRACKS[0];
  return (
    <section className="set-sec">
      <div className="set-sec-head">
        <h3 className="set-sec-title">音乐</h3>
        <span className="set-sec-aside">{currentTrack.title} — {currentTrack.artist}</span>
      </div>
      <div className="set-row">
        <span className="set-row-label">音乐模式</span>
        <div className="set-seg set-row-grow" data-fill role="group" aria-label="音乐模式">
          <button type="button" className="set-seg-btn" aria-pressed={enabled} onClick={() => setMusicEnabled(true)}>开启</button>
          <button type="button" className="set-seg-btn" aria-pressed={!enabled} onClick={() => setMusicEnabled(false)}>关闭</button>
        </div>
      </div>
      {enabled && (
        <div className="set-row">
          <span className="set-row-label">音量</span>
          <input className="set-row-grow" type="range" min="0" max="1" step="0.05" aria-label="音量"
            value={state.volume} onChange={e => setMusicVolume(parseFloat(e.target.value))} />
          <span className="set-row-value">{Math.round(state.volume * 100)}%</span>
          <Button variant="settings" data-size="sm" onClick={toggleMusic}>{state.playing ? "⏸ 暂停" : "▶ 播放"}</Button>
        </div>
      )}
      {state.error && <div className="set-alert" role="alert">⚠ {state.error}</div>}
      <p className="set-note">音源见曲库面板各曲目标注；顶栏 ♪ 按钮可打开曲库切换曲目。</p>
    </section>
  );
}
