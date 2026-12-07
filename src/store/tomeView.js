// LORE-1b 借阅抄录：给 NPC 动作菜单读「这人手里有没有一卷《三江天烹录》可借抄」——
// UI 不直连 domain/rules，经 store 转一手；只读，真正判门与落账在 handleNpcCopyTome（narrateBeat 重裁）。
import { scrollHeldByNpc, TOME_COPY_COST, TOME_COPY_HOURS } from "../domain/rules/lore/tomeCopyLogic.js";
import { SCROLL_ITEM_NAMES } from "../domain/rules/lore/heavenlyTome.js";

export function tomeCopyOffer(state, npc) {
  const scrollId = npc ? scrollHeldByNpc(state, npc) : null;
  if (!scrollId) return null;
  return { scrollId, title: SCROLL_ITEM_NAMES[scrollId], cost: TOME_COPY_COST, hours: TOME_COPY_HOURS };
}
