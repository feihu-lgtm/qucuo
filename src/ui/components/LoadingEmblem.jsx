// 元朵朵转圈圈：网站开屏加载（index.html 的 #startup-splash）那一枚徽记的 React 版，
// 同一套金玉双环与吉祥物，用在游戏内的整屏等待处（开场卷首等图、懒加载分片）。
// 动图按 prefers-reduced-motion 自动换静帧；双环在减弱动态时停转。
import React, { useId } from "react";
import "./loadingEmblem.css";

const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";

export default function LoadingEmblem({ title = "天都·曲措", caption = "", full = true, label = "正在载入" }) {
  const uid = useId().replace(/:/g, "");
  const gold = `le-gold-${uid}`;
  const jade = `le-jade-${uid}`;
  return (
    <div className={full ? "loading-emblem loading-emblem--full" : "loading-emblem"} role="status" aria-live="polite" aria-label={label}>
      <div className="loading-emblem-mark">
        <svg className="loading-emblem-ring" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(224, 186, 102, 0.16)" strokeWidth="1.8" />
          <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(96, 174, 158, 0.16)" strokeWidth="1.4" />
        </svg>
        <svg className="loading-emblem-ring loading-emblem-ring--gold" viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id={gold} x1="20.33" y1="146" x2="100" y2="8" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#c49538" stopOpacity="0" />
              <stop offset="45%" stopColor="#d8ac4e" stopOpacity="0.72" />
              <stop offset="85%" stopColor="#f2d282" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#fff0be" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path d="M 20.33 146 A 92 92 0 0 1 100 8" fill="none" stroke={`url(#${gold})`} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="100" cy="8" r="5.5" fill="rgba(242, 210, 130, 0.28)" />
          <circle cx="100" cy="8" r="2.8" fill="#fff2c6" />
        </svg>
        <svg className="loading-emblem-ring loading-emblem-ring--jade" viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id={jade} x1="179.21" y1="78.78" x2="100" y2="182" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3a746a" stopOpacity="0" />
              <stop offset="50%" stopColor="#539e90" stopOpacity="0.72" />
              <stop offset="90%" stopColor="#7ecab9" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#b4eee0" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path d="M 179.21 78.78 A 82 82 0 0 1 100 182" fill="none" stroke={`url(#${jade})`} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="100" cy="182" r="4.5" fill="rgba(126, 202, 185, 0.25)" />
          <circle cx="100" cy="182" r="2.2" fill="#c2f4e8" />
        </svg>
        <div className="loading-emblem-mascot-frame">
          <picture className="loading-emblem-picture">
            <source srcSet={`${BASE}art/loading-mascot.webp`} type="image/webp" media="(prefers-reduced-motion: no-preference)" />
            <img className="loading-emblem-mascot" src={`${BASE}art/loading-mascot-static.webp`} alt="" width="256" height="256" decoding="async" draggable="false" />
          </picture>
        </div>
      </div>
      {(title || caption) && (
        <div className="loading-emblem-meta">
          {title && <div className="loading-emblem-title">{title}</div>}
          {caption && <div className="loading-emblem-caption">{caption}</div>}
        </div>
      )}
    </div>
  );
}
