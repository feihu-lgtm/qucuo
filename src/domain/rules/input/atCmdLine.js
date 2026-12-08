// 主屏命令行写清楚是冲谁说的：对象只认点出来的 @胶囊（targetHint）或本回合认定的搭话对象，
// 胶囊与正文本来分开传，正文一字不动原样显示，不去解析正文里手打的「@名字」。
//   整句对白 →「> 我 @元朵朵 说：怎么啦」；冲着人做事 →「> 我 @元朵朵：递过一碗酒」；没有对象 →「> 原话」。
// 点了「对话」再输入的话默认算对白；只有判得出是打斗、送礼、买卖这类明确动作才写成做事。
import { classifyIntent, isGiftInput, isQuestionShape, isTradeInput } from "../prompt/inputIntent.js";

function looksLikeSpeech(text) {
  if (isGiftInput(text) || isTradeInput(text)) return false;
  const code = classifyIntent(text).code;
  return code === "UNKNOWN" || code === "TALK_CASUAL" || isQuestionShape(text);
}

export function atCmdLine(cmd, target, { speech } = {}) {
  const text = String(cmd ?? "").trim();
  const name = String(target ?? "").trim();
  if (!name) return `> ${text}`;
  const isSpeech = typeof speech === "boolean" ? speech : looksLikeSpeech(text);
  return isSpeech ? `> 我 @${name} 说：${text}` : `> 我 @${name}：${text}`;
}

// 本回合的 @对象：显式 @胶囊（targetHint）优先；没有胶囊时，只有搭话回合才认常驻的 talkTarget。
export function atTargetOf({ targetHint, talkTarget, isTalk } = {}) {
  if (typeof targetHint === "string" && targetHint.trim()) return targetHint.trim();
  if (isTalk && typeof talkTarget === "string" && talkTarget.trim()) return talkTarget.trim();
  return "";
}
