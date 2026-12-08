// 主屏命令行写清楚是冲谁说的：点「对话」生成的 @胶囊、或本回合认定的搭话对象，
// 一律落成「> 我 @元朵朵 说：怎么啦」；冲着人做事（不是整句对白）写「> 我 @元朵朵：递过一碗酒」。
// 没有对象就照旧「> 原话」。原话开头若已自带「@名字」，剥掉免得写两遍。
// 点了「对话」再输入的话默认算对白；只有判得出是打斗、送礼、买卖这类明确动作才写成做事。
import { classifyIntent, isGiftInput, isQuestionShape, isTradeInput } from "../prompt/inputIntent.js";

// 名字之后算作分隔的字符：空白与中英文标点（逗号、冒号、叹号、问号、句号、顿号、分号、省略号、波浪号）
const MENTION_END = "[\\s，,：:！!？?。.、；;…~～]";
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function looksLikeSpeech(text) {
  if (isGiftInput(text) || isTradeInput(text)) return false;
  const code = classifyIntent(text).code;
  return code === "UNKNOWN" || code === "TALK_CASUAL" || isQuestionShape(text);
}

export function atCmdLine(cmd, target, { speech } = {}) {
  const text = String(cmd ?? "").trim();
  const name = String(target ?? "").trim();
  if (!name) return `> ${text}`;
  // 名字后必须跟分隔符（或句末）才算重复的 @，「@元朵朵的师父」这类更长的称呼原样保留
  const body = text.replace(new RegExp(`^@${escapeRe(name)}(?:${MENTION_END}+|$)`), "").trim() || text;
  const isSpeech = typeof speech === "boolean" ? speech : looksLikeSpeech(body);
  return isSpeech ? `> 我 @${name} 说：${body}` : `> 我 @${name}：${body}`;
}

// 本回合的 @对象：显式 @胶囊（targetHint）优先；没有胶囊时，只有搭话回合才认常驻的 talkTarget。
export function atTargetOf({ targetHint, talkTarget, isTalk } = {}) {
  if (typeof targetHint === "string" && targetHint.trim()) return targetHint.trim();
  if (isTalk && typeof talkTarget === "string" && talkTarget.trim()) return talkTarget.trim();
  return "";
}
