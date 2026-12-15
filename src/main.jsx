import { loadDefaultContent } from "./domain/rules/content/loadDefaultContent.js";
import "./ui/fonts-lxgw.css";
import "./ui/tokens.css";
import "./ui/primitives/primitives.css";
import "./ui/mobile.css";
import "./ui/panels/panels.css";
import "./ui/screens/screens.css";
import "./ui/components/components.css";
import "./ui/motion.css";
import React, { lazy, Suspense, useEffect, useState, useRef, useTransition } from "react";
import { createRoot } from "react-dom/client";
import { prefersReducedMotion } from "./utils/viewport.js";
import StartScreen from "./ui/screens/StartScreen.jsx";
import { randomizeStartBgModeOnLaunch } from "./ui/screens/startBgMode.js";

// 每次打开游戏：首页画面在余味夜窗与雨中朵朵之间随机二选一（写进存档，首页、创角、设置页都读同一张）。
// 游戏内「返回主菜单」也是整页刷新：此时只偷看一次性返回标记、不消费（仍由 consumeForceStartScreenFlag 在挂载时清除），
// 有标记就不抽签，保留玩家此前选定的画面
randomizeStartBgModeOnLaunch(Math.random, { returning: peekForceStartScreenFlag() });
import { BOOT_VEIL_MS, centerReach, loadSettingsPanel, START_LEAVE_MS, transitionDelay, waitMs } from "./ui/screens/settingsTransition.js";
import ErrorBoundary from "./ui/components/ErrorBoundary.jsx";
import { loadAutoSave, init as initSaves } from "./infra/saves.js";
import { loadConfig } from "./infra/apiConfig.js";
import { bootstrapArgonConfig } from "./infra/argonBootstrap.js";
import { installErrorBuffer } from "./infra/errorBuffer.js";
import { recordError } from "./infra/errorBuffer.js";
import * as importedRegistry from "./domain/rules/cards/importedRegistry.js";

loadDefaultContent();

import { installPreloadErrorFallback, bestEffortAutoSave } from "./app/preloadErrorFallback.js";
if (typeof window !== "undefined") installPreloadErrorFallback({ saveSnapshot: bestEffortAutoSave });

// 游戏主体单独成块：开始界面先出，空闲时预取，点「开始」时通常已下载好。
const loadMudRPG = () => import("./MudRPG.jsx");
// 新开局第一屏（接通说书人 / 创角）的分块：点「开始游戏」墨晕铺满时一并备好，夜色散开时下一屏已在
const loadNewGameScreens = () => Promise.all([
  import("./ui/screens/ApiSetupStep.jsx"),
  import("./ui/screens/CharacterCreate.jsx"),
]);
const MudRPG = lazy(loadMudRPG);
const QuickBattleScreen = lazy(() => import("./ui/screens/quickBattle/QuickBattleScreen.jsx"));
const TavernSimScreen = lazy(() => import("./ui/screens/tavernSim/TavernSimScreen.jsx"));
const CardImportScreen = lazy(() => import("./ui/screens/CardImportScreen.jsx"));

// 与 sessionUiStore 同口径：全站默认宋体，只有新键下显式选过像素才切到像素字体（老 pixel 缓存自然失效）。
try {
  document.documentElement.dataset.font =
    localStorage.getItem("wuxia_mud_ui_font_v2") === "pixel" ? "pixel" : "song";
} catch {
  document.documentElement.dataset.font = "song";
}

// delayed：只在加载真的慢时才露出来（CSS 延迟淡入），快的时候一帧都不闪。
function InkSpinner({ delayed = false }) {
  return (
    <div className={`ink-spinner-screen${delayed ? " ink-spinner-screen--delayed" : ""}`} role="status" aria-live="polite">
      <span className="ink-spinner" aria-hidden="true" />
      <span>载入中</span>
    </div>
  );
}

// 应用外壳：先展示开始界面，"开始"或"加载存档"之后才挂载真正的游戏主体 MudRPG。
// MudRPG 内部已有自己的设置面板逻辑，这里的"设置"入口复用同一套面板，
// 用 initialOpenSettings 告诉 MudRPG 挂载后直接弹出设置，而不是从头显示游戏画面。
//
// pendingLoadSlotId 的三种取值：
//   "new"        → 点击"开始"，强制新开局，忽略任何已有存档
//   "auto"       → 点击"加载存档"里的"自动存档"项
//   slot_xxxxxxx → 点击"加载存档"里某个具体的手动存档槽位
//
// 关键修复：之前每次刷新页面都会重新显示 StartScreen，玩家必须手动点
// "加载存档→自动存档"才能续上进度，点了排在最前面、最显眼的"开始"反而
// 会静默丢弃自动存档去新开局——这跟"存档失效了"的体验是一样的，必须改。
// 现在改为：应用启动时先检测一次自动存档是否存在，存在就直接跳过
// StartScreen，以 "auto" 模式挂载 MudRPG，刷新页面等于无缝续上进度；
// 完全没有自动存档（真正第一次玩）时，才展示 StartScreen 走原有流程。
function hasExistingAutoSave() {
  try {
    return !!loadAutoSave();
  } catch {
    return false;
  }
}

// 只读不清：启动抽签前判断这次刷新是不是「返回主菜单」
function peekForceStartScreenFlag() {
  try {
    return sessionStorage.getItem("wuxia_mud_force_start_screen") === "1";
  } catch {
    return false;
  }
}

// 玩家在游戏内点了"返回主菜单"时会设置这个一次性标记再刷新页面；
// 读到后立刻清除，保证只在这一次刷新里生效，不会把后续所有刷新都焊死在开始菜单。
function consumeForceStartScreenFlag() {
  try {
    const flagged = sessionStorage.getItem("wuxia_mud_force_start_screen") === "1";
    if (flagged) sessionStorage.removeItem("wuxia_mud_force_start_screen");
    return flagged;
  } catch {
    return false;
  }
}

function dismissStartupSplash() {
  const splash = document.getElementById("startup-splash");
  if (!splash) return () => {};
  let removed = false;
  let timer = 0;
  const finish = () => {
    if (removed) return;
    removed = true;
    splash.removeEventListener("transitionend", onTransitionEnd);
    if (timer) window.clearTimeout(timer);
    if (splash.parentNode) splash.remove();
  };
  const onTransitionEnd = (e) => {
    if (e.target === splash && e.propertyName === "opacity") finish();
  };
  const reducedMotion = prefersReducedMotion(); // 断点与设备判断只走 utils/viewport.js（U5）
  const raf = window.requestAnimationFrame(() => {
    splash.addEventListener("transitionend", onTransitionEnd);
    splash.classList.add("is-hidden");
    timer = window.setTimeout(finish, reducedMotion ? 20 : 340);
  });
  return () => {
    window.cancelAnimationFrame(raf);
    splash.removeEventListener("transitionend", onTransitionEnd);
    if (timer) window.clearTimeout(timer);
  };
}

function App() {
  useEffect(() => dismissStartupSplash(), []);

  useEffect(() => {
    const idle = window.requestIdleCallback || ((cb) => window.setTimeout(cb, 1200));
    const cancel = window.cancelIdleCallback || window.clearTimeout;
    const handle = idle(() => {
      loadMudRPG().catch(() => {});
      loadSettingsPanel().catch(() => {});
      loadNewGameScreens().catch(() => {});
    });
    return () => cancel(handle);
  }, []);

  // 行为变更（本轮）：不再"有自动存档就跳过开始界面、直接续上缓存"。每次打开/刷新
  // 都先停在 StartScreen，由玩家自己选"开始（新开局）"还是"加载存档→自动存档/某个槽位"。
  // 这样避免一进来就闷头加载上次的浏览器缓存、看不到明确的读档入口。自动存档依然存在，
  // 只是变成"在开始界面里主动选它"而不是"自动灌进来"。forcedToStartScreen 逻辑保留（无害）。
  const [forcedToStartScreen] = useState(consumeForceStartScreenFlag);
  const [booted, setBooted] = useState(false);            // 恒为 false：总是先显示开始界面
  const [pendingLoadSlotId, setPendingLoadSlotId] = useState("new");
  const [openSettingsOnBoot, setOpenSettingsOnBoot] = useState(false);
  // 首页 ⇄ 设置转场：startEnter 记首页是从哪儿回来的（决定首页的入场动画）；
  // 进设置用 transition 切换，已显示的首页（此时已合进夜色）保留到游戏分块就绪，不闪「载入中」。
  const [startEnter, setStartEnter] = useState(null);
  const [bootPending, startBoot] = useTransition();
  // 点了「开始游戏」「设置」、首页正在墨晕/分块还在路上：慢网下靠延迟露面的「载入中」给反馈
  const [leavingStart, setLeavingStart] = useState(false);
  // 开始游戏落地：一层夜色从中心散开露出下一屏，播完撤掉（兜底定时器防动画事件不来）
  const [bootVeil, setBootVeil] = useState(false);
  useEffect(() => {
    if (!bootVeil) return undefined;
    const timer = window.setTimeout(() => setBootVeil(false), BOOT_VEIL_MS + 400);
    return () => window.clearTimeout(timer);
  }, [bootVeil]);
  // 首页墨晕铺满 + 分块就绪后，用 transition 切过去：已被墨晕盖满的首页留到游戏挂好，不闪不露
  const bootAfterInk = (chunks, apply) => {
    setLeavingStart(true);
    Promise.all([waitMs(transitionDelay(START_LEAVE_MS)), ...chunks.map((p) => p.catch(() => {}))]).then(() => {
      startBoot(() => { setLeavingStart(false); apply(); });
    });
  };
  // 斗蛐蛐是脱离存档的独立沙盒：不经过 MudRPG，直接在开始界面之上挂一层。
  const [inQuickBattle, setInQuickBattle] = useState(false);
  // 酒馆经营同为独立沙盒（自带 localStorage 独立档，不碰主存档体系）。
  const [inTavernSim, setInTavernSim] = useState(false);
  // 角色入册挂在开始界面这一层，而不是 MudRPG 里。
  // 【为什么必须在这一层】导入的卡要当主角，只能在角色创建之前用；而 MudRPG 一挂载
  // 就走 showCharCreate 的 early return（设置面板和 GlobalOverlays 都在那之后），
  // 从开始界面点设置压根到不了浮层那一层。所以开局前的入册独立挂在 App 上。
  const [inCardImport, setInCardImport] = useState(false);
  // 入册的两种用途：常规入册(false，只导 NPC/世界观) vs 导入卡当自己(true，做主角开局)。
  const [cardImportPlayerMode, setCardImportPlayerMode] = useState(false);
  // 「导入卡当自己」界面里是否真的落了一张主角卡——决定关闭后是进新开局还是回菜单。
  const importedSelfRef = useRef(false);

  if (inQuickBattle) {
    return <QuickBattleScreen onExit={() => setInQuickBattle(false)} />;
  }

  if (inTavernSim) {
    return <TavernSimScreen onExit={() => setInTavernSim(false)} />;
  }

  if (inCardImport) {
    // 开局前没有 char，所以 playerName 只能给个通称；导入的 NPC 直接进全局注册表
    // （它独立于存档，开哪一局都在），导入的主角存成"待用卡"，由 CharacterCreate
    // 在创建角色时问玩家要不要用。
    return (
      <CardImportScreen
        apiCfg={loadConfig()}
        playerName="少侠"
        playerMode={cardImportPlayerMode}
        accent="var(--ink-accent)" /* 开始页固定暗夜 */
        onClose={() => {
          setInCardImport(false);
          // 「导入卡当自己」确实导入了主角卡 → 直接进新开局，CharacterCreate 会读到
          // 待用卡问玩家用不用；中途关掉没导则退回开始界面（不擅自开新局）。
          if (cardImportPlayerMode && importedSelfRef.current) {
            setPendingLoadSlotId("new");
            setOpenSettingsOnBoot(false);
            setBooted(true);
          }
          setCardImportPlayerMode(false);
          importedSelfRef.current = false;
        }}
        onImportNpcs={(npcs) => { importedRegistry.registerImported(npcs, {}); }}
        onImportPlayer={(player) => { importedRegistry.setPendingPlayerCard(player); importedSelfRef.current = true; }}
        onImportStarterCompanion={(name) => { importedRegistry.setPendingStarterCompanion(name); }}
        onImportWorld={(items) => { importedRegistry.registerImportedWorld(items, {}); }}
      />
    );
  }

  if (!booted) {
    return (
      <>
      <StartScreen
        enterFrom={startEnter}
        onStart={() => {
          bootAfterInk([loadMudRPG(), loadNewGameScreens()], () => {
            setPendingLoadSlotId("new");
            setOpenSettingsOnBoot(false);
            setBootVeil(!prefersReducedMotion());
            setBooted(true);
          });
        }}
        onLoadSlot={(slotId) => {
          // StartScreen 传 null 代表"自动存档"，其余情况传具体槽位 id
          setPendingLoadSlotId(slotId || "auto");
          setOpenSettingsOnBoot(false);
          setBooted(true);
        }}
        onOpenSettings={() => {
          // 打开设置不需要新开局也不需要读档，用当前已有的自动存档兼容行为即可，
          // 传 null 让 tryRestoreSave 走"尝试自动存档"的默认分支。
          bootAfterInk([loadMudRPG(), loadSettingsPanel()], () => {
            setPendingLoadSlotId(null);
            setOpenSettingsOnBoot(true);
            setBooted(true);
          });
        }}
        onStartImportSelf={() => {
          // 开始游戏 → 导入卡当自己：以 playerMode 打开入册，走导主角流程
          importedRegistry.init().then(() => {
            setCardImportPlayerMode(true);
            setInCardImport(true);
          });
        }}
        onOpenCardImport={() => {
          // 常规「角色入册」：只导 NPC / 世界观，playerMode 恒 false
          setCardImportPlayerMode(false);
          importedRegistry.init().then(() => setInCardImport(true));
        }}
        onQuickBattle={() => setInQuickBattle(true)}
        onTavernSim={() => setInTavernSim(true)}
        onExit={() => {
          // 浏览器环境无法真正"退出进程"，只能尝试关闭标签页；
          // 多数浏览器出于安全策略会拦截非用户直接触发的 window.close()，
          // 拦截时退化为提示，不强行伪造关闭效果。
          window.close();
          setTimeout(() => {
            if (!window.closed) {
              alert("浏览器已阻止自动关闭标签页，请手动关闭。");
            }
          }, 200);
        }}
      />
      {(leavingStart || bootPending) && <InkSpinner delayed />}
      </>
    );
  }

  return (
    <>
    <MudRPG initialLoadSlotId={pendingLoadSlotId} initialOpenSettings={openSettingsOnBoot}
    onReturnToStart={(reason) => {
      setStartEnter(reason === "settings" ? "settings" : null);
      setOpenSettingsOnBoot(false);
      setPendingLoadSlotId("new");
      setBooted(false);
    }} />
    {bootVeil && (
      <div className="boot-veil" data-theme="night" aria-hidden="true" style={{ "--ink-to": `${centerReach(0.46) + 150}px` }}
        onAnimationEnd={() => setBootVeil(false)} />
    )}
    </>
  );
}

// 启动先把存档从 IndexedDB 全量灌进内存缓存（saves.init），之后所有存档读取都是同步的
// （hasExistingAutoSave / tryRestoreSave 都同步读缓存）。init 失败也照常渲染，saves 内部会走
// localStorage 降级。init 通常几十毫秒内完成，期间短暂空白可接受。
function mount() {
  // 全局错误边界（本轮）：把整个 App 包起来，任何界面（开始界面、设置、主游戏、
  // 各弹窗）在 render/生命周期里崩溃，都不再整屏黑屏，而是弹出错误框 + 具体报错 +
  // 「返回」按钮——仿照战斗界面 DuelScreen 那个错误边界的做法，推广到全局。
  // 顶层「返回」的语义：回到开始界面。做法是打一个一次性标记再刷新页面——因为顶层
  // 崩溃后若只是就地清 error 重渲染，崩因（比如坏存档）多半还在，会立刻再崩死循环；
  // 刷新回干净的开始界面最稳，玩家可从那里换存档/新开局。
  // rescue：顶层崩溃时自动下载出错前存档，并给「回到出错前一步」「带着出错时进度」两条续玩路（见 ErrorBoundary）。
  const backToStart = () => {
    try { sessionStorage.setItem("wuxia_mud_force_start_screen", "1"); } catch { /* ignore */ }
    window.location.reload();
  };
  createRoot(document.getElementById("root"), {
    onCaughtError(error, errorInfo) {
      document.getElementById("startup-splash")?.remove();
      recordError(error, { source: "react.onCaughtError", componentStack: errorInfo?.componentStack || "" });
      console.error("[ErrorBoundary] 子组件崩溃:", error, errorInfo);
    },
    onUncaughtError(error, errorInfo) {
      document.getElementById("startup-splash")?.remove();
      recordError(error, { source: "react.onUncaughtError", componentStack: errorInfo?.componentStack || "" });
      console.error("[React] 未捕获错误:", error, errorInfo);
    },
    onRecoverableError(error, errorInfo) {
      recordError(error, { source: "react.onRecoverableError", componentStack: errorInfo?.componentStack || "" });
      console.error("[React] 可恢复错误:", error, errorInfo);
    },
  }).render(
    <React.StrictMode>
      <ErrorBoundary label="程序" rescue onReset={backToStart}>
        <Suspense fallback={<InkSpinner />}>
          <App />
        </Suspense>
      </ErrorBoundary>
    </React.StrictMode>
  );
}
installErrorBuffer();
// 存档灌完之后、真正 mount 之前先跑托管部署引导：托管站（argonmeow.online/qucuo/）
// 在产物根目录放的 argon-config.json 存在且玩家还没存过 api 配置时写入，打开就能玩；
// 文件不在/读错一律静默，不阻塞启动。
const mountAfterBootstrap = () => bootstrapArgonConfig().then(mount, mount);
initSaves().then(mountAfterBootstrap, mountAfterBootstrap);
