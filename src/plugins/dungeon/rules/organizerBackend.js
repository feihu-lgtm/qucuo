// FEAST-4 组织者 8 维后台与预算账（设计稿 §5.2，domain 纯函数零 AI）。
// 铁律：后台只由玩家本人在礼账台主动设定（features 层闸真实到场+耗时辰），世界规则不代配；
// 预算超支扣组织者银子、结余归组织者——银两全程守恒不为负；配置/账目落 varTree.世界.盛事.**（ai:false）。
// 只预制事实与提示词，AI 只写叙事。

// ── 通用 8 维档位表（每维硬核取舍，确定性数值）────────────────────────────
export const SPEC_TIERS = Object.freeze({
  家宴: Object.freeze({ cost: 20, capacity: 8, prestige: 1, hours: 4 }),
  流水席: Object.freeze({ cost: 60, capacity: 30, prestige: 2, hours: 6 }),
  大宴: Object.freeze({ cost: 200, capacity: 100, prestige: 3, hours: 8 }),
  千人盛典: Object.freeze({ cost: 800, capacity: 400, prestige: 4, hours: 12 }),
});

export const RITE_STYLES = Object.freeze(["川西汉人", "康巴藏人", "土司官家", "门派素斋", "商号江湖"]); // 19 风俗包归五类口径

export const FEAST_MENUS = Object.freeze({
  八大碗: Object.freeze({ cost: 15, scoreBase: 45 }),
  九大碗: Object.freeze({ cost: 25, scoreBase: 52 }),
  十三花: Object.freeze({ cost: 45, scoreBase: 60 }),
  全羊席: Object.freeze({ cost: 60, scoreBase: 65 }),
  素斋: Object.freeze({ cost: 30, scoreBase: 55, vegetarian: true }),
  私房招牌席: Object.freeze({ cost: 10, scoreBase: 70, privateDish: true }), // 用自家立谱高分菜省采购费
});

export const MUSIC_TROUPE = Object.freeze({
  锣鼓班: Object.freeze({ cost: 10, meter: 4 }),
  唢呐班: Object.freeze({ cost: 15, meter: 6 }),
  川剧戏班: Object.freeze({ cost: 40, meter: 10 }),
  喇嘛法鼓诵经: Object.freeze({ cost: 30, meter: 8, funeral: true }),
  道场打醮: Object.freeze({ cost: 35, meter: 8, funeral: true }),
});

// 安保档位：cost 银价、suppress 压乱权重（0-1）；「撤空」是鸿门宴旗——不是没钱，是故意不设。
export const SECURITY_TIERS = Object.freeze({
  无: Object.freeze({ cost: 0, suppress: 0 }),
  本地闲汉: Object.freeze({ cost: 8, suppress: 0.25 }),
  镖局护院: Object.freeze({ cost: 30, suppress: 0.5 }),
  门派弟子: Object.freeze({ cost: 60, suppress: 0.7 }),
  土司兵: Object.freeze({ cost: 100, suppress: 0.85 }),
  侠客镇场: Object.freeze({ cost: 0, suppress: 0.9, needFavor: true }), // 请熟人侠客——欠人情不花银
  撤空设伏: Object.freeze({ cost: 0, suppress: 0, hongmen: true }), // 鸿门宴：故意撤空请君入瓮
});

// 招商外售货架：展位类型与底价（认购价可上浮，组织者定）
export const VENDOR_OFFERS = Object.freeze({
  席位: Object.freeze({ basePrice: 5, slots: 20 }),
  外围摊位: Object.freeze({ basePrice: 30, slots: 6 }),
  冠名: Object.freeze({ basePrice: 100, slots: 1 }),
  礼品承包: Object.freeze({ basePrice: 50, slots: 2 }),
  观礼雅座: Object.freeze({ basePrice: 15, slots: 8 }),
});

// 主家拨银确定性表（财力档×规格档）：主家真实财力决定掏得起多少——玩家不可输入，
// 杜绝「自填 1e9 拨银→结余回账」刷钱漏洞。结余上限天然 ≤ 表值+垫付+真实招商进账。
export const HOST_GRANT = Object.freeze({
  1: Object.freeze({ 家宴: 5, 流水席: 15, 大宴: 40, 千人盛典: 100 }),   // 穷苦主家
  2: Object.freeze({ 家宴: 10, 流水席: 30, 大宴: 80, 千人盛典: 200 }),  // 寻常主家
  3: Object.freeze({ 家宴: 30, 流水席: 80, 大宴: 150, 千人盛典: 400 }), // 富户主家
});
export function hostGrantOf(wealthTier, spec) {
  const row = HOST_GRANT[wealthTier] || HOST_GRANT[2];
  return row[spec] ?? row[Object.keys(SPEC_TIERS)[0]];
}

export const ORGANIZER_DIMS = Object.freeze(["规格", "预算", "规矩", "席面", "礼乐", "宾客座次", "安保", "招商外售"]);
export const ORGANIZER_SETUP_HOURS = 2; // 礼账台设定耗时

// ── 配置校验：返回错误数组（空=通过）────────────────────────────────────
export function validateOrganizerConfig(config) {
  const errors = [];
  if (config && typeof config === "object") {
    for (const dim of ORGANIZER_DIMS) {
      if (!(dim in config)) errors.push(`缺少维度：${dim}`);
    }
  }
  if (!config || typeof config !== "object") return ["后台配置缺失"];
  if (!SPEC_TIERS[config.规格]) errors.push("规格非法");
  if (config.预算 && "主家拨银" in config.预算) errors.push("主家拨银非玩家输入——由主家财力档×规格确定性推导");
  if (!Number.isFinite(config.预算?.垫付) || config.预算.垫付 < 0) errors.push("预算垫付非法");
  if (!RITE_STYLES.includes(config.规矩)) errors.push("规矩非法");
  if (!FEAST_MENUS[config.席面]) errors.push("席面非法");
  if (!MUSIC_TROUPE[config.礼乐]) errors.push("礼乐非法");
  if (!SECURITY_TIERS[config.安保]) errors.push("安保非法");
  if (!Array.isArray(config.招商外售)) errors.push("招商外售须为数组");
  else for (const offer of config.招商外售) {
    if (!VENDOR_OFFERS[offer?.kind]) errors.push(`招商类型非法:${offer?.kind}`);
    else if (!(offer.price >= VENDOR_OFFERS[offer.kind].basePrice)) errors.push(`${offer.kind}报价低于底价`);
  }
  return errors;
}

// 造价合计（确定性）：规格+席面×容量+礼乐+安保——预算之外硬开支
export function organizerCostOf(config) {
  const spec = SPEC_TIERS[config.规格] || { cost: 0, capacity: 0 };
  const menu = FEAST_MENUS[config.席面] || { cost: 0 };
  const music = MUSIC_TROUPE[config.礼乐] || { cost: 0 };
  const sec = SECURITY_TIERS[config.安保] || { cost: 0 };
  return spec.cost + menu.cost * Math.ceil((spec.capacity || 1) / 10) + music.cost + sec.cost;
}

// ── 预算结算（纯）：超支扣组织者、结余归组织者，守恒不为负 ────────────────
// allocated=主家拨银+垫付；spent 实支；revenue 招商认购进账。
export function settleBudget({ allocated = 0, spent = 0, revenue = 0 } = {}) {
  const net = allocated + revenue - spent;
  return {
    net,
    overrun: net < 0 ? -net : 0,     // 超支——组织者垫付兜底（银子不够则破产如实记）
    surplus: net > 0 ? net : 0,      // 结余归组织者
    // 组织者实收/实付：正=入 Organizer 腰包，负=自掏补足
    organizerDelta: net,
  };
}

export const organizerBackendOf = (varTree, eventId) => varTree?.世界?.盛事?.[eventId]?.后台 || null;
