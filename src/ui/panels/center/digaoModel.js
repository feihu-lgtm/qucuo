// 底稿：主栏次级菜单里看每一次 AI 调用「发出去什么、收回来什么」的全文拼凑（纯函数，单测覆盖）。
// 一次调用拼成一段：抬头（时辰、标签、路由、模型、用量、耗时）→ [System] 各块 → 输入各条 → [输出]。
// 记录与输出来自 AI 生成记录（随存档走）；提示词全文另存本机、只留最近 40 个回合，
// 滚出去的只剩抬头与输出，并注明提示词未保存。
import { queryTerms } from "./journalModel.js";

export const DIGAO_FILTERS = [
  { id: "main", label: "正文" },
  { id: "all", label: "全部" },
];

// 默认只看主叙事回合（turn.main）——一回合里心账、判定、润色等小调用很多，全摊开就淹没了正文那一次。
const isMainCall = (record) => record?.route === "turn.main";

const secs = (ms) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)}s` : "");

function tokenText(record) {
  if (record?.tokensIn == null && record?.tokensOut == null) return "";
  return `输入 ${record.tokensIn ?? "?"}　输出 ${record.tokensOut ?? "?"}`;
}

function contentText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part?.text === "string" ? part.text : JSON.stringify(part))).join("\n");
  }
  return content == null ? "" : JSON.stringify(content, null, 2);
}

export function callHeading(record) {
  return [
    record.clock || (Number.isFinite(record.turn) ? `第${record.turn}回合` : ""),
    `${record.label || record.route}（${record.route}）`,
    record.model,
    tokenText(record),
    secs(record.ms),
    record.ok === false ? "失败" : "",
  ].filter(Boolean).join(" · ");
}

// 系统提示词：字符串原样；酒馆分块形状 [{ content, tavernLabel?, tavernBlock? }] 逐块标名。
function systemSections(system) {
  if (system == null || system === "") return [];
  if (Array.isArray(system)) {
    return system.map((block) => `[System · ${block?.tavernLabel || block?.tavernBlock || block?.role || "system"}]\n${contentText(block?.content)}`);
  }
  return [`[System]\n${contentText(system)}`];
}

/** 一次调用的全文拼凑。prompt 为 null 表示提示词没存（或已滚出保留窗口）。 */
export function assembleCall(record, prompt, { keepTurns = 40 } = {}) {
  const parts = [`=== ${callHeading(record)}`];
  if (prompt) {
    parts.push(...systemSections(prompt.system));
    for (const message of prompt.messages || []) parts.push(`[${message?.role || "user"}]\n${contentText(message?.content)}`);
  } else {
    parts.push(`[提示词] 未保存（本机只保留最近 ${keepTurns} 个回合的提示词全文）`);
  }
  if (record.ok === false && record.error) parts.push(`[报错]\n${record.error}`);
  if (record.output) parts.push(`[输出]\n${record.output}${record.truncated ? `\n（原文 ${record.truncated} 字，只存了前 ${record.output.length} 字）` : ""}`);
  return parts.join("\n\n");
}

function matches(record, terms) {
  if (!terms.length) return true;
  const hay = [record.label, record.route, record.category, record.model, record.clock, record.place, record.output, record.error,
    ...(Array.isArray(record.names) ? record.names : [])].filter(Boolean).join("\n").toLowerCase();
  return terms.every((term) => hay.includes(term));
}

/**
 * 按回合分块（同一回合的调用并在一块，时间先后与主栏一致）。
 * filter：main 只看主叙事 / all 全部；query：空格分词同时命中（标签、人名、类别、输出全文）。
 * 不检索时只留最近 limit 块；检索时先全量筛再截。
 */
export function buildDigao(records, { filter = "main", query = "", limit = 40 } = {}) {
  const terms = queryTerms(query);
  const blocks = [];
  let current = null;
  for (const record of records || []) {
    if (!record || typeof record !== "object") continue;
    if (filter === "main" && !isMainCall(record)) continue;
    if (!matches(record, terms)) continue;
    const key = `${record.branchId || ""}|${Number.isFinite(record.turn) ? record.turn : "x"}`;
    if (!current || current.turnKey !== key) {
      current = { key: `d${blocks.length}`, turnKey: key, clock: record.clock || "", calls: [] };
      blocks.push(current);
    }
    current.calls.push(record);
  }
  return blocks.slice(-limit).map(({ turnKey: _k, ...block }) => block);
}
