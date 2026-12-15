// 立绘变体选择：NPC_ART_VARIANTS 登记过的 NPC 按游戏状态挑一张替换立绘，
// 挑不中返回 null，调用方回落 NPC_ART 默认主立绘。纯函数，不读 store。
//
// 变体键分四层，优先级从高到低：
//   ① 显式指定：varTree 角色.立绘 或 ctx.override（剧情/事件/调试可直接点名
//     任一变体；军装/盛唐/娘娘装/西洋宫装/水着/夸聪明/一贫如洗/第一桶金
//     这 8 格只走这条通道——不设常驻数值自动判断，免得游戏中后期好感或
//     银两常驻达标后永久压死逐日换装）。私密限定键（NPC_ART_PRIVATE_VARIANTS，
//     目前元朵朵的深夜温柔/v3蒙眼池）须实际私密场景才放行，显式指定也不豁免。
//   ② 情境：生辰/私密深夜装/清晨/出战位 驱动的限时装——深夜温柔不再按
//     「深夜+高好感」自动触发，只认本回合真实闺房心账（isPrivateMoment）。
//   ③ 逐日换装：每个游戏日按「开盘心情」（开盘前最新恩怨心账/怒气）选一套，
//     候选=窗口内节气服+常服主立绘，不跨节气抽服；日内恒定（当日后续心情
//     落进次日），候选≥2 时与昨日实穿严格不重样（当日衣章见 postCommit/dawnOutfit）
//     （2026-12-07 bug 修：此前一格节气服穿满 15 天）。
//   ④ 无候选：返回 null，回落默认主立绘。
import { NPC_ART_LITE, NPC_ART_PRIVATE_VARIANTS, NPC_ART_V3, NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import { activeCompanion, companionMeta } from "../companion/companion.js";
import { COMPANION_SLOTS } from "../companion/companionSlots.js";
import { NPC_BIRTHDAYS } from "../letters/festivalCalendar.js";

// 元朵朵生辰：游戏年第 76 天（谷雨首日，茶娘装那一格对应的节气开头）。
// 游戏年 = 24 节气 × 15 天 = 360 天，dayOfYear = (游戏日-1) % 360 + 1。
export const DUODUO_BIRTHDAY_DOY = 76;
// 苏唐生辰：与 festivalCalendar.js 的 NPC_BIRTHDAYS["苏唐"]（0 起算）同源换算为 1 起算年日（38 → 第 39 天）。
export const SUTANG_BIRTHDAY_DOY = NPC_BIRTHDAYS["苏唐"] + 1;

const TIERED_PORTRAIT_NPCS = new Set([...NPC_ART_LITE, ...NPC_ART_V3]);

// 她过亲密门槛（intimacy.threshold=40）后，夜里与清晨才换亲昵装。
const INTIMATE_AFFECTION = 40;

export function solarTermOfDay(day) {
  const d = Math.max(1, Math.floor(Number(day) || 1));
  return SOLAR_TERMS[Math.floor((d - 1) / 15) % 24];
}

// ── 实际私密场景谓词（2026-12-07 bug 修）──
// 只有「刚真实发生的闺房/亲密」才算私密：该角色心账最新一条是闺房类
// （闺房温存/闺房被迫/闺房勉强——judgerules/intimate.js 门禁放行才签发），
// 且其 turn 落在当前回合或前一回合。深夜、高好感、情侣关系（已亲密/intimate 旗标）、
// 地点名一律不等同私密——地点只在 turn===time-1 的余温分支里作「离开事发据点」
// 的退出核对（事实里记的据点名 vs 当前据点），授予私密的从来只是闺房事实本身。
// 两条轮次口径都覆盖：
//   · 搭话轮不推进时间——闺房条目 turn === time，本小时现场（人还在原地）；
//   · 行动轮提交后时间 +1——闺房条目 turn === time-1 是「刚结束的那一幕」，
//     正文渲染一小时余温，且仅在玩家仍处事发据点时成立；跨据点即视为已退出。
// 最新一条不是闺房（同小时里更晚的正常搭话）即视为已退出私密。
function companionLedgerName(name, companionState) {
  if (!name) return null;
  const slot = COMPANION_SLOTS.find((s) => s.humanForm
    && (s.label === name || s.beastName === name || s.humanName === name || (s.aliases || []).includes(name)));
  if (!slot || !companionState?.[slot.key]?.unlocked) return null;
  return slot.label !== name ? slot.label : null;
}

function latestHeartEntry(entries) {
  if (!Array.isArray(entries)) return null;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e && typeof e === "object") return e;
  }
  return null;
}

// 私密场景解析：private 表示此刻是否处于真实私密场景；seed 标识这一场私密（决定随机立绘，
// 同一场景/回合内稳定，换一笔闺房心账或换标记回合即换 seed）。isPrivateMoment 只消费 private。
function privateSceneOf(name, state = {}) {
  const closed = { private: false, seed: null };
  // 现场标记（commitRound 的 stampPrivateScene）：只认最近一次已提交回合——亲密回合刚提交时在场展示，
  // 之后任何一次普通提交（即便不推进时间、不写心账）都清空标记，立绘立即回落。
  const world = state?.varTree?.世界;
  if (world && Object.prototype.hasOwnProperty.call(world, "私密现场")) {
    const marker = world.私密现场;
    if (!marker?.npc) return closed;
    const key = companionLedgerName(name, state?.companionState);
    if (marker.npc !== name && marker.npc !== key) return closed;
    const hereNow = String(state?.room?.name || "");
    if (marker.place && hereNow && marker.place !== hereNow) return closed; // 离开事发据点即退
    const time = Number(state?.time);
    const turn = Number(marker.turn);
    // 亲密回合本身（推进前时刻）或其刚推进的下一时刻；时间再往后走即退（与旧判据同口径）
    if (Number.isFinite(time) && Number.isFinite(turn) && time !== turn && time !== turn + 1) return closed;
    return { private: true, seed: `marker:${name}|${marker.turn ?? ""}|${marker.place || ""}` };
  }
  // 旧档（尚无现场标记、还没提交过新回合）：沿用心账 + 游戏时间判据
  const roles = state?.varTree?.角色;
  const directEntries = Array.isArray(roles?.[name]?.心账) ? roles[name].心账 : [];
  const ledgerKey = companionLedgerName(name, state?.companionState);
  const companionEntries = ledgerKey && Array.isArray(roles?.[ledgerKey]?.心账) ? roles[ledgerKey].心账 : [];
  const direct = latestHeartEntry(directEntries);
  const companion = latestHeartEntry(companionEntries);
  const e = (direct && companion)
    ? (Number(companion.turn) > Number(direct.turn) ? companion : direct)
    : (direct || companion);
  if (!e) return closed;
  const time = Number(state?.time);
  if (!Number.isFinite(time)) return closed;
  const hereNow = String(state?.room?.name || "");
  if (!/^闺房/.test(String(e.summary || ""))) return closed; // 只认最新一条
  // seed 带两本心账的条数：同一时辰连续亲密（时间不推进、新心账追加）也会换 seed 重新抽图。
  const seed = `heart:${name}|${e.turn ?? ""}|${e.summary || ""}|${e.place || ""}|${directEntries.length}|${companionEntries.length}`;
  if (Number(e.turn) === time) return { private: true, seed }; // 本小时现场
  if (Number(e.turn) === time - 1) {
    // 行动轮余温：事实记的据点与当前一致（无记录按在场处理）才算仍在现场
    const sceneAt = String(e.place || "");
    return (!sceneAt || !hereNow || sceneAt === hereNow) ? { private: true, seed } : closed;
  }
  return closed;
}

export function isPrivateMoment(name, state = {}) {
  return privateSceneOf(name, state).private;
}

// ── 开盘心情（逐日换装输入，沿用既有账面数据，不新增情绪字段）──
// 开盘（dayStart）之前的最新恩怨心账 → 顺心/不痛快；当下怒气盖过账面 → 动怒；无账如常。
// 心账只留 16 条，但「开盘前最新一条」永远是账里最新者——盖章发生在跨日提交那一刻，
// 当日新账尚未落笔，不可能把开盘依据挤掉；盖章后当日不再重算，截断无害（见 dawnOutfit）。
function moodFromEntries(entries, uptoTurnExclusive) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    const tag = e && typeof e === "object" ? e.tag : e;
    const summary = e && typeof e === "object" ? String(e.summary || "") : "";
    if (Number.isFinite(uptoTurnExclusive) && typeof e === "object" && Number(e.turn) >= uptoTurnExclusive) continue;
    if (summary && (tag === "恩" || tag === "怨")) return tag === "怨" ? "不痛快" : "顺心";
  }
  return "如常";
}

// 开盘心情（盖章与无章回退共用同一式）：怒气是当下字段，开盘那一刻读到的就是开盘心情。
export function dawnMoodOf(attrs, dayStart) {
  if (attrs?.生气状态?.active) return "动怒";
  return moodFromEntries(Array.isArray(attrs?.心账) ? attrs.心账 : [], dayStart);
}

// 从 state 收齐挑变体要用的字段（UI 调用方只管传 getState()）。
export function npcArtVariantContext(name, state = {}) {
  const time = Number.isFinite(Number(state.time)) ? Number(state.time) : 0;
  const day = Math.floor(time / 24) + 1;
  const attrs = state?.varTree?.角色?.[name] || {};
  const ledgerKey = companionLedgerName(name, state?.companionState);
  const ledgerAttrs = ledgerKey ? (state?.varTree?.角色?.[ledgerKey] || {}) : {};
  const moodAttrs = (Array.isArray(attrs?.心账) && attrs.心账.length) || attrs?.生气状态?.active ? attrs : ledgerAttrs;
  const privateScene = privateSceneOf(name, state);
  return {
    hour: ((Math.floor(time) % 24) + 24) % 24,
    day,
    dayOfYear: ((day - 1) % 360) + 1,
    birthdayDoy: Number.isInteger(attrs?.生辰 ?? ledgerAttrs?.生辰) ? (attrs?.生辰 ?? ledgerAttrs?.生辰) + 1 : null,
    term: solarTermOfDay(day),
    affection: Number(attrs?.好感度 ?? ledgerAttrs?.好感度) || 0,
    isActiveCompanion: activeCompanion(state?.companionState)?.label === name,
    override: attrs?.立绘 || ledgerAttrs?.立绘 || null,
    // 当日开盘衣章（commitRound 跨日时盖章）：{day, key, prevKey, mood}；日内恒定。
    outfit: attrs?.开盘衣 || ledgerAttrs?.开盘衣 || null,
    // 无章回退用的开盘心情（与盖章同式现算）；已盖章时不消费。
    moodDawn: dawnMoodOf(moodAttrs, Math.floor(time / 24) * 24),
    privateNow: privateScene.private,
    privateSeed: privateScene.seed,
    inCombat: Boolean(state?.inCombat || state?.dungeonRun?.status === "combat"),
    atStove: Boolean(state?.atStove ?? state?.varTree?.世界?.驻灶?.atStove ?? state?.varTree?.世界?.驻灶?.active),
  };
}

// 化形同伴真名解析（不新造字段）：传入名命中槽位任一别名（兽名/人名/别名表）时，
// 按 companionState 真实形态（companionMeta 同口径：form/transformed）取当前形态名——
// 人形得 humanName、兽形得 beastName；非化形槽位或查无此名原样返回。
export function resolveFormArtName(name, companionState) {
  if (!name) return name;
  const slot = COMPANION_SLOTS.find((s) => s.humanForm
    && (s.label === name || s.beastName === name || s.humanName === name || (s.aliases || []).includes(name)));
  if (!slot) return name;
  // 未入队的化形槽位保持传名不变（野生雪豹不是白栖雪）——companionMeta 缺省 form 朝人形，
  // 那是已入队槽位的口径；美术解析必须先看 unlocked。
  if (!companionState?.[slot.key]?.unlocked) return name;
  const meta = companionMeta(companionState, slot.key);
  return meta.displayName || name;
}

// ── 逐日换装（2026-12-07 bug 修 + 主人口径定版）──
// 候选 = 窗口内当前节气服 + 常服（null，回落 NPC_ART 主立绘）——
// 「每个节气不会出现其他节气的衣服」由候选构造直接保证：节气服只在它自己的
// 15 天窗口里进候选，绝不跨节气补格；无第二套时（未登记该节气）只好常服。
//
// 口径（主人拍板，替代 Devin 的「心情重掷可撞昨日款」取舍）：
//   · 每个游戏日按「开盘心情」选衣，日内恒定——当日后续心情变化不重掷，
//     落进次日开盘心情（次日的章按次日开盘前的最新心账签）。
//   · 候选≥2 时相邻日严格不重样：与「昨日实穿」（章上记的 key）比对，同款顺移。
//   · 可靠性：当日衣章由 commitRound 跨日时一次性签进 varTree（单一写入边界，
//     postCommit/dawnOutfit.js），此后显示层只读章不重算——心账 16 条截断、
//     当日心情再怎么变都不影响当日已定衣；存档/读档随 varTree 走，天然一致。
//   · 无章回退（旧档首笔提交前 / GM 跳时后的首次渲染）：与盖章同式现算
//     （开盘心情心账推 + 昨日章 key 消重样），下一笔提交即补章对齐。
const strHash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

// 当日候选（盖章与显示共用同一份构造）：窗口内节气服 + 常服。
export function dailyOutfitCandidates(table, term) {
  const candidates = [];
  if (term && Object.hasOwn(table, term)) candidates.push(term);
  candidates.push(null); // 常服：NPC_ART 默认主立绘
  return candidates;
}

// 选衣核心（盖章与回退共用同一式）：(角色|年内日|开盘心情) 散列打底，
// 与昨日实穿同款则顺移一格——相邻日严格不重样；散列主导而非固定轮播，
// 心情与日期都在散列里，换心情/换季节自然跳相。
// prevOutfit 三态：undefined=无昨日记录（不做消重样）；null=昨日实穿常服；
// 字符串=昨日实穿节气服。null 与 undefined 必须分开，否则常服会被误当作锚。
export function dawnOutfitKeyOf(name, candidates, { dayOfYear, mood, prevOutfit }) {
  const doy = Math.max(1, Math.floor(Number(dayOfYear) || 1));
  const base = candidates[strHash(`${name}|${doy}|${mood || "如常"}`) % candidates.length];
  if (prevOutfit === undefined) return base;
  return base !== prevOutfit ? base : candidates[(candidates.indexOf(base) + 1) % candidates.length];
}

export function dailyOutfitKey(name, table, ctx = {}) {
  const candidates = dailyOutfitCandidates(table, ctx.term);
  if (candidates.length < 2) return candidates[0] ?? null;
  // 当日已盖章：日内恒定，只读章不重算——心账截断/当日后续心情都动不了它。
  const stamp = ctx.outfit;
  if (stamp && Number(stamp.day) === Number(ctx.day)) {
    return candidates.includes(stamp.key) ? stamp.key : candidates[0];
  }
  // 无章回退：与盖章同式现算；「昨日实穿」由共享解析器推（含跨多日未盖章的中间日顺推）。
  const prevOutfit = yesterdayOutfitOf(name, table, {
    stampDay: stamp?.day, stampKey: stamp?.key, curDay: ctx.day, mood: ctx.moodDawn || "如常",
  });
  return dawnOutfitKeyOf(name, candidates, {
    dayOfYear: ctx.dayOfYear,
    mood: ctx.moodDawn || "如常",
    prevOutfit,
  });
}

// 「昨日实穿」共享解析器（显示回退与补章规划共用唯一规则，2026-12-07 复现修）：
// 从最后一枚章（stampDay 穿 stampKey）顺推到 curDay 前一天。中间未盖章的日
// （本地练功/客栈安睡/GM 调时等绕过回合的时间跳）按 (角色|日|开盘心情) 逐日推演，
// 相邻日严格不重样；两侧用同一心情入链，结算前后算出的「昨日实穿」恒一致，
// 不会出现结算落章瞬间换回昨日款的翻转。stampKey undefined = 无章记录（无消重样依据）。
// 上限 30 天：更早的洞不追（真跳一个月的章断随读档对齐，推演只保最近的连贯性）。
export function yesterdayOutfitOf(name, table, { stampDay, stampKey, curDay, mood }) {
  let prevOutfit = stampKey;
  const sd = Number(stampDay);
  const cd = Number(curDay);
  if (prevOutfit === undefined || !Number.isFinite(sd) || !Number.isFinite(cd) || cd - sd <= 1) return prevOutfit;
  const startDay = Math.max(sd + 1, cd - 30);
  for (let d = startDay; d < cd; d += 1) {
    const doy = ((d - 1) % 360) + 1;
    const term = solarTermOfDay(d);
    const dayCands = dailyOutfitCandidates(table, term);
    prevOutfit = dayCands.length < 2
      ? (dayCands[0] ?? null)
      : dawnOutfitKeyOf(name, dayCands, { dayOfYear: doy, mood: mood || "如常", prevOutfit });
  }
  return prevOutfit;
}

// 私密场景随机抽一张私密立绘：不区分立绘档位（常服 / lite / v3 一律同样随机）；
// seed 相同（同一场私密）结果稳定，换 seed（新场景/新回合）重新抽。
export function privateVariantKeyOf(name, seed = 1) {
  const table = NPC_ART_VARIANTS[name];
  const keys = NPC_ART_PRIVATE_VARIANTS[name];
  if (!table || !keys?.length) return null;
  const pool = keys.filter((k) => Object.hasOwn(table, k));
  if (!pool.length) return null;
  const raw = typeof seed === "string" ? seed : String(Math.max(1, Math.floor(Number(seed) || 1)));
  return pool[strHash(`${name}|${raw}`) % pool.length];
}

// 挑变体键；name 没登记变体表或没有命中条件时返回 null。
export function npcArtVariantKey(name, ctx = {}) {
  const table = NPC_ART_VARIANTS[name];
  if (!table) return null;
  const has = (k) => Object.hasOwn(table, k);
  const privateKeys = NPC_ART_PRIVATE_VARIANTS[name];
  const isPrivateKey = (k) => Boolean(privateKeys) && privateKeys.includes(k);

  // ① 显式指定最优先；私密键须实际私密场景放行（显式指定不绕过私密限制）。
  if (ctx.override && has(ctx.override) && (!isPrivateKey(ctx.override) || ctx.privateNow)) return ctx.override;
  // 实际私密场景优先于战斗与生辰：按场景 seed 从该角色全部私密键里随机抽一张，
  // 不区分立绘档位（常服 / lite / v3 一样随机）；未过私密门则继续往下走。
  if (ctx.privateNow) {
    const key = privateVariantKeyOf(name, ctx.privateSeed ?? ctx.dayOfYear ?? 1);
    if (key) return key;
  }
  // 战时语境：战斗/交手时切出战时立绘（如苏唐·饕餮甲持剑），不进平时下厨或逐日换装。
  if (ctx.inCombat && has("战时")) return "战时";
  if (name === "元朵朵" && ctx.dayOfYear === DUODUO_BIRTHDAY_DOY) return "生辰";
  const sutangBirthdayDoy = Number.isInteger(ctx.birthdayDoy) ? ctx.birthdayDoy : SUTANG_BIRTHDAY_DOY;
  if (name === "苏唐" && ctx.dayOfYear === sutangBirthdayDoy && has("生辰")) return "生辰";
  // 其余登记了生辰变体的 NPC（如猫儿姑娘）：按角色实际生辰日自动切生辰装。
  if (Number.isInteger(ctx.birthdayDoy) && ctx.dayOfYear === ctx.birthdayDoy && has("生辰")) return "生辰";
  const aff = Number(ctx.affection) || 0;
  const hour = Number(ctx.hour) || 0;
  if (aff >= INTIMATE_AFFECTION && hour >= 5 && hour < 11 && has("男友衣")) return "男友衣";
  if (ctx.isActiveCompanion && has("游侠")) return "游侠";
  // 灶台下厨语境：苏唐显示平日下厨围裙主立绘（或跟随 lite/v3 档位），不换穿节气外出装。
  if (name === "苏唐" && ctx.atStove) return null;
  // 拥有清凉/更清凉专属立绘的 NPC（如苏唐）在切换档位时让出逐日节气覆盖，交由 art.js 三档漏斗取用对应档位图。
  if ((ctx.artTier === "lite" || ctx.artTier === "v3") && TIERED_PORTRAIT_NPCS.has(name)) return null;
  // ③ 逐日换装：候选=当前节气服+常服，确定性按日按心情挑。
  return dailyOutfitKey(name, table, ctx);
}
