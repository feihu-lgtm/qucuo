// 开始界面（发布页封面）中英两套文案。
// ============================================================================
// 覆盖范围只到「入口外壳」：开始界面、版本历史弹窗的外框、意见信箱弹窗、index.html 载入画面。
// 进游戏之后的叙事、人物、菜单、地图仍然只有中文——英文模式下首页会明说这一点（scopeNote），
// 不要让海外玩家以为整个游戏已经英文化。新增首页文案时请两边一起补，entryCopy.test.js 会校验键一致。
// ============================================================================

export const ENTRY_LANG_KEY = "qucuo.entryLang";
export const ENTRY_LANGS = ["zh", "en"];

export const ENTRY_COPY = {
  zh: {
    titleAlt: "天都曲措",
    subtitle: "—— 三条河流中的江湖 ——",
    intro: null,
    scopeNote: null,
    menuAria: "主菜单",
    start: "开始游戏",
    startSub: "踏入曲措乡",
    load: "加载游戏",
    saves: (n) => `${n} 份存档`,
    noSaves: "暂无存档",
    quickBattle: "斗蛐蛐",
    quickBattleSub: "快速切磋，自选阵容",
    tavernSim: "酒馆经营",
    tavernSimSub: "开间醉三江，看店自转，日进斗金",
    cards: "角色入册",
    cardsSub: "导入外部角色卡成江湖人物",
    settings: "设置",
    settingsSub: "接口、显示与存档管理",
    exit: "退出",
    exitSub: "合上此卷",
    newJourney: "新的旅程",
    newChar: "新建角色",
    newCharSub: "从头创建你的少侠",
    importSelf: "导入角色卡当自己",
    importSelfSub: "依次看教程、选主角、设主角（AI 扫描技能装备）、逐个调配 NPC、选同伴",
    chooseSave: "选择存档",
    autoSave: "自动存档",
    autoSaveSub: "最近一次行动后",
    back: "返回",
    engine: "天都·曲措　文字江湖引擎",
    source: "开源代码",
    feedback: "意见信箱与报错",
    visits: (n) => `共有 ${n} 人次踏足曲措乡`,
    visitJoin: "，",
    today: (n) => `今日 ${n} 位侠客登录`,
    realTime: "现实时间",
    version: "版本",
    versionTitle: (codename) => `当前版本「${codename}」，点击查看版本历史`,
    langSwitchAria: "切换首页语言",
    langSwitchTitle: "首页语言：中文 / English",
  },
  en: {
    titleAlt: "Tiandu · Qucuo",
    subtitle: "—— A Jianghu Among Three Rivers ——",
    intro: "A Chinese wuxia text RPG played in the browser, with an AI as storyteller. Bring your own OpenAI-compatible API key, or Vertex AI credentials, in Settings.",
    scopeNote: "English covers this start screen, the version-history frame and the feedback form only. The story, characters, menus and maps inside the game are in Chinese.",
    menuAria: "Main menu",
    start: "Begin",
    startSub: "Step into Qucuo Township",
    load: "Continue",
    saves: (n) => `${n} ${n === 1 ? "save" : "saves"}`,
    noSaves: "No saves yet",
    quickBattle: "Cricket Duels",
    quickBattleSub: "Quick sparring with a lineup of your choosing",
    tavernSim: "Tavern Keeper",
    tavernSimSub: "Open the Drunk-on-Three-Rivers inn and watch the silver roll in",
    cards: "Enlist Characters",
    cardsSub: "Import outside character cards as figures of the jianghu",
    settings: "Settings",
    settingsSub: "API, display and save management",
    exit: "Exit",
    exitSub: "Close the scroll",
    newJourney: "A New Journey",
    newChar: "New Character",
    newCharSub: "Create your young hero from scratch",
    importSelf: "Play as an Imported Card",
    importSelfSub: "Tutorial, choose a protagonist, set them up (AI reads their skills and gear), tune each NPC, pick companions",
    chooseSave: "Choose a Save",
    autoSave: "Autosave",
    autoSaveSub: "After your most recent action",
    back: "Back",
    engine: "Tiandu · Qucuo — a text-based jianghu engine",
    source: "Source code",
    feedback: "Feedback & bug reports",
    visits: (n) => `${n} visits to Qucuo Township`,
    visitJoin: " · ",
    today: (n) => `${n} wanderers here today`,
    realTime: "Local time",
    version: "Version",
    versionTitle: (codename) => `Current build "${codename}". Click for version history`,
    langSwitchAria: "Switch start-screen language",
    langSwitchTitle: "Start-screen language: 中文 / English",
  },
};

export const VERSION_PANEL_COPY = {
  zh: { title: "版本历史", current: "当前版本", close: "关闭版本历史", closeText: "× 关闭", note: null },
  en: {
    title: "Version History",
    current: "current",
    close: "Close version history",
    closeText: "× Close",
    note: "The changelog itself is written in Chinese. In each entry the first line summarises the release.",
  },
};

export const BUG_REPORT_COPY = {
  zh: {
    title: "🐞 上报 Bug · 意见信箱",
    aria: "上报 Bug · 意见信箱",
    closeAria: "关闭上报窗口",
    intro: "遇到问题、想要的功能、任何想说的，都可以留在这里。",
    okTitle: "✓ 已收到，多谢！",
    okBody: "你的反馈已送达开发者，会尽快看到。",
    close: "关闭",
    bugLabel: "描述遇到的 Bug（可选）",
    bugPh: "比如：从A箱庭走到B，新人物没刷新…",
    featLabel: "想加的功能（可选）",
    featPh: "希望游戏加点什么…",
    miscLabel: "任何意见建议（可选）",
    miscPh: "吐槽、夸奖、随便说…",
    bundle: "附带调试包（存档、游戏日志、错误；对话和行动记录按勾选附带）",
    bundleSize: "调试包大小：",
    bundleDownload: "仅下载调试包",
    consentA: "我同意在提交时，将",
    consentB: "本局的聊天/游戏记录",
    consentC: "一并发送给开发者用于排查问题。这些记录",
    consentD: "仅用于 debug",
    consentE: "，不收集你的任何其他数据（不涉及账号、位置、设备指纹等）。",
    failed: "提交失败：",
    downloadFailed: "下载未提交报告",
    cancel: "取消",
    sending: "上传中…",
    submit: "提交",
    needConsent: "需先勾选同意才能提交",
    englishWelcome: null,
  },
  en: {
    title: "🐞 Report a Bug · Feedback",
    aria: "Report a bug · Feedback",
    closeAria: "Close the report window",
    intro: "Problems, features you'd like, anything you want to say — leave it here.",
    okTitle: "✓ Received, thank you!",
    okBody: "Your feedback has reached the developer.",
    close: "Close",
    bugLabel: "Describe the bug (optional)",
    bugPh: "e.g. walked from area A to B and new characters didn't appear…",
    featLabel: "Features you'd like (optional)",
    featPh: "What should the game add…",
    miscLabel: "Anything else (optional)",
    miscPh: "Complaints, praise, whatever's on your mind…",
    bundle: "Attach debug bundle (save, game log, errors; dialogue and actions as selected)",
    bundleSize: "Debug bundle size: ",
    bundleDownload: "Download debug bundle only",
    consentA: "I agree to send ",
    consentB: "this session's chat and game log",
    consentC: " to the developer for troubleshooting. It is used ",
    consentD: "only for debugging",
    consentE: "; nothing else is collected (no account, location or device fingerprint).",
    failed: "Submission failed: ",
    downloadFailed: "Download the unsent report",
    cancel: "Cancel",
    sending: "Uploading…",
    submit: "Submit",
    needConsent: "Please tick the consent box to submit",
    englishWelcome: "Feedback in English is welcome.",
  },
};

export function normalizeEntryLang(value) {
  return ENTRY_LANGS.includes(value) ? value : null;
}

// 默认语言：本地保存的选择优先；没有就看浏览器语言，不以 zh 开头的默认英文。
export function detectEntryLang(stored, navigatorLanguage) {
  const saved = normalizeEntryLang(stored);
  if (saved) return saved;
  const nav = String(navigatorLanguage || "").toLowerCase();
  if (!nav) return "zh";
  return nav.startsWith("zh") ? "zh" : "en";
}
