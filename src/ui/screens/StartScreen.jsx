// 开始界面：游戏启动后第一个看到的界面。
// 夜色精修：左侧一条栏色侧板（与主界面的天地栏、侠客栏同一种板子）托住标题、菜单与页脚，
// 右侧露出压暗的背景卷轴。菜单是一列文字行，朱红竖线只标「开始游戏」这一个主行动；
// 分组之间用一像素细线隔开，不用描边方框、投影和 emoji。样式在 screens.css。

import React, { lazy, Suspense, useState, useEffect } from "react";
import { NIGHT_VARS } from "../../utils/theme.js";
import { listSlots, loadAutoSave } from "../../infra/saves.js";
import { registerVisit } from "../../infra/visitorCount.js";
import { CURRENT_VERSION } from "../../utils/version.js";
import LiveClockText from "../components/LiveClockText.jsx";
import { styles } from "./startScreenStyles.js";

const BugReportModal = lazy(() => import("./BugReportModal.jsx"));
const VersionHistoryPanel = lazy(() => import("./VersionHistoryPanel.jsx"));

const theme = NIGHT_VARS; // 固定暗夜，见 theme.js 的 NIGHT_VARS
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";

function TitleBlock() {
  return (
    <header className="start-screen-title" style={styles.titleBlock}>
      <img src={`${BASE}title_tianducuo_v3.webp`} alt="天都曲措" className="start-screen-title-image" />
      <div className="entry-note start-screen-subtitle" style={styles.subtitle()}>—— 三条河流中的江湖 ——</div>
    </header>
  );
}

function SubPanel({ title, onBack, children }) {
  return (
    <div className="start-screen-load-panel" style={styles.loadPanel}>
      <div className="entry-label start-screen-panel-title">{title}</div>
      <div className="start-screen-load-panel-list">{children}</div>
      <button type="button" className="entry-btn start-screen-back-button" data-variant="text" onClick={onBack}>
        返回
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
  const [slots, setSlots] = useState([]);
  const [panel, setPanel] = useState(null); // null 主菜单 / "start" 开局二选一 / "load" 选存档
  // 访客计数（图个乐呵）：借 Supabase 当账本（见 visitorCount.js）。服务挂了、超时或被墙时
  // 数字保持 null，页脚那一段静默不显示，绝不拖累游戏本身。
  const [visitStats, setVisitStats] = useState({ visitors: null, hits: null });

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
    { key: "start", label: "开始游戏", sub: "踏入曲措乡", action: () => setPanel("start"), always: true, primary: true },
    {
      key: "load",
      label: "加载游戏",
      sub: hasAnySave ? `${slotCount + (hasAutoSave ? 1 : 0)} 份存档` : "暂无存档",
      action: () => setPanel("load"),
      always: hasAnySave,
    },
    // 斗蛐蛐、酒馆经营（醉三江）和角色入册暂时从首页关掉：hidden 只是不渲染，功能代码都在，删掉 hidden 即恢复。
    { key: "quickbattle", label: "斗蛐蛐", sub: "快速切磋，自选阵容", action: onQuickBattle, always: true, hidden: true },
    { key: "tavernsim", label: "酒馆经营", sub: "开间醉三江，看店自转，日进斗金", action: onTavernSim, always: true, hidden: true },
    // 入册放在开局之前：导入的卡要当主角，只能在角色还没创建的时候用。
    { key: "cards", label: "角色入册", sub: "导入外部角色卡成江湖人物", action: onOpenCardImport, always: true, hidden: true },
    { key: "settings", label: "设置", sub: "接口、显示与存档管理", action: onOpenSettings, always: true },
    { key: "exit", label: "退出", sub: "合上此卷", action: onExit, always: true },
  ];

  const hasVisitLine = visitStats.hits != null || visitStats.todayActive != null;

  let body;
  if (panel === "start") {
    body = (
      <SubPanel title="新的旅程" onBack={() => setPanel(null)}>
        <PanelItem label="新建角色" meta="从头创建你的少侠" onClick={() => { setPanel(null); onStart(); }} />
        <PanelItem
          label="导入角色卡当自己"
          meta="依次看教程、选主角、设主角（AI 扫描技能装备）、逐个调配 NPC、选同伴"
          onClick={() => { setPanel(null); onStartImportSelf?.(); }}
        />
      </SubPanel>
    );
  } else if (panel === "load") {
    body = (
      <SubPanel title="选择存档" onBack={() => setPanel(null)}>
        {hasAutoSave && (
          // null 约定为「读取自动存档」，main.jsx 里转成 "auto"
          <PanelItem label="自动存档" meta="最近一次行动后" onClick={() => onLoadSlot(null)} />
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
      <nav className="start-screen-menu" aria-label="主菜单">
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
    <div className="start-screen-root" data-theme="night" style={styles.container}>
      <div className="entry-backdrop" style={styles.backdrop} />

      <div className={`start-screen-content${panel ? " start-screen-panel-content" : ""}`} style={styles.content}>
        <TitleBlock />
        {body}

        <div className="start-screen-bottom-bar" style={styles.bottomBar}>
          <div className="start-screen-footer">
            <span>天都·曲措　文字江湖引擎</span>
            <span className="start-screen-footer-separator" aria-hidden="true" />
            <a className="start-screen-link" href="https://github.com/feihu-lgtm/qucuo" target="_blank" rel="noopener noreferrer">
              开源代码
            </a>
            <span className="start-screen-footer-separator" aria-hidden="true" />
            <button type="button" className="start-screen-link" onClick={() => setShowBugReport(true)}>
              意见信箱与报错
            </button>
            {hasVisitLine && (
              <>
                <span className="start-screen-footer-separator" aria-hidden="true" />
                <span>
                  {visitStats.hits != null && `共有 ${visitStats.hits.toLocaleString()} 人次踏足曲措乡`}
                  {visitStats.hits != null && visitStats.todayActive != null && "，"}
                  {visitStats.todayActive != null && `今日 ${visitStats.todayActive.toLocaleString()} 位侠客登录`}
                </span>
              </>
            )}
          </div>

          <div className="start-screen-corner-status">
            <span>现实时间 <LiveClockText withDate /></span>
            <button
              type="button"
              className="start-screen-link"
              onClick={() => setShowVersionHistory(true)}
              title={`当前版本「${CURRENT_VERSION.codename}」，点击查看版本历史`}
            >
              版本 {CURRENT_VERSION.version}　{CURRENT_VERSION.time}
            </button>
          </div>
        </div>
      </div>

      {showBugReport && (
        <Suspense fallback={null}>
          <BugReportModal
            turns={[]}
            pipelineData={null}
            getGameState={() => null}
            onClose={() => setShowBugReport(false)}
          />
        </Suspense>
      )}

      {showVersionHistory && (
        <Suspense fallback={null}>
          <VersionHistoryPanel onClose={() => setShowVersionHistory(false)} accentDim={theme.accentDim} />
        </Suspense>
      )}
    </div>
  );
}
