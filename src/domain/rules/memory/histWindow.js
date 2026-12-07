// 历史窗口 · 分层压缩（纯函数）
// ============================================================================
// 【问题】此前 10 号位（Chat History）是 convo.slice(-contextWindow) 直接铺开，
// 而 convo 里每条 assistant 存的是 rawFull.slice(0, 500)——**原始 JSON**，
// 连 room/char/dao/delta 那些脚手架字段一起喂回给模型。
// 按 contextWindow=16 实测，这一块约 4176 字 ≈ 6.7k tokens，占单轮上下文近四成，
// 而其中真正对"接着往下写"有用的信息，可能只有几十个字。
//
// 更要命的是：我们**每轮本来就生成了 p.memory**（≤50字纯客观事实，喂给向量小纸条
// 和事实账本用），却完全没拿它替代历史——等于同一件事存了两份，用了贵的那份。
//
// 【怎么改·参考姬侠传 char_card_1 的三层记忆】
// 它的 prompt 里压根没有滚动的原始对话窗口：
//   <PreviousMemories>  周级大总结，当背景
//   <RecalledMemories>  向量召回的相关片段
//   <RecentMemories>    近期逐轮小总结（带时间戳）
//   <LatestReply>       **只有最后一条**完整回复，并明说"读它确定最新剧情+参考文风"
// 更早的一切都由总结替代。它还做了 token 预算：超了先丢最旧的。
//
// 我们照这个思路分三层（远景与召回本来就有，缺的正是中段这一层）：
//   近况  最近 K 轮原始 —— 保文风、保即时连贯（"她刚才说的那句话"要接得上）
//   前情  更早那些轮的 memory 摘要 —— 每条≤50字，带回合数
//   更早  已有的 远景(日总结) + 向量召回 负责，这里不重复
//
// 【为什么近况留 2 轮而不是 1 轮】姬侠传只留最后一条，因为它每轮输出 8-12 段、
// 单条信息量极大。我们单轮 220 字左右，只留一条容易接不上"上一句谁在说话"，
// 尤其对话模式里一来一回是成对的。2 轮 = 4 条消息，够接住语气又不至于铺开。

const DEFAULTS = {
  recentPairs: 2,      // 保留几轮原始（一轮 = 玩家一条 + 引擎一条）
  maxSummaries: 12,    // 前情最多带几条摘要
  budgetChars: 1200,   // 这一块的字数预算；超了先丢最旧的摘要
  rawClip: 500,        // 单条原始的截断长度（与 commitRound 存的一致）
  anchorStep: 0,       // >0 时按步长冻结 [前情提要] 前缀边界，中间差量落 [近期前情]
  anchorReserve: null, // CACHE-2：末尾至少留几条不进锚段（与 recentPairs 解耦，对话/全量回合锚段才能一致）
};

// 从一条 convo 记录里取"这一轮发生了什么"的短摘要。
// 优先用 memory（我们每轮真的生成了它）；老存档的条目没有这个字段，
// 退回把原始内容截短——聊胜于无，且不会因为读老档就崩。
function summarize(entry) {
  if (!entry) return "";
  if (entry.role === "user") {
    const c = String(entry.content || "").trim();
    return c.length > 40 ? c.slice(0, 40) + "…" : c;
  }
  if (entry.memory && String(entry.memory).trim()) return String(entry.memory).trim();
  // 兜底：老存档存的是原始 JSON，尽力从里头抠出 memory 字段，抠不到就截断正文
  const raw = String(entry.content || "");
  const m = raw.match(/"memory"\s*:\s*"([^"]{2,80})"/);
  if (m) return m[1];
  const out = raw.match(/"output"\s*:\s*\[\s*"([^"]{2,60})/);
  if (out) return out[1] + "…";
  return raw.length > 50 ? raw.slice(0, 50) + "…" : raw;
}

const label = (role) => (role === "user" ? "[玩家]" : "[引擎]");

// 组装 10 号位的历史块。
// convo：过滤过私聊的 mainConvo（调用方负责过滤，这里不管）
// 返回字符串，直接进 makeBlock("chatHistory", ...)
export function buildHistBlock(convo, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const list = Array.isArray(convo) ? convo : [];
  if (!list.length) return "";

  // V4 跨房知情隔离（静态前缀版）：直接打稳定地点标签 [幕址:X]，不随当前房间变化
  // 重写历史前缀，避免玩家每次移动都整段击穿 Anthropic/Gemini 前缀缓存。
  // 老存档条目无 room 键时返回空串，不外推。
  const roomTag = (entry) => {
    if (!entry?.room) return "";
    const loc = entry.innerRoomName ? `${entry.room}·${entry.innerRoomName}` : entry.room;
    return `[幕址:${loc}] `;
  };

  const recentCount = Math.max(0, o.recentPairs * 2);
  const recent = recentCount ? list.slice(-recentCount) : [];
  const older = recentCount ? list.slice(0, -recentCount) : list;
  const anchorStep = Number.isFinite(o.anchorStep) && o.anchorStep > 0 ? Math.floor(o.anchorStep) : 0;
  // 锚段长度按「整窗减保留」对齐步长，而不是按 older（随 recentPairs 变）——对话轮留 3 对、
  // 全量轮留 2 对时锚段照样一字不差，交替回合不再击穿 [前情提要] 缓存断点。
  const reserve = Number.isFinite(o.anchorReserve) ? Math.max(recentCount, o.anchorReserve) : recentCount;
  const anchoredLen = anchorStep ? Math.min(older.length, Math.floor(Math.max(0, list.length - reserve) / anchorStep) * anchorStep) : older.length;
  const anchoredOlder = older.slice(0, anchoredLen);
  const deltaOlder = older.slice(anchoredLen);

  // ── 前情：冻结边界内更早那些轮的摘要，从新到旧填进预算，再倒回时间顺序 ──
  const picked = [];
  let used = 0;
  for (let i = anchoredOlder.length - 1; i >= 0; i--) {
    if (picked.length >= o.maxSummaries) break;
    const s = summarize(anchoredOlder[i]);
    if (!s) continue;
    const line = `${roomTag(anchoredOlder[i])}${label(anchoredOlder[i].role)} ${s}`;
    if (used + line.length > o.budgetChars) break;   // 超预算：更旧的一律不要
    picked.unshift(line);
    used += line.length;
  }

  const deltaLines = deltaOlder
    .map((m) => {
      const s = summarize(m);
      return s ? `${roomTag(m)}${label(m.role)} ${s}` : "";
    })
    .filter(Boolean);

  const parts = [];
  if (picked.length) {
    parts.push("[前情提要]（更早发生的事，只记要点，供你了解来路，不必复述；非当前地点的旧幕，未亲历者不知情）");
    parts.push(picked.join("\n"));
  }
  if (deltaLines.length) {
    if (parts.length) parts.push("");
    parts.push("[近期前情]（承接上段的近期要点，供你了解来路，不必复述）");
    parts.push(deltaLines.join("\n"));
  }
  if (recent.length) {
    if (parts.length) parts.push("");
    parts.push("[最近对话]（原文，接着往下写要照应它的语气与未完的话头）");
    parts.push(recent.map(m => `${roomTag(m)}${label(m.role)} ${String(m.content || "").slice(0, o.rawClip)}`).join("\n"));
  }
  return parts.join("\n");
}

// 供 trace 展示：这一块省了多少。
// 旧算法 = 全部按原始铺开（这就是改之前的行为）。
export function histBlockSavings(convo, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const list = Array.isArray(convo) ? convo : [];
  const window = o.legacyWindow ?? list.length;
  const legacy = (list.length > window ? list.slice(-window) : list)
    .map(m => `${label(m.role)} ${String(m.content || "").slice(0, o.rawClip)}`).join("\n");
  const now = buildHistBlock(list, opts);
  return { legacyChars: legacy.length, nowChars: now.length, savedChars: Math.max(0, legacy.length - now.length) };
}

// CACHE-2 主回合历史窗口计划（纯函数，runTurn 用）：对话轮与全量轮共用同一锚定窗口与锚步、
// 同一保留条数与摘要上限，所以两种回合交替时 [前情提要] 锚段逐字节相同；结算轮短窗不设锚。
// 窗口 ≥12 时两种回合都按 max(窗口, 20) 取材（原先只有对话轮如此），多出的旧轮只以摘要形式进锚段。
// 返回 { start, opts }：mainConvo.slice(start) 交 buildHistBlock(…, opts)。
export const ANCHOR_STEP = 12;
export const ANCHOR_RESERVE = 6; // 对话轮最多保留 3 对原文
export function histWindowPlan(length, { contextWindow = 16, isTalk = false, isSettle = false } = {}) {
  const len = Math.max(0, Number(length) || 0);
  const recentPairs = isTalk ? 3 : 2;
  if (isSettle) return { start: Math.max(0, len - 6), opts: { recentPairs } };
  // 玩家把上下文窗口调到 12 以下＝要短历史：不设锚，照原窗口（缓存让位于设置）
  if (contextWindow < ANCHOR_STEP) return { start: Math.max(0, len - (isTalk ? Math.max(contextWindow, 20) : contextWindow)), opts: { recentPairs } };
  const window = Math.max(contextWindow, 20);
  const start = Math.floor(Math.max(0, len - window) / ANCHOR_STEP) * ANCHOR_STEP;
  return { start, opts: { recentPairs, maxSummaries: Math.max(12, window), anchorStep: ANCHOR_STEP, anchorReserve: ANCHOR_RESERVE } };
}
