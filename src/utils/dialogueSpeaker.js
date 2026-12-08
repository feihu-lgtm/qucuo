// 对白说话人识别与按说话人摘录台词（纯函数，供 UI 排版与记忆上账共用）：
// 严格区分「对某人说 / 问某人」（受格）与「某人开口说」（主语），避免把玩家的话错记成 NPC 的回复。

const TARGET_PREPOSITIONS = /(?:对|朝|向|跟|同|给|冲|问|看着|望着|盯住)$/;
const QUOTE_RE = /「([^」]{1,80})」/g;

export function detectDialogueSpeaker(trimmed, candidates = []) {
  if (!candidates.length) return null;
  const openIdx = trimmed.indexOf("「");
  if (openIdx === -1) return null;

  // 若整段一开头就是引号（如「……」元朵朵说道），看紧跟引号后面的动作主语
  if (openIdx === 0) {
    const closeIdx = trimmed.indexOf("」");
    if (closeIdx === -1) return null;
    const after = trimmed.slice(closeIdx + 1, closeIdx + 24).replace(/^[，,、\s]+/, "");
    for (const name of candidates) {
      if (after.startsWith(name)) return name;
    }
    return null;
  }

  const lead = trimmed.slice(0, openIdx).trim();
  // 玩家自己开口（且没有句末断句转交他人），不归给 NPC
  if (/^你(?![们]|我)/.test(lead) && !/[。；]/.test(lead)) return null;

  // 若前有句号/分号，只看最后一个分句里的主语（例如：你推门进屋。元朵朵抬起头，……「…」）
  const lastClause = lead.split(/[。；]/).pop()?.trim() || lead;
  if (/^你/.test(lastClause)) return null;

  // 1. 段首/分句首直接就是人物名，命中优先级最高
  for (const name of candidates) {
    if (lastClause.startsWith(name)) return name;
  }

  // 2. 分句中出现已知人物名（排除「对XX」「问XX」的受格位置）
  let best = null;
  let bestPos = -1;
  for (const name of candidates) {
    let idx = lastClause.indexOf(name);
    while (idx !== -1) {
      const prefix = lastClause.slice(Math.max(0, idx - 3), idx);
      if (!TARGET_PREPOSITIONS.test(prefix)) {
        if (idx > bestPos || (idx === bestPos && name.length > (best?.length || 0))) {
          best = name;
          bestPos = idx;
        }
      }
      idx = lastClause.indexOf(name, idx + name.length);
    }
  }
  return best;
}

// 从叙事段落中摘出明确归属于 who 的第一句台词；说话人不明或为玩家/他人时返回 null。
export function extractSpeakerQuote(prose, who) {
  const name = String(who || "").trim();
  if (!name) return null;
  const text = Array.isArray(prose) ? prose.join("\n") : String(prose || "");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || !line.includes("「")) continue;
    let cursor = 0;
    for (const m of line.matchAll(QUOTE_RE)) {
      const quoteStart = m.index;
      const quoteEnd = quoteStart + m[0].length;
      const lead = line.slice(cursor, quoteStart).trim();
      const tail = line.slice(quoteEnd, quoteEnd + 24);
      const segment = lead ? `${lead}${m[0]}` : `${m[0]}${tail}`;
      if (detectDialogueSpeaker(segment, [name]) === name) {
        return m[1];
      }
      cursor = quoteEnd;
    }
  }
  return null;
}
