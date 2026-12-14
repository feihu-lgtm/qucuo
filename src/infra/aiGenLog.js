// AI 生成记录（IndexedDB qucuo_memory.ai_generations）——全流程日志的持久层。
// ------------------------------------------------------------------
// 全流程追踪（turnMonitor）只在内存里留最近 40 个回合，刷新、读档就没了，导出存档也不带。
// 这里把每一次 AI 生成落成一条记录：只存输出全文与检索字段（类别、人名、时辰、地点、路由），
// 不存提示词与输入，控制体积。记录形状见 domain/rules/log/aiGenRecord.js。
//
// 写入是增量层：库打不开（无 IndexedDB、被别的标签页挡住升级）就只留在内存，
// 不报错、不阻断任何调用方。界面经 turnMonitor 的转出口读取与订阅（不新增跨层引用）。
import { memoryStoreOf } from "./memoryDb.js";
import { isVisibleInLineage } from "./lineageVisibility.js";

const STORE = "ai_generations";

let cache = []; // 内存里的全部记录（库里读出的 + 本次会话新记的，按 id 去重）
let loaded = false; // 库里的旧记录是否已并进 cache——早到的写入不能让人误以为已载入
let loading = null;
let version = 0;
const listeners = new Set();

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

/** 记一条生成记录（fire-and-forget；返回是否已落库）。 */
export async function addAiGenRecord(record) {
  if (!record || typeof record.id !== "string") return false;
  const i = cache.findIndex((r) => r.id === record.id);
  if (i >= 0) cache[i] = record; else cache.push(record);
  notify();
  return putAll([record]);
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
  version = 0;
  listeners.clear();
}
