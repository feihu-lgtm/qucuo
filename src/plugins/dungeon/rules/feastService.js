// FEAST-3 PR-B 盛事掌勺 · 帮厨分派 / 断料 / 投毒三意外（设计稿 §5.1 手艺人风险列
// 「砸招牌、断料误席」+ §6.1 压轴暗流投毒）。全部确定性纯函数，零 AI：
//   · 帮厨：好感≥40 在队同伴并行帮厨（复用 #857 busySnack 通道口径，苏唐走自家轮转）；
//   · 断料：按盛事 id 定哈希采 sequenced 巡次，补料真实扣食材袋/银两，扣不起就办不下去；
//   · 投毒：只溯源仇怨账（宿敌谱 active）/暗流账（unrest 在册团体），取不到不出；
//     识破复用 cookAlchemy judgePoisonAttempt 同一检定链。
import { pouchZoneOf } from "../../../domain/rules/economy/pouch.js";
import { nemesisAssassins, undercurrentHeists } from "./feastClimax.js";
import { judgePoisonAttempt } from "../../../domain/rules/economy/cookAlchemy.js";
import { seededRand } from "../../../utils/seededRandom.js";
import { busySnackEligible } from "../../../domain/rules/companion/suTangKitchen.js";

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// ── 帮厨分派 ──────────────────────────────────────────────────────────
// 在队同伴（解锁在队）且好感≥40 才肯上灶帮厨；按名排序定先后，至多两人。
export const HELPER_FAVOR_MIN = 40;
export const HELPER_CAP = 2;
export const HELPER_BONUS = 3;       // 普通帮厨席评加成
export const SU_TANG_HELPER_BONUS = 5; // 苏唐走 busySnack 通道（当日未出才加）

export function banquetHelpers(state) {
  const cs = state?.companionState || {};
  const favor = (name) => state?.varTree?.角色?.[name]?.好感度 ?? 0;
  const names = [];
  for (const entry of Object.values(cs)) {
    const name = entry?.data?.name || entry?.name;
    // 在队口径与 busySnack 通道一致：解锁有档案且未派守别处
    if (!name || !entry?.unlocked || !entry?.data || entry?.stationed) continue;
    if (favor(name) < HELPER_FAVOR_MIN) continue;
    names.push(name);
  }
  return names.sort().slice(0, HELPER_CAP);
}

// 帮厨席评加成：苏唐在列且今日 busySnack 未出走 +5（占用当日额度由 settle 落账），其余 +3。
export function helperBonusOf(helperNames, state, day) {
  let bonus = 0;
  for (const name of helperNames || []) {
    if (name === "苏唐" && busySnackEligible(state?.companionState, day)) bonus += SU_TANG_HELPER_BONUS;
    else bonus += HELPER_BONUS;
  }
  return bonus;
}

// ── 断料意外 ──────────────────────────────────────────────────────────
// 确定性：一场盛事恰好一巡断料（hash 定巡次，1 起算）。补料真实扣：
// 优先食材袋/背包两件生料，不够则应急采买银 10 两入席面成本。
export const shortageRoundOf = (feastId) => (hashOf(`${feastId}|short`) % 3) + 1;
export const SHORTAGE_MATERIAL_COUNT = 2;
export const SHORTAGE_SILVER = 10;

// 玩家可用的补料：背包里食材袋口径的生料（pouchZoneOf 非空）前两件
export function shortageMaterialsIn(inv) {
  return (inv || [])
    .filter((it) => pouchZoneOf(it) != null)
    .slice(0, SHORTAGE_MATERIAL_COUNT)
    .map((it) => (typeof it === "object" ? it?.name : it));
}

// 覆盖判定：两件生料、或一件生料+银子、或纯银子应急采买——缺什么拿什么，拿不到就是断料误席
export function shortageCover(state) {
  const mats = shortageMaterialsIn(state?.inv);
  const silver = state?.char?.money ?? 0;
  if (mats.length >= SHORTAGE_MATERIAL_COUNT) return { materials: mats, silver: 0 };
  if (mats.length === 1 && silver >= SHORTAGE_SILVER) return { materials: mats, silver: SHORTAGE_SILVER };
  if (mats.length === 0 && silver >= SHORTAGE_SILVER) return { materials: [], silver: SHORTAGE_SILVER };
  return null;
}

// ── 投毒意外 ──────────────────────────────────────────────────────────
// 溯源（零固定池）：宿敌谱 active 仇怨优先，其次本据点暗流 unrest 在册团体——取不到不出。
export function poisonSourceOf(varTree, district) {
  const nem = nemesisAssassins(varTree);
  if (nem.length) {
    const n = [...nem].sort((a, b) => (a.npc < b.npc ? -1 : 1))[0];
    return { type: "宿敌", name: n.npc, faction: n.faction, tier: n.tier ?? 1 };
  }
  const heists = undercurrentHeists(varTree, district);
  if (heists.length) {
    const g = [...heists].sort((a, b) => (a.group < b.group ? -1 : 1))[0];
    return { type: "暗流", name: g.label || g.group, group: g.group, tier: 1 };
  }
  return null;
}

// 投毒巡次同样 hash 定死（与断料独立）。仅当存在真实来源才有这一巡。
export const poisonRoundOf = (feastId) => (hashOf(`${feastId}|poison`) % 3) + 1;

// 识破检定（复用 darkGiftHook 同一 judgePoisonAttempt 链）：玩家悟性 vs 投毒者身手，
// rng 由盛事 id+巡次定哈希播种——固定种子可复现，无骰子外泄。
export function poisonDetect(state, feastId, round, source) {
  // 角色方向与 darkGiftHook 同链一致：actor=下毒者（智谋压检测），target=察觉方（玩家根骨+身法）。
  const sp = state?.char?.special || {};
  const rand = seededRand(hashOf(String(feastId)), `poison|${round}`);
  return judgePoisonAttempt({
    actorWits: (source?.tier ?? 1) * 5,
    targetRoot: Number(sp.根骨 ?? sp.体魄 ?? 0) || 0,
    targetDodge: Number(sp.身法 ?? 0) || 0,
    targetCapable: true,
    rng: rand,
  });
}
