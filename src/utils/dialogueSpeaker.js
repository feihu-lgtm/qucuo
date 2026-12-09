// 对白说话人识别与按说话人摘录台词（纯函数，供 UI 排版与记忆上账共用）：
// 严格区分「对某人说 / 问某人」（受格）与「某人开口说」（主语），避免把玩家的话错记成 NPC 的回复。

const TARGET_PREPOSITIONS = /(?:对|朝|向|跟|同|给|冲|问|看着|望着|盯住)$/;
// 「对方」指交互里的另一方，不是前句主语：不参与主语沿用，宁可判不出也不张冠李戴（Devin Review）
const PRONOUN_LEAD_RE = /^(?:她|他)/;
// 分句首的状语虚词：「这时元朵朵道」「随即她笑道」去掉这些再看主语
const LEAD_ADVERB_RE = /^(?:这时|此时|随即|于是|便|又|也|却|只见|忽然|当即|旋即|接着|跟着|然后)+/;
const SPLIT_RE = /[。；！？]/;

// 成对括住的内心独白、注释、引语整段略去再判（「元朵朵想着*来得倒快！*，……」「*苏唐怎么还没来？*你低声道」）
function maskBalanced(text) {
  const pairs = [["*", "*"], ["（", "）"], ["(", ")"], ["『", "』"], ["“", "”"]];
  let out = "";
  let closer = null;
  for (const ch of text) {
    if (closer) {
      if (ch === closer) closer = null;
      continue; // 独白、旁注整段不参与断句与主语判定：里头的人名不能被当成说话人（Devin Review）
    }
    const pair = pairs.find(([open]) => open === ch);
    if (pair) { closer = pair[1]; continue; }
    out += ch;
  }
  return out.replace(/^[，,、\s]+/, "").trim();
}

// 严格主语：分句（去掉句首状语虚词后）以此人开头；动词后的宾语位置一律不认
function subjectAtStart(clause, candidates) {
  const body = String(clause || "").replace(LEAD_ADVERB_RE, "");
  return candidates.find((name) => body.startsWith(name)) || null;
}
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

// opts.strict：只认分句主语位置（记忆上账用：只给一位候选人时，宁缺毋错）
export function detectDialogueSpeaker(trimmed, candidates = [], { strict = false } = {}) {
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

  const lead = maskBalanced(trimmed.slice(0, openIdx).trim());
  // 玩家自己开口（且没有句末断句转交他人），不归给 NPC
  if (/^你(?![们]|我)/.test(lead) && !SPLIT_RE.test(lead)) return null;

  const clauses = lead.split(SPLIT_RE).map((s) => s.trim()).filter(Boolean);
  const lastClause = clauses[clauses.length - 1] || lead;
  if (/^你/.test(lastClause)) return null;

  const direct = strict ? subjectAtStart(lastClause, candidates) : findSubjectInClause(lastClause, candidates);
  if (direct) return direct;

  // 末句以第三人称代词领起（如「元朵朵把茶盏搁在案上。她低声道「好啊。」」）：
  // 仅当紧邻前句无竞争主语（非玩家、非未命中的他者句）时沿用段内显式主语。
  if (PRONOUN_LEAD_RE.test(lastClause) && clauses.length > 1) {
    for (let i = clauses.length - 2; i >= 0; i -= 1) {
      const prev = clauses[i];
      if (/^你(?![们]|我)/.test(prev)) return null;
      // 沿用只认前句主语；前句另有他人作主语（「苏唐扶住元朵朵。她道……」）就不沿用
      const carried = subjectAtStart(prev, candidates);
      if (carried) return carried;
      if (/^[\u4e00-\u9fa5]{2,4}(?:把|将|扶|拉|拽|推|按|递|朝|冲|向|对|跟)/.test(prev.replace(LEAD_ADVERB_RE, ""))) return null;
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
      if (detectDialogueSpeaker(segment, [name], { strict: true }) === name) {
        return m[1];
      }
      cursor = quoteEnd;
    }
  }
  return null;
}
