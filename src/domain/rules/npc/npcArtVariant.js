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
//   ③ 逐日换装：按（角色、年内日、心情桶）确定性挑一套，候选=窗口内节气服+
//     常服主立绘，不跨节气抽服，同日同状态稳定，多套时避免与昨日重复
//     （2026-12-07 bug 修：此前一格节气服穿满 15 天）。
//   ④ 无候选：返回 null，回落默认主立绘。
import { NPC_ART_PRIVATE_VARIANTS, NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import { activeCompanion, companionMeta } from "../companion/companion.js";
import { COMPANION_SLOTS } from "../companion/companionSlots.js";

// 元朵朵生辰：游戏年第 76 天（谷雨首日，茶娘装那一格对应的节气开头）。
// 游戏年 = 24 节气 × 15 天 = 360 天，dayOfYear = (游戏日-1) % 360 + 1。
export const DUODUO_BIRTHDAY_DOY = 76;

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
// 地点名一律不等同私密。两条轮次口径都覆盖：
//   · 搭话轮不推进时间——闺房条目 turn === time，当下与同小时的后续搭话仍算私密；
//   · 行动轮提交后时间 +1（Devin Review 实证）——闺房条目 turn === time-1 也算
//     「刚结束的那一幕」，留给正文渲染一小时余温；再推进一格（真正的退出动作）即恢复。
// 最新一条不是闺房（同小时里更晚的正常搭话）即视为已退出私密。
export function isPrivateMoment(name, state = {}) {
  const entries = state?.varTree?.角色?.[name]?.心账;
  if (!Array.isArray(entries) || !entries.length) return false;
  const time = Number(state?.time);
  if (!Number.isFinite(time)) return false;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (!e || typeof e !== "object") continue; // 历史字符串条目不参与私密判定
    if (Number(e.turn) >= time - 1 && /^闺房/.test(String(e.summary || ""))) return true;
    return false; // 只认最新一条
  }
  return false;
}

// ── 心情桶（逐日换装输入，沿用既有账面数据，不新增情绪字段）──
// 今日心情：最近一条恩怨心账 + 生气状态 → 顺心/不痛快/动怒；无账如常。
// 昨日心情：今日开盘（dayStart）之前的最新恩怨心账——生气状态是当下字段不入历史。
// 心账变化当日即时换装（同状态稳定），这就是「看她的心情」的确定性来源。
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

function moodBucketOf(attrs) {
  if (attrs?.生气状态?.active) return "动怒";
  return moodFromEntries(Array.isArray(attrs?.心账) ? attrs.心账 : []);
}

// 从 state 收齐挑变体要用的字段（UI 调用方只管传 getState()）。
export function npcArtVariantContext(name, state = {}) {
  const time = Number.isFinite(Number(state.time)) ? Number(state.time) : 0;
  const day = Math.floor(time / 24) + 1;
  const attrs = state?.varTree?.角色?.[name] || {};
  return {
    hour: ((Math.floor(time) % 24) + 24) % 24,
    dayOfYear: ((day - 1) % 360) + 1,
    term: solarTermOfDay(day),
    affection: Number(attrs?.好感度) || 0,
    isActiveCompanion: activeCompanion(state?.companionState)?.label === name,
    override: attrs?.立绘 || null,
    mood: moodBucketOf(attrs),
    // 今日开盘心情（Devin Review 定版口径）：开盘前最新恩怨心账——开盘选衣的
    // 消重样锚按它消解；当日新落的心账不进锚，心情变化走纯重掷。
    moodDawn: moodFromEntries(Array.isArray(attrs?.心账) ? attrs.心账 : [], Math.floor(time / 24) * 24),
    privateNow: isPrivateMoment(name, state),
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

// ── 逐日换装（2026-12-07 bug 修）：节气服不再一格穿满 15 天 ──
// 候选 = 窗口内当前节气服 + 常服（null，回落 NPC_ART 主立绘）——
// 「每个节气不会出现其他节气的衣服」由候选构造直接保证：节气服只在它自己的
// 15 天窗口里进候选，绝不跨节气补格；无第二套时（未登记该节气）只好常服。
// 挑选用 (角色|年内日|心情) 的确定性散列打底；同日同状态刷新/重渲染/存取档恒同值。
// 心情与消重样的分工口径（Devin Review 两轮定版）：
//   · 开盘选衣（心情自开盘未变）：与「昨日末穿着」消重样——心情未变时等于纯链，
//     相邻日永不重样；昨日末穿着按开盘心情（moodDawn，今日开盘前最新恩怨心账，
//     心账只留 16 条故更早心情史不可复原，取两日近似）链式消解到昨日。
//   · 当日心情变化（心账新落一笔）：纯按新心情重掷当日散列，不再套消重样——
//     两候选时「绝不撞昨日款」与「心情必可见反应」不可兼得，拍板取后者；
//     新心情撞上开盘款/昨日款是可接受结果（她只是心情变了，不一定换衣）。
const strHash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

export function dailyOutfitKey(name, table, ctx = {}) {
  const candidates = [];
  if (ctx.term && Object.hasOwn(table, ctx.term)) candidates.push(ctx.term);
  candidates.push(null); // 常服：NPC_ART 默认主立绘
  if (candidates.length < 2) return candidates[0] ?? null;
  const doy = Math.max(1, Math.floor(Number(ctx.dayOfYear) || 1));
  const mood = ctx.mood || "如常";
  const moodDawn = ctx.moodDawn || mood; // 今日开盘心情（开盘前最新恩怨心账；无历史即今日心情）
  const baseAt = (d, m) => candidates[strHash(`${name}|${d}|${m}`) % candidates.length];
  const chainAt = (d, m) => {
    // 从年内第 1 天链式消解到 d：前一日「已定」结果决定当日的顺移方向。
    // 情绪与日期都是状态派生量，链条只依赖 (name, d, m)，无隐藏状态。
    let prev = baseAt(1, m);
    for (let day = 2; day <= d; day += 1) {
      const base = baseAt(day, m);
      prev = base !== prev ? base : candidates[(candidates.indexOf(base) + 1) % candidates.length];
    }
    return prev;
  };
  // 年内第 1 天没有昨日锚，直接取当日散列。
  if (doy <= 1) return baseAt(1, mood);
  // 当日心情变化：纯按新心情重掷，不套消重样。
  if (mood !== moodDawn) return baseAt(doy, mood);
  // 开盘选衣：昨日末穿着（按开盘心情消解）为锚，同款顺移一格。
  const anchor = chainAt(doy - 1, moodDawn);
  const base = baseAt(doy, mood);
  return base !== anchor ? base : candidates[(candidates.indexOf(base) + 1) % candidates.length];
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
  // v0.24.20 立绘档位「更清凉」(artTier="v3")：登记了 V3 蒙眼池的 NPC 按游戏日轮换池内姿态，
  // 压过情境/节气层（玩家显式推到最清凉档）。色图池只在实际私密场景展示——
  // 档位偏好不豁免私密门（2026-12-07 bug 修：此前 v3 档下公共栏全日泄漏蒙眼图）。
  if (ctx.artTier === "v3" && ctx.privateNow && has("v3蒙眼1")) {
    const rot = ((Math.max(1, Math.floor(Number(ctx.dayOfYear) || 1)) - 1) % 9) + 1;
    const key = `v3蒙眼${rot}`;
    if (has(key)) return key;
  }
  if (name === "元朵朵" && ctx.dayOfYear === DUODUO_BIRTHDAY_DOY) return "生辰";
  const aff = Number(ctx.affection) || 0;
  const hour = Number(ctx.hour) || 0;
  // 深夜温柔：实际私密场景才换（不再按深夜+高好感自动触发）。
  if (ctx.privateNow && has("深夜温柔")) return "深夜温柔";
  if (aff >= INTIMATE_AFFECTION && hour >= 5 && hour < 11 && has("男友衣")) return "男友衣";
  if (ctx.isActiveCompanion && has("游侠")) return "游侠";
  // ③ 逐日换装：候选=当前节气服+常服，确定性按日按心情挑。
  return dailyOutfitKey(name, table, ctx);
}
