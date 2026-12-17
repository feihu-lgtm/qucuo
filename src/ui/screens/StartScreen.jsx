// 开始界面：游戏启动后第一个看到的界面。
// 夜色精修：左侧一条栏色侧板（与主界面的天地栏、侠客栏同一种板子）托住标题、菜单与页脚，
// 右侧露出压暗的背景卷轴。菜单是一列文字行，朱红竖线只标「开始游戏」这一个主行动；
// 分组之间用一像素细线隔开，不用描边方框、投影和 emoji。样式在 screens.css。

import { bloomOrigin, farthestCorner, settingsBackdropStyle } from "../entry/transition.js";
import React, { lazy, Suspense, useState, useEffect, useMemo } from "react";
import { NIGHT_VARS } from "../../utils/theme.js";
import { importSave, listSlots, loadAutoSave } from "../../infra/saves.js";
import { pickTextFile } from "../entry/fileIo.js";
import { registerVisit } from "../../infra/visitorCount.js";
import { CURRENT_VERSION } from "../../utils/version.js";
import LiveClockText from "../components/LiveClockText.jsx";
import { styles } from "./startScreenStyles.js";
import { ENTRY_COPY } from "../entry/copy.js";
import { useEntryLang } from "../entry/useEntryLang.js";
import { startMenuItems } from "../entry/startMenu.js";
import "./startScreen.css";
import { BATH_CG_ENABLED, ENABLED_START_BG_MODES, START_INTRO_ENABLED, startBgStyle, useStartBgMode } from "../entry/startBgMode.js";
import { prefersReducedMotion, subscribeReducedMotion } from "../../utils/viewport.js";
import { useViewport } from "../hooks/useViewport.js";
import { isMobileStage, layoutForViewport, stageBgVars, webglAvailable } from "./yuanStageLayout.js";
import { yuweiBgVars, yuweiLayoutForViewport } from "./yuweiStageLayout.js";
import { duoduoRainBgVars, duoduoRainLayoutForViewport } from "./duoduoRainStageLayout.js";
import { maoerBgVars, maoerLayoutForViewport, meiduoBgVars, meiduoLayoutForViewport, sutangBgVars, sutangLayoutForViewport } from "./cgStageLayout.js";
import OptionalLayerBoundary from "./OptionalLayerBoundary.jsx";
import TitleHint from "../components/TitleHint.jsx";

const BugReportModal = lazy(() => import("./BugReportModal.jsx"));
const VersionHistoryPanel = lazy(() => import("./VersionHistoryPanel.jsx"));
const CodexScreen = lazy(() => import("./CodexScreen.jsx"));
const StartIntro = lazy(() => import("./StartIntro.jsx"));
// 元朵朵花池 WebGL 动态层：可选 chunk。首屏先露 classic 静态首图，动态层就绪后淡入。
// 分块拿不到（断网、404、旧页面）时回退空组件：报错点名了本分块时 preloadErrorFallback 不刷新、错误落到这里的 catch；
// 报错不带 URL（Safari）时它按核心分块刷新一次并 preventDefault，vite 此时返回 undefined，同样由下面的 then 回退
const NoLiveStage = () => null;
const optionalStage = (load) => lazy(() => load()
  .then((m) => (m && typeof m.default === "function" ? m : { default: NoLiveStage }))
  .catch(() => ({ default: NoLiveStage })));
const YuanDuoduoLiveStage = optionalStage(() => import("./YuanDuoduoLiveStage.jsx"));
// 余味酒楼夜窗 WebGL 动态层：另一个可选 chunk，只有第一次切到余味画面时才去拉，降级规则同上
const YuweiTavernLiveStage = optionalStage(() => import("./YuweiTavernLiveStage.jsx"));
// 雨中朵朵 WebGL 动态层：同样是可选 chunk，只有当前画面是雨中朵朵时才去拉，降级规则同上
const DuoduoRainLiveStage = optionalStage(() => import("./DuoduoRainLiveStage.jsx"));
// 梅朵高原暮风 WebGL 动态层：同样是可选 chunk，只有当前画面是梅朵时才去拉，降级规则同上（露出梅朵静态底图）
const MeiduoDuskLiveStage = optionalStage(() => import("./MeiduoDuskLiveStage.jsx"));
// 苏唐色版（半身观剑）WebGL 动态层：同样是可选 chunk，只有当前画面是苏唐色版时才去拉，降级规则同上（露出苏唐色版静态底图）
const SutangSensualLiveStage = optionalStage(() => import("./SutangSensualLiveStage.jsx"));
const MaoerRoofLiveStage = optionalStage(() => import("./MaoerRoofLiveStage.jsx"));

// 三态背景的内联图源（只读 BASE_URL，外观在 screens.css），模块级常量免得每次渲染新建对象。
// 余味静态底图（约 3MB 无损原件）不随首页预载：第一次切到余味画面才挂上图源，之后常驻供交叉淡入淡出
const BG_STYLE = {
  classic: startBgStyle("classic"),
  sensual: startBgStyle("sensual"),
  yuwei: startBgStyle("yuwei"),
  duoduoRain: startBgStyle("duoduoRain"),
  sutang: startBgStyle("sutang"),
  sutangSensual: startBgStyle("sutangSensual"),
  meiduo: startBgStyle("meiduo"),
  maoerRoof: startBgStyle("maoerRoof"),
};
const NO_BG = {};

const theme = NIGHT_VARS; // 固定暗夜，见 theme.js 的 NIGHT_VARS
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";

function TitleBlock({ t, lang }) {
  const titleImage = <img src={`${BASE}title_tianducuo_v3.webp`} alt={t.titleAlt} className="start-screen-title-image" />;
  return (
    <header className="start-screen-title" style={styles.titleBlock}>
      {/* 中文模式悬停（触屏点按）弹出标题释义卡；英文模式不挂 */}
      {lang === "zh" ? <TitleHint className="start-screen-title-hint">{titleImage}</TitleHint> : titleImage}
      <div className="entry-note start-screen-subtitle" style={styles.subtitle()}>{t.subtitle}</div>
      {/* 英文模式才有：一句话说明游戏是什么，一句话说明英文只覆盖到哪里 */}
      {t.intro && <p className="start-screen-intro">{t.intro}</p>}
      {t.scopeNote && <p className="start-screen-scope-note" data-testid="entry-lang-scope">{t.scopeNote}</p>}
    </header>
  );
}

// 子菜单（读档）：标题行左边一枚「← 返回」、中间题名、右边份数；下面一列存档，过长时在面板里滚。
function SubPanel({ title, count, backLabel, onBack, children }) {
  return (
    <div className="start-screen-load-panel" style={styles.loadPanel}>
      <div className="start-screen-panel-head">
        <button type="button" className="entry-btn start-screen-back-button" data-variant="text" onClick={onBack}>
          ← {backLabel}
        </button>
        <span className="entry-label start-screen-panel-title">{title}</span>
        {count && <span className="start-screen-panel-count">{count}</span>}
      </div>
      <div className="start-screen-load-panel-list">{children}</div>
    </div>
  );
}

// 一份存档：上面名字（自动存档带金色角签），下面一行进度来源与存档时间
function PanelItem({ label, tag, meta, time, onClick }) {
  return (
    <button type="button" className="start-screen-panel-item" onClick={onClick}>
      <span className="start-screen-panel-label">
        {label}
        {tag && <span className="start-screen-panel-tag">{tag}</span>}
      </span>
      {(meta || time) && (
        <span className="start-screen-panel-meta">
          {meta}{meta && time && <span className="start-screen-panel-dot" aria-hidden="true"> · </span>}{time}
        </span>
      )}
    </button>
  );
}

// 存档时间：中文「12月17日 11:03」，英文「Dec 17, 11:03 AM」
function saveTime(ts, lang) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(lang === "en" ? "en-US" : "zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// 水墨晕开：外圈一层更淡的墨晕领在前面，主层随后铺满；点击处荡出两圈金色涟漪。
// 「设置」晕开的是设置同款压暗 CG，「开始游戏」晕开的是夜色。纯 CSS 动画，圆心经 CSS 变量传入。
function StartInkBloom({ to, x, y }) {
  // --ink-to：墨晕恰好铺满所需的半径（最远角 + 软边），由 CSS 兜底一个足够大的值
  const origin = { "--bloom-x": `${x}px`, "--bloom-y": `${y}px`, "--ink-to": `${farthestCorner(x, y) + 100}px` };
  const fill = to === "settings" ? settingsBackdropStyle() : undefined;
  return (
    <div className="start-ink" data-to={to} style={origin} aria-hidden="true">
      <div className="start-ink-halo" />
      <div className="start-ink-bloom" style={fill} />
      <span className="start-ink-ripple" />
      <span className="start-ink-ripple" data-late="" />
    </div>
  );
}

export default function StartScreen({ onStart, onStartImportSelf, onLoadSlot, onOpenSettings, onOpenCardImport, onQuickBattle, onTavernSim, onExit, enterFrom = null }) {
  // 点「开始游戏」「设置」：以点击处为圆心水墨晕开再交出去（转场见 ui/entry/transition.js）；期间菜单不再响应。
  const [leaving, setLeaving] = useState(null); // null | { to: "start" | "settings", key, x, y }
  const leaveTo = (to, key, event, action) => {
    if (leaving) return;
    setLeaving({ to, key, ...bloomOrigin(event) });
    action?.();
  };
  const openSettings = (event) => leaveTo("settings", "settings", event, onOpenSettings);
  const [hasAutoSave, setHasAutoSave] = useState(false);
  const [showBugReport, setShowBugReport] = useState(false); // 意见信箱/上报bug
  const [showVersionHistory, setShowVersionHistory] = useState(false); // 版本日志，与内页共用 VersionHistoryPanel 与 version.js
  const [showGallery, setShowGallery] = useState(false); // 图鉴（与局内同一个，懒加载）
  const [slots, setSlots] = useState([]);
  const [importNote, setImportNote] = useState(null); // { ok, text }：从文件导入存档的结果，显示在读档列表下方
  const [panel, setPanel] = useState(null); // null 主菜单 / "load" 选存档
  // 首页三态画面（localStorage qucuo.startBgMode，默认 classic），与创角背景同一来源；「切换」按 classic → sensual → yuwei 循环
  const [bgMode, , cycleBgMode] = useStartBgMode();
  // 点「开始游戏」：先放全屏开场动画，播完 / 跳过 / 出错再进创角；系统要求减少动效时直接进
  const [showIntro, setShowIntro] = useState(false);
  // 访客计数（图个乐呵）：借 Supabase 当账本（见 visitorCount.js）。服务挂了、超时或被墙时
  // 数字保持 null，页脚那一段静默不显示，绝不拖累游戏本身。
  const [visitStats, setVisitStats] = useState({ visitors: null, hits: null });
  // 首页中英切换：只翻入口外壳，游戏正文仍是中文（见 ui/entry/copy.js 顶部说明）
  const [lang, setLang] = useEntryLang();
  const t = ENTRY_COPY[lang];
  // 焦点锁定构图：静态两版首图与动态层共用一份 cover 布局（手机竖屏把元朵朵的脸锁在标题与菜单之间）
  const viewport = useViewport();
  const stage = useMemo(() => layoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  // 余味夜窗用自己的焦点（脸、发簪、竹箸、玉佩），容器矩形与元朵朵完全相同
  const yuweiStage = useMemo(() => yuweiLayoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  // 雨中朵朵：画幅 16:9，焦点在脸与胸之间，容器矩形同上
  const duoduoRainStage = useMemo(() => duoduoRainLayoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  // 苏唐与梅朵开局 CG：3:2 画幅，按人物重心锁定构图
  const sutangStage = useMemo(() => sutangLayoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  const meiduoStage = useMemo(() => meiduoLayoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  // 猫儿姑娘屋檐：3:2 画幅，焦点在脸与竖起的爪子之间
  const maoerStage = useMemo(() => maoerLayoutForViewport(viewport.width, viewport.height), [viewport.width, viewport.height]);
  const rootStyle = useMemo(
    () => ({
      ...styles.container,
      ...stageBgVars(stage.layout),
      ...yuweiBgVars(yuweiStage.layout),
      ...duoduoRainBgVars(duoduoRainStage.layout),
      ...sutangBgVars(sutangStage.layout),
      ...meiduoBgVars(meiduoStage.layout),
      ...maoerBgVars(maoerStage.layout),
    }),
    [stage, yuweiStage, duoduoRainStage, sutangStage, meiduoStage, maoerStage],
  );
  const stageLayout = stage.layout.cw > 0 && stage.layout.ch > 0 ? stage.layout : null;
  const yuweiLayout = yuweiStage.layout.cw > 0 && yuweiStage.layout.ch > 0 ? yuweiStage.layout : null;
  const duoduoRainLayout = duoduoRainStage.layout.cw > 0 && duoduoRainStage.layout.ch > 0 ? duoduoRainStage.layout : null;
  const meiduoLayout = meiduoStage.layout.cw > 0 && meiduoStage.layout.ch > 0 ? meiduoStage.layout : null;
  const sutangLayout = sutangStage.layout.cw > 0 && sutangStage.layout.ch > 0 ? sutangStage.layout : null;
  const maoerLayout = maoerStage.layout.cw > 0 && maoerStage.layout.ch > 0 ? maoerStage.layout : null;
  // 动态层按需加载：只有「classic + 没开减少动效 + 浏览器有 WebGL」时才去拉可选 chunk；
  // 一旦挂上就常驻（切到 sensual 只停播不卸载，切回立即恢复）
  const [liveCapable] = useState(webglAvailable);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  useEffect(() => subscribeReducedMotion(setReducedMotion), []);
  const wantLive = liveCapable && !reducedMotion && bgMode === "classic";
  const [liveMounted, setLiveMounted] = useState(wantLive);
  if (wantLive && !liveMounted) setLiveMounted(true);
  // 余味：静态底图与动态层都是第一次切到时才挂上，之后常驻（动态层切走即停播、释放 GPU，见 YuweiTavernLiveStage）
  const [yuweiSeen, setYuweiSeen] = useState(bgMode === "yuwei");
  if (bgMode === "yuwei" && !yuweiSeen) setYuweiSeen(true);
  const wantYuweiLive = liveCapable && !reducedMotion && bgMode === "yuwei";
  const [yuweiMounted, setYuweiMounted] = useState(wantYuweiLive);
  if (wantYuweiLive && !yuweiMounted) setYuweiMounted(true);
  // 雨中朵朵：同余味，第一次轮到时才挂静态底图与动态层，之后常驻（动态层切走即停播、释放 GPU）
  const [duoduoRainSeen, setDuoduoRainSeen] = useState(bgMode === "duoduoRain");
  if (bgMode === "duoduoRain" && !duoduoRainSeen) setDuoduoRainSeen(true);
  const wantDuoduoRainLive = liveCapable && !reducedMotion && bgMode === "duoduoRain";
  const [duoduoRainMounted, setDuoduoRainMounted] = useState(wantDuoduoRainLive);
  if (wantDuoduoRainLive && !duoduoRainMounted) setDuoduoRainMounted(true);
  // 苏唐（黑肚子/色肚子）与梅朵定妆：首次切到再挂图源，避免首屏抢加载
  const [sutangSeen, setSutangSeen] = useState(bgMode === "sutang");
  if (bgMode === "sutang" && !sutangSeen) setSutangSeen(true);
  const [sutangSensualSeen, setSutangSensualSeen] = useState(bgMode === "sutangSensual");
  if (bgMode === "sutangSensual" && !sutangSensualSeen) setSutangSensualSeen(true);
  const [meiduoSeen, setMeiduoSeen] = useState(bgMode === "meiduo");
  if (bgMode === "meiduo" && !meiduoSeen) setMeiduoSeen(true);
  // 梅朵动态层：同雨中朵朵，第一次轮到时才挂，之后常驻（切走即停播、释放 GPU）
  const wantMeiduoLive = liveCapable && !reducedMotion && bgMode === "meiduo";
  const [meiduoMounted, setMeiduoMounted] = useState(wantMeiduoLive);
  if (wantMeiduoLive && !meiduoMounted) setMeiduoMounted(true);
  // 苏唐色版动态层：同梅朵，第一次轮到时才挂，之后常驻（切走即停播、释放 GPU）；黑肚子版仍是静态图
  const wantSutangSensualLive = liveCapable && !reducedMotion && bgMode === "sutangSensual";
  const [sutangSensualMounted, setSutangSensualMounted] = useState(wantSutangSensualLive);
  if (wantSutangSensualLive && !sutangSensualMounted) setSutangSensualMounted(true);
  // 猫儿姑娘屋檐：第一次轮到时才挂静态底图与动态层，之后常驻（切走即停播、释放）
  const [maoerSeen, setMaoerSeen] = useState(bgMode === "maoerRoof");
  if (bgMode === "maoerRoof" && !maoerSeen) setMaoerSeen(true);
  const wantMaoerLive = liveCapable && !reducedMotion && bgMode === "maoerRoof";
  const [maoerMounted, setMaoerMounted] = useState(wantMaoerLive);
  if (wantMaoerLive && !maoerMounted) setMaoerMounted(true);
  const mobileStage = isMobileStage(viewport.width);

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
  // 读档里「从文件导入存档」：导入成功即出现在列表里（按存档时间排），点它就能读
  const importFromFile = () => pickTextFile((text) => {
    try {
      const before = new Set(listSlots().map((x) => x.id));
      importSave(text);
      const next = listSlots();
      setSlots(next);
      const added = next.find((x) => !before.has(x.id));
      setImportNote({ ok: true, text: t.importOk(added?.label || t.importSave) });
    } catch (e) {
      setImportNote({ ok: false, text: t.importFail(e.message) });
    }
  });
  const menuItems = startMenuItems({
    t, hasAutoSave, slotCount,
    on: {
      // 开局只剩新建角色：开始游戏直接放开场动画，不再弹只有一项的子面板
      start: (event) => (!START_INTRO_ENABLED || prefersReducedMotion() ? leaveTo("start", "start", event, onStart) : setShowIntro(true)),
      load: () => setPanel("load"),
      quickBattle: onQuickBattle, tavernSim: onTavernSim, cards: onOpenCardImport,
      gallery: () => setShowGallery(true), settings: openSettings, exit: onExit,
    },
  });

  const hasVisitLine = visitStats.hits != null || visitStats.todayActive != null;

  let body;
  if (panel === "load") {
    body = (
      <SubPanel title={t.chooseSave} count={t.slotCount(slots.length + (hasAutoSave ? 1 : 0))} backLabel={t.back} onBack={() => { setPanel(null); setImportNote(null); }}>
        {hasAutoSave && (
          // null 约定为「读取自动存档」，main.jsx 里转成 "auto"
          <PanelItem label={t.autoSave} tag={t.autoTag} meta={t.autoSaveSub} onClick={() => onLoadSlot(null)} />
        )}
        {slots.map((s) => (
          <PanelItem
            key={s.id}
            label={s.label}
            meta={s.presetName}
            time={saveTime(s.savedAt, lang)}
            onClick={() => onLoadSlot(s.id)}
          />
        ))}
        <button type="button" className="start-screen-panel-item start-screen-import" onClick={importFromFile}>
          <span className="start-screen-panel-label">＋ {t.importSave}</span>
          <span className="start-screen-panel-meta">{t.importSaveSub}</span>
        </button>
        {importNote && <div className="start-screen-import-note" role="status" data-ok={importNote.ok ? "" : undefined}>{importNote.text}</div>}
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
              data-chosen={leaving?.key === item.key ? "" : undefined}
              onClick={(event) => !disabled && item.action && item.action(event)}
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
    <div className="start-screen-root" data-theme="night" data-scene={bgMode} style={rootStyle}
      data-leaving={leaving?.to || undefined} data-enter={enterFrom || undefined} aria-busy={leaving ? "true" : undefined}>
      {/* 三态背景叠放，切换时交叉淡入淡出，不黑屏闪烁 */}
      {/* 浴池两张首图暂时下线（BATH_CG_ENABLED）：节点不渲染，图片也不去拉 */}
      {BATH_CG_ENABLED && (
        <>
          <div className="entry-backdrop start-screen-backdrop" data-bg="classic" data-on={bgMode === "classic" ? "true" : "false"} style={BG_STYLE.classic} />
          <div className="entry-backdrop start-screen-backdrop" data-bg="sensual" data-on={bgMode === "sensual" ? "true" : "false"} style={BG_STYLE.sensual} />
        </>
      )}
      <div className="entry-backdrop start-screen-backdrop" data-bg="yuwei" data-on={bgMode === "yuwei" ? "true" : "false"} style={yuweiSeen ? BG_STYLE.yuwei : NO_BG} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="duoduoRain" data-on={bgMode === "duoduoRain" ? "true" : "false"} style={duoduoRainSeen ? BG_STYLE.duoduoRain : NO_BG} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="sutang" data-on={bgMode === "sutang" ? "true" : "false"} style={sutangSeen ? BG_STYLE.sutang : NO_BG} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="sutangSensual" data-on={bgMode === "sutangSensual" ? "true" : "false"} style={sutangSensualSeen ? BG_STYLE.sutangSensual : NO_BG} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="meiduo" data-on={bgMode === "meiduo" ? "true" : "false"} style={meiduoSeen ? BG_STYLE.meiduo : NO_BG} />
      <div className="entry-backdrop start-screen-backdrop" data-bg="maoerRoof" data-on={bgMode === "maoerRoof" ? "true" : "false"} style={maoerSeen ? BG_STYLE.maoerRoof : NO_BG} />
      {/* classic 之上的动态花池；切走时淡出并停播；减少动效 / 无 WebGL / 分块加载失败时不画，露出上面的静态首图 */}
      {liveMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <YuanDuoduoLiveStage active={bgMode === "classic"} layout={stageLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}
      {/* yuwei 之上的酒楼夜窗；只在当前画面是余味时建引擎，切走即释放。降级同上，露出余味静态底图 */}
      {yuweiMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <YuweiTavernLiveStage active={bgMode === "yuwei"} layout={yuweiLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}
      {/* duoduoRain 之上的雨中朵朵；只在当前画面是她时建引擎，切走即释放。降级同上，露出雨中朵朵静态底图 */}
      {duoduoRainMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <DuoduoRainLiveStage active={bgMode === "duoduoRain"} layout={duoduoRainLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}
      {/* meiduo 之上的高原暮风；与静态底图同一构图，只在当前画面是梅朵时建引擎，切走即释放。降级同上 */}
      {meiduoMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <MeiduoDuskLiveStage active={bgMode === "meiduo"} layout={meiduoLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}
      {/* sutangSensual 之上的经堂灯影；与静态底图同一构图，只在当前画面是苏唐色版时建引擎，切走即释放。降级同上 */}
      {sutangSensualMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <SutangSensualLiveStage active={bgMode === "sutangSensual"} layout={sutangLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}
      {/* maoerRoof 之上的屋檐打地鼠；与静态底图同一构图，只在当前画面是猫儿姑娘时建引擎，切走即释放。降级同上 */}
      {maoerMounted && (
        <OptionalLayerBoundary>
          <Suspense fallback={null}>
            <MaoerRoofLiveStage active={bgMode === "maoerRoof"} layout={maoerLayout} mobile={mobileStage} />
          </Suspense>
        </OptionalLayerBoundary>
      )}

      <div className={`start-screen-content${panel ? " start-screen-panel-content" : ""}`} style={styles.content}>
        <TitleBlock t={t} lang={lang} />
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
        {/* 首页画面切换：单个「切换」按钮，在三态画面间循环（classic → sensual → yuwei → classic）。桌面固定在右下角；
            手机与矮横屏排进内容流最底，一屏可见。克制的暗底细边胶囊，不用 emoji。类名 start-bg-toggle 同时是动态层的点按排除名单。
            循环按钮不是开关，不带 aria-pressed；当前画面只记在 data-mode 上，文案始终是中性的「切换」 */}
        {ENABLED_START_BG_MODES.length > 1 && <button
          type="button"
          className="start-bg-toggle"
          data-mode={bgMode}
          aria-label={t.bgSwitchLabel}
          title={t.bgSwitchLabel}
          onClick={cycleBgMode}
        >
          {t.bgSwitch}
        </button>}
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
          <CodexScreen home onClose={() => setShowGallery(false)} />
        </Suspense>
      )}

      {showVersionHistory && (
        <Suspense fallback={null}>
          <VersionHistoryPanel lang={lang} onClose={() => setShowVersionHistory(false)} accentDim={theme.accentDim} />
        </Suspense>
      )}
      {leaving && <StartInkBloom to={leaving.to} x={leaving.x} y={leaving.y} />}
    </div>
  );
}
