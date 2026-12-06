// FEAST-4 招商外售确定性认购（设计稿 §5.3，domain 纯函数零 AI）。
// 铁律：认购按种子可复现（seededRand(eventId+day)）；买家取真实名册常驻、在世、非入队同伴、非兽；
// 财力定档买不起不认购；暗流买家只取 outlawGroups 在册、取不到不出；黑钱抬高压轴风险权重如实记账。
// 如实记缺：当前 NPC 模型无逐人随身银两账（商店交易同此世界观），「真实扣减」以财力档位闸+总账 debit
// 事实记账——价格超档即拒认购，总账 ai:false 可审计。
import { seededRand } from "../../../utils/seededRandom.js";
import { outlawGroupsAt } from "../../data/livingWorld/outlawGroups.js";
import { VENDOR_OFFERS } from "./organizerBackend.js";

// 财力定档：土司/员外/掌柜/千金/公子/当家/庄主/会首 富户；minor/穷苦/伙计/仆 穷苦；其余寻常。
const WEALTHY_RE = /土司|员外|掌柜|千金|公子|当家|庄主|会首|教主|掌门|寨主|头人|锅头/;
const POOR_RE = /伙计|仆|乞丐|穷|脚夫|杂役|minor/i;
export const WEALTH_CAPACITY = Object.freeze({ 3: 500, 2: 100, 1: 30 }); // 富户/寻常/穷苦 可认购上限（两）

export function npcWealthTier(npc) {
  const text = [npc?.name, npc?.title, npc?.brief, npc?.archetypeLabel].filter(Boolean).join(" ");
  if (WEALTHY_RE.test(text)) return 3;
  if (POOR_RE.test(text) || npc?.minor) return 1;
  return 2;
}

// 偏好匹配 0-1（初版读既有数据，不预造 culinaryProfile schema）：
// 礼乐/规矩与人物文本相合加分——粗粒度但真实数据来源。
export function preferenceMatch(npc, config) {
  const text = [npc?.title, npc?.brief, npc?.personality, npc?.hobby].filter(Boolean).join(" ");
  let score = 0.3; // 底子：爱看热闹的常人来不来随缘
  if (config.礼乐 === "川剧戏班" && /戏|曲|唱|文/.test(text)) score += 0.4;
  if (/喇嘛|道场/.test(config.礼乐 || "") && /僧|佛|经|藏/.test(text)) score += 0.4;
  if (config.规矩 === "康巴藏人" && /藏|康巴|牦牛|酥油/.test(text)) score += 0.3;
  if (config.规矩 === "川西汉人" && /汉|川|茶|辣/.test(text)) score += 0.3;
  if (/吃|饕|食|厨|酒/.test(text)) score += 0.2; // 饕客性情人来宴席天经地义
  return Math.min(1, score);
}

// 在世闸：生死簿真死/fakeDead 以外排除；兽类闸：beast/兽类 tags；同伴闸：companionState 已入队。
export function eligibleBuyers(residents, state) {
  const dead = state?.varTree?.世界?.生死 || {};
  const comp = state?.companionState || {};
  const compNames = new Set(Object.values(comp).map((c) => c?.data?.name || c?.label).filter(Boolean));
  return (residents || []).filter((npc) => {
    if (!npc?.name) return false;
    if (dead[npc.name] && !dead[npc.name].fakeDead) return false;
    if (compNames.has(npc.name)) return false;
    if (npc.beast || npc.category === "beast" || npc.companion) return false;
    return true;
  });
}

// 认购主函数（确定性）：residents 为据点真实名册常驻 NPC 列表。
// offers=[{kind,price}]；返回 { buyers, darkMoney, revenue, riskWeights, ledgerEntries }。
export function rollBuyers({ eventId, day = 0, district, offers = [], config = {}, residents = [], state = {} } = {}) {
  const rng = seededRand(day, `buyers|${eventId}|${district}`);
  const pool = eligibleBuyers(residents, state);
  const buyers = [];
  const ledgerEntries = [];
  const riskWeights = { poison: 0, heist: 0, feud: 0 };
  let darkMoney = 0;
  let revenue = 0;
  // 每档展位数约束：名额先到先得（rng 打乱顺序，种子可复现）
  const shuffled = [...pool].sort(() => rng() - 0.5);
  const slotsLeft = Object.fromEntries(offers.map((o) => [o.kind, (VENDOR_OFFERS[o.kind]?.slots ?? 0)]));
  for (const npc of shuffled) {
    const favor = state?.varTree?.角色?.[npc.name]?.好感度 ?? 0;
    const rep = state?.varTree?.世界?.势力声誉?.[npc.faction] ?? 0;
    for (const offer of offers) {
      if ((slotsLeft[offer.kind] || 0) <= 0) continue;
      const capacity = WEALTH_CAPACITY[npcWealthTier(npc)];
      if (offer.price > capacity) continue; // 买不起不认购（财力真实闸）
      const willingness = favor * 0.4 + rep * 0.3 + preferenceMatch(npc, config) * 20 - (offer.price / capacity) * 25;
      if (willingness + rng() * 10 < 12) continue; // 意愿门槛+种子抖动
      slotsLeft[offer.kind] -= 1;
      revenue += offer.price;
      buyers.push({ npc: npc.name, kind: offer.kind, price: offer.price, dark: false });
      ledgerEntries.push({ npc: npc.name, kind: offer.kind, price: offer.price, dark: false, day });
      break; // 一人认购一档
    }
  }
  // 暗流买家：outlawGroups 在册才出——黑钱高价（底价 1.5 倍）但抬风险权重
  const outlaws = outlawGroupsAt(district) || [];
  for (const group of outlaws) {
    if (!group?.id || !group?.label) continue;
    for (const offer of offers) {
      if ((slotsLeft[offer.kind] || 0) <= 0) continue;
      if (rng() >= 0.4) continue; // 暗流不是家家都来
      const price = Math.ceil(offer.price * 1.5);
      slotsLeft[offer.kind] -= 1;
      darkMoney += price;
      revenue += price;
      riskWeights.heist += 0.15; // 劫账箱
      riskWeights.poison += 0.1; // 下毒
      riskWeights.feud += 0.1; // 火并
      buyers.push({ npc: group.label, outlawId: group.id, kind: offer.kind, price, dark: true });
      ledgerEntries.push({ npc: group.label, outlawId: group.id, kind: offer.kind, price, dark: true, day });
      break;
    }
  }
  return { buyers, darkMoney, revenue, riskWeights, ledgerEntries };
}
