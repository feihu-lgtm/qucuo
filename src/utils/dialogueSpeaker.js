// 对白说话人识别与按说话人摘录台词（纯函数，供 UI 排版与记忆上账共用）：
// 严格区分「对某人说 / 问某人」（受格）与「某人开口说」（主语），避免把玩家的话错记成 NPC 的回复。

const TARGET_PREPOSITIONS = /(?:对|朝|向|跟|同|给|冲|问|看着|望着|盯住)$/;
const PRONOUN_LEAD_RE = /^(?:她|他|对方)/;
const QUOTE_RE = /「([^」]{1,80})」/g;

function findSubjectInClause(clause, candidates) {
  if (!clause || /^你(?![们]|我)/.test(clause)) return null;
  // 1. 分句首直接就是人物名，命中优先级最高
  for (const name of candidates) {
    if (clause.startsWith(name)) return name;
  }
  // 2. 分句中出现已知人物名（排除「对XX」「问XX」的受格位置）
  let best = null;
  let bestPos = -1;
  for (const name of candidates) {
    let idx = clause.indexOf(name);
    while (idx !== -1) {
      const prefix = clause.slice(Math.max(0, idx - 3), idx);
      if (!TARGET_PREPOSITIONS.test(prefix)) {
        if (idx > bestPos || (idx === bestPos && name.length > (best?.length || 0))) {
          best = name;
          bestPos = idx;
        }
      }
      idx = clause.indexOf(name, idx + name.length);
    }
  }
  return best;
}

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
  if (/^你(?![们]|我)/.test(lead) && !/[。；！？]/.test(lead)) return null;

  const clauses = lead.split(/[。；！？]/).map((s) => s.trim()).filter(Boolean);
  const lastClause = clauses[clauses.length - 1] || lead;
  if (/^你/.test(lastClause)) return null;

  const direct = findSubjectInClause(lastClause, candidates);
  if (direct) return direct;

  // 末句以第三人称代词领起（如「元朵朵把茶盏搁在案上。她低声道「好啊。」」）：
  // 仅当紧邻前句无竞争主语（非玩家、非未命中的他者句）时沿用段内显式主语。
  if (PRONOUN_LEAD_RE.test(lastClause) && clauses.length > 1) {
    for (let i = clauses.length - 2; i >= 0; i -= 1) {
      const prev = clauses[i];
      if (/^你(?![们]|我)/.test(prev)) return null;
      const carried = findSubjectInClause(prev, candidates);
      if (carried) return carried;
      if (!PRONOUN_LEAD_RE.test(prev)) break;
    }
  }
  return null;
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
