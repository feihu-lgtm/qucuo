// 点「开始游戏」后的全屏开场动画（元朵朵花池花瓣流动原片，保留原音轨；第 0 帧与默认不色首图一致）。
// 挂载于用户点击之后：先试有声播放，被浏览器自动播放策略拦下就切静音再播；静音也播不了才直接进创角。
// 播完（onEnded）、点「跳过」、按 Escape / Enter / Space、视频出错，都结束并进创角；onDone 用 ref 锁住，最多触发一次。
// 系统开了「减少动态效果」时由 StartScreen 直接跳过本层。外观在 screens.css（.start-intro*），不写内联样式。
import React, { useCallback, useEffect, useRef } from "react";

const BASE = (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL) || "/";

// 有声 → 静音兜底；返回 Promise，彻底播不了时 reject
export function playWithMutedFallback(video) {
  const attempt = () => {
    try {
      return Promise.resolve(video.play());
    } catch (err) {
      return Promise.reject(err);
    }
  };
  video.muted = false;
  return attempt().catch(() => {
    video.muted = true;
    return attempt();
  });
}

export default function StartIntro({ onDone, skipLabel, ariaLabel }) {
  const videoRef = useRef(null);
  const doneRef = useRef(false);
  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone?.();
  }, [onDone]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || typeof v.play !== "function") { finish(); return undefined; }
    let active = true;
    playWithMutedFallback(v).catch(() => { if (active) finish(); });
    const onKey = (e) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault?.();
        finish();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKey);
      v.pause();
    };
  }, [finish]);

  return (
    <div className="start-intro" role="dialog" aria-modal="true" aria-label={ariaLabel}>
      <video
        ref={videoRef}
        className="start-intro-video"
        src={`${BASE}start-intro.mp4`}
        poster={`${BASE}start-bg.png`}
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
      />
      <button type="button" className="start-intro-skip" onClick={finish}>{skipLabel}</button>
    </div>
  );
}
