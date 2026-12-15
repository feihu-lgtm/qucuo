// 心账「具体内容」交记账模型写：这一回合主角说了（做了）什么、此人回了什么。
// 不用正则从叙事里摘原话（说话人归属靠正则必有错记），只给模型主角的行动与本轮叙事，
// 由它按人回一句；正文里此人没开口就只写主角那一半。提示词注册在此，AI 调用在 engine/ports。
import { definePrompt } from "../prompt/registry.js";

export const LEDGER_DETAIL_MAX = 60;

export function parseLedgerDetail(text, names = []) {
  const allowed = new Set(names);
  const raw = String(text ?? "");
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return {};
  let obj = null;
  try { obj = JSON.parse(m[0]); } catch { return {}; }
  const src = obj && typeof obj.detail === "object" && obj.detail ? obj.detail : obj;
  const out = {};
  for (const [name, val] of Object.entries(src || {})) {
    if (!allowed.has(name) || typeof val !== "string") continue;
    const line = val.replace(/\s+/g, " ").trim();
    if (line) out[name] = line.length > LEDGER_DETAIL_MAX ? `${line.slice(0, LEDGER_DETAIL_MAX)}…` : line;
  }
  return out;
}

export function registerLedgerDetailCalls() {
  definePrompt("block", "ledger.detail.sys", {
    label: "心账具体内容系统指令",
    slot: "sys",
    text: () => `你是幕后记账的小账房。下面每个人这一回合都在心里记了一笔账，请按本轮叙事给每人补一句具体内容：主角说了或做了什么，此人回了哪一句。只依据叙事正文，不编造；此人在正文里没开口，就只写主角那一半；分不清是谁说的话，宁可不写。主角叫别人说什么、做什么（「叫爸爸」「跪下」这类吩咐），要写成你让此人如何，别写成你自己说了或做了这件事。主角称「你」，原话用直角引号「」包住，每句不超过四十字。只输出 JSON，不要解释、不要 markdown：
{"detail":{"人名":"一句具体内容"}}`,
  });
  definePrompt("block", "ledger.detail.user", {
    label: "本轮主角行动、叙事与新记的账",
    slot: "user",
    text: (ctx) => `【主角这一回合】${ctx.isTalk ? "开口说" : "所为"}：${ctx.cmd || "（无）"}

【本轮叙事】
${ctx.narration || "（无）"}

【这一回合新记的账】
${(ctx.entries || []).map((e) => `${e.who}：${[e.tag, e.summary].filter(Boolean).join("·") || "（无题）"}`).join("\n") || "（无）"}`,
  });
  definePrompt("call", "ledger.detail", {
    group: "async",
    label: "心账具体内容",
    execution: "async_background",
    route: "extraction",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "按本轮叙事给新心账补一句具体内容（主角说了什么、对方回了什么），不在名单里的人自动剔除",
    tokenLimitKey: "extraction",
    defaultMaxTokens: 600,
    join: "",
    blocks: ["ledger.detail.sys", "ledger.detail.user"],
    vet: (text, ctx) => ({ ok: true, value: parseLedgerDetail(text, (ctx.entries || []).map((e) => e.who)) }),
    offline: () => ({}),
  });
}

registerLedgerDetailCalls();
