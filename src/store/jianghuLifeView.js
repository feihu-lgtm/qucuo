// 切片 4·江湖一生总账（设计稿_五大UI切片规格书 §切片4、设计稿_江湖一生_全量合龙终极版 §二·§三·§十一）。
// UI 不直连 domain/rules，经这里转一手；全部只读，不写任何状态。
// 已合入的账本直接读后端口径：名号/营生/人情（LIFE-1）、六维十二路（MARTIAL-1）、
// 势力网与涟漪（FACTION-1）、厨中十一艺·五检定·拜师（KITCHEN-1）。尚未合入的
// 《三江天烹录》归属（LORE-1a tomeLedgerOf）、厨侠斗厨（KITCHEN-3 duelWonCount）、分号网络（COOK-9 readFoodNetwork）
// 也已改读后端口径（顺检修：原先按设计稿假设的字段读，主干落账后读不到）。
import { FACTIONS } from "../domain/data/map/factions.js";
import { OUTLAW_GROUPS } from "../domain/data/livingWorld/outlawGroups.js";
import {
  FACTION_CIRCLES, applyFactionRipple, cutOutlawLine, cutOutlawLines, edgesOf, outlawUnrestRate, suppliersOf,
} from "../domain/data/factions/factionWeb.js";
import {
  ART_BASELINE, CHECK_ACHIEVE_BONUS, CHECK_ACHIEVE_COUNT, CHECK_BASE, CHECK_CAP as KITCHEN_CHECK_CAP, CHECK_STEP,
  CULINARY_ART_KEYS, CHECK_KEYS as KITCHEN_CHECK_KEYS, MASTER_CHEFS, readChecks, readCulinaryArts,
} from "../domain/rules/kitchen/culinaryArts.js";
import { factionRepLabel, factionRepOf } from "../domain/rules/economy/factionRep.js";
import { npcAffectionLabel } from "../domain/rules/prompt/mvu.js";
import { RENOWN_CAP, RENOWN_KINDS, RENOWN_TIERS, readRenownLedger, renownTierOf } from "../domain/rules/life/renown.js";
import {
  LIVELIHOOD_MASTER_KITCHENS, LIVELIHOOD_STAGES, checkPromotion, dishAvgOf, readLivelihood,
} from "../domain/rules/life/livelihood.js";
import {
  FAVOR_DECAY_TRIGGER, FAVOR_GRACE_DAYS, PLAYER_ID, favorDecayOf, readFavorLedger,
} from "../domain/rules/life/favorLedger.js";
import { hasMartialDims, migrateMartialDims } from "../domain/rules/combat/martialDims.js";
import { migrateMartialDimsV2 } from "../domain/rules/combat/martialMigrateV2.js";
import { isV2Dims } from "../domain/rules/combat/martialScale.js";
import { culinaryArtsView } from "../domain/rules/kitchen/kitchenMartial.js";
import { tomeLedgerOf } from "../domain/rules/lore/heavenlyTome.js";
import { resolveNpcById } from "../domain/rules/npc/resolveNpcById.js";
import { DUEL_QUEST_PREFIX, readDuelLedger } from "../domain/rules/kitchen/chefDuel.js";
import chefDuelsRegular from "../content/quest/chef-duels-1.js";
import { ROVING_CHEFS } from "../content/quest/chef-duels-2.js";
import { NETWORK_DAILY_CAP, TILL_MAX, readFoodNetwork } from "../domain/rules/kitchen/foodNetwork.js";

// ── 三条名号五档（LIFE-1 renown.js）──
export const NAME_TIERS = RENOWN_TIERS.map((t) => ({ min: t.floor, label: t.label }));
export const NAME_CAP = RENOWN_CAP;
export const FAME_KEYS = RENOWN_KINDS;

export function nameTier(value) {
  const v = Math.max(0, Math.min(NAME_CAP, Math.round(Number(value) || 0)));
  const t = renownTierOf(v);
  return { value: v, label: t.label, index: t.index, next: t.nextFloor === null ? null : { min: t.nextFloor, label: RENOWN_TIERS[t.index + 1].label } };
}

// ── 六维基本功（总纲 §3.1）：战斗作用 / 厨艺与江湖生活作用 ──
export const SIX_DIMS = Object.freeze([
  { key: "内功", war: "气血上限、内力伤害、抗异常、回气", life: "灶台评分占 20%；内功催酿，≥50 米酒立等可取" },
  { key: "眼功", war: "暴击、命中、识破虚招与暗器", life: "识火候与新鲜度；赌石看料、识破宴席下毒" },
  { key: "耳功", war: "闪避、防偷袭与暗箭", life: "听油温、辨沸声；隔桌听墙角" },
  { key: "硬功", war: "物理防御、减伤、抗震退", life: "扛猛火、稳持重器，单手颠熟铁大锅、驾驭青铜鼎" },
  { key: "软功", war: "反击、解控、柔劲卸力", life: "揉面、拉丝、凉拌与精细摆盘加分" },
  { key: "轻功", war: "先手、撤退、赶路耗时", life: "多灶穿梭，限时连出多道菜不手忙脚乱" },
]);

// ── 十二路外功 × 厨中十一艺 × 代表技法（总纲 §3.2 表；路名与 MARTIAL-1 的 ART_KEYS 一致）──
export const ROUTES = Object.freeze([
  { group: "徒手", name: "拳法", art: "拳掌", techs: "捶肉、捣蒜、拍、揉、贴" },
  { group: "徒手", name: "掌法", art: "拳掌", techs: "拍、揉、贴" },
  { group: "徒手", name: "指爪", art: "指爪", techs: "掐、剥、点卤、撒料捏花" },
  { group: "徒手", name: "腿法", art: "腿法", techs: "急步走灶、踩曲" },
  { group: "兵刃", name: "剑法", art: "剑法", techs: "片", huajing: "无影片鱼" },
  { group: "兵刃", name: "刀法", art: "刀法", techs: "剁、切、斩" },
  { group: "兵刃", name: "枪法", art: "枪法", techs: "串" },
  { group: "兵刃", name: "棍法", art: "棍法", techs: "擀、搅" },
  { group: "兵刃", name: "斧法", art: "斧法", techs: "劈柴、破冰、斩大兽骨" },
  { group: "兵刃", name: "奇门", art: "轻功 / 刀剑兼用", techs: "锅铲、铜勺、筷子夹料" },
  { group: "诡道", name: "暗器投掷", art: "投掷", techs: "颠、隔空撒盐" },
  { group: "诡道", name: "毒术药理", art: "内功 / 眼力兼用", techs: "药酒入药、以毒炼鲜、辨识毒菌" },
]);
export const KITCHEN_ARTS = CULINARY_ART_KEYS;
export const ART_START = ART_BASELINE; // 开局各 10（KITCHEN-1 culinaryArts）
export const ART_STEPS = Object.freeze([20, 40, 60, 80, 100]);
export const HUAJING_AT = 70;

// ── 兵厨同源双栖神兵（总纲 §3.4）──
export const DUAL_WEAPONS = Object.freeze([
  { name: "玄铁斩骨重刀", quality: "紫", route: "刀法", war: "高破甲", kitchen: "剁、切、斩评分 +8，刀法熟练翻倍" },
  { name: "峨眉湘妃木筷", quality: "紫", route: "奇门", war: "专点穴位（吃软功、眼功）", kitchen: "自带品鉴之眼，自动识破下毒" },
  { name: "唐门玄机铁勺", quality: "紫", route: "暗器 / 奇门", war: "弹射暗器增程加命中", kitchen: "颠、爆、炒永不焦糊" },
  { name: "雪山寒玉酒葫芦", quality: "蓝", route: "饰品", war: "随身装 5 份药酒，单挑团战随时饮用", kitchen: "陈酿入壶永不失温变质" },
]);

// ── 厨行五阶与五处可拜师灶（LIFE-1 livelihood.js）──
export const CHEF_STAGES = LIVELIHOOD_STAGES.map((st) => st.label);
export const CHEF_STAGE_NOTE = Object.freeze([
  "打下手：择菜洗碗、劈柴看火、切配打荷",
  "二灶：接副单、熬老汤",
  "头灶：独立出菜、可带 1 名帮手，可入灶",
  "自立门户：开分号、收徒弟",
  "一方灶王：立谱百道、参悟《三江天烹录》",
]);
export const MASTER_STOVES = LIVELIHOOD_MASTER_KITCHENS.map((k) => `${k.district}${k.place}`);
// 五灶对应的师傅（KITCHEN-1 MASTER_CHEFS；没有师傅的如实为 null）
const masterOf = (k) => MASTER_CHEFS.find((m) => m.district === k.district && m.place === k.place) || null;
// 厨侠斗厨（KITCHEN-3 PR-B）：踢馆账按厨侠键记胜负，常规（duel_ 任务）与游方（rduel_ 任务）两池分开计——
// 分子与分母取同一个可玩任务池（Review 修：原先两池胜场合计、分母却是 18 人厨侠谱，会被截断）。
export const REGULAR_DUEL_KEYS = Object.freeze(Object.keys(chefDuelsRegular.quest)
  .filter((id) => id.startsWith(DUEL_QUEST_PREFIX)).map((id) => id.slice(DUEL_QUEST_PREFIX.length)));
export const ROVING_DUEL_KEYS = Object.freeze(ROVING_CHEFS.map((c) => c.key));
export function duelRows(varTree) {
  const ledger = readDuelLedger(varTree);
  const won = (keys) => keys.filter((k) => ledger[k]?.won).length;
  return {
    regular: { won: won(REGULAR_DUEL_KEYS), total: REGULAR_DUEL_KEYS.length },
    roving: { won: won(ROVING_DUEL_KEYS), total: ROVING_DUEL_KEYS.length },
  };
}
// 分号全网日净利封顶（COOK-9）。
export const BRANCH_DAILY_CAP = NETWORK_DAILY_CAP;
export { TILL_MAX };

// ── 非灶台五检定与熟能生巧曲线（KITCHEN-1 culinaryArts）──
export const CHECK_KEYS = KITCHEN_CHECK_KEYS;
export const CHECK_CAP = KITCHEN_CHECK_CAP;
export const CHECK_FEAT_AT = CHECK_ACHIEVE_COUNT;
export const CHECK_FEAT_BONUS = CHECK_ACHIEVE_BONUS;

// 成功率按 KITCHEN-1 口径：基础 30、每成 +5、常规封顶 90；成就（4 次）另挂 +50 修正。
export function checkValue(successes, achieved = false) {
  const n = Math.max(0, Math.floor(Number(successes) || 0));
  const feat = achieved === true || n >= CHECK_FEAT_AT;
  return { successes: n, value: Math.min(CHECK_CAP, CHECK_BASE + n * CHECK_STEP), feat, bonus: feat ? CHECK_FEAT_BONUS : 0 };
}

// ── 人情账（LIFE-1 favorLedger.js）──
export const FAVOR_KINDS = Object.freeze({ gift: "随礼", help: "帮厨救场", guard: "护场挡灾", life: "救命之恩", loan: "周转借银" });
export const FAVOR_FILTERS = Object.freeze(["全部", "别人欠我", "我欠别人", "临期回落警示"]);
export const FAVOR_WARM = FAVOR_DECAY_TRIGGER;
export { FAVOR_GRACE_DAYS };
export const FAVOR_NEAR_DAYS = 5;

// ── 《三江天烹录》三卷（总纲 §11.4）──
export const SCROLLS = Object.freeze([
  { id: "shu", title: "蜀卷 · 巴蜀百味篇", art: "庖丁游刃诀", flavor: "百味归真" },
  { id: "zang", title: "藏卷 · 雪域燃穹篇", art: "雪鼎燃阳功", flavor: "雪鼎锁元" },
  { id: "dian", title: "滇卷 · 秘林百草篇", art: "百草拈花经", flavor: "百草化鲜" },
]);
export const FINAL_ART = "天烹归元诀";

// ── 23 势力 × 12 暗流（FACTION-1 factionWeb.js）──
export const EDGE_TYPES = Object.freeze(["ally", "foe", "dirtyGlove", "outcast", "tradeLink"]);
export const EDGE_LABEL = Object.freeze({ ally: "明面盟友", foe: "宿敌世仇", dirtyGlove: "脏手套庇护", outcast: "门派弃徒", tradeLink: "商道依存" });
export const SUPPLY_GOODS = Object.freeze({ fengbeidou: "黑火药", lanjingtong: "致幻草药", saopeizi: "迷香" });
export const CIRCLES = FACTION_CIRCLES;
export const STRIKE_DELTA = -20;

// ── 工具 ──
function clampNum(value, lo, hi) {
  const n = Number(value);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}
const numOrNull = (value) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : null);
const plain = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});

function affectionOf(varTree, name) {
  const v = varTree?.角色?.[name]?.好感度;
  return typeof v === "number" ? v : null;
}

// 人情账条目 → 渲染行：方向、逾期天数、是否只收不还回落、是否临期。
// 日子与宽限期按 LIFE-1 口径：day = time÷24，过宽限期仍未还才算拖欠；回落量取 favorDecayOf。
export function favorRows(state) {
  const varTree = state?.varTree || {};
  const ledger = readFavorLedger(varTree);
  const today = Math.floor((Number(state?.time) || 0) / 24);
  const favorMap = {};
  for (const [name, role] of Object.entries(varTree.角色 || {})) {
    const f = Number(role?.好感度);
    if (Number.isFinite(f)) favorMap[name] = f;
  }
  const decay = favorDecayOf(ledger, today, favorMap);
  return ledger.map((e, index) => {
    const owe = e.to === PLAYER_ID;
    const counterpart = owe ? e.from : e.to;
    const settled = Boolean(e.settled);
    const age = today - e.day;
    const overdue = owe && !settled ? Math.max(0, age - FAVOR_GRACE_DAYS + 1) : 0;
    const daysLeft = owe && !settled ? FAVOR_GRACE_DAYS - age : null;
    const affection = affectionOf(varTree, counterpart);
    const loss = owe && !settled && overdue > 0 ? decay[counterpart] || 0 : 0;
    return {
      key: `${e.from}-${e.to}-${e.day}-${index}`,
      from: e.from === PLAYER_ID ? "你" : e.from, to: e.to === PLAYER_ID ? "你" : e.to,
      kind: e.kind, kindLabel: FAVOR_KINDS[e.kind] || e.kind, weight: e.weight, day: e.day, reason: e.reason || "", settled,
      dir: owe ? "owe" : "owed", counterpart, affection, affectionLabel: npcAffectionLabel(affection),
      overdue, daysLeft, loss,
      warn: loss > 0,
      near: owe && !settled && daysLeft !== null && daysLeft > 0 && daysLeft <= FAVOR_NEAR_DAYS,
    };
  });
}

export function filterFavors(rows, filter) {
  if (filter === "别人欠我") return rows.filter((r) => r.dir === "owed");
  if (filter === "我欠别人") return rows.filter((r) => r.dir === "owe");
  if (filter === "临期回落警示") return rows.filter((r) => r.warn || r.near);
  return rows;
}

// 三卷归属读 LORE-1a 账本：{ holderKind: "player" | "npc", holderId }；NPC 经名册解析成真名。
function scrollRows(state) {
  const ledger = tomeLedgerOf(state?.varTree);
  return SCROLLS.map((sc) => {
    const entry = ledger[sc.id] || {};
    const mine = entry.holderKind === "player";
    const npcName = entry.holderKind === "npc" ? resolveNpcById(entry.holderId)?.name || null : null;
    return { ...sc, holder: mine ? "你" : npcName, mine, heat: null };
  });
}

// 分号网络（COOK-9）：家数、柜上存银合计、欠账合计——账本只记柜银与欠账，不存逐日净利。
function branchRows(varTree) {
  const net = readFoodNetwork(varTree);
  const shops = Object.values(net.shops || {});
  const sum = (key) => shops.reduce((acc, sh) => acc + Math.max(0, Number(sh?.[key]) || 0), 0);
  return { count: shops.length, till: sum("till"), arrears: sum("arrears"), needsHelp: shops.filter((sh) => sh?.needsHelp).length };
}

// 暗流行：一路暗流连到哪些权威势力（只取势力端的边）、当前作乱率倍数（1 为常态）。
function outlawRows(varTree) {
  return OUTLAW_GROUPS.map((g) => {
    const edges = {};
    for (const { kind, other } of edgesOf(g.id)) if (!OUTLAW_IDS.has(other)) edges[other] = kind;
    return { id: g.id, label: g.label, kind: g.kind, edges, unrest: outlawUnrestRate(varTree, g.id), suppliers: suppliersOf(g.id) };
  });
}
const OUTLAW_IDS = new Set(OUTLAW_GROUPS.map((g) => g.id));

export function selectJianghuLife(state) {
  const char = state?.char || {};
  const varTree = state?.varTree || {};
  const world = plain(varTree.世界);
  const stove = plain(world.灶艺);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  // 未迁移的旧对象按 MARTIAL-1 的迁移口径现算（内功平移、外功单值平移十二路、其余底子 10），只读不落账。
  // 新版武学体系的存档按十八功 v2 口径读；旧版存档沿用 MARTIAL-1 折算预览
  const v2 = isV2Dims(char?.martialDims);
  const martial = v2 ? migrateMartialDimsV2(char, { skills: state?.skills, varTree }) : migrateMartialDims(char);

  const six = SIX_DIMS.map((d) => ({ ...d, value: martial.dims[d.key] }));
  // 厨中十一艺：KITCHEN-1 读档口径，缺项补底子 10；武学页与营生晋升判定读同一份，口径一致。
  // 脏档防护（Review 阻塞修）：世界.灶艺.arts/checks 若是数字或非空字符串，后端读档里的 `k in raw`
  // 会抛 TypeError 把面板炸掉——这里先清洗成普通对象再交给 KITCHEN-1 读档，只读不落账。
  const safeStove = { ...stove, arts: plain(stove.arts), checks: plain(stove.checks) };
  const safeTree = { ...varTree, 世界: { ...world, 灶艺: safeStove } };
  const arts = v2 ? culinaryArtsView({ ...state, varTree: safeTree }) : readCulinaryArts(safeTree);
  const routes = ROUTES.map((r) => {
    const value = martial.arts[r.name] ?? null;
    const artValue = KITCHEN_ARTS.includes(r.art) ? arts[r.art] : null;
    return { ...r, value, artValue, steps: ART_STEPS.map((step) => artValue !== null && artValue >= step), huajingOn: value !== null && value >= HUAJING_AT };
  });
  const weapons = DUAL_WEAPONS.map((w) => ({ ...w, owned: inv.some((item) => item?.name === w.name) }));

  const renown = readRenownLedger(varTree);
  const fame = FAME_KEYS.map((key) => ({ key, ...nameTier(renown[key]) }));
  const career = readLivelihood(varTree);
  const stageIndex = Math.max(0, CHEF_STAGES.indexOf(career.stage));
  const promo = checkPromotion(career, { arts, renown: renown.厨名 });
  const checksRaw = readChecks(safeTree);
  const checks = CHECK_KEYS.map((key) => ({ key, ...checkValue(checksRaw[key].successes, checksRaw[key].achieved) }));

  return {
    hasMartialLedger: hasMartialDims(char),
    six, routes, weapons, fame,
    career: {
      stageIndex, stage: career.stage, note: CHEF_STAGE_NOTE[stageIndex],
      helped: career.helped, dishes: career.dishes, dishAvg: Math.round(dishAvgOf(career)),
      next: promo.next, missing: promo.missing, canPromote: promo.can,
    },
    stoves: LIVELIHOOD_MASTER_KITCHENS.map((k) => ({ name: `${k.district}${k.place}`, master: masterOf(k)?.master || null, giftArt: masterOf(k)?.giftArt || null })),
    duels: duelRows(varTree),
    branches: branchRows(varTree),
    checks,
    favors: favorRows(state),
    scrolls: scrollRows(state),
    factions: FACTIONS.map(({ name }) => {
      const rep = factionRepOf(varTree, name);
      return { name, rep, repLabel: factionRepLabel(rep) };
    }),
    outlaws: outlawRows(varTree),
    cutLines: cutOutlawLines(varTree),
    prestige: Number(world.威望) || 0,
    strike: previewOutlawStrike(state, "heizhimu"),
  };
}

// 涟漪预演（只算不写）：「端掉」一路暗流时，用 FACTION-1 的 applyFactionRipple 在当前存档上算，
// 只取它返回的 applied（已按 -100~100 夹过的实际变化量），新状态直接丢弃不落盘；
// 作乱率按 cutOutlawLine + outlawUnrestRate 在副本上算。
export function previewOutlawStrike(state, outlawId, delta = STRIKE_DELTA) {
  if (!OUTLAW_IDS.has(outlawId)) return { rep: {}, prestige: 0, unrest: {} };
  const varTree = state?.varTree || {};
  const { applied } = applyFactionRipple(varTree, outlawId, delta);
  const { 威望: prestige = 0, ...rep } = applied;
  const after = cutOutlawLine(varTree, outlawId);
  const unrest = {};
  for (const g of OUTLAW_GROUPS) {
    const before = outlawUnrestRate(varTree, g.id);
    const now = outlawUnrestRate(after, g.id);
    if (now !== before) unrest[g.id] = { before, now };
  }
  return { rep, prestige, unrest };
}
