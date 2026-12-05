// SEAL-1 扁平尾章契约：尾章只新增两项扁平标量，纯函数读取，零 AI 判定。
//   beat     本轮情节节拍：none | reveal | turn | clash | bond | loss（字符串枚举，区分大小写）
//   salience 本轮分量：0 至 3 的整数
// 缺省、越界、类型不符（含字符串数字、小数、数组、嵌套对象）一律回退默认值并记一条 fallback，
// 绝不因此判尾章不合格——fallback 不进 warnings，也不计入放行指标的失败。
// NPC 欠账、恩怨、心智印象与因果边一律不由尾章写入：它们只由判官 verdict（及日后的剧情弧补丁）
// 经 materializeFacts 等确定性规则派生，尾章里出现这类键也会被忽略。

export const SEAL_BEATS = Object.freeze(["none", "reveal", "turn", "clash", "bond", "loss"]);
export const SEAL_SALIENCE_MAX = 3;
export const SEAL_SCALAR_DEFAULTS = Object.freeze({ beat: "none", salience: 0 });

export function readSealScalars(sealData) {
  const data = sealData && typeof sealData === "object" && !Array.isArray(sealData) ? sealData : {};
  const fallbacks = [];
  let beat = SEAL_SCALAR_DEFAULTS.beat;
  if (typeof data.beat === "string" && SEAL_BEATS.includes(data.beat)) beat = data.beat;
  else if (data.beat !== undefined) fallbacks.push("beat");
  let salience = SEAL_SCALAR_DEFAULTS.salience;
  if (Number.isInteger(data.salience) && data.salience >= 0 && data.salience <= SEAL_SALIENCE_MAX) salience = data.salience;
  else if (data.salience !== undefined) fallbacks.push("salience");
  return { beat, salience, fallbacks };
}
