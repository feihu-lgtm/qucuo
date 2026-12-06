// LORE-1 L1-b：借阅抄录 feature 壳——实现全在 domain/rules/lore/tomeCopyLogic.js（纯函数），
// 本壳只再导出供 features/intent/app 层消费（systemGate 直接引 domain 正本，不反依赖 features）。
export {
  TOME_COPY_COST, TOME_COPY_HOURS,
  scrollHeldByNpc, isNpcPresentHere, gateTomeCopy, adjudicateTomeCopy,
} from "../../domain/rules/lore/tomeCopyLogic.js";
