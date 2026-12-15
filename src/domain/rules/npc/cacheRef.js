// B01+B13：房间缓存引用化——缓存只存人物引用（id/poolId/name）+ 本地差异，
// 档案从池子取。读档归一化：以游走册为准清分身，全量 slim 缩体积。
//
// 机理：房间缓存里的 npc 副本绝大多数字段与池子档案逐字相同（brief/personality/
// kungfu 等长文本是大头），真正属于"本地差异"的只有随身物痕迹、气血、内层房位等。
// slim = 逐键与池子档案 diff，相同即弃；hydrate = 池子档案打底、差异覆盖——
// 数学上保证 hydrate(slim(x)) 与原副本语义等价（对池子可溯源人物）。
// 池子查无此人（导入 OC、合成龙套等）→ 全量保留，不动一根汗毛。
import { NPC_POOL } from "../../data/npc/npcPool.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../../data/adventurers/adventurersIP.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";

// 池子溯源索引：id 与 name 双通道（缓存副本有的只带其一）
const SOURCE_BY_ID = new Map();
const SOURCE_BY_NAME = new Map();
// FIXED_OC_REGISTRY 只进查阅不进池：许明月这类开局绑定 OC 在随机/游走池查无此人，但按名按 id 要能溯源。
for (const list of [NPC_POOL, ...Object.values(RESIDENT_NPCS || {}), ADVENTURER_POOL_IP, ADVENTURER_POOL, FIXED_OC_REGISTRY]) {
  for (const npc of Array.isArray(list) ? list : []) {
    if (!npc) continue;
    if (npc.id && !SOURCE_BY_ID.has(npc.id)) SOURCE_BY_ID.set(npc.id, npc);
    if (npc.name && !SOURCE_BY_NAME.has(npc.name)) SOURCE_BY_NAME.set(npc.name, npc);
  }
}

export function poolSourceOf(npc) {
  if (!npc) return null;
  return SOURCE_BY_ID.get(npc.poolId) || SOURCE_BY_ID.get(npc.id)
    || SOURCE_BY_NAME.get(npc.name) || null;
}

// 身份键永远保留（溯源与房间逻辑都要用），不计入 diff。
const IDENTITY_KEYS = new Set(["id", "poolId", "name"]);

// 逐键 diff：与池子档案 JSON 相同的键丢弃，不同/新增键保留。
// 注意：键在档案里有而副本没有（删除键）无法表达——现实中副本 build 只做加法，不设防。
export function slimNpcForCache(npc) {
  if (!npc || typeof npc !== "object") return npc;
  const src = poolSourceOf(npc);
  if (!src) return npc; // 无源人物全量留
  const out = {};
  for (const key of IDENTITY_KEYS) {
    if (npc[key] !== undefined) out[key] = npc[key];
  }
  for (const [key, value] of Object.entries(npc)) {
    if (IDENTITY_KEYS.has(key)) continue;
    if (JSON.stringify(value) !== JSON.stringify(src[key])) out[key] = value;
  }
  return out;
}

// 还原：池子档案打底 + 本地差异覆盖。无源人物原样返回（slim 时就没动过）。
export function hydrateCachedNpc(slim) {
  if (!slim || typeof slim !== "object") return slim;
  const src = poolSourceOf(slim);
  if (!src) return slim;
  return { ...src, ...slim };
}

// 房间里的人物补全：房间缓存只存差异（slim），回到缓存过的据点、读档后再进门时，
// 人物直接从缓存搬进房间，缺了品阶、简介等档案字段——在场名单名字掉成白字、简介消失（12-16 截图实录）。
// 这里对缺档案字段的人按池子档案补回；本就完整的人原样返回，房间对象不变则不换引用。
export function hydrateRoomNpcs(room) {
  if (!room || !Array.isArray(room.npcs)) return room;
  let changed = false;
  const npcs = room.npcs.map((npc) => {
    const src = npc && typeof npc === "object" ? poolSourceOf(npc) : null;
    if (!src) return npc;
    const missing = Object.keys(src).some((k) => npc[k] === undefined && src[k] !== undefined);
    if (!missing) return npc;
    changed = true;
    return hydrateCachedNpc(npc);
  });
  return changed ? { ...room, npcs } : room;
}

// OC 常驻者 → 老家据点映射（晋升迁移判定用）
const OC_RESIDENT_HOME = Object.fromEntries(
  [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].filter((a) => a.homeResident && a.homeDistrict).map((a) => [a.name, a.homeDistrict]),
);

// B01+B13 读档归一化（纯函数）：
// ① 游走册权威去分身——在册 OC 只许出现在册子记位的据点缓存，其余副本清掉
// ② 全量 slim——体积降半以上（I16）
// 返回新 cache，不改原对象。
export function normalizeRoomCache(cache, varTree) {
  if (!cache || typeof cache !== "object") return cache;
  const registry = varTree?.世界?.游走册 || {};
  const rdvAway = new Set((varTree?.世界?.约会 || [])
    .filter((r) => r.status === "arrived" || r.status === "met")
    .map((r) => r.npcName));
  const out = {};
  for (const [district, entry] of Object.entries(cache)) {
    if (!entry?.npcs) { out[district] = entry; continue; }
    const npcs = entry.npcs.filter((npc) => {
      const at = npc?.name && registry[npc.name]?.at;
      // 在册且册子记位不是本据点 → 是分身残影，清掉
      if (at && at !== district) return false;
      // v0.24.16 晋升常驻迁移：homeResident 者如今在老家驻场，旧档里游荡期
      // 落在别处的缓存副本全是残影——不清则驻场注入链视缓存为权威、老家永远刷不出
      // （Review 实证）。老家房内的副本保留（位置本就正确）。
      // 赴约在外例外：约会单 arrived/met 的人钉在约会地，清了缓存副本玩家到了
      // 见不着人、约会反被记成已完成（Review 0002 实证）——信号直读约会单不造平行机制。
      if (npc?.name && OC_RESIDENT_HOME[npc.name] && OC_RESIDENT_HOME[npc.name] !== district && !rdvAway.has(npc.name)) return false;
      return true;
    });
    out[district] = { ...entry, npcs: npcs.map((npc) => slimNpcForCache(npc)) };
  }
  return out;
}
