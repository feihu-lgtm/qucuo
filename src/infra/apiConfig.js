// API 配置：localStorage 存储、迁移、多套 profile，以及对外统一导出口。
// 供应商表/协议适配在 providers.js；请求收发在 apiTransport.js；
// 错误分类在 utils/apiErrors.js；JSON 清洗在 utils/jsonClean.js。
import { hasVertexCredential } from "./vertexCredentials.js";
import { recordThinkingForModel } from "../content/apiMemory.js";
import {
  API_TYPES, DEFAULT_CALL_TOKEN_LIMITS, MAX_TOKENS_HARD_CAP, migrateProvider, PROVIDERS,
} from "./providers.js";
export { importVertexCredential } from "./vertexCredentials.js";
export {
  API_TYPES, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS, DEFAULT_ENDPOINTS,
  isDefaultEndpoint, MAX_TOKENS_HARD_CAP, migrateProvider, orderedProviders, providerApiType, PROVIDERS,
  QWEN_DEFAULT_ENDPOINT, QWEN_MAX_TOKENS_CAP, resolveOpenAIEndpoint,
} from "./providers.js";
export { callModel } from "./apiTransport.js";
export { describeZhipuThinking, zhipuCanDisableThinking } from "./zhipuThinking.js";
export { withProxy } from "./proxyUrl.js";
export { callModelStream, listModels, testConnection } from "./apiDiagnostics.js";
// 调用分派面板读今日按类别的次数与各类实例原文（设置页经 apiKit 取用，不另开跨层直连）
export { getAiUsageSnapshot, subscribeAiUsage, todayUsage } from "./aiUsage.js";
export { getAiGenRecords, subscribeAiGen } from "./aiGenLog.js";

const CONFIG_KEY = "wuxia_mud_api_config";

// 目标汉字数 → API 侧的 maxTokens 安全上限。
// 中文一个汉字大约占 1.5-2 个 token，JSON 结构本身（字段名、引号、转义）也要占一部分，
// 这里用 2.2 倍系数 + 300 固定余量，确保 token 上限不会成为字数不够的瓶颈；
// 真正决定"写多少字"的是 prompt 里的文字指令（见 MudRPG.jsx 的 buildSysBase），
// 这个函数算出来的只是一个宽松的安全上限，不是字数控制的主变量。
// Gemini / Vertex 的 maxOutputTokens 上限是 65537（不含），超过整条请求直接 400。
// 2026-12-11 实测：主叙事带 max_tokens=200000 时，Vertex A 路 400 拒绝 → 备用路 503 →
// 回退到免费路由，首 token 要 54–58 秒；压回上限以内后由 Vertex 直出，首 token 1.9–3.3 秒。
export function wordCountToMaxTokens(words) {
  // 地板 32000：给带"思考"的模型留足思考 token，不让正文被思考吃穿；
  // 天花板 MAX_TOKENS_HARD_CAP：再高就会被 Gemini / Vertex 整条拒绝。
  return Math.min(MAX_TOKENS_HARD_CAP, Math.max(32000, Math.round(words * 2.2 + 300)));
}


// 思考档位 → 各家参数的映射由 providers.js 处理。默认 "off"：把 token 全留给正文。
// 各动作类型的输出字数上限默认值。min 在 buildBudgetInstruction 里自动取 max×0.4。
export const DEFAULT_INTENT_BUDGETS = {
  LOOK:           100,  // 查看/环顾：扫一眼，不用写一篇散文
  MOVE:           200,  // 移动：到达场景描写
  TALK_CASUAL:    250,  // 日常闲聊/送礼：一次对话交换
  EXPLORE_ACTION: 900,  // 调查/搜索/事件行动：剧情类，拉到主叙事同一条 900 线
  COMBAT:         900,  // 战斗/切磋：剧情类，拉到主叙事同一条 900 线
  INTIMATE:       1200, // 亲密互动：玩家在设置页或输入栏上方篇幅签里自选
};

export function defaultConfig() {
  return {
    // 出厂默认「自定义（OpenAI 兼容）」：PG、公益站、中转站都走它，地址只填域名或到 /v1 也会自动补全。
    // 地址与型号留空让玩家自己填（旧版出厂是 DeepSeek，再早是 Anthropic；存过配置的玩家照旧用自己的）。
    apiType: API_TYPES.OPENAI,
    provider: "custom",
    endpoint: "",
    apiKey: "",
    vertexProject: "",
    vertexLocation: "global",
    model: "",
    temperature: 1.0,
    targetWordCount: 900, // 用户真正关心的：这一轮想要大约多少个汉字，不是 token 数
    maxTokens: wordCountToMaxTokens(900), // 由 targetWordCount 换算出的 API token 上限，是安全余量，不是字数控制的主变量
    // 私聊旁白的目标字数，按好感度五档分别配置（出厂 100/200/300/400/500）。
    // 主叙事有「篇幅要求」硬指令（buildSysBase 的 lenNote），私聊此前一个字的
    // 篇幅指令都没有，模型没有长度目标就按聊天默认长度走、每次只回几十字。
    // 分档而不是给一个固定值：冷淡期的她本就没什么话，篇幅跟着好感度一起解锁，
    // 与文风、攻略档位同一条曲线。分界线见 narrator.js 的 AFFECTION_TIERS。
    // 空对象=未自定义；缺省档位数由 domain 侧（narrator.js AFFECTION_TIERS）在读取处逐键垫底。
    narratorWhisperWords: {},
    // 旁白专属世界书：只注入私聊通道的自定义设定，玩家在「旁白」tab 里自由编辑。
    // 只进私聊、不进主叙事——主叙事的世界观走预设/scenario 那一套，这里写的是
    // "只有她自己知道的事"（她的来历、她对玩家的私下看法、想让她记住的梗）。
    narratorLorebook: "",
    contextWindow: 16, // 保留最近多少轮历史
    // 召回精排（可选）：开了之后每轮多一次 /rerank 调用，用 cross-encoder
    // 对粗排候选做精排。粗排（三路RRF含词法）基线已经不差，所以默认关——
    // 想要精度的人自己开，跟 extractionEnabled 一个待遇。
    rerankEnabled: false,
    rerankEndpoint: "",   // 留空则复用 embedding 的 endpoint
    rerankApiKey: "",     // 留空则复用 embedding 的 key
    rerankModel: "BAAI/bge-reranker-v2-m3",
    corsProxy: "", // 可选：形如 https://your-proxy.com/?url=
    // OpenAI 兼容地址是否一律补全 /v1/chat/completions。默认关：
    // 有的中转站/供应商地址本就是完整或非标准路径，一律补反而变 404。
    // 关着时自定义渠道仍只补两种必然发错的地址（只填域名、填到 /v1 为止），见 providers.js 的 smart 档。
    openaiAutoComplete: false,
    streamEnabled: true, // 流式输出开关，出厂默认开启，降低首字延迟
    // 流式默认迁移标记：v0.30 起旧配置统一打开一次流式输出；打了标记之后玩家再手动关掉，照旧尊重
    streamDefaultMigrated: 1,
    // 思考/推理控制（可在设置里大改特改）。默认 off：把 token 全留给正文，
    // 避免 Gemini 2.5 等模型的思考 token 吃穿额度导致正文被截断。
    thinkingMode: "off", // off | low | medium | high | custom
    thinkingBudget: 1024, // 仅 custom 模式生效：自定义思考 token 预算
    // 按「服务商:模型」记的思考档位 { "zhipu:glm-5.3": { mode, budget } }：换模型时取回该模型自己的档位，
    // 没记过的模型沿用当前档位（见 content/apiMemory.js）。顶层 thinkingMode / thinkingBudget 仍是生效值。
    thinkingByModel: {},
    // 主模型各服务商各存一份 { apiKey, endpoint, model, openaiAutoComplete }：切走时存、切回时取，
    // 不再把上一家的 Key 带到下一家（见 content/apiMemory.js 的 switchMainProvider）。
    providerSlots: {},
    // 各动作类型篇幅上限（上面 DEFAULT_INTENT_BUDGETS 是出厂值，可在设置里单独调）
    intentBudgets: { ...DEFAULT_INTENT_BUDGETS },
    // 亲密互动写法浓淡：soft / detailed / intense 三选一，出厂默认细腻直白。
    intimateStyle: "detailed",
    // 各类 LLM 调用的输出 token 上限（原来散在代码里写死，现集中可调，范围 0–100000）
    callTokenLimits: { ...DEFAULT_CALL_TOKEN_LIMITS },
    // 提取层（叙事/状态分离模式）：大模型只输出叙事正文，状态由系统/软结算裁决后
    // 小模型按意图提取残余字段；settle 回合跳过提取。关掉则回到单调用 JSON 老路
    //（回放/离线兜底，确定性 fixture 依赖它）。
    // 出厂关：开着每回合多一次判官调用、接口费用跟着涨；想要精度的人在设置里自己开（#522 合入后按用户要求改回）。
    extractionEnabled: false,
    // 判官管线（WO-13）：前哨听意+纯函数判官+锚点流式+尾章校对落账。默认开；
    // 关掉回到旧提取/单调用链路（留一个迭代供 CLI 老录制回放对比）。
    judgePipelineEnabled: true,
    // 行动识别默认开：打字与按钮落到同一套系统结算路径；想要原来自由行动的用户可在设置里关。
    intentRecognitionEnabled: true,
    bookkeepEnabled: true,
    extractionModel: "",  // 空 = 沿用主模型；填入后所有意图共用此模型
    extractionModels: {   // 各意图可单独指定（空 = 回退到 extractionModel）
      LOOK: "", MOVE: "", TALK_CASUAL: "", EXPLORE_ACTION: "", COMBAT: "", UNKNOWN: "",
    },
    // 小模型渠道：双调用的听意 / 判定、回合记账、风声抽取等结构化小调用改走这条独立渠道
    //（智谱 GLM / OpenRouter / 英伟达 NIM / 自定义 OpenAI 兼容），密钥与模型名由玩家自己填，出厂一律留空 = 沿用主配置。
    // drafts 按渠道分存地址 / Key / 模型；thinkingByModel 按「渠道:模型」记小模型自己的思考档（缺省=自动最低档）。
    smallChannel: { provider: "", endpoint: "", apiKey: "", model: "", corsProxy: "", thinkingByModel: {} },
    // 小模型各渠道「检测可用模型」拉到的列表与逐个测试的结果，切渠道、刷新页面都不丢：{ [渠道]: { detected, tests } }
    smallChannelProbes: {},
    // 调用分派：{ [类别 id]: { channel: "main" | "small", model } }，只存玩家改过的类别，其余按 content/callTypes 的出厂分派
    callRouting: {},
    // 钥匙匣里自己添的钥匙：[{ id, name, provider, apiType, endpoint, apiKey, model, models, openaiAutoComplete }]，主钥匙、小钥匙不在这里
    keyring: [],
    // 一回车一次：null = 按主钥匙自动判（按次计额度的渠道默认开）；true/false = 玩家选过
    perTurnOnly: null,
    // 向量化记忆（可选）
    embeddingEnabled: false,
    embeddingEndpoint: "",
    embeddingKey: "",
    embeddingModel: "",
    // 自动存档：每 N 回合写一次；0 = 每次行动后立即写（旧行为）
    autoSaveEvery: 5,
    // 感叹号任务面板的触发方式（本轮新增）：
    //   "script"  —— 纯台本 harness，不调AI，直接展示 questScripts.js 里
    //                 写死的固定文本（前提是这个节点已经登记过台本，没登记
    //                 的节点这个模式下会退化成走原有的主叙事对话流程）
    //   "prompt"  —— 专属prompt harness，触发本身由系统强制判定（不再等
    //                 AI自己在flags_add里吐flag），但改用一套只服务这个
    //                 任务节点、把AI自由度锁死在该事件范围内的专属system
    //                 prompt去生成具体文字，AI只负责组织语言，"这件事
    //                 发生不发生"这个决定权已经不在AI手里
    // 默认 "prompt"，因为这是这次要重点验证的新机制；"script" 保留作为
    // 更强制、但覆盖面受限于台本登记情况的备选项。
    questTriggerMode: "prompt",
  };
}

// 迁移（v0.30）：没打过标记的旧配置与旧配置档，流式输出一律打开一次，并补上标记。
function applyStreamDefault(saved, merged) {
  if (saved?.streamDefaultMigrated === 1) return merged;
  return { ...merged, streamEnabled: true, streamDefaultMigrated: 1 };
}

// 旧版出厂默认是 Anthropic，托管站引导还会把它写进本地。没填过密钥、地址与模型也还是旧出厂值的，
// 视为从没动过，换成新的出厂默认；填过密钥或改过地址、模型的，一律尊重玩家的选择。
const LEGACY_DEFAULT_MODELS = new Set(["", "claude-sonnet-4-6"]);
export function untouchedLegacyDefault(saved) {
  if (!saved || typeof saved !== "object") return saved;
  const legacy = (saved.provider === "anthropic" || (!saved.provider && saved.apiType === API_TYPES.ANTHROPIC))
    && !String(saved.apiKey || "").trim()
    && (!saved.endpoint || saved.endpoint === PROVIDERS.anthropic.endpoint)
    && LEGACY_DEFAULT_MODELS.has(String(saved.model || ""));
  if (!legacy) return saved;
  const fresh = defaultConfig();
  return { ...saved, provider: fresh.provider, apiType: fresh.apiType, endpoint: fresh.endpoint, model: fresh.model };
}

export function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return defaultConfig();
    const saved = untouchedLegacyDefault(JSON.parse(raw));
    const migrated = migrateProvider(saved);
    const merged = { ...defaultConfig(), ...migrated };
    // 嵌套兜底：callTokenLimits / intentBudgets 是对象，浅合并会整体替换、
    // 丢掉新增项，故按 默认 <- 存档 的顺序逐键补全，确保九项/五项始终齐全。
    merged.callTokenLimits = { ...DEFAULT_CALL_TOKEN_LIMITS, ...(saved.callTokenLimits || {}) };
    merged.intentBudgets = { ...DEFAULT_INTENT_BUDGETS, ...(saved.intentBudgets || {}) };
    merged.smallChannel = { ...defaultConfig().smallChannel, ...(saved.smallChannel || {}) };
    // 迁移：旧配置没有按模型记的思考档，把当前档位记到当前模型名下，之后来回切模型才能各自取回。
    if (!saved.thinkingByModel || typeof saved.thinkingByModel !== "object") {
      merged.thinkingByModel = recordThinkingForModel(merged, {});
    }
    if (saved.narratorWhisperWords) merged.narratorWhisperWords = saved.narratorWhisperWords;
    // 迁移：剧情类两档（战斗/事件行动）由旧出厂值 700/500 上调到 900 线。
    // 只把\"恰好等于旧默认\"的值顶上来（几乎必是没手动改过的），用户特意调过的别值不动。
    if (merged.intentBudgets.COMBAT === 700) merged.intentBudgets.COMBAT = 900;
    if (merged.intentBudgets.EXPLORE_ACTION === 500) merged.intentBudgets.EXPLORE_ACTION = 900;
    // 迁移：旧版本只有 maxTokens 概念，没有 targetWordCount。
    // 如果读到的是旧存档（有 maxTokens 但没存过 targetWordCount），
    // 用旧 maxTokens 反推一个大致对应的字数，避免用户体感突然跳变。
    if (saved.maxTokens != null && saved.targetWordCount == null) {
      merged.targetWordCount = Math.max(100, Math.round((saved.maxTokens - 300) / 2.2));
      merged.maxTokens = wordCountToMaxTokens(merged.targetWordCount);
    }
    // 迁移：旧存档里的 maxTokens 可能是 200000（超过 Gemini / Vertex 的 65537 硬上限，
    // 每次主叙事都被上游 400 拒绝并拖到回退路由上），统一夹回硬上限以内。
    if (Number(merged.maxTokens) > MAX_TOKENS_HARD_CAP) merged.maxTokens = MAX_TOKENS_HARD_CAP;
    return applyStreamDefault(saved, merged);
  } catch {
    return defaultConfig();
  }
}

export function saveConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(migrateProvider(cfg)));
}

// ── 多套配置（profiles）：存不同渠道/不同 key 的整套配置，随时切换，不用每次重填 ──
// 存在一条独立 localStorage 键里，结构 { profiles: [{ name, cfg, savedAt }] }。
// 与当前激活配置（CONFIG_KEY）相互独立：切换某套 profile = 把它的 cfg 写回 CONFIG_KEY。
const CONFIG_PROFILES_KEY = "wuxia_mud_api_config_profiles";

export function listConfigProfiles() {
  try {
    const raw = localStorage.getItem(CONFIG_PROFILES_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data.profiles) ? data.profiles : [];
  } catch { return []; }
}

function writeConfigProfiles(profiles) {
  localStorage.setItem(CONFIG_PROFILES_KEY, JSON.stringify({ profiles }));
}

// 存一套配置（同名覆盖）。cfg 里含 apiKey，落在本地 localStorage，不上传任何服务器。
export function saveConfigProfile(name, cfg) {
  const nm = (name || "").trim() || `配置${Date.now()}`;
  const profiles = listConfigProfiles().filter(p => p.name !== nm);
  profiles.push({ name: nm, cfg: migrateProvider(cfg), savedAt: Date.now() });
  writeConfigProfiles(profiles);
  return nm;
}

export function loadConfigProfile(name) {
  const p = listConfigProfiles().find(x => x.name === name);
  return p ? applyStreamDefault(p.cfg, migrateProvider(p.cfg)) : null;
}

export function deleteConfigProfile(name) {
  writeConfigProfiles(listConfigProfiles().filter(p => p.name !== name));
}

// 导出所有配置 profile（含当前激活配置）为一段 JSON 文本，供下载落盘。
export function exportConfigProfiles(currentCfg) {
  return JSON.stringify({
    kind: "qucuo-config-export",
    version: 1,
    exportedAt: Date.now(),
    current: currentCfg ? migrateProvider(currentCfg) : null,
    profiles: listConfigProfiles().map(profile => ({ ...profile, cfg: migrateProvider(profile.cfg) })),
  }, null, 2);
}

// 从导出的 JSON 文本导入配置 profile（合并：同名覆盖）。返回导入条数。
export function importConfigProfiles(jsonText) {
  const data = JSON.parse(jsonText);
  const incoming = Array.isArray(data.profiles) ? data.profiles : [];
  const byName = new Map(listConfigProfiles().map(p => [p.name, p]));
  for (const p of incoming) {
    if (p && p.name && p.cfg) byName.set(p.name, { name: p.name, cfg: migrateProvider(p.cfg), savedAt: p.savedAt || Date.now() });
  }
  writeConfigProfiles([...byName.values()]);
  return incoming.length;
}


export function hasApiCredentials(cfg) {
  return migrateProvider(cfg).apiType === API_TYPES.VERTEX ? hasVertexCredential() : !!String(cfg.apiKey || "").trim();
}
export { parseRetryAfter } from "./retryAfter.js";
