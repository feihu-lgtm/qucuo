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


// ── 亲密分级门槛（设计稿《亲密分级门槛与自然出戏拒止机制》§3/§4/§5/§6/§7）──
// intimateLevel 四级：none 口头 / kiss 亲昵 / caress 抚弄 / penetration 实质。
export const INTIMACY_LEVELS = Object.freeze(["none", "kiss", "caress", "penetration"]);
export const INTIMACY_LEVEL_RANK = Object.freeze({ none: 0, kiss: 1, caress: 2, penetration: 3 });
export const INTIMACY_LEVEL_LABEL = Object.freeze({ kiss: "亲吻", caress: "抚弄", penetration: "实质" });

// 八类性格门槛折算比（§4）：penetration 为锚（沿用 ARCHETYPE_INTIMACY 原满档），
// 1/2 级按该性格比例折算取整。label 取稿内气质定位，供注入行写「性格：…」。
export const ARCHETYPE_INTIMACY_TIERS = Object.freeze({
  lustful:     { kissRatio: 0.40, caressRatio: 0.72, label: "合欢系 / 魅惑" },
  opportunist: { kissRatio: 0.38, caressRatio: 0.70, label: "狡黠 / 见风使舵" },
  eccentric:   { kissRatio: 0.38, caressRatio: 0.66, label: "娇憨跳脱" },
  gentle:      { kissRatio: 0.40, caressRatio: 0.69, label: "温婉灵慧" },
  none:        { kissRatio: 0.42, caressRatio: 0.70, label: "寻常江湖人" },
  chivalrous:  { kissRatio: 0.46, caressRatio: 0.74, label: "侠义刚烈" },
  proud:       { kissRatio: 0.50, caressRatio: 0.77, label: "冷傲矜持" },
  devoted:     { kissRatio: 0.53, caressRatio: 0.80, label: "贞烈守节" },
});

// intimacyThresholdsOf(npc) → { kiss, caress, penetration }
// 显式覆写 intimacy.threshold（如元朵朵 40）时按性格比例折算 1/2 级取整（§4）。
export function intimacyThresholdsOf(npc = {}) {
  const spec = npc.intimacy || {};
  const archKey = ARCHETYPE_INTIMACY[npc.archetype] != null ? npc.archetype : "none";
  const tierKey = ARCHETYPE_INTIMACY_TIERS[npc.archetype] ? npc.archetype : "none";
  const penetration = spec.threshold ?? ARCHETYPE_INTIMACY[archKey];
  const tier = ARCHETYPE_INTIMACY_TIERS[tierKey];
  return {
    kiss: Math.round(penetration * tier.kissRatio),
    caress: Math.round(penetration * tier.caressRatio),
    penetration,
  };
}

// 拒止三态好感变动区间（§5）：harassment 按性格烈度分档。
const HARASS_LOSS = {
  soft: [2, 3],   // lustful / eccentric
  mid: [3, 5],    // opportunist / gentle / none
  hard: [5, 8],   // chivalrous / proud / devoted
};
const SOFT_ARCH = new Set(["lustful", "eccentric"]);
const HARD_ARCH = new Set(["chivalrous", "proud", "devoted"]);
const lossBandOf = (archetype) => (SOFT_ARCH.has(archetype) ? "soft" : HARD_ARCH.has(archetype) ? "hard" : "mid");

/**
 * evaluateIntimacyGate(npc, affection, level, opts) — 拒止三态确定性判定（§5 纯函数）。
 * 返回 { state, gap, threshold, thresholds, loss, anger, unlockedLabel }
 * state: pass / near_threshold / early_decline / harassment / forbidden
 * loss 在区间内按 rng 取值（可注入 opts.rng 定死，缺省 Math.random 风格 random）。
 */
export function evaluateIntimacyGate(npc = {}, affection = 0, level = "kiss", opts = {}) {
  const spec = npc.intimacy || {};
  const thresholds = intimacyThresholdsOf(npc);
  const aff = Number(affection) || 0;
  if (spec.forbidden === true) {
    return { state: "forbidden", gap: null, threshold: thresholds[level] ?? thresholds.penetration, thresholds, loss: 0, anger: false, unlockedLabel: "无" };
  }
  const threshold = thresholds[level] ?? thresholds.penetration;
  const passedKiss = aff >= thresholds.kiss;
  const passedCaress = aff >= thresholds.caress;
  const unlockedLabel = passedCaress ? "亲吻与抚弄" : passedKiss ? "亲吻" : "无";
  if (aff >= threshold) {
    return { state: "pass", gap: 0, threshold, thresholds, loss: 0, anger: false, unlockedLabel };
  }
  const gap = threshold - aff;
  // near_threshold：gap<=8 且（level=kiss 或已过低一档门槛）
  const lowerPassed = level === "caress" ? passedKiss : level === "penetration" ? passedCaress : false;
  let state;
  if (gap <= 8 && (level === "kiss" || lowerPassed)) {
    state = "near_threshold";
  } else if (
    (level === "kiss" && aff >= 0)
    || (level === "caress" && (passedKiss || gap <= 18))
    || (level === "penetration" && passedCaress)
  ) {
    state = "early_decline";
  } else {
    state = "harassment";
  }
  const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
  let loss = 0;
  let anger = false;
  if (state === "early_decline") {
    loss = SOFT_ARCH.has(npc.archetype) ? 0 : 1;
  } else if (state === "harassment") {
    const [lo, hi] = HARASS_LOSS[lossBandOf(npc.archetype)];
    loss = lo + Math.floor(rng() * (hi - lo + 1));
    anger = HARD_ARCH.has(npc.archetype);
  }
  return { state, gap, threshold, thresholds, loss, anger, unlockedLabel };
}

const archetypeLabelOf = (npc = {}) => (ARCHETYPE_INTIMACY_TIERS[npc.archetype] || ARCHETYPE_INTIMACY_TIERS.none).label;

// intimacyDeclineNote(npc, evalr, level) — §7 主叙事注入模板（只下行为边界+情分定档+写作纪律，禁塞范文）。
export function intimacyDeclineNote(npc = {}, evalr = {}, level = "kiss") {
  const name = npc.name || "对方";
  const arch = archetypeLabelOf(npc);
  const lv = INTIMACY_LEVEL_LABEL[level] || "亲吻";
  if (evalr.state === "forbidden") {
    return `[亲密门禁·不解风情] 对象：${name}，是不通人情的造物或兽类。\n裁决：任何亲密举动一概不成立。\n演法：只写不解风情，不写暧昧，零扣分。`;
  }
  if (evalr.state === "near_threshold") {
    return `[亲密门禁·临门一脚] 对象：${name}（性格：${arch}），玩家试图进行「${lv}」，当前差数点未达门槛。\n裁决：该层级行为不得发生；对方已解锁的较低层级亲近（${evalr.unlockedLabel}）可自然保留。\n演法：对方心里已有情分，拒绝必须温和、体贴、讲情谊，给足台阶并留出日后余韵，严禁冷脸、翻脸或说教。用具体动作、神态与台词落地过渡，不准用概括句敷衍收尾。`;
  }
  if (evalr.state === "early_decline") {
    return `[亲密门禁·火候尚浅] 对象：${name}（性格：${arch}），玩家试图进行「${lv}」，尚未到线。\n裁决：该行为不得发生。\n演法：按其性情体面化解、给足颜面（借身旁物件、轻巧闪身、半真半假打趣或轻声推拒），严禁应激翻脸。必须写出具体的物理动作与下一句具体台词，禁止“自然地岔开话题”之类总结句。`;
  }
  return `[亲密门禁·越界非礼] 对象：${name}（性格：${arch}），交情远不足以支撑「${lv}」，属明显非礼冒犯。\n裁决：该行为被当场阻断，绝不得逞。\n演法：按其性情激烈反击（拍开、挣脱、斥骂、拔刃威慑或唤护卫阻拦），无需留情面。`;
}

// intimacyNoticeLine(npc, evalr, affection) — §6 系统外显回执（正文内严禁数值，数值只走这里）。
export function intimacyNoticeLine(npc = {}, evalr = {}, affection = 0) {
  const name = npc.name || "对方";
  const aff = Number(affection) || 0;
  const lvLabel = { kiss: "亲吻", caress: "抚弄", penetration: "实质" }[evalr.level] || "亲密";
  if (evalr.state === "near_threshold") {
    return `🔒 只差一步｜与${name}好感 ${aff} / ${evalr.threshold}（${lvLabel}门槛），对方已不排斥亲近，唯独这最后一步尚需些许心安。`;
  }
  if (evalr.state === "early_decline") {
    return `🔒 火候未足｜与${name}好感 ${aff} / ${evalr.threshold}（${lvLabel}门槛），交情尚浅，对方委婉避开。`;
  }
  if (evalr.state === "harassment") {
    return `⚠️ 越界冒犯｜与${name}好感 ${aff} / ${evalr.threshold}（${lvLabel}门槛），举止轻薄激怒对方。`;
  }
  return "";
}


// intimacyPassNote(npc, affection, level, options) — 分级放行注入（主审口径）：
// 本轮放行到哪一级写哪一级；未解锁的更高层级一律不得越界。
// 满档（penetration 过线/定情）回落 intimacyPromptNote 既有「已亲密」口径——
// 注意 leaf 层无 npcAwareness 依赖，由 intimacy.js 包装合并。
export function intimacyPassNoteLeaf(npc = {}, affection = 0, level = "kiss") {
  const name = npc.name || "对方";
  const thresholds = intimacyThresholdsOf(npc);
  const lv = INTIMACY_LEVEL_LABEL[level] || "亲吻";
  const aff = Number(affection) || 0;
  const penetrationPassed = aff >= thresholds.penetration;
  if (penetrationPassed || level === "penetration") return null; // 满档走 intimacyPromptNote 旧口径
  return `[亲密门槛] ${name} 好感 ${aff}/${thresholds.penetration}（本轮放行「${lv}」——此级亲近可照写；未解锁的更高层级亲密一律不得发生，玩家若越界推进按其性情婉拒）`;
}
