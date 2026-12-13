// 名字 → 数据条目：在场名单 → 常驻人物表 → 地宫冒险者池 → 游走池 → 导入注册表；
// 查不到给 {name} 裸壳。原在 features/pigeon/inbound.js——飞鸽回信 prompt（domain 层）
// 也要用，下移 domain 消灭层逆向。（importedRegistry 由调用方注入，本层不碰 infra。）
// 赴约互动闭环：房间赴约副本常是临场钉上去的裸壳、不带 gender——查人称时若房间副本缺
// gender 字段则不当权威，回查常驻/冒险者/游走名册取回真性别（副本其余字段原样保留）。
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_BY_NAME } from "../../data/adventurers/adventurers.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";
import { NPC_POOL } from "../../data/npc/npcPool.js";

export function findNpcObject(state, npcName, importedRegistry = null) {
  const imported = importedRegistry?.getImportedNpc?.(npcName) || null;
  const roomHit = (state.room?.npcs || []).find((npc) => npc.name === npcName);
  const canonical = Object.values(RESIDENT_NPCS).flat().find((npc) => npc.name === npcName)
    || ADVENTURER_BY_NAME[npcName]
    || ADVENTURER_IP_BY_NAME[npcName]
    || NPC_POOL.find((npc) => npc.name === npcName)
    || null;
  if (roomHit) {
    // 房间副本自己带 gender 它就是权威；不带且名册查得到，就把名册里的性别补进来
    // （人称代词按真实性别走），其余字段仍以房间副本为准。
    if (roomHit.gender || !canonical?.gender) return roomHit;
    return { ...roomHit, gender: canonical.gender };
  }
  return canonical || imported || { name: npcName };
}
