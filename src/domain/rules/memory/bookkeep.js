// ============================================================================
// 记账（bookkeep）—— 回合末的后台小模型调用，四阶段的最后一棒
// ----------------------------------------------------------------------------
// 主模型只负责叙事；叙事写完后，这个便宜的调用把"值得留下的事"落成：
//   ledger：在场 NPC 的旧账新条目，每人每轮至多一句，经 bookkeepToPatches
//   写进 varTree.角色[name].旧账（npcLedger.js 产 patch，applyPatches 统一提交）。
// AI 关/失败一律返回空账，绝不抛错——记账是锦上添花，丢一轮不碍事。
// ============================================================================

import { definePrompt } from "../prompt/registry.js";
import { ledgerToPatches, LEDGER_LINE_MAX } from "./npcLedger.js";

const EMPTY_RESULT = { ledger: {} };

function clampLine(s, max) {
  const t = typeof s === "string" ? s.trim() : "";
  if (!t) return "";
  return t.length > max ? t.slice(0, max) : t;
}

// 从 AI 回复里挖出最像答案的那个 JSON 对象；截断/缺尾时返回 null 走字段级打捞。
function tryParseObject(raw) {
  const s = raw.indexOf("{");
  if (s < 0) return null;
  const e = raw.lastIndexOf("}");
  const candidate = e > s ? raw.slice(s, e + 1) : raw.slice(s);
  try {
    const v = JSON.parse(candidate);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

// 截断回复的兜底：按人名正则抠 "名":[ ... ]，数组没闭合就只收里面完整的 "..."
function salvageLedgerLines(raw, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = raw.match(new RegExp(`"${esc}"\\s*:\\s*\\[([^\\]]*)`));
  if (!m) return [];
  const inner = m[1];
  try {
    const arr = JSON.parse(`[${inner}]`);
    return Array.isArray(arr) ? arr : [];
  } catch {
    const lines = [];
    for (const sm of inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)) lines.push(sm[1]);
    return lines;
  }
}

function firstLine(val) {
  const cand = Array.isArray(val) ? val[0] : val;
  return clampLine(cand, LEDGER_LINE_MAX);
}

/**
 * 解析记账回复 → { ledger:{人名:[一句]} }。
 * 不在场的人丢掉、每人只收第一句、行长截 40 字、垃圾输入返回空账；永不抛错。
 * @param {string} text          AI 原始回复
 * @param {string[]} presentNames 本轮在场 NPC 名（白名单）
 */
// 名单里的短名被叙事里另一个更长的人名「盖住」：叙事里这个短名只作为别人全名的开头出现
//（存档实录：广汉的丐帮「多吉」在场，叙事写的是坠马的萨迦信使「多吉强巴」，账记到了多吉头上）。
// 只认 otherNames 里登记过的长名，删掉长名后叙事里不再有短名，才判定这条账记错了人。
export function shadowedByLongerName(name, narration, otherNames = []) {
  const text = String(narration || "");
  if (!name || !text.includes(name)) return false;
  const longer = [...new Set(otherNames)].filter((m) => typeof m === "string" && m !== name && m.startsWith(name) && text.includes(m));
  if (!longer.length) return false;
  let rest = text;
  for (const m of longer.sort((a, b) => b.length - a.length)) rest = rest.split(m).join("");
  return !rest.includes(name);
}

export function parseBookkeep(text, presentNames = [], { narration = "", otherNames = [] } = {}) {
  const raw = String(text ?? "").trim();
  if (!raw) return { ...EMPTY_RESULT, ledger: {} };

  const allowed = new Set(
    (Array.isArray(presentNames) ? presentNames : []).filter((n) => typeof n === "string" && n),
  );
  const obj = tryParseObject(raw);

  const ledger = {};
  const src = obj && typeof obj.ledger === "object" && obj.ledger ? obj.ledger : null;
  if (src) {
    for (const [name, val] of Object.entries(src)) {
      if (!allowed.has(name)) continue;
      if (shadowedByLongerName(name, narration, otherNames)) continue;
      const line = firstLine(val);
      if (line) ledger[name] = [line];
    }
  } else {
    for (const name of allowed) {
      const line = firstLine(salvageLedgerLines(raw, name));
      if (line) ledger[name] = [line];
    }
  }
  return { ledger };
}

export function registerBookkeepCalls() {
  definePrompt("block", "bookkeep.turn.sys", {
    label: "回合记账系统指令",
    slot: "sys",
    text: () => `你是幕后记账的小账房。看完这一轮发生的事，只输出在场人物值得留下的增量旧账 JSON，不要解释、不要 markdown：
{"ledger":{"人名":["一句≤40字的新账"]}}
- ledger：只给在场人物记旧账（恩怨、人情、承诺、怒气缘由），每人至多一句新账，没有新事就输出 {"ledger":{}}；只能写在场名单里的人。名单里的名字要和叙事里的人全名对上：叙事里的人名只是开头几个字和名单里的人相同（名单是「多吉」、叙事写「多吉强巴」），那是另一个人，不许记到名单里这个人头上。
- 一律用"少侠"称呼玩家角色，不要用"你/我/玩家"。`,
  });

  definePrompt("block", "bookkeep.turn.user", {
    label: "本轮叙事与在场人物旧账",
    slot: "user",
    text: (ctx) => {
      const names = ctx.presentNames || [];
      const ledgers = ctx.ledgers || {};
      const ledgerBlock = names
        .map((n) => {
          const lines = (ledgers[n] || []).map((l) => `  · ${l}`).join("\n");
          return `${n}${lines ? `\n${lines}` : "（无旧账）"}`;
        })
        .join("\n");
      return `回合数：${ctx.turn ?? 0}
在场人物：${names.join("、") || "（无）"}

【本轮结算】
${ctx.settleSummary || "（无）"}

【本轮叙事】
${ctx.narration || "（无）"}

【各人物旧账（已入账的，不要重复记）】
${ledgerBlock || "（无）"}`;
    },
  });

  definePrompt("call", "bookkeep.turn", {
    group: "async",
    label: "回合记账",
    execution: "async_background",
    route: "extraction",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "提取在场 NPC 增量旧账，不合法名单自动剔除",
    tokenLimitKey: "extraction",
    defaultMaxTokens: 1200,
    join: "",
    blocks: ["bookkeep.turn.sys", "bookkeep.turn.user"],
    vet: (text, ctx) => ({ ok: true, value: parseBookkeep(text, ctx.presentNames || [], { narration: ctx.narration, otherNames: ctx.otherNames || [] }) }),
    offline: () => ({ ledger: {} }),
  });
}

registerBookkeepCalls();

// runBookkeep 已上移到 engine/ports/bookkeep.js。

/**
 * 把记账结果里的各人物新账收成 Patch[]（每人一条旧账 merge patch，
 * 合并规则见 npcLedger.js），调用方统一经 applyPatches 提交。
 * memory 摘要只随 result 返回、不在这里落库，交既有小纸条管线去存。
 * @param {object} varTree     当前树（只读，用于合并既有账目）
 * @param {{memory: string, ledger: Object<string,string[]>}} result
 * @param {number} turn
 * @returns {object[]} Patch[]
 */
export function bookkeepToPatches(varTree, result, turn) {
  return Object.entries(result?.ledger || {})
    .flatMap(([name, lines]) => ledgerToPatches(varTree, name, lines, turn));
}
