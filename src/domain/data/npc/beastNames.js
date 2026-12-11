// 禽畜名册：驻场档案标了 beast 的（村口大公鸡与各地常驻兽类）加随从里的兽伴。
// 用处只有两条：禽畜横死不办白事、不发丧讯；惩戒委托的对象是禽畜时，打死不算办妥、委托作废。
import { RESIDENT_NPCS } from "./residentNpcs.js";
import { COMPANION_PROFILES } from "./companionProfiles.js";

export const BEAST_NAMES = (() => {
  const names = new Set();
  for (const list of Object.values(RESIDENT_NPCS || {})) {
    for (const n of list || []) {
      if (n?.name && n.beast) names.add(n.name);
    }
  }
  for (const prof of Object.values(COMPANION_PROFILES || {})) {
    if (prof?.beastName) names.add(prof.beastName);
  }
  return names;
})();

/** 这个名字（或这份档案）是不是禽畜：档案自带 beast 标记，或名字在禽畜名册里 */
export function isBeast(nameOrNpc) {
  if (!nameOrNpc) return false;
  if (typeof nameOrNpc === "object") return Boolean(nameOrNpc.beast) || BEAST_NAMES.has(nameOrNpc.name);
  return BEAST_NAMES.has(nameOrNpc);
}
