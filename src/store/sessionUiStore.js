import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { loadConfig, saveConfig } from "../infra/apiConfig.js";
import { readMobileColumn, writeMobileColumn } from "../utils/mobileColumn.js";
import { isMobileViewport } from "../utils/viewport.js";

// 人物栏分组默认：在场展开、在附近/不在此地默认折叠（小狐狸钦定「每次默认折」）
export const PEOPLE_PANEL_DEFAULTS = { present: true, following: true, nearby: false, absent: false };

const useSessionUiStore = (selector) => useStore(sessionUiStore, selector);

// node 环境（vitest/CLI 单测）没有 localStorage/document，全部包 try。
const lsGet = (key) => { try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; } };
const lsSet = (key, value) => { try { globalThis.localStorage?.setItem(key, value); } catch { /* ignore */ } };
const loadApiCfg = () => { try { return loadConfig(); } catch { return {}; } };
const setDomDataset = (key, value) => { if (typeof document !== "undefined") document.documentElement.dataset[key] = value; };

// UI 会话状态（交互/输入态）：原 useGameUi 顶层的 useState 迁到这里，
// 面板用 useSessionUi(selector) 按需订阅，非 React 侧可读 sessionUiStore.getState()。
export const sessionUiStore = createStore(() => ({
  input: "",
  loading: false,
  waitSecs: 0,
  pendingTalks: 0,
  queueCount: 0,
  interactMode: "action",
  talkTarget: null,
  activeTarget: null,
  activeGroundItem: null,
  pigeonTarget: null,
  // W-INPUT 一次性胶囊：{kind:"whisper"|"target"|"pigeon", name}——单条发送完成即焚，
  // 替代旧模式按钮/选人芯片的跨回合粘连态。
  inputCapsule: null,
  cmdHistory: [],
  histIdx: -1,
  // 模态/战斗/建筑态（PR-2B）
  forcedDuelNpc: null,
  // 书信赴约见面待办：[{ rdvId, npcName, forcedEvent }]，由持有 act 的钩子空闲时发主回合「本步已定情节」
  pendingRdvMeets: [],
  duelingNpc: null,
  combatScreenCount: 0,
  // 主栏后台忙碌提示（如元朵朵金鸟开蛋期间「开蛋中」）：字符串即显示，null 不显示（纯界面态）
  mainBusyLabel: null,
  // 副本三栏外壳接管（地宫插件进内层时写入 { id, name }，离开置 null）：主干左右栏据此换成副本栏，
  // 插件禁用时永远是 null，三栏原样透传
  dungeonShell: null,
  duelPending: null,
  pendingQuestBranch: null,
  activePersuasion: null,
  activeBuilding: null,
  gambleNegotiation: {},
  // 赌石谈价语境：玩家与买家谈价这一轮的事实底（baseOffer/cash/carry/stoneId/bidderName），
  // 谈完即清空——跨层传递走本 store，不再用 React ref。
  gambleSession: null,
  buildingPanelMinimized: false,
  justMeditated: false,
  tradingShop: null,
  // 偏好设置/面板态（PR-2C）——apiCfg/uiScale/font/isDayMode/mobileColumn 带持久化
  apiCfg: loadApiCfg(),
  uiScale: (() => { const s = lsGet("wuxia_mud_ui_scale"); return s ? parseFloat(s) : 1; })(),
  // 夜色精修：正文默认宋体；像素字体保留为设置里的可选项（玩家主动选过才用）。
  font: lsGet("wuxia_mud_ui_font_v2") === "pixel" ? "pixel" : "song",
  isDayMode: lsGet("wuxia_mud_day_mode") === "1",
  // v0.24.18 全局立绘档位：normal=常服 / lite=轻量版（npc 立绘优先取 <名字>·lite.webp）。
  // 字符串可扩展（v0.24.20 拟增第三档）；旧版布尔存根 "1"/"0" 兼容读入。
  artTier: (() => {
    const raw = lsGet("wuxia_mud_lite_art");
    if (raw === "lite" || raw === "normal" || raw === "v3") return raw;
    return raw === "1" ? "lite" : "normal";
  })(),
  nsfwOn: true,
  gm: false,
  isMobile: isMobileViewport(),
  mobileColumn: readMobileColumn(),
  mobileTopMenu: false,
  settingsInitialTab: null,
  activeNpcMenu: null,
  activeItemMenu: null,
  // 正在给哪位队友挑留守处（{ key 队伍槽位, label 名字 }）或 null：队伍面板只记下这一笔，菜单由全局浮层统一弹出，
  // 侧栏自成层叠上下文，弹层若留在侧栏里，手机上会被顶栏、底栏压住
  stationPickerFor: null,
  characterPageTarget: null,
  // COOK-7/8 灶事簿：开在哪一页（cellar / pouch / errand）或 null（纯界面态）
  kitchenAffairsTab: null,
  // 地宫共屏：活跃探索中由地宫屏注册的主输入栏文本路由（(text) => { handled } | { forcedEvent } | null），离宫即清空
  dungeonTextRouter: null,
  // 起灶统一 QZ-2.4：人在灶前时由主厨面板登记的主输入栏文本路由（(text) => { handled } | null）；只开面板备料，不跑回合
  stoveTextRouter: null,
  // PAOMA-2 马厩面板开合（纯界面态）
  stableOpen: false,
  // ARC-5 局势枢纽详情：打开哪一处枢纽（hubId）或 null（纯界面态）
  worldHubOpenId: null,
  // 切片 3 盛事仪程界面：开哪一场、以哪个入口视角看（纯界面态；主干入口与地宫插件界面共读）
  ceremonyOpenId: null,
  // 「女眷一次卡」：发出前停住问一声的那一句（{npc, affection, threshold, text, opts}），与「亮卡待用」开关
  ticketPrompt: null,
  ticketArmed: false,
  ceremonyEntrance: "participant",
  // K7 专属浪漫 CG：{ cgId, npcId } 或 null（纯界面态，回看不写存档）
  cgOpen: null,
  // C5 跑马会期与厨艺大赛的会场：{ kind: "paoma" | "cookoff", id } 或 null（纯界面态）
  venueOpen: null,
  // 切片 2 组织者后台：{ mode: "feast" | "paoma", id } 或 null（纯界面态）
  organizerOpen: null,
  portraitTarget: null,
  // 面板本地态（PR-2D）：无 ref 耦合的纯 UI 折叠/视图开关
  collapsedGroups: new Set(),
  // 江湖栏视图：story=正文（读故事），journal=卷宗（一行一事地查账、查错、看机器明细）
  centerView: "story", // story 正文 / digao 底稿 / journal 卷宗 / memory 记忆 / letters 书信
  letterContact: null, // 书信视图里点开的联系人；null 时停在通讯录
  letterGiftDraft: null, // 从人物页「送礼」转来的附礼草稿（背包条目）
  // 中栏对白头像落点：gutter=书页落像（默认），inline=行内小像，off=纯文
  dialoguePortraitMode: (() => {
    const v = lsGet("qucuo_dialogue_portrait_mode");
    return v === "inline" || v === "off" ? v : "gutter";
  })(),
  // 批语栏档位（夜色精修 §四）：off=合不显示 / brief=略七类 / detail=详全类
  annoteMode: (() => {
    const v = lsGet("qucuo_annote_mode");
    // 默认收起：批语栏要占正文右侧一栏，需要时再在设置里打开
    return v === "brief" || v === "detail" || v === "journal" ? v : "off";
  })(),
  // 任务介绍条收起时记下当时那几条的签名；null=展开。之后冒出新提示仍保持收起，只在收起条上标「新」
  questHintsCollapsed: lsGet("qucuo_quest_hints_collapsed"),
  // 手机底栏「打坐·回滚·重来」托盘是否展开；默认收起，开合记在本地
  turnToolsOpen: lsGet("qucuo_turn_tools_open") === "1",
  mapBig: false,
  mapView: "outer",
  // 不在此地默认收起：曾遇人物会越攒越多，把在场的人挤出视野
  peoplePanel: { ...PEOPLE_PANEL_DEFAULTS },
}));

// 持久化与 DOM 副作用收编进 store（原 MudRPG/useGameUi 的 useEffect）：字段真变才写回；
// dataset.font/theme 原 effect 挂载即跑一次，建仓后立即补一次初始同步。
setDomDataset("font", sessionUiStore.getState().font);
setDomDataset("theme", sessionUiStore.getState().isDayMode ? "day" : "night");
sessionUiStore.subscribe((state, prev) => {
  if (state.apiCfg !== prev.apiCfg) { try { saveConfig(state.apiCfg); } catch { /* ignore */ } }
  if (state.uiScale !== prev.uiScale) lsSet("wuxia_mud_ui_scale", String(state.uiScale));
  if (state.font !== prev.font) { lsSet("wuxia_mud_ui_font_v2", state.font); setDomDataset("font", state.font); }
  if (state.isDayMode !== prev.isDayMode) {
    lsSet("wuxia_mud_day_mode", state.isDayMode ? "1" : "0");
    setDomDataset("theme", state.isDayMode ? "day" : "night");
  }
  if (state.artTier !== prev.artTier) lsSet("wuxia_mud_lite_art", state.artTier);
  if (state.questHintsCollapsed !== prev.questHintsCollapsed) {
    if (state.questHintsCollapsed == null) { try { globalThis.localStorage?.removeItem("qucuo_quest_hints_collapsed"); } catch { /* ignore */ } }
    else lsSet("qucuo_quest_hints_collapsed", state.questHintsCollapsed);
  }
  if (state.turnToolsOpen !== prev.turnToolsOpen) lsSet("qucuo_turn_tools_open", state.turnToolsOpen ? "1" : "0");
  if (state.mobileColumn !== prev.mobileColumn) writeMobileColumn(undefined, state.mobileColumn);
  if (state.dialoguePortraitMode !== prev.dialoguePortraitMode) lsSet("qucuo_dialogue_portrait_mode", state.dialoguePortraitMode);
  if (state.annoteMode !== prev.annoteMode) lsSet("qucuo_annote_mode", state.annoteMode);
});

export const useSessionUi = useSessionUiStore;
// 立绘「轻量版」开关订阅钩子：立绘消费组件挂一行即随开关即时重绘（v0.24.18）
export const useArtTier = () => useSessionUiStore((s) => s.artTier);
// 灶事簿挂在中栏：手机端打开时切回中栏，否则整层被藏（同盛事界面口径）。
export const openKitchenAffairs = (tab = "cellar") => sessionUiStore.setState((state) => ({
  kitchenAffairsTab: tab, ...(state.isMobile ? { mobileColumn: "center" } : {}),
}));
export const closeKitchenAffairs = () => sessionUiStore.setState({ kitchenAffairsTab: null });
export const setDungeonTextRouter = (fn) => sessionUiStore.setState({ dungeonTextRouter: typeof fn === "function" ? fn : null });
export const setStoveTextRouter = (fn) => sessionUiStore.setState({ stoveTextRouter: typeof fn === "function" ? fn : null });
// 马厩面板挂在中栏：手机端打开时切回中栏，否则整层被藏（同灶事簿口径）。
export const openStable = () => sessionUiStore.setState((state) => ({ stableOpen: true, ...(state.isMobile ? { mobileColumn: "center" } : {}) }));
export const closeStable = () => sessionUiStore.setState({ stableOpen: false });
// ARC-5 局势枢纽详情：从大地图徽章或总览条打开。详情挂在中栏，手机端打开时切回中栏（同马厩口径），
// 否则整层被藏；大地图是全局浮层，切栏不影响它。关掉只撤这一层。
export const openWorldHub = (hubId) => sessionUiStore.setState((state) => ({ worldHubOpenId: hubId || null, ...(hubId && state.isMobile ? { mobileColumn: "center" } : {}) }));
export const closeWorldHub = () => sessionUiStore.setState({ worldHubOpenId: null });
// 手机端三栏只显示一栏：盛事界面挂在中栏，打开时须切回中栏，否则整层被藏（Review 修）。
export const openCeremony = (id, entrance = "participant") => sessionUiStore.setState((state) => ({
  ceremonyOpenId: id, ceremonyEntrance: entrance, ...(state.isMobile ? { mobileColumn: "center" } : {}),
}));
// 从「此地可入」或行程走到会场门前：先停在门口（入口为 null），由玩家选以什么身份进门，不默认塞进宾客席。
export const openCeremonyDoor = (id) => openCeremony(id, null);
export const setCeremonyEntrance = (entrance) => sessionUiStore.setState({ ceremonyEntrance: entrance });
export const closeCeremony = () => sessionUiStore.setState({ ceremonyOpenId: null });
export const openCg = (cgId, npcId) => sessionUiStore.setState((state) => ({ cgOpen: { cgId, npcId }, ...(state.isMobile ? { mobileColumn: "center" } : {}) }));
export const closeCg = () => sessionUiStore.setState({ cgOpen: null });
export const openVenue = (kind, id = null) => sessionUiStore.setState((state) => ({ venueOpen: { kind, id }, ...(state.isMobile ? { mobileColumn: "center" } : {}) }));
export const closeVenue = () => sessionUiStore.setState({ venueOpen: null });
export const openOrganizer = (mode, id = null) => sessionUiStore.setState((state) => ({
  organizerOpen: { mode, id }, ...(state.isMobile ? { mobileColumn: "center" } : {}),
}));
export const closeOrganizer = () => sessionUiStore.setState({ organizerOpen: null });

// 模块建仓早于主菜单：开局时回读一遍 localStorage，对齐主菜单上可能改过的 API 配置。
export const refreshApiCfg = () => sessionUiStore.setState({ apiCfg: loadApiCfg() });

// 与 React setState 同形：setX(v) 或 setX(prev => next)
const fieldSetter = (key) => (value) => sessionUiStore.setState((state) => (
  { [key]: typeof value === "function" ? value(state[key]) : value }
));

export const setInput = fieldSetter("input");
export const setLoading = fieldSetter("loading");
export const setWaitSecs = fieldSetter("waitSecs");
export const setPendingTalks = fieldSetter("pendingTalks");
export const setQueueCount = fieldSetter("queueCount");
export const setInteractMode = fieldSetter("interactMode");
export const setTalkTarget = fieldSetter("talkTarget");
export const setActiveTarget = fieldSetter("activeTarget");
export const setActiveGroundItem = fieldSetter("activeGroundItem");
export const setPigeonTarget = fieldSetter("pigeonTarget");
export const setInputCapsule = fieldSetter("inputCapsule");
export const setCmdHistory = fieldSetter("cmdHistory");
export const setHistIdx = fieldSetter("histIdx");
export const setForcedDuelNpc = fieldSetter("forcedDuelNpc");
export const setPendingRdvMeets = fieldSetter("pendingRdvMeets");
export const setDuelingNpc = fieldSetter("duelingNpc");
export const enterCombatUi = () => {
  sessionUiStore.setState((s) => ({ combatScreenCount: (s.combatScreenCount || 0) + 1 }));
  return () => sessionUiStore.setState((s) => ({ combatScreenCount: Math.max(0, (s.combatScreenCount || 0) - 1) }));
};
export const setDuelPending = fieldSetter("duelPending");
export const setPendingQuestBranch = fieldSetter("pendingQuestBranch");
export const setActivePersuasion = fieldSetter("activePersuasion");
export const setActiveBuilding = fieldSetter("activeBuilding");
export const setGambleNegotiation = fieldSetter("gambleNegotiation");
export const setGambleSession = fieldSetter("gambleSession");
export const setBuildingPanelMinimized = fieldSetter("buildingPanelMinimized");
export const setJustMeditated = fieldSetter("justMeditated");
export const setTradingShop = fieldSetter("tradingShop");
export const setApiCfg = fieldSetter("apiCfg");
export const setUiScale = fieldSetter("uiScale");
export const setFont = fieldSetter("font");
export const setIsDayMode = fieldSetter("isDayMode");
export const setArtTier = fieldSetter("artTier");
// v0.24.20 三档循环：常服 normal → 清凉 lite → 更清凉 v3 → 回常服。
export const ART_TIER_ORDER = Object.freeze(["normal", "lite", "v3"]);
export const ART_TIER_LABELS = Object.freeze({ normal: "常服", lite: "清凉", v3: "更清凉" });
export const toggleArtTier = () => {
  const cur = sessionUiStore.getState().artTier;
  const idx = ART_TIER_ORDER.indexOf(cur);
  const next = ART_TIER_ORDER[(idx + 1) % ART_TIER_ORDER.length];
  sessionUiStore.setState({ artTier: next });
};
export const setNsfwOn = fieldSetter("nsfwOn");
export const setTicketPrompt = fieldSetter("ticketPrompt");
export const setQuestHintsCollapsed = fieldSetter("questHintsCollapsed");
export const setTurnToolsOpen = fieldSetter("turnToolsOpen");
export const setTicketArmed = fieldSetter("ticketArmed");
export const setGm = fieldSetter("gm");
export const setIsMobile = fieldSetter("isMobile");
export const setMobileColumn = fieldSetter("mobileColumn");
export const setAnnoteMode = fieldSetter("annoteMode");
export const setMobileTopMenu = fieldSetter("mobileTopMenu");
export const setSettingsInitialTab = fieldSetter("settingsInitialTab");
export const setActiveNpcMenu = fieldSetter("activeNpcMenu");
export const setActiveItemMenu = fieldSetter("activeItemMenu");
export const setStationPickerFor = fieldSetter("stationPickerFor");
export const setCharacterPageTarget = fieldSetter("characterPageTarget");
export const setPortraitTarget = fieldSetter("portraitTarget");
export const setCollapsedGroups = fieldSetter("collapsedGroups");
export const setCenterView = fieldSetter("centerView");
export const setLetterContact = fieldSetter("letterContact");
// 打开中栏「书信」：可直接点开某位联系人（name），附礼草稿（gift）随之带进写信栏。
// 手机上中栏可能被切走，顺手切回中栏——书信就长在中栏里，不再是浮在上面的弹层。
export const openLetters = (name = null, { gift = null } = {}) => sessionUiStore.setState((state) => ({
  ...state,
  centerView: "letters",
  letterContact: name ?? state.letterContact ?? null,
  letterGiftDraft: gift,
  mobileColumn: "center",
}));
export const setDialoguePortraitMode = fieldSetter("dialoguePortraitMode");
export const setMapBig = fieldSetter("mapBig");
export const setMapView = fieldSetter("mapView");
export const setPeoplePanel = fieldSetter("peoplePanel");
