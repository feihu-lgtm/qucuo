// 切片 2·组织者 8+3 维后台与 rollBuyers 招商认购簿（设计稿_五大UI切片规格书 §切片2）。
// 位于地宫插件内（DUNGEON-1 边界：FEAST-4 organizerBackend/rollBuyers 与 PAOMA-5c 会首后台都属插件）。
// 预演一律调后端同一函数、同一份入参：校验（validate*Config）、造价（organizerCostOf / paomaOrganizerCost）、
// 主家拨银（hostGrantOf × 主家财力档）、认购簿（rollBuyers，同 eventId/day/据点/名册/货架）、
// 盈亏（settleBudget）、开张偏移（paomaOpeningShift）、安保折算（paomaSecurityOf）。只算不写。
import {
  FEAST_MENUS, MUSIC_TROUPE, RITE_STYLES, SECURITY_TIERS, SPEC_TIERS, VENDOR_OFFERS,
  hostGrantOf, organizerBackendOf, organizerCostOf, settleBudget, validateOrganizerConfig,
} from "../../../../domain/rules/dungeon/organizerBackend.js";
import {
  PAOMA_CONTEST_IDS, PAOMA_HOST, PAOMA_JUDGES, PAOMA_VENDOR_CATALOG, PAOMA_VENDOR_OFFERS, SCHEDULE_MIN,
  judgeFeeOf, paomaFairEventId, paomaOpeningShift, paomaOrganizerCost, paomaSecurityOf, validatePaomaOrganizerConfig,
} from "../../../../domain/rules/dungeon/paomaOrganizer.js";
import { npcWealthTier, rollBuyers } from "../../../../domain/rules/dungeon/rollBuyers.js";
import { getPaomaCycleInfo } from "../../../../domain/rules/festival/paomaSchedule.js";
import { OUTLAW_GROUPS } from "../../../../domain/data/livingWorld/outlawGroups.js";
import { outlawUnrestRate } from "../../../../domain/data/factions/factionWeb.js";
import { ceremonyResidents } from "../../../../features/dungeon/feastVariant.js";
import { hireableJudges, paomaBuyerResidents } from "../../../../features/dungeon/paomaOrganizer.js";
import { FUNERAL_KIND } from "../../../../domain/rules/dungeon/funeralVariants.js";
import { packForCast } from "../../../../features/dungeon/customsWiring.js";
import { ceremonyKindOf, runningCeremonies } from "../ceremony/ceremonyView.js";

export const WEALTH_LABEL = Object.freeze({ 1: "穷苦主家", 2: "寻常主家", 3: "富户主家" });
export const OPTIONS = Object.freeze({
  规格: Object.keys(SPEC_TIERS), 规矩: RITE_STYLES, 席面: Object.keys(FEAST_MENUS), 礼乐: Object.keys(MUSIC_TROUPE),
  安保: Object.keys(SECURITY_TIERS), 裁判: Object.keys(PAOMA_JUDGES), 赛程: PAOMA_CONTEST_IDS,
});
export const CONTEST_LABEL = Object.freeze({ saima: "赛马", shejian: "射箭", wubi: "比武", shicai: "拾彩", shuaijiao: "摔跤", douchu: "斗厨", duige: "对歌", doujiu: "斗酒" });
export const VENDOR_CATALOGS = Object.freeze({ feast: VENDOR_OFFERS, paoma: PAOMA_VENDOR_OFFERS });
export { SPEC_TIERS, FEAST_MENUS, MUSIC_TROUPE, SECURITY_TIERS, PAOMA_JUDGES, SCHEDULE_MIN };

const dayOf = (state) => Math.floor(Number(state?.time || 0) / 24);
const rosterHost = (residents, name) => residents.find((n) => n.name === name) || {};

// 起手草稿：后端校验要求八维（会首另加三维）齐备；白事礼乐默认法事班子，规矩按主家风俗包粗归类。
export function draftConfig(mode, { funeral = false, guests = [], styleHint = null } = {}) {
  const base = {
    规格: "流水席", 预算: { 垫付: 0 }, 规矩: styleHint && RITE_STYLES.includes(styleHint) ? styleHint : RITE_STYLES[0],
    席面: "八大碗", 礼乐: funeral ? "喇嘛法鼓诵经" : "锣鼓班", 宾客座次: [...guests], 安保: "本地闲汉", 招商外售: [],
  };
  return mode === "paoma" ? { ...base, 赛程: ["saima", "shejian", "wubi"], 裁判: "驯马老汉", 会期招商: [] } : base;
}

// 风俗包 → 五类规矩口径的粗归类（只作起手默认，玩家可改；后端只认五类）。
function styleOfPack(pack) {
  const f = pack?.faction || "";
  if (/土司/.test(f)) return "土司官家";
  if (/喇嘛|藏|康巴|马帮/.test(f)) return "康巴藏人";
  if (/峨眉|青城|唐门|雪山|五仙|欢喜|丐帮|门派/.test(f)) return "门派素斋";
  if (/商|行|号|帮/.test(f)) return "商号江湖";
  return "川西汉人";
}

// 能定后台的场次：红白喜事取正在办、本人在场的盛事；会首取当届跑马会期。
export function organizerTargets(state) {
  const feasts = runningCeremonies(state).map((c) => {
    const cur = state.varTree.世界.盛事[c.id];
    return { ...c, configured: Boolean(cur?.后台?.configured), settled: Boolean(cur?.招商?.settled) };
  });
  const m = getPaomaCycleInfo(state?.time || 0).monthIndex;
  const pid = paomaFairEventId(m);
  const rec = state?.varTree?.世界?.盛事?.[pid];
  return { feasts, paoma: { id: pid, monthIndex: m, configured: Boolean(rec?.后台?.configured), settled: Boolean(rec?.招商?.settled) } };
}

export function feastDraftFor(state, id) {
  const cur = state?.varTree?.世界?.盛事?.[id];
  const kind = ceremonyKindOf(id, cur);
  return draftConfig("feast", { funeral: kind === FUNERAL_KIND, guests: cur?.cast?.guests || [], styleHint: styleOfPack(packForCast(cur?.cast)) });
}

// 一帧预演：同后端校验/造价/拨银/认购/盈亏；会首另含聘金、开张偏移与按赛程折算后的安保。
export function previewOrganizer(state, { mode, id, config }) {
  const paoma = mode === "paoma";
  const eventId = paoma ? paomaFairEventId(getPaomaCycleInfo(state?.time || 0).monthIndex) : id;
  const cur = state?.varTree?.世界?.盛事?.[eventId] || null;
  const district = paoma ? "后山平台" : cur?.cast?.district || "";
  const residents = paoma ? paomaBuyerResidents() : ceremonyResidents(district);
  const hostName = paoma ? PAOMA_HOST : cur?.cast?.protagonist;
  const hostTier = npcWealthTier(paoma ? (rosterHost(residents, hostName) || {}) : rosterHost(residents, hostName));
  const hireable = paoma ? new Set(hireableJudges(state)) : null;
  const errors = paoma
    ? validatePaomaOrganizerConfig(config, { judgeAvailable: (n) => hireable.has(n) })
    : validateOrganizerConfig(config);
  const cost = paoma ? paomaOrganizerCost(config) : organizerCostOf(config);
  const hostGrant = SPEC_TIERS[config.规格] ? hostGrantOf(hostTier, config.规格) : 0;
  const advance = Number(config.预算?.垫付) || 0;
  const judgeFee = paoma ? judgeFeeOf(config.裁判) : 0;
  const offers = paoma ? [...(config.招商外售 || []), ...(config.会期招商 || [])] : (config.招商外售 || []);
  const roll = rollBuyers({
    eventId, day: dayOf(state), district, offers, config, residents, state, catalog: paoma ? PAOMA_VENDOR_CATALOG : VENDOR_OFFERS,
  });
  const budget = settleBudget({ allocated: hostGrant + advance, spent: cost + (organizerBackendOf(state?.varTree, eventId)?.spent || 0), revenue: roll.revenue });
  const security = paoma ? paomaSecurityOf(config) : (SECURITY_TIERS[config.安保] || SECURITY_TIERS.无);
  const darkIds = new Set(roll.buyers.filter((b) => b.dark).map((b) => b.outlawId));
  const outlaws = OUTLAW_GROUPS.filter((g) => g.bases?.includes(district) || darkIds.has(g.id))
    .map((g) => ({ id: g.id, label: g.label, unrest: outlawUnrestRate(state?.varTree, g.id), buying: darkIds.has(g.id) }));
  return {
    eventId, district, hostName: hostName || "", hostTier, hostTierLabel: WEALTH_LABEL[hostTier],
    errors, valid: errors.length === 0,
    cost, hostGrant, advance, judgeFee, dueNow: advance + judgeFee,
    affordable: (state?.char?.money ?? 0) >= advance + judgeFee,
    buyers: roll.buyers, revenue: roll.revenue, darkMoney: roll.darkMoney, riskWeights: roll.riskWeights,
    budget, hongmen: Boolean(SECURITY_TIERS[config.安保]?.hongmen), suppress: security.suppress,
    opening: paoma ? paomaOpeningShift(config) : null, hireableJudges: paoma ? [...hireable] : [],
    outlaws,
  };
}
