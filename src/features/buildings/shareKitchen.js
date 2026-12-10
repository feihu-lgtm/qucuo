// 灶上分赠（合稿「丐帮·七、7.1」加分行为 4，起灶统一 W4-1 迁入）：在破庙大灶起灶，
// 把菜库里一道菜整锅分给粥棚外的流民，再盛一碗请严九斤尝——丐帮三星分舵声誉与严九斤、白婶好感各涨。
// 原先挂在旧烹饪台 cookMeal 的 share 开关上，旧烹饪台撤除后改从统一菜库 dishStore 取菜。
// 分出去的菜自己不吃：不回血、不吃 buff。纯函数：通过返回 { changes, logs }，拒绝返回 { refuse } 且零状态。
import { grantFactionRep } from "../../domain/rules/economy/factionRep.js";
import { INITIAL_FAVORABILITY } from "../../domain/rules/npc/npcAwareness.js";
import { add, applyWrite, set } from "../../domain/rules/state/applyWrite.js";
import { readStove } from "../../domain/rules/kitchen/qizaoLedger.js";

export const SHARE_KITCHENS = Object.freeze({
  kitchen_gaibang_zhoupeng: Object.freeze({
    faction: "丐帮三星分舵", rep: 4,
    favors: Object.freeze({ 严九斤: 2, 白婶: 2 }),
    // 事实短语，拼进事实行；不是给玩家看的成段叙事
    deed: "分给粥棚外的流民，又盛一碗请严九斤尝",
  }),
});

export function shareKitchenOf(buildingId) {
  return SHARE_KITCHENS[buildingId] || null;
}

/** 人在哪口能分赠的灶前：返回该灶的分赠规则，不在灶前或这口灶不分赠返回 null */
export function stoveShareRuleOf(state) {
  const stove = readStove(state?.varTree);
  if (!stove.atStove || stove.scene?.kind === "camp") return null;
  return shareKitchenOf(stove.venueId);
}

const writeFavor = (varTree, npcName, favor) => {
  // 没照过面的人先按初始好感起底再加，免得 2 点顶掉见面时的 10 点底分；已有分就往上累加
  const existing = varTree?.角色?.[npcName]?.好感度;
  const write = typeof existing === "number"
    ? add(["角色", npcName, "好感度"], favor)
    : set(["角色", npcName, "好感度"], INITIAL_FAVORABILITY + favor);
  return applyWrite({ varTree }, write).state.varTree;
};

/** 把菜库里 seq 这道菜整锅分赠出去 */
export function shareStoredDish(state, seq) {
  const rule = stoveShareRuleOf(state);
  if (!rule) return { refuse: "这口灶前没有可分赠的人" };
  const stove = readStove(state?.varTree);
  const entry = stove.dishStore.find((d) => d.seq === seq);
  if (!entry) return { refuse: "菜库里没有这道菜" };
  return {
    changes: {
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const st = world.驻灶 || {};
        const dishStore = (Array.isArray(st.dishStore) ? st.dishStore : []).filter((d) => d?.seq !== seq);
        let next = { ...(prev || {}), 世界: { ...world, 驻灶: { ...st, dishStore } } };
        next = grantFactionRep(next, { [rule.faction]: rule.rep }).varTree;
        for (const [npcName, favor] of Object.entries(rule.favors)) next = writeFavor(next, npcName, favor);
        return next;
      },
    },
    logs: [
      { t: "stat", text: `  「${entry.name}」${entry.portions} 份没舍得吃，${rule.deed}。` },
      { t: "affection", text: `  ✦ ${rule.faction}声誉 +${rule.rep}；${Object.entries(rule.favors).map(([n, f]) => `${n}好感 +${f}`).join("、")}` },
    ],
    shared: { seq, name: entry.name, portions: entry.portions },
  };
}
