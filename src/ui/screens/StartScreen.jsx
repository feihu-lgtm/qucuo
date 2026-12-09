// 开始界面：游戏启动后第一个看到的界面。
// 夜色精修：左侧一条栏色侧板（与主界面的天地栏、侠客栏同一种板子）托住标题、菜单与页脚，
// 右侧露出压暗的背景卷轴。菜单是一列文字行，朱红竖线只标「开始游戏」这一个主行动；
// 分组之间用一像素细线隔开，不用描边方框、投影和 emoji。样式在 screens.css。

import React, { lazy, Suspense, useState, useEffect, useMemo } from "react";
import { NIGHT_VARS } from "../../utils/theme.js";
import { listSlots, loadAutoSave } from "../../infra/saves.js";
import { registerVisit } from "../../infra/visitorCount.js";
import { CURRENT_VERSION } from "../../utils/version.js";
import LiveClockText from "../components/LiveClockText.jsx";
import { styles } from "./startScreenStyles.js";
import { ENTRY_COPY } from "../i18n/entryCopy.js";
import { useEntryLang } from "../i18n/useEntryLang.js";
import { startBgStyle, useStartBgMode } from "./startBgMode.js";
import { prefersReducedMotion, subscribeReducedMotion } from "../../utils/viewport.js";
import { useViewport } from "../hooks/useViewport.js";
import { isMobileStage, layoutForViewport, stageBgVars, webglAvailable } from "./yuanStageLayout.js";
import OptionalLayerBoundary from "./OptionalLayerBoundary.jsx";

const BugReportModal = lazy(() => import("./BugReportModal.jsx"));
const VersionHistoryPanel = lazy(() => import("./VersionHistoryPanel.jsx"));
const ArtGalleryModal = lazy(() => import("./ArtGalleryModal.jsx"));
const StartIntro = lazy(() => import("./StartIntro.jsx"));
// 元朵朵花池 WebGL 动态层：可选 chunk。首屏先露静态不色首图，动态层就绪后淡入。
// 分块拿不到（断网、404、旧页面）时回退空组件：报错点名了本分块时 preloadErrorFallback 不刷新、错误落到这里的 catch；
// 报错不带 URL（Safari）时它按核心分块刷新一次并 preventDefault，vite 此时返回 undefined，同样由下面的 then 回退
const NoLiveStage = () => null;
const YuanDuoduoLiveStage = lazy(() => import("./YuanDuoduoLiveStage.jsx")
  .then((m) => (m && typeof m.default === "function" ? m : { default: NoLiveStage }))
  .catch(() => ({ default: NoLiveStage })));

// 两版背景的内联图源（只读 BASE_URL，外观在 screens.css），模块级常量免得每次渲染新建对象
const BG_STYLE = { classic: startBgStyle("classic"), sensual: startBgStyle("sensual") };

const theme = NIGHT_VARS; // 固定暗夜，见 theme.js 的 NIGHT_VARS
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";

function TitleBlock({ t }) {
  return (
    <header className="start-screen-title" style={styles.titleBlock}>
      <img src={`${BASE}title_tianducuo_v3.webp`} alt={t.titleAlt} className="start-screen-title-image" />
      <div className="entry-note start-screen-subtitle" style={styles.subtitle()}>{t.subtitle}</div>
      {/* 英文模式才有：一句话说明游戏是什么，一句话说明英文只覆盖到哪里 */}
      {t.intro && <p className="start-screen-intro">{t.intro}</p>}
      {t.scopeNote && <p className="start-screen-scope-note" data-testid="entry-lang-scope">{t.scopeNote}</p>}
    </header>
  );
}

function SubPanel({ title, backLabel, onBack, children }) {
  return (
    <div className="start-screen-load-panel" style={styles.loadPanel}>
      <div className="entry-label start-screen-panel-title">{title}</div>
      <div className="start-screen-load-panel-list">{children}</div>
      <button type="button" className="entry-btn start-screen-back-button" data-variant="text" onClick={onBack}>
        {backLabel}
      </button>
    </div>
  );
}

function PanelItem({ label, meta, onClick }) {
  return (
    <button type="button" className="start-screen-panel-item" onClick={onClick}>
      <span className="start-screen-panel-label">{label}</span>
      {meta && <span className="start-screen-panel-meta">{meta}</span>}
    </button>
  );
}

export default function StartScreen({ onStart, onStartImportSelf, onLoadSlot, onOpenSettings, onOpenCardImport, onQuickBattle, onTavernSim, onExit }) {
  const [hasAutoSave, setHasAutoSave] = useState(false);
  const [showBugReport, setShowBugReport] = useState(false); // 意见信箱/上报bug
  const [showVersionHistory, setShowVersionHistory] = useState(false); // 版本日志，与内页共用 VersionHistoryPanel 与 version.js
  const [showGallery, setShowGallery] = useState(false); // 全图图鉴（懒加载）
  const [slots, setSlots] = useState([]);
  const [panel, setPanel] = useState(null); // null 主菜单 / "load" 选存档
  // 首图「色 / 不色」两版（localStorage qucuo.startBgMode，默认不色 classic），与创角背景同一来源
  const [bgMode, setBgMode] = useStartBgMode();
  // 点「开始游戏」：先放全屏开场动画，播完 / 跳过 / 出错再进创角；系统要求减少动效时直接进
  const [showIntro, setShowIntro] = useState(false);
  // 访客计数（图个乐呵）：借 Supabase 当账本（见 visitorCount.js）。服务挂了、超时或被墙时
  // 数字保持 null，页脚那一段静默不显示，绝不拖累游戏本身。
  const [visitStats, setVisitStats] = useState({ visitors: null, hits: null });
  // 首页中英切换：只翻入口外壳，游戏正文仍是中文（见 i18n/entryCopy.js 顶部说明）
  const [lang, setLang] = useEntryLang();
  const t = ENTRY_COPY[lang];
  // 焦点锁定构图：静态两版首图与动态层共用一份 cover 布局（手机竖屏把元朵朵的脸锁在标题与菜单之间）
  const viewport = useViewport();
  const stage = useMemo(() => layoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  const rootStyle = useMemo(() => ({ ...styles.container, ...stageBgVars(stage.layout) }), [stage]);
  const stageLayout = stage.layout.cw > 0 && stage.layout.ch > 0 ? stage.layout : null;
  // 动态层按需加载：只有「不色 + 没开减少动效 + 浏览器有 WebGL」时才去拉可选 chunk；
  // 一旦挂上就常驻（切色版只停播不卸载，切回立即恢复）
  const [liveCapable] = useState(webglAvailable);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  useEffect(() => subscribeReducedMotion(setReducedMotion), []);
  const wantLive = liveCapable && !reducedMotion && bgMode === "classic";
  const [liveMounted, setLiveMounted] = useState(wantLive);
  if (wantLive && !liveMounted) setLiveMounted(true);

  useEffect(() => {
    setHasAutoSave(!!loadAutoSave());
    setSlots(listSlots());
  }, []);

  useEffect(() => {
    let cancelled = false;
    registerVisit().then(stats => { if (!cancelled) setVisitStats(stats); });
    return () => { cancelled = true; };
  }, []);

  const slotCount = slots.length;
  const hasAnySave = hasAutoSave || slotCount > 0;

  const menuItems = [
    // 「导入角色卡」下架后开局只剩新建角色：开始游戏直接放开场动画，不再弹只有一项的子面板
    { key: "start", label: t.start, sub: t.startSub, action: () => (prefersReducedMotion() ? onStart() : setShowIntro(true)), always: true, primary: true },
    {
      key: "load",
      label: t.load,
      sub: hasAnySave ? t.saves(slotCount + (hasAutoSave ? 1 : 0)) : t.noSaves,
      action: () => setPanel("load"),
      always: hasAnySave,
    },
    // 斗蛐蛐、酒馆经营（醉三江）和角色入册暂时从首页关掉：hidden 只是不渲染，功能代码都在，删掉 hidden 即恢复。
    { key: "quickbattle", label: t.quickBattle, sub: t.quickBattleSub, action: onQuickBattle, always: true, hidden: true },
    { key: "tavernsim", label: t.tavernSim, sub: t.tavernSimSub, action: onTavernSim, always: true, hidden: true },
    // 入册放在开局之前：导入的卡要当主角，只能在角色还没创建的时候用。
    { key: "cards", label: t.cards, sub: t.cardsSub, action: onOpenCardImport, always: true, hidden: true },
    { key: "gallery", label: t.gallery, sub: t.gallerySub, action: () => setShowGallery(true), always: true },
    { key: "settings", label: t.settings, sub: t.settingsSub, action: onOpenSettings, always: true },
    { key: "exit", label: t.exit, sub: t.exitSub, action: onExit, always: true },
  ];

  const hasVisitLine = visitStats.hits != null || visitStats.todayActive != null;

  let body;
  if (panel === "load") {
    body = (
      <SubPanel title={t.chooseSave} backLabel={t.back} onBack={() => setPanel(null)}>
        {hasAutoSave && (
          // null 约定为「读取自动存档」，main.jsx 里转成 "auto"
          <PanelItem label={t.autoSave} meta={t.autoSaveSub} onClick={() => onLoadSlot(null)} />
        )}
        {slots.map((s) => (
          <PanelItem
            key={s.id}
            label={s.label}
            meta={`${s.presetName}　${new Date(s.savedAt).toLocaleString()}`}
            onClick={() => onLoadSlot(s.id)}
          />
        ))}
      </SubPanel>
    );
  } else {
    body = (
      <nav className="start-screen-menu" aria-label={t.menuAria}>
        {menuItems.filter((item) => !item.hidden).map((item) => {
          const disabled = !item.always;
          return (
            <button
              key={item.key}
              type="button"
              className="start-screen-menu-item"
              data-primary={item.primary ? "" : undefined}
              disabled={disabled}
              onClick={() => !disabled && item.action && item.action()}
            >
              <span className="start-screen-menu-label">{item.label}</span>
              <span className="start-screen-menu-sub">{item.sub}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="start-screen-root" data-theme="night" style={rootStyle}>
      {/* 两版背景叠放，切换时交叉淡入淡出，不黑屏闪烁 */}
      <div className="entry-backdrop start-screen-backdrop" data-bg="classic" data-on={bgMode === "classic" ? "true" : "false"} style={BG_STYLE.classic} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="sensual" data-on={bgMode === "sensual" ? "true" : "false"} style={BG_STYLE.sensual} />
      {/* 不色版之上的动态花池；色版时淡出并停播；减少动效 / 无 WebGL / 分块加载失败时不画，露出上面的静态首图 */}
      {liveMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <YuanDuoduoLiveStage active={bgMode === "classic"} layout={stageLayout} mobile={isMobileStage(viewport.width)} />
          </Suspense>
        </OptionalLayerBoundary>
      )}

      <div className={`start-screen-content${panel ? " start-screen-panel-content" : ""}`} style={styles.content}>
        <TitleBlock t={t} />
        {body}

        <div className="start-screen-bottom-bar" style={styles.bottomBar}>
          <div className="start-screen-footer">
            <span>{t.engine}</span>
            <span className="start-screen-footer-separator" aria-hidden="true" />
            <a className="start-screen-link" href="https://github.com/feihu-lgtm/qucuo" target="_blank" rel="noopener noreferrer">
              {t.source}
            </a>
            <span className="start-screen-footer-separator" aria-hidden="true" />
            <button type="button" className="start-screen-link" onClick={() => setShowBugReport(true)}>
              {t.feedback}
            </button>
            {hasVisitLine && (
              <>
                <span className="start-screen-footer-separator" aria-hidden="true" />
                <span>
                  {visitStats.hits != null && t.visits(visitStats.hits.toLocaleString())}
                  {visitStats.hits != null && visitStats.todayActive != null && t.visitJoin}
                  {visitStats.todayActive != null && t.today(visitStats.todayActive.toLocaleString())}
                </span>
              </>
            )}
          </div>

          <div className="start-screen-corner-status">
            <span>{t.realTime} <LiveClockText withDate /></span>
            <button
              type="button"
              className="start-screen-link"
              onClick={() => setShowVersionHistory(true)}
              title={t.versionTitle(CURRENT_VERSION.codename)}
            >
              {t.version} {CURRENT_VERSION.version}　{CURRENT_VERSION.time}{lang === "en" ? " (UTC+8)" : ""}
            </button>
            {/* 语言切换：与「开源代码」同款文字链接，不用旗帜、图标或 emoji */}
            <span className="start-screen-lang-switch" role="group" aria-label={t.langSwitchAria} title={t.langSwitchTitle}>
              <button type="button" className="start-screen-link" aria-pressed={lang === "zh"} data-active={lang === "zh" ? "" : undefined} onClick={() => setLang("zh")} lang="zh-CN">中</button>
              <span aria-hidden="true">/</span>
              <button type="button" className="start-screen-link" aria-pressed={lang === "en"} data-active={lang === "en" ? "" : undefined} onClick={() => setLang("en")} lang="en">EN</button>
            </span>
          </div>
        </div>
        {/* 「色 / 不色」：桌面固定在右下角；手机与矮横屏排进内容流最底，一屏可见。克制的暗底细边胶囊，不用 emoji */}
        <div className="start-bg-toggle" role="group" aria-label={t.bgModeAria} title={t.bgModeTitle}>
          <button type="button" className="start-bg-toggle-btn" data-mode="sensual" aria-pressed={bgMode === "sensual"} data-active={bgMode === "sensual" ? "" : undefined} onClick={() => setBgMode("sensual")}>{t.bgSensual}</button>
          <button type="button" className="start-bg-toggle-btn" data-mode="classic" aria-pressed={bgMode === "classic"} data-active={bgMode === "classic" ? "" : undefined} onClick={() => setBgMode("classic")}>{t.bgClassic}</button>
        </div>
      </div>

      {showIntro && (
        <Suspense fallback={null}>
          <StartIntro onDone={() => { setShowIntro(false); onStart(); }} skipLabel={t.introSkip} ariaLabel={t.introAria} />
        </Suspense>
      )}

      {showBugReport && (
        <Suspense fallback={null}>
          <BugReportModal
            lang={lang}
            turns={[]}
            pipelineData={null}
            getGameState={() => null}
            onClose={() => setShowBugReport(false)}
          />
        </Suspense>
      )}

      {showGallery && (
        <Suspense fallback={null}>
          <ArtGalleryModal onClose={() => setShowGallery(false)} />
        </Suspense>
      )}

      {showVersionHistory && (
        <Suspense fallback={null}>
          <VersionHistoryPanel lang={lang} onClose={() => setShowVersionHistory(false)} accentDim={theme.accentDim} />
        </Suspense>
      )}
    </div>
  );
}
