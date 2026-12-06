// 在场可用滤（盛事宾客/白事家属/招商认购共用口径，FEAST-4/FEAST-5a）：
// 生死簿死亡、goneFlags 离场、已入队同伴不入选。独立叶模块——防 feastCap→funeralVariants→feastVariantLifeEvent→feastCap 循环。
import { slainNames } from "../combat/lethal.js";
import { isCompanionUnlockedByName } from "../companion/companion.js";

export const ceremonyNpcAvailable = (state) => {
  const slain = slainNames(state.varTree);
  const flags = state.flags || [];
  return (npc) => npc?.name
    && !slain.has(npc.name)
    && !(npc.goneFlags || []).some((f) => flags.includes(f))
    && !isCompanionUnlockedByName(state.companionState, npc.name);
};
