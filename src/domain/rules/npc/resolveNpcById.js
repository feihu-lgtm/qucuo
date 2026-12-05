// npcId → 名册条目（唯一实现）：扫 NPC_POOL/adventurersIP/RESIDENT_NPCS 同一数据源。
// 重名人物（梅朵三处）按 ID 锁定不错账。features/app 层一律转口本函数，不得另写扫描。
import { NPC_POOL } from "../../data/npc/npcPool.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_POOL_IP as ADVENTURERS_IP_RAW } from "../../data/adventurers/adventurersIP.js";

const ADVENTURERS_IP = ADVENTURERS_IP_RAW || [];

export function resolveNpcById(npcId) {
  if (!npcId) return null;
  const poolHit = (NPC_POOL || []).find?.((n) => n.id === npcId) || null;
  if (poolHit) return poolHit;
  const advHit = (ADVENTURERS_IP || []).find?.((n) => n.id === npcId) || null;
  if (advHit) return advHit;
  for (const group of Object.values(RESIDENT_NPCS || {})) {
    const hit = (Array.isArray(group) ? group : []).find((n) => n.id === npcId);
    if (hit) return hit;
  }
  return null;
}

// 反查：按名字找回名册 id（room 条目缺 id 时补——同源名册，不重名歧义时唯一命中）。
export function resolveNpcIdByName(name) {
  if (!name) return null;
  const hits = [];
  for (const n of NPC_POOL || []) if (n?.name === name && n.id) hits.push(n.id);
  for (const n of ADVENTURERS_IP || []) if (n?.name === name && n.id) hits.push(n.id);
  for (const group of Object.values(RESIDENT_NPCS || {})) {
    for (const n of Array.isArray(group) ? group : []) if (n?.name === name && n.id) hits.push(n.id);
  }
  return hits.length ? hits[0] : null;
}
