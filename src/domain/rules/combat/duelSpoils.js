// 战利品门槛：切磋与生死战、宿敌战、敌对战斗、强制开战一样——赢了随机掉对方随身一件东西
// （坐骑/随从除外）、按对方品阶给银两、剧情级 NPC 另有必掉材料（BATTLE-1 起切磋完全对齐，主人口径）。
// 唯一例外是数据侧明写 spar 的「点到为止」比试（擂台、门派试炼、黑风寨「交手，点到为止」等）：
// 它们有各自的赏格，显式声明高于一切，不夺物不夺银。

export function duelSpoilsAllowed(state, npc) {
  if (!npc?.name) return false;
  return !npc.spar;
}
