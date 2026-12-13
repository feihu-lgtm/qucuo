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

// 八类性格缠绵心理底盘（《缠绵长篇展开、六阶段单拍锁与300+角色性格驱动方案》§3）。
// 只在过线缠绵回合注入对应 1 行；个体差异继续由 personality / nsfw / bodyProfile / 化形特征现场拼合。
export const ARCHETYPE_INTIMATE_PSYCH = Object.freeze({
  lustful: "主动撩拨、游刃有余，言语大胆直白，善用呼吸与动作反客为主；动情深处仍带几分戏谑与掌控欲，高潮时坦然索取、毫不遮掩。",
  opportunist: "初期嘴上不肯吃亏、半推半就拿捏分寸，真正动情后精明壳子松动，会在喘息间隙泄出难得的坦白与依赖，事后嘴硬找回场子。",
  eccentric: "娇憨跳脱、容易害羞又藏不住好奇，初期手忙脚乱带着碎碎念与嗔怪，适应后像黏人小动物般靠紧撒娇，高潮后懵懂发软。",
  gentle: "慢热体贴、重情分，初期羞怯轻颤却肯顺从迎合，呼吸细碎克制，越到深处越会低声唤人、紧紧抱住，事后温柔依偎。",
  none: "真实朴素的寻常人反应，无刻意套路，随当下好感与玩家动作自然升温，紧张时耳热结巴，动情后顺从迎合。",
  chivalrous: "平时坦荡硬气，亲密时因反差格外易红耳根；嘴上强撑镇定、身体却诚实发紧，一旦交心便炽烈直率，绝不扭捏作态。",
  proud: "极度矜持自重，初期咬唇忍声、偏头避开视线不肯示弱，被逼到深处才泄出破碎闷哼与极强的反差崩防，事后嘴冷身软。",
  devoted: "把身体交付视作郑重托付，情绪浓度极高，偏爱能对视拥抱的贴近姿态，动情时含泪轻喘、反复确认彼此心意，事后不舍分离。",
});

// 六阶段单拍锁（§5）：阶段由说书人自报，代码不按回合推进，只按已解锁最高层级封顶。
export const INTIMATE_STAGES = Object.freeze({
  warmup:   { label: "预热",       requiredLevel: "kiss",        focus: "先定双方身高差、站/坐/卧姿态与环境冷暖；贴近、对视、唇齿轻触、气息交错。" },
  foreplay: { label: "前戏",       requiredLevel: "caress",      focus: "逐层写清衣扣/腰带散开、触感对比、敏感处与非人特征（耳/尾/鳞等）反应。" },
  early:    { label: "深入初期",   requiredLevel: "penetration", focus: "过渡衔接、体温与紧致度变化，以及初次或尺寸差异带来的短暂适应（随后由快感覆盖）。" },
  mid_late: { label: "缠绵中后期", requiredLevel: "penetration", focus: "节奏变化、体位细节、动态状态追踪、汗湿与气息细节、贴合人设的喘息耳语。" },
  climax:   { label: "高潮",       requiredLevel: "penetration", focus: "感官与情绪顶峰、按 archetype 呈现差异化反应（压声咬唇 / 失神攀附 / 含泪轻颤）。" },
  afterglow:{ label: "事后余韵",   requiredLevel: "none",        focus: "平复呼吸、拢衣、体温余温与事后神态；本拍结束清空 世界.私密现场 退回日常。" },
});

export function intimatePsychLine(npc = {}) {
  return ARCHETYPE_INTIMATE_PSYCH[npc.archetype] || ARCHETYPE_INTIMATE_PSYCH.none;
}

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

// 本轮已解锁最高层级：按真实好感过档判定；定情视同全开；凭卡只视同本句所请层级已开。
export function unlockedIntimateLevel(npc = {}, affection = 0, { varTree = null, ticket = false, requestedLevel = "none" } = {}) {
  const thresholds = intimacyThresholdsOf(npc);
  const aff = Number(affection) || 0;
  let maxLevel = "none";
  if (aff >= thresholds.kiss) maxLevel = "kiss";
  if (aff >= thresholds.caress) maxLevel = "caress";
  if (aff >= thresholds.penetration) maxLevel = "penetration";
  if (readBondTier(npc, varTree) === "soulmate") maxLevel = "penetration";
  if (ticket && (INTIMACY_LEVEL_RANK[requestedLevel] || 0) > (INTIMACY_LEVEL_RANK[maxLevel] || 0)) maxLevel = requestedLevel;
  return maxLevel;
}

// §八.2：阶段自报，代码只封顶。afterglow 任意可达；其余按所需层级高于本轮已解锁最高层级时，
// 落回该层级可达的最高阶段（2 级报 early/mid_late/climax → foreplay；1 级 → warmup）。
export function capIntimateStage(stage, maxLevel = "none") {
  if (!Object.hasOwn(INTIMATE_STAGES, stage)) return null;
  if (stage === "afterglow") return "afterglow";
  const required = INTIMATE_STAGES[stage].requiredLevel;
  if ((INTIMACY_LEVEL_RANK[required] || 0) <= (INTIMACY_LEVEL_RANK[maxLevel] || 0)) return stage;
  if ((INTIMACY_LEVEL_RANK[maxLevel] || 0) >= INTIMACY_LEVEL_RANK.caress) return "foreplay";
  return "warmup";
}

// §八.1 intimateScene 尾章/JSON 键校验：任一字段缺失、超长或非法，整键作废。
// 合法后才做阶段封顶；调用方拿不到对象时保留上拍快照原样。
export function normalizeIntimateScene(raw, { maxLevel = "none" } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const stage = typeof raw.stage === "string" ? raw.stage.trim() : "";
  if (!Object.hasOwn(INTIMATE_STAGES, stage)) return null;
  const fields = [
    ["posture", 20],
    ["attire", 20],
    ["freezeFrame", 30],
  ];
  const out = { stage: capIntimateStage(stage, maxLevel) };
  for (const [key, maxLen] of fields) {
    const value = typeof raw[key] === "string" ? raw[key].trim() : "";
    if (!value || value.length > maxLen) return null;
    out[key] = value;
  }
  return out;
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


// intimacyPassNoteLeaf(npc, affection, level, options) — 1/2 级放行模板。
// 凭卡只替换括号读数；penetration 全开模板由 intimacy.js 合并 nsfw 与私密现场实况。
export function intimacyPassNoteLeaf(npc = {}, affection = 0, level = "kiss", options = null) {
  const name = npc.name || "对方";
  const thresholds = intimacyThresholdsOf(npc);
  const aff = Number(affection) || 0;
  const psych = `心理底盘：${intimatePsychLine(npc)}${npc.intimacy?.style ? `；性情：${npc.intimacy.style}` : ""}`;
  const readout = (threshold) => options?.ticket
    ? "凭「女眷一次卡·不可拒绝」强开，这一次无从推拒，仍按其性情落笔"
    : `好感 ${aff}/${threshold}`;
  if (level === "kiss") {
    return `[亲密放行·亲昵] 对象：${name}（${readout(thresholds.kiss)}）。本轮允许牵手、轻揽、亲吻等亲昵互动，但尚未到抚弄（${thresholds.caress}）与实质（${thresholds.penetration}）阶段，严禁自行升级越线。${psych}`;
  }
  if (level === "caress") {
    return `[亲密放行·抚弄] 对象：${name}（${readout(thresholds.caress)}）。本轮允许深吻、宽衣与贴身抚弄（预热/前戏），但尚未到实质阶段（${thresholds.penetration}），严禁发生实质插入行为。${psych}`;
  }
  return null;
}
