// 一回车一次：像酒馆一样，玩家按下回车才推进一回合；不按回车，一次模型请求都不发。
// 主钥匙是按次计额度的网页执行端渠道（型号名带 pg-、假流式、抗截断 一类前缀）时默认开启；玩家在设置里选过就以玩家为准。
// 开着时：游戏走单调用（不另请听意、不另请行动识别）；后台自己跑的那几类调用一律不发，像离线时一样安静退场。
// 纯数据与纯函数，各层可引用。
// 认型号名，不认服务商：玩家可能选了「OpenAI」等内置项去接中转站。Vertex / Gemini 原生等不走这类中转的不算。
export function usesPerRequestQuota(cfg) {
  if (cfg?.provider === "vertex" || (cfg?.apiType && cfg.apiType !== "openai")) return false;
  return /(?:^|[-/])pg-|假流式|抗截断/i.test(String(cfg?.model || ""));
}

export function perTurnOnly(cfg) {
  return typeof cfg?.perTurnOnly === "boolean" ? cfg.perTurnOnly : usesPerRequestQuota(cfg);
}

// 不按回车也会发的调用：地图预跑、端详（含后台预跑）、休整期备料、日总结、人物主动来信、润色短句；外加心账具体内容。
// 回合记账不在这里：它并进主叙事那一次（sysBase 的 perTurnLedger），不另请。
// 心账具体内容要等本回合落账后才知道写哪几条，进不了同一次请求：一回车一次下不写，只留系统那行事实。
const DEFERRED_CALLS = new Set(["map.prerun", "inspect.describe", "world.prep", "day.summary", "pigeon.inbound", "ledger.detail"]);
const DEFERRED_TYPES = new Set(["flavor"]);

export function deferredInPerTurn(callId, typeId) {
  return DEFERRED_CALLS.has(callId) || DEFERRED_TYPES.has(typeId);
}

// 游戏运行时用的配置：一回车一次开着时，回合走单调用。设置页里玩家看到的仍是原配置。
export function runtimeApiCfg(cfg) {
  if (!cfg || !perTurnOnly(cfg) || !cfg.extractionEnabled) return cfg;
  return { ...cfg, extractionEnabled: false };
}
