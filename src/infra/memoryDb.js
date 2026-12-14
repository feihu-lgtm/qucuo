// qucuo_memory 共享开库与版本升级（WO-17）
// ------------------------------------------------------------------
// 背景：memoryStore（小纸条向量库）建库时是 DB_VERSION 1/单表 memories；
// WO-17 段落库在同一库新增 prose_chunks 表。两个模块若各自 indexedDB.open，
// 谁先打开谁升级，后开低版本会直接报错——统一走本模块：版本号、升级事务、
// 单例 promise 只有一份，memories 原表与旧记录原样保留。
//
// 版本史：v1 = memories（小纸条）；v2 = + prose_chunks（WO-17 原文段落库）；
// v3 = prose_chunks 补 branchId 索引；v4 = + ai_generations（AI 生成记录，见 aiGenLog.js）；
// v5 = + ai_prompts（生成记录对应的提示词全文，只留最近 40 个回合，见 aiGenLog.js）。

const DB_NAME = "qucuo_memory";
const DB_VERSION = 5;

let _dbPromise = null;

export function openMemoryDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("当前环境不支持 IndexedDB"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      // v1：小纸条向量表（老库已有则跳过，记录不动）
      if (!db.objectStoreNames.contains("memories")) {
        db.createObjectStore("memories", { keyPath: "id" });
      }
      // v2：原文段落库——主键 id，索引 turn/location（契约 A ProseChunk）
      if (!db.objectStoreNames.contains("prose_chunks")) {
        const store = db.createObjectStore("prose_chunks", { keyPath: "id" });
        store.createIndex("turn", "turn", { unique: false });
        store.createIndex("location", "location", { unique: false });
        store.createIndex("branchId", "branchId", { unique: false });
      } else if ((event.oldVersion || 0) < 3) {
        // v2→v3：补 branchId 索引（读档分叉后按分支取段/判旧未来用）
        const store = req.transaction.objectStore("prose_chunks");
        if (!store.indexNames.contains("branchId")) {
          store.createIndex("branchId", "branchId", { unique: false });
        }
      }
      // v4：AI 生成记录——主键 id，索引 turn/branchId/category（按回合、时间线、类别检索）
      if (!db.objectStoreNames.contains("ai_generations")) {
        const store = db.createObjectStore("ai_generations", { keyPath: "id" });
        store.createIndex("turn", "turn", { unique: false });
        store.createIndex("branchId", "branchId", { unique: false });
        store.createIndex("category", "category", { unique: false });
      }
      // v5：提示词全文——主键与生成记录同 id（一一对应），只在本机，不进存档导出
      if (!db.objectStoreNames.contains("ai_prompts")) {
        db.createObjectStore("ai_prompts", { keyPath: "id" });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // 别的标签页要升级库时主动关掉本连接——不挡别人的升级事务
      db.onversionchange = () => db.close();
      resolve(db);
    };
    const fail = (err) => {
      // 失败不缓存 promise——否则一次被挡永久失忆；下次调用重试开库
      _dbPromise = null;
      reject(err);
    };
    req.onerror = () => fail(req.error);
    // 老标签页占着 v1 连接不放时 upgrade 会无限等待——读写内存降级好过整回合卡死：
    // 拒绝后 memoryStore/proseStore 的既有降级口径（按空记忆处理）接管。
    req.onblocked = () => fail(new Error("qucuo_memory 升级被其他标签页占用（onblocked）"));
  });
  return _dbPromise;
}

export function memoryStoreOf(mode, storeName) {
  return openMemoryDb().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

// 测试用：重置单例（fake-indexeddb 每用例新建库）
export function _resetMemoryDbForTest() {
  _dbPromise = null;
}
