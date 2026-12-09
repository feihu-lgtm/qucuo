// 中栏对白段落切分与说话人识别（纯函数）：
// 把一整条 desc 日志拆成自然段，识别有明确主语的「」对白段，
// 供 LogEntry 在「书页落像 / 行内小像 / 纯文」三档间切换。
import { detectDialogueSpeaker } from "../../../utils/dialogueSpeaker.js";

export function splitNarrativeParagraphs(text, knownNames = []) {
  const rawLines = String(text || "").split("\n");
  const candidates = [...new Set((knownNames || []).map((n) => String(n || "").trim()).filter((n) => n && n !== "你"))]
    .sort((a, b) => b.length - a.length);

  const out = [];
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const speaker = detectDialogueSpeaker(trimmed, candidates);
    if (speaker) {
      out.push({ kind: "dialogue", speaker, text: rawLine });
    } else {
      out.push({ kind: "prose", text: rawLine });
    }
  }
  return out;
}

export function parseDuelOpponent(bannerLabel) {
  const s = String(bannerLabel || "").trim();
  const m = s.match(/^与\s*(.+?)\s*(?:切磋|恶战|生死相搏)$/);
  return m ? m[1].trim() : null;
}
