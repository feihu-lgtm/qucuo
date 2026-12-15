// 存档系统：自动存档 + 手动多槽位存档
// ------------------------------------------------------------------
// 架构：Write-Through Cache（直写缓存）+ IndexedDB 后端 + localStorage 降级。
// 学自参考项目 storage-service.js。要点：
//   · 内存 _cache 是唯一的「读」来源 → 对外读 API 保持同步（loadAutoSave/loadSlot/listSlots）。
//   · 启动时 await init() 一次，把 IDB 全量灌进 _cache；此后读全部走内存、无需异步。
//   · 写：同步写 _cache + 异步 fire-and-forget 写 IDB + 尽力同步写 localStorage 降级兜底。
//   · IDB 不可用则自动降级到纯 localStorage。
//   · 写入一律 structuredClone 断开与调用方对象的共享引用，防串台（参考项目多次踩坑）。
// 迁移：init 时 IDB 若空，从旧 localStorage 键迁入；旧 localStorage 存档保留不删作安全兜底。
// 关页兜底：IDB 异步写关页来不及落盘，故 autoSave 顺带尽力同步写一份 LS；init 取 IDB 与 LS 较新者。

import { mirrorSaveWrite, mirrorSaveRemove } from "./storageDriver.js";
import { isVisibleInLineage } from "./lineageVisibility.js";

const AUTOSAVE_KEY = "wuxia_mud_autosave";       // 旧 localStorage 键（迁移/降级用）
const SLOTS_INDEX_KEY = "wuxia_mud_save_slots";
const SLOT_PREFIX = "wuxia_mud_slot_";

// ── IndexedDB（库 qucuo_saves，仓库 saves，主键 key）───────────────────────────
const DB_NAME = "qucuo_saves";
const DB_VERSION = 1;
const STORE = "saves";
const K_AUTOSAVE = "autosave";
const K_SLOTS_INDEX = "slots_index";
const slotKey = (id) => `slot:${id}`;

let _dbPromise = null;
function openDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("无 IndexedDB")); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "key" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}
function idbGetAll() {
  return openDb().then(db => new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  }));
}
function idbPut(key, value) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).put({ key, value });
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  }));
}
// 以事务提交为准的写（崩溃救援用：写完要立刻刷新页面，单条请求 onsuccess 还不等于落盘）
function idbPutCommitted(key, value) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({ key, value });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("IndexedDB 事务中止"));
  }));
}
function idbDel(key) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).delete(key);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  }));
}

// ── 内部状态 ──────────────────────────────────────────────────────────────────
let _cache = {};            // key → value（内存直写缓存，读的唯一来源）
let _idbAvailable = false;
let _initialized = false;

const _clone = (v) => { try { return structuredClone(v); } catch { return v; } };
function _lsGet(key) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; } }
function _lsSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
// WO-19：所有异步落盘写/删同时转发存储驱动镜像（local 档 no-op、cloud 档入队推送）。
// 内存 _cache 同步读源完全不变——驱动抽象只接管异步落盘这一层。
function _idbPutBg(key, value) { if (_idbAvailable) idbPut(key, value).catch(e => console.warn("[saves][IDB] 写入失败 " + key, e?.message || e)); mirrorSaveWrite(key, value); }
function _idbDelBg(key) { if (_idbAvailable) idbDel(key).catch(() => {}); mirrorSaveRemove(key); }

// ── 初始化（启动时 await 一次）───────────────────────────────────────────────
export async function init() {
  if (_initialized) return;
  try {
    const all = await idbGetAll();
    _idbAvailable = true;
    for (const rec of all) _cache[rec.key] = rec.value;

    // 迁移：IDB 里没有自动存档，但旧 localStorage 有 → 迁入。
    if (!_cache[K_AUTOSAVE]) {
      const legacy = _lsGet(AUTOSAVE_KEY);
      if (legacy) { _cache[K_AUTOSAVE] = legacy; _idbPutBg(K_AUTOSAVE, legacy); }
    } else {
      // 关页兜底：beforeunload 同步写的 LS 可能比上次异步 IDB 存档更新 → 取较新者。
      const legacy = _lsGet(AUTOSAVE_KEY);
      if (legacy && (legacy.savedAt || 0) > (_cache[K_AUTOSAVE].savedAt || 0)) { _cache[K_AUTOSAVE] = legacy; _idbPutBg(K_AUTOSAVE, legacy); }
    }
    // 迁移槽位索引 + 各槽位存档
    if (!_cache[K_SLOTS_INDEX]) {
      const idx = _lsGet(SLOTS_INDEX_KEY);
      if (Array.isArray(idx) && idx.length) {
        _cache[K_SLOTS_INDEX] = idx; _idbPutBg(K_SLOTS_INDEX, idx);
        for (const s of idx) { const snap = _lsGet(SLOT_PREFIX + s.id); if (snap) { _cache[slotKey(s.id)] = snap; _idbPutBg(slotKey(s.id), snap); } }
      }
    }
  } catch (e) {
    // IDB 整个不可用 → 纯 localStorage 降级：把旧键读进 _cache
    _idbAvailable = false;
    console.warn("[saves] IndexedDB 不可用，降级 localStorage:", e?.message || e);
    const legacy = _lsGet(AUTOSAVE_KEY);
    if (legacy) _cache[K_AUTOSAVE] = legacy;
    const idx = _lsGet(SLOTS_INDEX_KEY);
    if (Array.isArray(idx)) { _cache[K_SLOTS_INDEX] = idx; for (const s of idx) { const snap = _lsGet(SLOT_PREFIX + s.id); if (snap) _cache[slotKey(s.id)] = snap; } }
  }
  _initialized = true;
}

// state 快照结构
export function buildSnapshot({ preset, room, char, dao, skills, inv, log, convo, exp, pot, flags, mapData, time, narrator, varTree, claimedMilestones, questProgress, questEvidenceBackfilled, deposit, depositedAt, pledgedItems, persuasionProgress, innerRoomName, companionState, squares, roomMap, roomCache, dungeonRun, npcState, proseLineage, proseSeq, prepSeeds, paomaFestival, rngState = null, roadEventPending = null, roundNotes }) {
  return {
    version: 1,
    savedAt: Date.now(),
    rngState,
    preset: { id: preset.id, name: preset.name },
    room, char, dao, skills, inv, log, convo, exp, pot, flags, mapData, time, narrator, varTree,
    // 地宫内层地图 run 快照（checkpoint 持久化通路）：mapRun 状态机产出的纯 JSON 态，
    // 由接线层在进地宫时挂上；老存档无此字段，读档按 null 兜底，不影响兼容。
    dungeonRun: dungeonRun || null,
    // NPC 随身交易账（设计稿 §3）：{[npcId]:{trade:{sold,bought}}}，纯 JSON 可序列化；
    // 老存档无此字段按空集兜底。
    npcState: npcState || {},
    // 内层箱庭位置（本轮补）：此前快照只存 room.name（外层据点），没存玩家站在据点内的
    // 哪个房间。于是读档/组件重挂载后，内层位置一律被重置回据点锚点——表现为"人明明在
    // 玉石料场，一动就从镇口起步"。老存档没有这个字段，读档时按锚点兜底，不影响兼容。
    innerRoomName: innerRoomName ?? null,
    claimedMilestones: claimedMilestones ? Array.from(claimedMilestones) : [],
    questProgress: questProgress || {},
    // 补证迁移一次性戳：必须落盘——否则读档后戳丢、迁移再跑一遍，
    // 典当/变卖的证物每次读档重新铸出（典当套现循环的 Review 实证）。
    questEvidenceBackfilled: questEvidenceBackfilled || false,
    deposit: deposit || 0, depositedAt: depositedAt || null, pledgedItems: pledgedItems || [],
    persuasionProgress: persuasionProgress || {},
    // 伙伴系统（本轮新增）：雪豹的解锁/出战状态。老存档没有这个字段，读档时由
    // MudRPG.jsx 用 companion.js 的 initCompanionState() 兜底，不影响兼容。
    companionState: companionState || null,
    // 原文段落谱系（WO-18）：读档按需分叉的根基，必须随快照存取
    proseLineage: proseLineage ?? null,
    proseSeq: proseSeq ?? 0,
    // 后台备料缓存（WO-24A）：是缓存不是事实，随档持久化省得重备；
    // 老存档无此字段按空数组兜底，失效种由 upsert/valid 查询自然剔除。
    prepSeeds: Array.isArray(prepSeeds) ? prepSeeds : [],
    // 跑马大会系统状态（#752 U6）：权威值/届数/子夜防重——系统账不是 AI mvu 可写区，
    // 老存档无此字段按 null 兜底，读档由 useAutosave 回初始形状（权威 60）。
    paomaFestival: paomaFestival || null,
    // 地图格子（扫雷式预埋）：各据点当日预跑的到达文本/埋物/路遇。老存档无此字段，
    // 读档时按空表兜底，开局预跑会重新掷骰写文，不影响兼容。
    squares: squares || null,
    // 据点房间缓存（roomMapRef）：每个已到访据点的 npcs/items 快照，回访时走纯前端
    // 快速通道。老存档无此字段，读档时只含当前房间，其余据点首次回访走 AI 建场，不影响兼容。
    // WO-06：store 键名为 roomCache，快照格式沿用 roomMap（读档链兼容不变）
    roomMap: roomMap || roomCache || null,
    // 路遇可行之事挂起账（B14）：玩家未抉的抉择随档持久——老存档无此字段读档按 null 兜底。
    roadEventPending: roadEventPending || null,
    // 回合批语快照（夜色精修 §三）：随档走，appendRoundNote 已按 ROUND_NOTES_CAP 裁剪有界；
    // 老存档无此字段读档按空表兜底。
    roundNotes: roundNotes || {},
  };
}

// ── 自动存档（同步返回 {ok}：写内存必成，IDB 异步兜底）─────────────────────────
export function autoSave(snapshot) {
  const snap = _clone(snapshot);
  _cache[K_AUTOSAVE] = snap;
  _idbPutBg(K_AUTOSAVE, snap);
  // 尽力同步写一份 LS 作关页兜底；超额（5MB）就跳过，不视为失败——IDB 才是主存储。
  _lsSet(AUTOSAVE_KEY, snap);
  return { ok: true };
}

export function loadAutoSave() { return _cache[K_AUTOSAVE] || null; }

export function clearAutoSave() {
  delete _cache[K_AUTOSAVE];
  _idbDelBg(K_AUTOSAVE);
  try { localStorage.removeItem(AUTOSAVE_KEY); } catch { /* */ }
}

// 关页同步兜底（IDB 异步写来不及落盘时，靠这份 LS 兜住最新一轮）
export function flushLocalBackup(snapshot) { _lsSet(AUTOSAVE_KEY, snapshot); }

// ── 手动多槽位 ────────────────────────────────────────────────────────────────
function getSlotsIndex() { return _cache[K_SLOTS_INDEX] || []; }
function setSlotsIndex(index) { _cache[K_SLOTS_INDEX] = index; _idbPutBg(K_SLOTS_INDEX, index); _lsSet(SLOTS_INDEX_KEY, index); }

export function listSlots() { return getSlotsIndex().slice().sort((a, b) => b.savedAt - a.savedAt); }

function slotEntry(id, snap, label, { rescueKind = "" } = {}) {
  // rescueKind：只有崩溃救援自己写的留存槽才带（手动存档、文件导入一律不带），清理旧留存只认它
  return { id, label: label || `存档 ${new Date(snap.savedAt).toLocaleString()}`, savedAt: snap.savedAt, presetName: snap.preset.name, ...(rescueKind ? { rescueKind } : {}) };
}

export function saveToSlot(snapshot, label) {
  const id = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const snap = _clone(snapshot);
  const entry = slotEntry(id, snap, label);
  _cache[slotKey(id)] = snap;
  _idbPutBg(slotKey(id), snap);
  _lsSet(SLOT_PREFIX + id, snap); // 尽力 LS 兜底（超额跳过）
  const index = getSlotsIndex().slice();
  index.push(entry);
  setSlotsIndex(index);
  return id;
}

// ── 可确认落盘的写（崩溃救援）────────────────────────────────────────────────
// 刷新后读得回才算写成：IDB 可用时以事务提交为准（自动存档另认 LS，init 会取较新的那份），
// IDB 不可用时以 LS 写成为准。返回 false 时调用方不得刷新页面。
async function _persistDurably(key, value, lsKey, { lsCountsWithIdb = false } = {}) {
  _cache[key] = value;
  mirrorSaveWrite(key, value);
  const lsOk = lsKey ? _lsSet(lsKey, value) : false;
  if (!_idbAvailable) return lsOk;
  const idbOk = await idbPutCommitted(key, value).then(() => true, () => false);
  return idbOk || (lsCountsWithIdb && lsOk);
}

export async function autoSaveDurably(snapshot) {
  return _persistDurably(K_AUTOSAVE, _clone(snapshot), AUTOSAVE_KEY, { lsCountsWithIdb: true });
}

export async function saveToSlotDurably(snapshot, label, meta = {}) {
  const id = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const snap = _clone(snapshot);
  const snapOk = await _persistDurably(slotKey(id), snap, SLOT_PREFIX + id);
  const index = [...getSlotsIndex(), slotEntry(id, snap, label, meta)];
  const indexOk = await _persistDurably(K_SLOTS_INDEX, index, SLOTS_INDEX_KEY);
  return { ok: snapOk && indexOk, id };
}

export function loadSlot(id) { return _cache[slotKey(id)] || null; }

export function deleteSlot(id) {
  delete _cache[slotKey(id)];
  _idbDelBg(slotKey(id));
  try { localStorage.removeItem(SLOT_PREFIX + id); } catch { /* */ }
  setSlotsIndex(getSlotsIndex().filter(s => s.id !== id));
}

// ── 存档落盘导出 / 导入 ──
// 导出：把一个 snapshot 包成带标记的 JSON 文本，供 UI 下载成 .json 文件。
export function exportSave(snapshot, label) {
  return JSON.stringify({
    kind: "qucuo-save-export",
    version: 1,
    exportedAt: Date.now(),
    label: label || `存档 ${new Date(snapshot?.savedAt || Date.now()).toLocaleString()}`,
    snapshot,
  }, null, 2);
}

// WO-19 file 档整包导出：快照 + 原文段落库（prose_chunks 全量）+ AI 生成记录 + 导出版记。
// 异步是因为段落库在 IndexedDB 里只能异步读；导出文件自包含，换设备可完整还原。
// 生成记录（aiLog）只带这份存档时间线上发生过的，按时间先后、一条一行：
// 整个文件仍是合法 JSON，用 grep/编辑器搜人名、类别、时辰，一行就是一整条记录。
export async function exportFullSave(snapshot, label) {
  let prose = [];
  try {
    const { getAllProseChunks } = await import("./proseStore.js");
    const rawProse = await getAllProseChunks().catch(() => []);
    if (Array.isArray(rawProse) && Array.isArray(snapshot?.proseLineage) && snapshot.proseLineage.length) {
      prose = rawProse.filter((chunk) => isVisibleInLineage(chunk, snapshot.proseLineage, snapshot.time));
    } else {
      prose = rawProse;
    }
  } catch { prose = []; }
  let aiLog = [];
  try {
    const { getAiGenRecords } = await import("./aiGenLog.js");
    aiLog = await getAiGenRecords(Array.isArray(snapshot?.proseLineage) && snapshot.proseLineage.length
      ? { lineage: snapshot.proseLineage, currentTurn: snapshot.time }
      : {});
  } catch { aiLog = []; }
  const head = JSON.stringify({
    kind: "qucuo-save-export",
    version: 2,
    exportedAt: Date.now(),
    label: label || `存档 ${new Date(snapshot?.savedAt || Date.now()).toLocaleString()}`,
    snapshot,
    prose: Array.isArray(prose) ? prose : [],
  }, null, 2);
  const lines = (Array.isArray(aiLog) ? aiLog : []).map((record) => `    ${JSON.stringify(record)}`);
  // head 以「\n}」收尾：去掉它接上 aiLog 段再合上，aiLog 内每条记录各占一行
  return `${head.slice(0, -2)},\n  "aiLog": [${lines.length ? `\n${lines.join(",\n")}\n  ` : ""}]\n}`;
}

// 导入：从导出的 JSON 文本读回 snapshot，写进一个新槽位，返回新槽位 id。
// 兼容两种输入：① 我们导出的 {kind, snapshot} 包裹格式；② 直接是裸 snapshot。
export function importSave(jsonText) {
  const data = JSON.parse(jsonText);
  let snap = data && data.kind === "qucuo-save-export" ? data.snapshot : data;
  if (!snap || !snap.preset || !snap.char) throw new Error("这个文件不是有效的曲措乡存档。");
  const label = (data && data.label) ? `${data.label}（导入）` : "导入的存档";
  // 谱系重映射必须在 saveToSlot 之前——入槽即 structuredClone，事后改不进槽。
  const stamp0 = `imp${(snap.savedAt || 0).toString(36)}`;
  // 只带快照不带段落的导入文件（v1/裸包）不重映射谱系（Review）：重映射后分支名
  // 在库里没有任何段落，同机导出再导入反而看不到本就在浏览器里的原文回忆。
  // 无段落文件保持原谱系——同机 chunks 在原分支名下仍可见；跨机本来就没段落可丢。
  const hasProse = Array.isArray(data?.prose) && data.prose.length > 0;
  if (hasProse && Array.isArray(snap.proseLineage)) {
    snap = { ...snap, proseLineage: snap.proseLineage.map((e) => (e && e.b ? { ...e, b: `${e.b}_${stamp0}` } : e)) };
  }
  const id = saveToSlot(snap, label);
  // AI 生成记录一并还原：谱系重映射过（带段落的整包）就跟着换到同一个导入私域分支、id 加同一个戳——
  // 不覆盖本机记录，同文件重复导入幂等；没重映射的（v1/裸包，本就不带 aiLog）原样写回。
  if (Array.isArray(data?.aiLog) && data.aiLog.length) {
    const remapped = hasProse && Array.isArray(snap.proseLineage);
    const rows = data.aiLog
      .filter((r) => r && typeof r.id === "string")
      .map((r) => (remapped ? { ...r, id: `${r.id}_${stamp0}`, branchId: r.branchId ? `${r.branchId}_${stamp0}` : r.branchId } : r));
    void (async () => {
      try {
        const { importAiGenRecords } = await import("./aiGenLog.js");
        await importAiGenRecords(rows);
      } catch { /* 增量层静默降级 */ }
    })();
  }
  // v2 整包：原文段落库一并还原（fire-and-forget 静默降级——段落库是增量层，
  // 还原失败不阻断存档导入本身；put 按 id 幂等，重复导入不增生）。
  if (Array.isArray(data?.prose) && data.prose.length) {
    // 跨设备导入防互覆（Review）：段落 id/branchId 由共享分支+turn+seq 派生，
    // 两台设备各玩一段后 id 必然撞号——原样 put 会把本机段落覆成别机故事。
    // 导入一律重挂到独立导入分支、id 加导入戳后缀：不覆盖本机任何现有段落，
    // 重复导入同一文件仍幂等（后缀确定性）。
    // 分支一致重映射（Review 四轮根因终审）：导入段落 branchId 与 snapshot.proseLineage
    // 一起换到导入私域 `<orig>_<stamp>`——
    //   · 不串本机同分支：本机时间线与导入时间线在谱系层面就是两套，召回绝不混排；
    //   · 召回仍可见：读入该槽位时其谱系引用的正是重映射后的分支；
    //   · 绝不覆盖：chunk id 同戳重写，IDB keyPath 不撞本机任何段落；
    //   · 幂等：同文件再导入产出相同戳/id，put 覆盖自身不增生。
    const stamp = stamp0;
    const remapBranch = (b) => (typeof b === "string" && b ? `${b}_${stamp}` : b);
    void (async () => {
      try {
        const { addProseChunks } = await import("./proseStore.js");
        const out = [];
        for (const c of data.prose) {
          if (!c || typeof c.id !== "string") continue;
          out.push({ ...c, id: `${c.id}_${stamp}`, branchId: remapBranch(c.branchId) });
        }
        if (out.length) await addProseChunks(out);
      } catch { /* 增量层静默降级 */ }
    })();
  }
  return id;
}

// 尝试从自动存档恢复；找不到时返回 null，调用方 fallback 到 preset 默认值。
// 关键防御：如果存档是旧版本结构（比如缺少 neigong/waigong/special 字段），
// 直接判定为不兼容，丢弃存档而不是硬塞进新代码导致渲染崩溃。
// 这两个判定必须 export：MudRPG.applySnapshot（手动读槽位 + ↩回滚）也要用同一套
// 兼容标准，不能各写一份。此前它们是模块私有、MudRPG 却直接裸调用，
// 结果读档/回滚一点就 ReferenceError（见 version.js 0727 修复记录）。
export function isCompatibleCharShape(char) {
  return !!char
    && Array.isArray(char.hp)
    && typeof char.neigong === "number"
    && typeof char.waigong === "number"
    && char.special && typeof char.special === "object";
}

export function isCompatibleRoomShape(room) {
  return !!room
    && typeof room.name === "string"
    && typeof room.desc === "string"
    && Array.isArray(room.exits)
    && Array.isArray(room.npcs)
    && Array.isArray(room.items);
}

// loadSlotId 含义：
//   "auto"/null/undefined → 自动存档；其他字符串 → 手动槽位 id。
// 存档已在启动时由 saves.init() 全量灌入内存缓存，故 loadAutoSave/loadSlot 是同步读缓存，
// 这里保持同步、MudRPG 一整套 useState(restored?…) 初始化不受影响。
/**
 * @returns {{ snap: object, preset: object } | null}
 */
export function tryRestoreSave(presets, loadSlotId, deps = {}) {
  let snap = null;
  if (loadSlotId === "auto" || loadSlotId === undefined || loadSlotId === null) {
    snap = loadAutoSave();
  } else {
    snap = loadSlot(loadSlotId);
  }
  return tryRestoreSnapshot(presets, snap, deps);
}

/**
 * @returns {{ snap: object, preset: object } | null}
 */
export function tryRestoreSnapshot(presets, snap, deps = {}) {
  // statsForQuality 由调用方注入（infra 不许反依赖 domain/rules）。
  const statsForQuality = deps.statsForQuality;
  if (!snap) return null;
  const matchedPreset = presets.find(p => p.id === snap.preset?.id);
  if (!matchedPreset) return null;
  if (!isCompatibleCharShape(snap.char) || !isCompatibleRoomShape(snap.room)) {
    console.warn("检测到旧版本存档结构，已自动丢弃并使用默认角色/房间数据");
    return null;
  }
  // 老存档人物改名迁移：旧版本 NPC 换名/换 id（如天龙教改回原作名），老档里按旧名
  // 记的角色面板、在场 NPC、roomMap、日志文本统一迁到新名。迁法由调用方注入
  // （infra 不许反依赖 domain/rules），不传则原样放行。
  if (deps.migrateSnapshot) snap = deps.migrateSnapshot(snap) || snap;
  // 老存档装备迁移：早期有物品（如"无主的青锋剑"）误用了 atkMul/defMul 倍率字段，
  // 但战斗/装备系统只读 atk/def 实际值——倍率字段从来没人读，导致装备了却加不到攻防。
  // 读档时统一补算：凡是有倍率但缺实际值的武器/护甲，用「品质基准 × 倍率」折出 atk/def。
  // 通用处理（不针对单个 id），这类死字段坑一次堵死，将来别的漏网物品也自动修好。
  if (Array.isArray(snap.inv)) {
    snap.inv = snap.inv.map(it => {
      if (!it || typeof it !== "object") return it;
      const fixed = { ...it };
      if (!statsForQuality) return fixed;
      if (fixed.atkMul != null && fixed.atk == null && fixed.category === "weapon") {
        const base = statsForQuality("weapon", fixed.quality);
        if (base.atk != null) fixed.atk = Math.round(base.atk * fixed.atkMul);
      }
      if (fixed.defMul != null && fixed.def == null && fixed.category === "armor") {
        const base = statsForQuality("armor", fixed.quality);
        if (base.def != null) fixed.def = Math.round(base.def * fixed.defMul);
      }
      return fixed;
    });
  }
  return { snap, preset: matchedPreset };
}
