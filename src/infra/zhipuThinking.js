// 智谱 GLM 思考参数的唯一口径（2026-12 按 docs.bigmodel.cn「深度思考」「核心参数」两页整理）。
// 玩家选的「关闭 / 低 / 中 / 高」只是想要多深的思考，这里按型号换成接口认得的参数：
//   effort3 —— GLM-5.3、5.3-flash、5.3-flashx、5.4：thinking.type 只认 enabled（传 disabled 回 400/1210），
//              reasoning_effort 只认 low / high / max（传 medium 等也是 1210）。关闭、低 → low，中 → high，高 → max。
//   glm52   —— GLM-5.2：能关思考；reasoning_effort 的 low / medium 会被并成 high，xhigh 并成 max。
//              关闭 → disabled，低、中 → high，高 → max。
//   toggle  —— GLM-4.5 至 5.1（含 4.7、5-turbo、5v-turbo）：只有开关，不收 reasoning_effort。
//   none    —— 4.5 以前（glm-4-flash、glm-4-flash-250414 等）：不收思考参数，一律不发。
// 名单外、版本号高于 5.2 的新型号按 effort3 发：enabled + low/high/max 在 5.2 及以上都被接受，最多关不掉思考，不会报错。
// 认不出版本的名字（如 glm-z1-*）沿用旧行为只发开关。万一仍被 1210 拒收，transport 会解析报错里允许的档位，
// 记在本地，当场重试一次，之后同型号直接按学到的档位发。

const LADDER = Object.freeze(["low", "high", "max"]);
const EFFORT_WORDS = Object.freeze(["none", "minimal", "low", "medium", "high", "xhigh", "max"]);
const LEARNED_KEY = "wuxia_mud_zhipu_thinking_learned";

let learnedCache = null;

function storage() {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

function readLearned() {
  if (learnedCache) return learnedCache;
  learnedCache = {};
  try {
    const raw = storage()?.getItem(LEARNED_KEY);
    const data = raw ? JSON.parse(raw) : {};
    if (data && typeof data === "object") learnedCache = data;
  } catch { /* 读不到就当没学过 */ }
  return learnedCache;
}

export function normalizeZhipuModel(model) {
  return String(model || "").trim().toLowerCase().replace(/^(?:[\w.-]+\/)+/, "");
}

// 学到的允许档位：键是归一后的模型名（bigmodel.cn 与 z.ai 同一套规则）。
export function learnedZhipuEfforts(model) {
  const list = readLearned()[normalizeZhipuModel(model)];
  return Array.isArray(list) ? list.filter((e) => LADDER.includes(e)) : null;
}

export function rememberZhipuEfforts(model, efforts) {
  const id = normalizeZhipuModel(model);
  const list = LADDER.filter((e) => (efforts || []).includes(e));
  if (!id || !list.length) return false;
  const next = { ...readLearned(), [id]: list };
  learnedCache = next;
  try { storage()?.setItem(LEARNED_KEY, JSON.stringify(next)); } catch { /* 存不下也不影响本次重试 */ }
  return true;
}

export function resetZhipuLearned() {
  learnedCache = {};
  try { storage()?.removeItem(LEARNED_KEY); } catch { /* 无 storage 时只清内存 */ }
}

// 「始终思考、不能关」类报错（1210）：英文与中文两种原话都认，解析出它点名允许的档位。
// 不是这类报错返回 null。
export function parseZhipuThinkingRefusal(message) {
  const text = String(message || "");
  const refusal = /always engages in thinking|cannot be disabled|始终思考|不支持关闭思考|please use (?:low|high|max)|请使用\s*(?:low|high|max)/i.test(text)
    || (/\b1210\b/.test(text) && /think|思考|reasoning/i.test(text));
  if (!refusal) return null;
  const tail = text.split(/please use|请使用/i).slice(1).join(" ");
  const named = EFFORT_WORDS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(tail)).filter((w) => LADDER.includes(w));
  return named.length ? named : [...LADDER];
}

function parseVersion(id) {
  const m = /^glm-(\d+)(?:\.(\d+))?/.exec(id);
  if (!m) return null;
  return { major: Number(m[1]), minor: m[2] == null ? 0 : Number(m[2]) };
}

const atLeast = (v, major, minor) => v.major > major || (v.major === major && v.minor >= minor);

// 型号分族。known=false 表示是按版本推断的（名单外的新型号或认不出版本的名字）。
export function zhipuModelFamily(model) {
  const id = normalizeZhipuModel(model);
  const learned = learnedZhipuEfforts(id);
  if (learned && learned.length) return { family: "learned", known: true, efforts: learned };
  const v = parseVersion(id);
  if (!v) return { family: "toggle", known: false };
  if (atLeast(v, 5, 3)) return { family: "effort3", known: v.major === 5 && v.minor <= 4 };
  if (v.major === 5 && v.minor === 2) return { family: "glm52", known: true };
  if (atLeast(v, 4, 5)) return { family: "toggle", known: true };
  return { family: "none", known: true };
}

// 档位（off / low / medium / high，custom 已在上游折算）→ 智谱请求字段。
// 返回 { thinking?, reasoning_effort? }；空对象表示不发思考参数。
export function zhipuThinkingFields(model, effort) {
  const want = ["low", "medium", "high"].includes(effort) ? effort : "off";
  const fam = zhipuModelFamily(model);
  if (fam.family === "none") return {};
  if (fam.family === "toggle") return { thinking: { type: want === "off" ? "disabled" : "enabled" } };
  if (fam.family === "glm52") {
    if (want === "off") return { thinking: { type: "disabled" } };
    return { thinking: { type: "enabled" }, reasoning_effort: want === "high" ? "max" : "high" };
  }
  const allowed = fam.family === "learned" ? fam.efforts : LADDER;
  const target = { off: "low", low: "low", medium: "high", high: "max" }[want];
  const idx = LADDER.indexOf(target);
  const pick = allowed.includes(target)
    ? target
    : LADDER.slice(0, idx + 1).reverse().find((e) => allowed.includes(e)) || allowed[0];
  return { thinking: { type: "enabled" }, reasoning_effort: pick };
}

// 这个型号能不能真的关掉思考（小模型「自动」档、连接测试的 token 下限都看它）。
export function zhipuCanDisableThinking(model) {
  const { family } = zhipuModelFamily(model);
  return family === "glm52" || family === "toggle" || family === "none";
}

const EFFORT_NAME = Object.freeze({ low: "轻量思考（low）", high: "增强思考（high）", max: "深度思考（max）" });

// 设置页「思考 / 推理模式」下面那一行：当前模型实际收到什么。非智谱返回 null。
export function describeZhipuThinking(model) {
  const name = String(model || "").trim();
  if (!name) return null;
  const fam = zhipuModelFamily(name);
  const sent = (tier) => zhipuThinkingFields(name, tier).reasoning_effort;
  if (fam.family === "learned") {
    return `当前模型 ${name} 按接口报错学到的规则，只接受 ${fam.efforts.join("、")}，不能关闭思考：`
      + `「关闭」「低」按${EFFORT_NAME[sent("low")]}发送，「中」按${EFFORT_NAME[sent("medium")]}，「高」按${EFFORT_NAME[sent("high")]}。`;
  }
  if (fam.family === "effort3" && fam.known) {
    return `当前模型 ${name} 不能关闭思考：「关闭」「低」都按轻量思考（low）发送，「中」为增强思考（high），「高」为深度思考（max）。`;
  }
  if (fam.family === "effort3") {
    return `当前模型 ${name} 不在已知名单里，按智谱新型号的通用写法发送（「关闭」「低」为 low，「中」为 high，「高」为 max）；接口如果另有要求，会按它的报错自动改一次并记住。`;
  }
  if (fam.family === "glm52") {
    return `当前模型 ${name}：「关闭」为不思考，「低」「中」都按增强思考（high）发送，因为智谱对这一型号不区分低和中，「高」为深度思考（max）。`;
  }
  if (fam.family === "toggle" && fam.known) {
    return `当前模型 ${name} 只能开或关思考：「低」「中」「高」都只是开启，没有深浅之分。`;
  }
  if (fam.family === "toggle") {
    return `当前模型 ${name} 不在已知名单里：「关闭」发送关闭思考，「低」「中」「高」都只是开启；接口如果不认，会按它的报错自动改一次并记住。`;
  }
  return `当前模型 ${name} 不支持思考参数，这一项对它不起作用。`;
}
