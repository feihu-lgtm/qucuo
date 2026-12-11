// 任务到场者：某一段要有人从外地来到此地（姐姐查岗里从锦官城来鱼定村的苏酥），
// 在段上写 visitors: [{ name, district?, inner? }]（缺省取本段 requireLocation）。
// 这一段正在进行、或任务门槛已开尚未接下而本段是首段时，此人出现在那里，原驻地同时隐去；
// 任务结了（完成、失败）就回原处。纯函数，名册规则（npc/rules.js）据此注入与隐去。
import { getCurrentStage, isQuestGateOpen } from "./questEngine.js";

export function questVisitorsOf(state, quests = []) {
  const qp = state?.questProgress || {};
  const out = [];
  for (const quest of quests) {
    if (!quest?.stages?.length) continue;
    const prog = qp[quest.id];
    let stage = null;
    if (prog?.status === "active") stage = getCurrentStage(quest, prog);
    else if (!prog && quest.stages[0]?.visitors?.length
      && isQuestGateOpen(quest, qp, state?.flags || [], state?.varTree, state?.time, state?.char)) stage = quest.stages[0];
    for (const v of stage?.visitors || []) {
      const district = v?.district || stage.requireLocation?.district;
      if (!v?.name || !district) continue;
      out.push({ name: v.name, district, inner: v.inner ?? stage.requireLocation?.inner ?? null, questId: quest.id });
    }
  }
  return out;
}
