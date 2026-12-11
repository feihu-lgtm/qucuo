// ============================================================================
// 人物旧账·叶子核心（npcLedgerCore）—— 纯读/归一化函数零依赖，挂在 varTree.角色[name].旧账
// ----------------------------------------------------------------------------
// 记的是"这个人与少侠之间的客观旧账"：恩怨、人情、承诺、怒气缘由。
// 由回合末的记账调用（domain/memory/bookkeep.js）逐轮追加，
// 旁白/私语需要时可取出念给当事人听（"你忘了？上月你在村口……"）。
// 纯函数、不可变更新，旧存档没有该字段也能正常读写。
// ============================================================================


export const LEDGER_MAX_LINES = 5; // 每人最多留 5 条，旧的先滚
export const LEDGER_LINE_MAX = 40; // 每条最多 40 字

// ── WO-21A 五类心账兼容层（varTree.角色[name].心账）─────────────────────
export const HEART_LEDGER_TAGS = Object.freeze(["恩", "怨", "欠", "诺", "见"]);
export const LEGACY_HEART_LEDGER_TAG_MAP = Object.freeze({ 谊: "恩", 隙: "怨", 和: "见" });
const HEART_TAG_SET = new Set(HEART_LEDGER_TAGS);

export function isValidHeartLedgerTag(tag) {
  return typeof tag === "string" && HEART_TAG_SET.has(tag.trim());
}

export function normalizeHeartLedgerTag(rawTag) {
  const clean = typeof rawTag === "string" ? rawTag.trim() : "";
  if (HEART_TAG_SET.has(clean)) return { tag: clean, known: true, migratedFrom: null };
  if (clean && Object.prototype.hasOwnProperty.call(LEGACY_HEART_LEDGER_TAG_MAP, clean)) {
    return { tag: LEGACY_HEART_LEDGER_TAG_MAP[clean], known: true, migratedFrom: clean };
  }
  return { tag: clean || "未归类", known: false, migratedFrom: null };
}

/**
 * 归一化读取某 NPC 的心账列表：
 *   - 兼容旧值 谊→恩、隙→怨、和→见，以及 { kind, reason } 与 { tag, summary } 两种结构；
 *   - unknown 旧类目保留可读不崩，isKnownTag 为 false；
 *   - 统一输出预留结构 { id, tag, summary, chunkId, turn, place, witnesses, isKnownTag, legacyTag }，
 *     无 chunkId 的旧账保留展示。
 * @param {unknown} rawEntries
 * @returns {Array<{id: string, tag: string, summary: string, chunkId: string|null, turn: number, place: string, witnesses: string[], isKnownTag: boolean, legacyTag: string|null}>}
 */
export function normalizeLedgerEntries(rawEntries) {
  if (!Array.isArray(rawEntries)) return [];
  const out = [];
  rawEntries.forEach((entry, idx) => {
    if (!entry) return;
    if (typeof entry === "string") {
      const text = entry.trim();
      if (!text) return;
      out.push({ id: `hl_legacy_${idx}`, tag: "见", summary: text, chunkId: null, turn: 0, place: "", witnesses: [], isKnownTag: true, legacyTag: null });
      return;
    }
    if (typeof entry !== "object") return;
    const turn = Number.isFinite(entry.turn) ? entry.turn : 0;
    const { tag, known, migratedFrom } = normalizeHeartLedgerTag(entry.tag ?? entry.kind);
    const summary = String(entry.summary ?? entry.reason ?? "").trim();
    const chunkId = typeof entry.chunkId === "string" && entry.chunkId.trim() ? entry.chunkId.trim() : null;
    const place = typeof entry.place === "string" ? entry.place.trim() : "";
    const id = typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : `hl_${turn}_${idx}`;
    // witnesses 仅透传不改写：materializeFacts 写径已带该字段，读侧丢不得。
    const witnesses = Array.isArray(entry.witnesses) ? entry.witnesses.filter((w) => typeof w === "string" && w.trim()) : [];
    // 具体内容与解开状态读侧也得带上：只读四字缘由（「恩——搭话投机」）等于什么都没记住（小狐狸实测）
    const detail = typeof entry.detail === "string" ? entry.detail.trim() : "";
    const delta = Number.isFinite(entry.delta) ? entry.delta : null;
    const resolved = entry.resolved === true;
    const resolvedTurn = Number.isFinite(entry.resolvedTurn) ? entry.resolvedTurn : null;
    const resolveWhy = typeof entry.resolveWhy === "string" ? entry.resolveWhy.trim() : "";
    out.push({ id, tag, summary, chunkId, turn, place, witnesses, isKnownTag: known, legacyTag: migratedFrom, detail, delta, resolved, resolvedTurn, resolveWhy });
  });
  return out;
}

/**
 * 构造可写入的 WO-21A 心账条目：新写口仅允许 恩/怨/欠/诺/见 五类，
 * 旧类目（谊/隙/和）与未知类目均拒绝写入并返回 null。
 */
export function createHeartLedgerEntry(entry = {}) {
  const tag = typeof entry?.tag === "string" ? entry.tag.trim() : "";
  if (!isValidHeartLedgerTag(tag)) return null;
  const summary = String(entry.summary ?? entry.reason ?? "").trim();
  const turn = Number.isFinite(entry.turn) ? entry.turn : 0;
  const place = typeof entry.place === "string" ? entry.place.trim() : "";
  const chunkId = typeof entry.chunkId === "string" && entry.chunkId.trim() ? entry.chunkId.trim() : null;
  const id = typeof entry.id === "string" && entry.id.trim() ? entry.id.trim() : `hl_${turn}_${tag}_${summary.slice(0, 8) || "item"}`;
  // witnesses 最小扩展（WO-21B）：写径已带见证人，读侧 normalize 也透传——
  // 缺失时安全默认空数组，不改变旧读兼容。
  const witnesses = Array.isArray(entry.witnesses) ? entry.witnesses.filter((w) => typeof w === "string" && w.trim()) : [];
  // delta：这一笔当时实际改了多少好感——误会解开时据此回补（只记实际落账的数，封顶吃掉的不算）
  const delta = Number.isFinite(entry.delta) && entry.delta !== 0 ? entry.delta : null;
  return { id, tag, summary, chunkId, turn, place, witnesses, ...(delta != null ? { delta } : {}) };
}

/** 一笔账写成人话：有具体内容写具体内容，没有才退回四字缘由。 */
export function heartEntryText(e) {
  return (e?.detail || e?.summary || "").trim();
}

/** 还压在心上的账：解开了的怨不算（恩、欠、诺、见本就不解开，全数留着）。 */
export function activeHeartEntries(entries = []) {
  return entries.filter((e) => !(e?.tag === "怨" && e?.resolved));
}

// id 冲突去重（WO-21B Review）：同回合同类同简述的反复搭话会产出相同 hl id
// （hl_<turn>_<tag>_<summary8>），CharacterDetail 以 id 作 row key——切类目时
// 上一类目行残留。按既有条目计数确定性加 #n 后缀，纯函数不引随机。
export function dedupeHeartLedgerId(entry, existing = []) {
  if (!entry?.id) return entry;
  const ids = new Set((Array.isArray(existing) ? existing : []).map((e) => e?.id));
  if (!ids.has(entry.id)) return entry;
  let n = 2;
  while (ids.has(`${entry.id}#${n}`)) n += 1;
  return { ...entry, id: `${entry.id}#${n}` };
}

// 单人心账上限（WO-21B roadmap）：超出淘汰最旧，防无限增生
export const HEART_LEDGER_MAX_ENTRIES = 16;
export function capHeartLedgerEntries(entries, max = HEART_LEDGER_MAX_ENTRIES) {
  const list = Array.isArray(entries) ? entries : [];
  return list.length > max ? list.slice(list.length - max) : list;
}


export function groupHeartLedgerByTag(entries = []) {
  const groups = { 恩: [], 怨: [], 欠: [], 诺: [], 见: [] };
  const unknown = [];
  for (const item of entries || []) {
    if (item && HEART_TAG_SET.has(item.tag)) groups[item.tag].push(item);
    else if (item) unknown.push(item);
  }
  return { groups, unknown };
}

const EMPTY_LEDGER = Object.freeze({ lines: [], updatedTurn: 0 });

/**
 * 读取某 NPC 的旧账。旧存档/无账目时返回空账本 { lines: [], updatedTurn: 0 }。
 * @param {object} varTree
 * @param {string} name   NPC 名
 * @returns {{lines: string[], updatedTurn: number}}
 */
export function getLedger(varTree, name) {
  const raw = varTree?.角色?.[name]?.旧账;
  if (!raw || typeof raw !== "object") return { ...EMPTY_LEDGER, lines: [] };
  const lines = Array.isArray(raw.lines)
    ? raw.lines.filter((l) => typeof l === "string" && l.trim())
    : [];
  const updatedTurn = Number.isFinite(raw.updatedTurn) ? raw.updatedTurn : 0;
  return { lines, updatedTurn };
}

