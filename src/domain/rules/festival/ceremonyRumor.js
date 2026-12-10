// 盛事风声：玩家知道一场盛事的第三条路——主栏里有人开口提起（另两条是亲眼目睹、熟人来信，见 ceremonyKnowledge.js）。
// 有没有人提起由模型判（回合正文写完后一次后台小调用，走小模型渠道），不用正则猜；
// 代码只做两件确定性的事：挑出值得问的场次（正文里出现了它的主家、宾客或所在据点才问，省掉无谓调用），
// 以及把模型答的场次与人名对着名单校验后记进 varTree.世界.盛事知悉（via「风声」）。零编造。
import { definePrompt } from "../prompt/registry.js";
import { loadCopy } from "../../../copy/loadCopy.js";
import { ceremonyFacts, ceremonyKnownVia, runningCeremonies } from "./ceremonyKnowledge.js";

export const RUMOR_MAX_CANDIDATES = 4;

// 本回合值得问的场次：在办、玩家还不知道、正文里出现了它的主家 / 宾客 / 据点名
export function rumorCandidates(varTree, narration) {
  const text = String(narration || "");
  if (!text.trim()) return [];
  const out = [];
  for (const [id, cur] of runningCeremonies(varTree)) {
    if (ceremonyKnownVia(varTree, id, cur)) continue;
    const f = ceremonyFacts(id, cur, varTree);
    const names = [...f.hosts, ...f.guests, f.district].filter(Boolean);
    if (!names.some((n) => text.includes(n))) continue;
    out.push({ id, title: f.title, cause: f.cause, place: f.place, hosts: f.hosts, guests: f.guests });
    if (out.length >= RUMOR_MAX_CANDIDATES) break;
  }
  return out;
}

function tryParseObject(raw) {
  const s = raw.indexOf("{");
  if (s < 0) return null;
  const e = raw.lastIndexOf("}");
  try {
    const v = JSON.parse(e > s ? raw.slice(s, e + 1) : raw.slice(s));
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

// 只认名单里的场次、正文里真出现过的人名；同一场只取第一个提起的人
export function parseRumor(text, candidates = [], narration = "") {
  const obj = tryParseObject(String(text ?? "").trim());
  const ids = new Set(candidates.map((c) => c.id));
  const seen = new Set();
  const mentions = [];
  for (const m of Array.isArray(obj?.mentions) ? obj.mentions : []) {
    const id = typeof m?.id === "string" ? m.id.trim() : "";
    const by = typeof m?.by === "string" ? m.by.trim() : "";
    if (!ids.has(id) || seen.has(id) || !by || by.length > 16 || !String(narration).includes(by)) continue;
    seen.add(id);
    mentions.push({ id, by });
  }
  return { mentions };
}

// 记进盛事知悉：已知道的不覆盖（目睹 / 书信在先的保留原来由）
export function applyRumorMentions(varTree, mentions = [], time = 0) {
  if (!mentions.length) return varTree;
  const world = varTree?.世界 || {};
  const known = { ...(world.盛事知悉 || {}) };
  let changed = false;
  for (const { id, by } of mentions) {
    if (known[id] || !world.盛事?.[id]) continue;
    known[id] = { via: "风声", from: by, at: time };
    changed = true;
  }
  return changed ? { ...(varTree || {}), 世界: { ...world, 盛事知悉: known } } : varTree;
}

export function registerCeremonyRumorCalls() {
  definePrompt("block", "ceremony.rumor.sys", {
    label: "盛事风声判定系统指令",
    slot: "sys",
    text: () => loadCopy("ceremonyRumor.sys.txt"),
  });
  definePrompt("block", "ceremony.rumor.user", {
    label: "本轮正文与待判盛事名单",
    slot: "user",
    text: (ctx) => {
      const list = (ctx.candidates || []).map((c) => {
        const guests = c.guests?.length ? `；宾客 ${c.guests.slice(0, 8).join("、")}` : "";
        return `- 编号 ${c.id}：${c.title}，${c.cause}，设在${c.place}；主家 ${c.hosts.join("、") || "不详"}${guests}`;
      }).join("\n");
      return `【盛事名单】\n${list || "（无）"}\n\n【本轮正文】\n${ctx.narration || "（无）"}`;
    },
  });
  definePrompt("call", "ceremony.rumor", {
    group: "async",
    label: "盛事风声判定",
    execution: "async_background",
    route: "extraction",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "判正文里有没有人提起名单内的盛事，场次与人名对名单和正文校验后才记账，失败静默跳过",
    tokenLimitKey: "extraction",
    defaultMaxTokens: 300,
    join: "",
    blocks: ["ceremony.rumor.sys", "ceremony.rumor.user"],
    vet: (text, ctx) => ({ ok: true, value: parseRumor(text, ctx.candidates || [], ctx.narration || "") }),
    offline: () => ({ mentions: [] }),
  });
}

registerCeremonyRumorCalls();
