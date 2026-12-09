// 亲密门槛纯函数叶子（无依赖）：npc/intimacy.js 与 judge 链 venueService 共用同一份，
// 防循环依赖的下沉点——任何裁决侧模块引这里，不要复制副本。
export const ARCHETYPE_INTIMACY = {
  lustful: 25,       // 合欢系：见人三分熟
  opportunist: 40,   // 狡黠：有利可图就松
  eccentric: 45,     // 奇葩怪诞：对眼缘就行（朵朵这档）
  gentle: 55,        // 温婉：水到渠成
  chivalrous: 65,    // 侠义：重礼数慢热
  proud: 75,         // 冷傲：界线最高
  devoted: 85,       // 贞烈：近乎不可
  lively: 60,        // 明快灵动：与通用持平（adventurersIP 已在用此键，补登记防落 none——值与 none 相同，零行为漂移）
  none: 60,          // 无 archetype 通用人
};

// 读取角色定情档位（如 varTree.世界.定情["adv_yuanduoduo"].tier === "soulmate"）
export function readBondTier(npc = {}, varTree = null) {
  const bonds = varTree?.世界?.定情;
  if (!bonds || typeof bonds !== "object") return null;
  if (npc?.id && bonds[npc.id]?.tier) return bonds[npc.id].tier;
  if (npc?.name && bonds[npc.name]?.tier) return bonds[npc.name].tier;
  if (npc?.name) {
    for (const entry of Object.values(bonds)) {
      if (entry && entry.companionName === npc.name && entry.tier) return entry.tier;
    }
  }
  return null;
}

// intimacyGate(npc, affection, options?) → {unlocked, threshold, style, forbidden, bondTier?, reason}
export function intimacyGate(npc = {}, affection = 0, options = null) {
  const spec = npc.intimacy || {};
  const archKey = ARCHETYPE_INTIMACY[npc.archetype] != null ? npc.archetype : "none";
  const threshold = spec.threshold ?? ARCHETYPE_INTIMACY[archKey];
  if (spec.forbidden === true) {
    return { unlocked: false, threshold, style: spec.style || null, forbidden: true, reason: "forbidden" };
  }
  const bondTier = options?.bondTier ?? readBondTier(npc, options?.varTree);
  if (bondTier === "soulmate") {
    return {
      unlocked: true,
      threshold,
      style: spec.style || null,
      forbidden: false,
      bondTier: "soulmate",
      reason: "soulmate",
    };
  }
  const unlocked = Number(affection) >= threshold;
  return {
    unlocked,
    threshold,
    style: spec.style || null,
    forbidden: false,
    reason: unlocked ? "unlocked" : "below_threshold",
  };
}
