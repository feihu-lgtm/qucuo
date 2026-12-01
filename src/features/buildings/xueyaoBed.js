// 雪瑶寒榻 feature 层（WO-27C）：domain 纯裁决的薄封装+面板 eligibility 视图。
// 落账真理全在 domain/rules/judge/rules/xueyaoBedRules.js——此处不复制逻辑。
import {
  soloMeditateOnXueyao, dualCultivateOnXueyao, refineMedicineOnXueyao,
  XUEYAO_REFINE_ITEMS, xueyaoAnchorFor, hasWarmingProtection,
} from "../../domain/rules/judge/rules/xueyaoBedRules.js";
import { listEligibleDualCompanions } from "../../domain/rules/prompt/companionDualPrompt.js";
import { intimacyGate } from "../../domain/rules/npc/intimacyGateLeaf.js";

export { soloMeditateOnXueyao, dualCultivateOnXueyao, refineMedicineOnXueyao, XUEYAO_REFINE_ITEMS, xueyaoAnchorFor };

const dayOf = (time) => Math.floor((time || 0) / 24);

// 面板视图模型：三张卡的前置校验状态（纯探，不落账）
export function buildXueyaoView(state) {
  const neigong = state.char?.neigong ?? 0;
  const tibu = state.char?.special?.["体魄"] ?? 0;
  const weak = neigong < 4 && tibu < 4 && !hasWarmingProtection(state);
  const soloDone = (state.flags || []).includes(`xueyao_solo_day${dayOf(state.time)}`);
  const dualDone = (state.flags || []).includes(`xueyao_dual_day${dayOf(state.time)}`);
  // 双修候选：可亲密同伴 ∪ 同屋雪山女角（非 forbidden 才上屏，石墩儿硬性剔除）
  const favorOf = (name) => {
    const v = state.varTree?.角色?.[name]?.好感度;
    return typeof v === "number" ? v : 0;
  };
  const chips = [];
  for (const c of listEligibleDualCompanions(state) || []) {
    const name = c?.name || c;
    const profile = c?.profile || c?.npc || c;
    const gate = intimacyGate(profile, favorOf(name));
    if (gate.forbidden) continue;
    chips.push({ name, profile, favor: favorOf(name), threshold: gate.threshold, unlocked: gate.unlocked });
  }
  // 同屋驻场雪山角色（未入队也可邀——h设计：同据点已识且非 forbidden）
  for (const n of state.room?.npcs || []) {
    if (!n?.name || chips.some((c) => c.name === n.name)) continue;
    const gate = intimacyGate(n, favorOf(n.name));
    if (gate.forbidden) continue;
    if (!n.intimacy && !n.archetype) continue; // 无亲密配置不上屏
    chips.push({ name: n.name, profile: n, favor: favorOf(n.name), threshold: gate.threshold, unlocked: gate.unlocked });
  }
  const inv = state.inv || [];
  const refineItems = XUEYAO_REFINE_ITEMS
    .filter((name) => inv.some((i) => (typeof i === "string" ? i : i?.name) === name))
    .map((name) => ({ name, used: (state.flags || []).includes(`xueyao_refined_${name}`) }));
  return {
    solo: { done: soloDone, weak, neigong, tibu },
    dual: { done: dualDone, chips },
    refine: { items: refineItems },
  };
}
