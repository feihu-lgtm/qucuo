// 调用分派：把全仓 40 个调用（外加按用途细分的说书润色通道）归成玩家认得出的 19 类。
// 每一类可在 API 设置里单独选走主模型还是小模型渠道、指定型号；没改过就按这里的出厂分派。
// 出厂分派的口径：玩家直接读、要写准人物口吻的正文走主模型；判断、记账、后台素材、短描写走小模型。
// 小模型渠道没配好时，选了「小模型」的调用照旧由主模型兼任（见 smallChannel.applySmallChannel）。
// 新增调用不在表里时沿用它自己登记的 small 标记，不会被悄悄改道。

export const CALL_GROUPS = Object.freeze([
  { id: "prose", name: "正文" },
  { id: "craft", name: "器物与名目" },
  { id: "judge", name: "判断与后台" },
]);

export const CALL_TYPES = Object.freeze([
  { id: "main", group: "prose", name: "主叙事", desc: "每回合的正文，含结算描写、任务开场与放下", calls: ["turn.main"], flavor: /结算描写|进门开场|暂且放下/, channel: "main" },
  { id: "whisper", group: "prose", name: "旁白私聊", desc: "和旁白私下说话", calls: ["narrator.whisper"], channel: "main" },
  { id: "letters", group: "prose", name: "书信", desc: "来信、回信、分号急报", calls: ["pigeon.reply", "pigeon.inbound", "food.letter"], channel: "main" },
  { id: "duel", group: "prose", name: "切磋战报", desc: "切磋与生死战的战报、战前过场", flavor: /战报|过场|斗蛐蛐/, channel: "small" },
  { id: "dungeon", group: "prose", name: "地宫", desc: "地宫里的事件正文与氛围", calls: ["dungeon.beat"], flavor: /地宫/, channel: "main" },
  { id: "events", group: "prose", name: "江湖事件", desc: "市井恶行、路遇、拾物", calls: ["crime.scene", "road.resolution", "items.groundPickup"], channel: "main" },
  { id: "festival", group: "prose", name: "盛事与跑马", desc: "喜事、宴席、跑马大会", calls: ["wedding.beat", "festivalBanquet.beat", "festival.beat"], channel: "main" },
  { id: "kitchen", group: "prose", name: "灶台与酒馆", desc: "开火、学灶、品尝、工坊起名、酒馆经营", calls: ["kitchen.cook", "kitchen.laosunTutorial", "food.beat"], flavor: /酒馆|品尝|工坊/, channel: "main" },
  { id: "romance", group: "prose", name: "亲密场景", desc: "浪漫 CG 的现写正文", flavor: /浪漫|CG/, channel: "main" },
  { id: "persuade", group: "prose", name: "说服", desc: "劝说、借刀的对话", calls: ["persuasion.turn"], channel: "main" },
  { id: "inspect", group: "prose", name: "端详", desc: "物品武学的来历描写、看人看景（含后台预跑）", calls: ["inspect.describe"], flavor: /端详|环顾/, channel: "small" },
  { id: "flavor", group: "prose", name: "润色短句", desc: "伙伴闲聊等一两句的润色", calls: ["storyteller.flavor"], channel: "small" },
  { id: "craft", group: "craft", name: "器物与告示", desc: "相石、铸器、铭文、金蛋、荐装、委托告示、宿敌赐号",
    calls: ["crafting.appraise", "forge.design", "item.inscription", "goldenEgg.prize", "outfit.advice", "commission.board", "nemesis.epithet"], channel: "main" },
  { id: "card", group: "craft", name: "导卡", desc: "导入角色卡时的识别与配装", calls: ["card.scan"], channel: "main" },
  { id: "intake", group: "judge", name: "听意与判定", desc: "听懂你想做什么、判成败、旁白观感、盛事风声",
    calls: ["turn.intake", "intent.classify", "kitchen.intake", "narrator.affinity", "ceremony.rumor"], channel: "small" },
  { id: "ledger", group: "judge", name: "记账与心账", desc: "回合记账、心账内容、解怨、赔罪", calls: ["bookkeep.turn", "ledger.detail", "ledger.resolve", "turn.appease"], channel: "small" },
  { id: "mapPrerun", group: "judge", name: "地图预跑", desc: "后台预写各据点的到达描写", calls: ["map.prerun"], channel: "small" },
  { id: "prep", group: "judge", name: "休整期备料", desc: "后台预备人物打算、酒馆风声、物品", calls: ["world.prep"], channel: "small" },
  { id: "summary", group: "judge", name: "日总结与摘要", desc: "一天归纳成几句、事实摘要", calls: ["day.summary", "fact.summary", "fact.summaryFromRecall"], channel: "small" },
]);

const BY_CALL = new Map();
for (const type of CALL_TYPES) for (const id of type.calls || []) if (!BY_CALL.has(id)) BY_CALL.set(id, type);
const FLAVOR_TYPES = CALL_TYPES.filter((type) => type.flavor);

// 调用 id（+ 说书润色通道的用途标签）→ 调用类别；不在表里返回 null
export function callTypeOf(callId, label = "") {
  if (callId === "storyteller.flavor") {
    return FLAVOR_TYPES.find((type) => type.flavor.test(String(label || ""))) || BY_CALL.get(callId) || null;
  }
  return BY_CALL.get(callId) || null;
}

export function callTypeById(id) {
  return CALL_TYPES.find((type) => type.id === id) || null;
}

// 玩家在设置里的改动：{ [类别 id]: { key, model, fallback: { key, model } } }，只存和出厂不同的部分。
// 旧版存的 { channel: "main" | "small" } 照样认（channel 就是主钥匙 / 小钥匙）。
function savedKey(saved) {
  if (saved?.key) return String(saved.key);
  if (saved?.channel === "main" || saved?.channel === "small") return saved.channel;
  return "";
}

function cleanFallback(fb) {
  const key = String(fb?.key || "").trim();
  return key ? { key, model: String(fb?.model || "").trim() } : null;
}

export function callRouteOf(typeId, cfg) {
  const type = callTypeById(typeId);
  const saved = cfg?.callRouting?.[typeId] || {};
  const factory = type?.channel || "main";
  const key = savedKey(saved) || factory;
  const model = String(saved.model || "").trim();
  const fallback = cleanFallback(saved.fallback);
  return { key, model, fallback, channel: key === "small" ? "small" : key === "main" ? "main" : "key", changed: !!type && (key !== factory || !!model || !!fallback) };
}

export function setCallRoute(routing, typeId, patch) {
  const next = { ...(routing || {}) };
  const type = callTypeById(typeId);
  const current = callRouteOf(typeId, { callRouting: routing });
  const merged = { ...current, ...patch };
  if (patch.channel && !patch.key) merged.key = patch.channel;
  const key = merged.key || type?.channel || "main";
  const model = String(merged.model || "").trim();
  const fallback = cleanFallback(merged.fallback);
  if (type && key === type.channel && !model && !fallback) delete next[typeId];
  else next[typeId] = { key, ...(model ? { model } : {}), ...(fallback ? { fallback } : {}) };
  return next;
}

// withAI 用：这一次调用走哪把钥匙、换不换型号、有没有兜底。
// 表里有的按玩家设置/出厂分派；表外的沿用调用自己的 small 标记。
export function resolveCallRoute(callId, label, call, cfg) {
  const type = callTypeOf(callId, label);
  if (!type) return { typeId: null, key: call?.small ? "small" : "main", small: !!call?.small, model: "", fallback: null };
  const route = callRouteOf(type.id, cfg);
  return { typeId: type.id, key: route.key, small: route.key === "small", model: route.model, fallback: route.fallback };
}

// 指定型号：换掉当前渠道配置里的型号字段（Vertex 用 vertexModel）
export function withModelOverride(cfg, model) {
  if (!cfg || !model) return cfg;
  return cfg.apiType === "vertex" ? { ...cfg, vertexModel: model } : { ...cfg, model };
}
