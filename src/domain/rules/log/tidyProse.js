// 8.33 叙事排版清洗（纯函数，只动描写与书信正文，不动系统行与数字账）：
//   ① 中文标点前的多余空格去掉（「热气 。」→「热气。」）；
//   ② 连着三个以上的换行压成两个（书信里的三连空行）；
//   ③ 说话动词后直接接引号的补全角冒号（「笑道「…」」→「笑道：「…」」），只认明确的言说动词，不乱加。
const SPEECH_VERB = "(?:说|道|问|喊|叫|笑|哼|答|叹|嚷|骂|念叨|嘟囔|嘀咕|咕哝|应|接话|开口|低语|轻声|柔声|沉声|喝)";
const COLON_RE = new RegExp(`(${SPEECH_VERB})(「|“)`, "g");

export function tidyProse(text) {
  if (typeof text !== "string" || !text) return text;
  return text
    .replace(/[ \u3000\t]+([。，、；：！？」』）”])/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .replace(COLON_RE, "$1：$2");
}

export const PROSE_LOG_TYPES = new Set(["desc", "narrator"]);
