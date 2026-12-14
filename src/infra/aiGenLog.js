// AI 生成记录（IndexedDB qucuo_memory.ai_generations）——全流程日志的持久层。
// ------------------------------------------------------------------
// 全流程追踪（turnMonitor）只在内存里留最近 40 个回合，刷新、读档就没了，导出存档也不带。
// 这里把每一次 AI 生成落成一条记录：输出全文与检索字段（类别、人名、时辰、地点、路由），
// 记录形状见 domain/rules/log/aiGenRecord.js，随存档导出。
// 提示词全文（系统提示词各块 + 输入消息）另存一张表 ai_prompts，与记录同 id：
// 只在本机、不进存档导出，按「时间线分支 + 回合」滚动只留最近 PROMPT_KEEP_TURNS 个回合（主栏「底稿」读它）。
//
// 写入是增量层：库打不开（无 IndexedDB、被别的标签页挡住升级）就只留在内存，
// 不报错、不阻断任何调用方。界面经 turnMonitor 的转出口读取与订阅（不新增跨层引用）。
import { memoryStoreOf } from "./memoryDb.js";
import { isVisibleInLineage } from "./lineageVisibility.js";

const STORE = "ai_generations";
const PROMPT_STORE = "ai_prompts";
export const PROMPT_KEEP_TURNS = 40;

let cache = []; // 内存里的全部记录（库里读出的 + 本次会话新记的，按 id 去重）
let loaded = false; // 库里的旧记录是否已并进 cache——早到的写入不能让人误以为已载入
let loading = null;
let version = 0;
const listeners = new Set();
let promptIds = null; // 已存提示词的记录 id（只读键，不读正文）；null = 还没从库里读过

function notify() {
  version += 1;
  for (const fn of [...listeners]) {
    try { fn(); } catch { /* 订阅方异常不影响写入 */ }
  }
}

async function readAllFromDb() {
  try {
    const store = await memoryStoreOf("readonly", STORE);
    return await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putAll(records) {
  try {
    const store = await memoryStoreOf("readwrite", STORE);
    await Promise.all(records.map((record) => new Promise((resolve, reject) => {
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    })));
    return true;
  } catch {
    return false;
  }
}

function ensureLoaded() {
  if (loaded) return Promise.resolve(cache);
  if (!loading) {
    loading = readAllFromDb().then((rows) => {
      // 载入前后本次会话已记下的（cache 里）以内存为准，库里同 id 的旧值不覆盖它
      const merged = new Map(rows.filter((r) => r && r.id).map((r) => [r.id, r]));
      for (const r of cache) merged.set(r.id, r);
      cache = [...merged.values()];
      loaded = true;
      loading = null;
      notify();
      return cache;
    });
  }
  return loading;
}

const byTime = (a, b) => (a.ts ?? 0) - (b.ts ?? 0) || String(a.id).localeCompare(String(b.id));

/**
 * 记一条生成记录（fire-and-forget；返回是否已落库）。
 * prompt：这次调用的提示词全文 { system, messages }，另存 ai_prompts 并滚动裁剪。
 */
export async function addAiGenRecord(record, { prompt } = {}) {
  if (!record || typeof record.id !== "string") return false;
  const i = cache.findIndex((r) => r.id === record.id);
  if (i >= 0) cache[i] = record; else cache.push(record);
  notify();
  const ok = await putAll([record]);
  if (prompt && (prompt.system != null || Array.isArray(prompt.messages))) {
    await savePrompt(record.id, prompt);
    await prunePrompts();
  }
  return ok;
}

// ── 提示词全文 ───────────────────────────────────────
function plain(value) {
  try { return JSON.parse(JSON.stringify(value ?? null)); } catch { return null; }
}

async function loadPromptIds() {
  if (promptIds) return promptIds;
  try {
    const store = await memoryStoreOf("readonly", PROMPT_STORE);
    const keys = await new Promise((resolve, reject) => {
      const req = store.getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    promptIds = new Set(keys.map(String));
  } catch {
    promptIds = new Set();
  }
  return promptIds;
}

async function savePrompt(id, prompt) {
  const ids = await loadPromptIds();
  try {
    const store = await memoryStoreOf("readwrite", PROMPT_STORE);
    await new Promise((resolve, reject) => {
      const req = store.put({ id, system: plain(prompt.system), messages: plain(prompt.messages) || [] });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    ids.add(id);
  } catch { /* 库打不开：提示词就不存，记录本身不受影响 */ }
}

async function deletePrompts(ids) {
  if (!ids.length) return;
  try {
    const store = await memoryStoreOf("readwrite", PROMPT_STORE);
    await Promise.all(ids.map((id) => new Promise((resolve) => {
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    })));
    for (const id of ids) promptIds?.delete(id);
  } catch { /* 删不掉下次再裁 */ }
}

// 滚动裁剪：按「时间线分支 + 回合」分组，以组内最新一次调用的时间排序，只留最近 PROMPT_KEEP_TURNS 组。
// 找不到对应记录的孤儿提示词（记录没写成）一并删掉。
async function prunePrompts() {
  const all = await ensureLoaded();
  const ids = await loadPromptIds();
  const byId = new Map(all.map((r) => [r.id, r]));
  const keyOf = (r) => `${r.branchId || ""}|${r.turn ?? "x"}`;
  const latest = new Map();
  for (const id of ids) {
    const r = byId.get(id);
    if (r) latest.set(keyOf(r), Math.max(latest.get(keyOf(r)) ?? -Infinity, r.ts ?? 0));
  }
  if (latest.size <= PROMPT_KEEP_TURNS && [...ids].every((id) => byId.has(id))) return;
  const keep = new Set([...latest.entries()].sort((a, b) => b[1] - a[1]).slice(0, PROMPT_KEEP_TURNS).map(([k]) => k));
  await deletePrompts([...ids].filter((id) => !byId.has(id) || !keep.has(keyOf(byId.get(id)))));
}

/** 读一条记录的提示词全文 { id, system, messages }；没存或已滚出 40 个回合返回 null。 */
export async function getAiPrompt(id) {
  if (!id) return null;
  try {
    const store = await memoryStoreOf("readonly", PROMPT_STORE);
    return await new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

/** 批量写入（导入存档时还原生成记录；按 id 幂等）。 */
export async function importAiGenRecords(records) {
  const rows = (Array.isArray(records) ? records : []).filter((r) => r && typeof r.id === "string");
  if (!rows.length) return 0;
  await ensureLoaded();
  const ids = new Map(cache.map((r, i) => [r.id, i]));
  for (const r of rows) {
    if (ids.has(r.id)) cache[ids.get(r.id)] = r; else { ids.set(r.id, cache.length); cache.push(r); }
  }
  notify();
  await putAll(rows);
  return rows.length;
}

/**
 * 读生成记录，按时间先后。给了 lineage 就只留这份存档时间线上发生过的
 * （读档/回滚分叉出去的生成不混进来）；不给则全量。
 */
export async function getAiGenRecords({ lineage, currentTurn } = {}) {
  const all = await ensureLoaded();
  const rows = Array.isArray(lineage) && lineage.length
    ? all.filter((r) => isVisibleInLineage(r, lineage, currentTurn))
    : [...all];
  return rows.sort(byTime);
}

/** 订阅生成记录的变化（新记一条、载入完成、导入）；返回退订函数。 */
export function subscribeAiGen(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAiGenVersion() {
  return version;
}

// 测试用：清空内存缓存（fake-indexeddb 每用例新建库）
export function _resetAiGenLogForTest() {
  cache = [];
  loaded = false;
  loading = null;
  promptIds = null;
  version = 0;
  listeners.clear();
}
