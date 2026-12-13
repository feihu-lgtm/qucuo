// 开场卷首（全新开局、捏完人点「踏入曲措乡」后只演一次）
// 第一张——少年策马入村，远眺三曲交汇的鱼定村；第二张——邀帖特写，落款一个「温」字。
//
// 身世设定：主角就是无名之人，没有失落的血脉也没有隐藏的仇家（见 narrator.js
// 的 WHISPER_TOPICS.origin）。手上那张帖子不是身世信物，只是温掌柜的赌石邀帖，
// 纯粹作为「你为什么会来曲措乡」的触发器。改这里的文案时别把两件事又缠回一起。
//
// 演法：两张图先解码好再开演（等图期间是元朵朵转圈圈，不黑屏）；每张图缓缓推近，
// 张与张之间交叉淡化；字幕逐字落下，点一下先补全这一句，再点才翻页；末张点完淡出入局。
// 右上「跳过」与 Esc 直接入局；回车、空格、右方向键翻页。系统减弱动态时不推镜、不逐字。
import React, { useCallback, useEffect, useRef, useState } from "react";
import LoadingEmblem from "../components/LoadingEmblem.jsx";
import { INTRO_IMAGES, decodeImage } from "./openingAssets.js";
import "./openingSequence.css";
import { sceneLight } from "./cg/sceneLight.js";

// 【必须走 BASE_URL】见 openingAssets.js 与 repoGuards：BASE + "intro-1.webp"
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";
const INTRO_1 = BASE + "intro-1.webp";
const INTRO_2 = BASE + "intro-2.webp";

const TYPE_MS = 55;        // 逐字落下的间隔
const LOAD_TIMEOUT_MS = 8000; // 图迟迟不来也不干等：到点照演，缺图那张落渐变底
const LEAVE_MS = 700;      // 末张淡出入局

const prefersReducedMotion = () => {
  try { return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches); } catch { return false; }
};

export default function OpeningSequence({ onFinish, playerName }) {
  const name = playerName || "无名少侠";
  const slides = [
    { image: INTRO_1, caption: "你揣着一张赌石邀帖，一路翻山越岭走到这曲措乡地界。没有姓氏可报，没有师门可攀。" },
    { image: INTRO_2, caption: `帖上写着：${name} 启。落款一个「温」字——天都镇玉器轩，三日一开石，路远，来不来随意。` },
  ];
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState({});
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const reduced = useRef(prefersReducedMotion());
  const finishedRef = useRef(false);
  const caption = slides[index].caption;
  const fullyTyped = typed >= caption.length;

  // 等两张图解码；超时照演
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => { if (alive) setReady(true); }, LOAD_TIMEOUT_MS);
    Promise.all(INTRO_IMAGES.map(decodeImage)).then((oks) => {
      if (!alive) return;
      setFailed(Object.fromEntries(oks.map((ok, i) => [i, !ok])));
      setReady(true);
    });
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  // 逐字落下（减弱动态时一次给全）
  useEffect(() => {
    if (!ready) return undefined;
    if (reduced.current) { setTyped(caption.length); return undefined; }
    setTyped(0);
    const timer = setInterval(() => {
      setTyped((n) => {
        if (n + 1 >= caption.length) clearInterval(timer);
        return Math.min(caption.length, n + 1);
      });
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [ready, index, caption]);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setLeaving(true);
    setTimeout(() => onFinish?.(), reduced.current ? 0 : LEAVE_MS);
  }, [onFinish]);

  const advance = useCallback(() => {
    if (!ready || leaving) return;
    if (!fullyTyped) { setTyped(caption.length); return; }
    if (index < slides.length - 1) setIndex(index + 1);
    else finish();
  }, [ready, leaving, fullyTyped, caption.length, index, slides.length, finish]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); finish(); return; }
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); advance(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, finish]);

  if (!ready) return <LoadingEmblem caption="展卷中" label="开场卷首载入中" />;

  const last = index === slides.length - 1;
  return (
    <div className="opening-sequence-root opening-seq" data-leaving={leaving ? "" : undefined}
      data-reduced={reduced.current ? "" : undefined} onClick={advance}>
      {slides.map((slide, i) => (
        <div key={slide.image} className="opening-seq-layer" data-on={i === index ? "" : undefined} data-slide={i} aria-hidden={i !== index}>
          {failed[i]
            ? <div className="opening-seq-fallback" />
            : <div className="cg-light cg-opening">
                <img className="opening-seq-image" src={slide.image} alt="" draggable="false" onLoad={sceneLight} />
              </div>}
        </div>
      ))}
      <div className="opening-seq-shade" aria-hidden="true" />

      <div className="opening-seq-top">
        <div className="opening-seq-progress" aria-label={`第 ${index + 1} 张，共 ${slides.length} 张`}>
          {slides.map((slide, i) => <span key={slide.image} data-state={i < index ? "done" : i === index ? "now" : "todo"} />)}
        </div>
        <button type="button" className="opening-seq-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>跳过</button>
      </div>

      <div className="opening-seq-caption-wrap">
        <p className="opening-seq-caption" aria-live="polite">
          <span className="opening-seq-typed">{caption.slice(0, typed)}</span>
          <span className="opening-seq-rest" aria-hidden="true">{caption.slice(typed)}</span>
        </p>
        <div className="opening-seq-hint" data-show={fullyTyped ? "" : undefined}>
          {last ? "点按踏入曲措乡" : "点按继续"}
        </div>
      </div>
    </div>
  );
}
