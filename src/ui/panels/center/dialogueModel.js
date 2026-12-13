// 中栏对白段落切分与说话人识别（纯函数）：
// 把一整条 desc 日志拆成自然段，识别有明确主语的「」对白段，
// 供 LogEntry 在「书页落像 / 行内小像 / 纯文」三档间切换。
import { detectDialogueSpeaker } from "../../../utils/dialogueSpeaker.js";

const SPEECH_TAIL_MIN = 10; // 引语后超过这么多字的收尾才另起正文段，短的（「……」她笑道。）留在框里

/**
 * 把一段带引语的文字拆成：引语之前的整句旁白 / 说话那一截（含紧挨引语的「某某道：」）/ 引语之后的收尾旁白。
 * 没有「」时原样作为说话段。
 */
export function splitAroundSpeech(line) {
  const s = String(line || "");
  const first = s.indexOf("「");
  const last = s.lastIndexOf("」");
  if (first < 0 || last < first) return { pre: "", speech: s, post: "" };
  const head = s.slice(0, first);
  const cut = Math.max(head.lastIndexOf("。"), head.lastIndexOf("！"), head.lastIndexOf("？"));
  const pre = cut >= 0 ? head.slice(0, cut + 1).trim() : "";
  const attrib = cut >= 0 ? head.slice(cut + 1) : head;
  let tail = s.slice(last + 1);
  let keep = "";
  // 引语打头（「……」某某抬手道。）：说话人落在引语后的第一句，这一句留在框里
  if (!attrib.trim()) {
    const end = tail.search(/[。！？]/);
    keep = end >= 0 ? tail.slice(0, end + 1) : tail;
    tail = end >= 0 ? tail.slice(end + 1) : "";
  }
  const tailBody = tail.replace(/^[。！？，、\s]+/, "");
  const splitTail = tailBody.length > SPEECH_TAIL_MIN;
  const lead = tail.match(/^[。！？]/) ? tail[0] : "";
  const speech = `${attrib}${s.slice(first, last + 1)}${keep}${splitTail ? lead : tail}`.trim();
  return { pre, speech, post: splitTail ? tailBody.trim() : "" };
}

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
      // 对白头像框只框说话那一截：引语前整句的旁白、引语后较长的收尾旁白各自落回正文
      const { pre, speech, post } = splitAroundSpeech(trimmed);
      if (pre) out.push({ kind: "prose", text: pre });
      out.push({ kind: "dialogue", speaker, text: speech });
      if (post) out.push({ kind: "prose", text: post });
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
