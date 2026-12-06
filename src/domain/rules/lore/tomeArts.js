// LORE-1 L1-b：三卷绝学与研读效果——全部挂现有通道，不建新武学/装备子系统。
// 绝学＝现有招式槽条目（只用 resolveTurn/resolveDefenseBlock 真实消费的字段），
// 不打 learnedFromMaster——每次按研读资格（canStudyTome）重算，卷转走且无抄录即消失。
// 研读资格铁律：须真实持卷（背包实物）或真实抄录事实（varTree.世界.天烹录抄录 ai:false），
// AI 不可写（applyWrite 按 fields.js 的 ai:false 拒写），抄录只经 features/npc/tomeCopy 真实行动落账。
import { SCROLL_IDS } from "./heavenlyTome.js";

// 三套独立绝学（设计稿 §11.4）：字段全部走 resolveTurn 现有消费通道——
// ignoreDefense/forceFirst（resolveTurn 第 111-114 行+resolveDefenseBlock）、selfDebuffBonus、
// applyStatus{name,chance}（rollStatusApply 现有格式）。零空转字段。
export const TOME_ART_MOVES = Object.freeze({
  shu: Object.freeze({
    id: "tome_art_paoding", name: "庖丁游刃诀", type: "攻击",
    energyCost: 4, baseDamageMultiplier: 1.35, ignoreDefense: true, forceFirst: true,
    tomeArt: "shu",
    desc: "游刃于经脉腠理之间，专寻破绽——目之所及先发先至，视对方守势如无物。",
  }),
  zang: Object.freeze({
    id: "tome_art_xueding", name: "雪鼎燃阳功", type: "攻击",
    energyCost: 5, baseDamageMultiplier: 1.3, selfDebuffBonus: 0.3,
    tomeArt: "zang",
    desc: "至阳厚重、百寒不侵——寒毒阴损缠身不为所伤，反作薪柴助长拳势。",
  }),
  dian: Object.freeze({
    id: "tome_art_baicao", name: "百草拈花经", type: "状态",
    energyCost: 3, baseDamageMultiplier: 0, applyStatus: { name: "麻穴", chance: 0.7 },
    tomeArt: "dian",
    desc: "一指活人一指封脉——拈花封穴，亦可解毒救人。",
  }),
});

// 抄录事实账本路径：varTree.世界.天烹录抄录[scroll] = { from, day }（fields.js 登记 ai:false）
export function tomeCopyFactOf(state, scroll) {
  return state?.varTree?.世界?.天烹录抄录?.[scroll] || null;
}

// 研读资格：背包有该卷实物，或抄录账本有真实抄录事实。
export function canStudyTome(state, scroll) {
  if (!SCROLL_IDS.includes(scroll)) return false;
  const held = (state?.inv || []).some((it) => it?.scrollId === scroll);
  if (held) return true;
  return !!tomeCopyFactOf(state, scroll);
}

// 已研习绝学清单：按资格过滤——持卷或抄录才有，资格失则招式散（不持久化）。
export function tomeArtMovesOf(state) {
  return SCROLL_IDS.filter((s) => canStudyTome(state, s)).map((s) => ({ ...TOME_ART_MOVES[s] }));
}

// ── 研读效果（接现有评分/结算通道）────────────────────────────
// 蜀卷·百味归真：自由造菜配合 +15——经 cookScore synergyBonus 现有通道（与锅气包浆同沟）。
export function tomeCookSynergyBonus(state) {
  return canStudyTome(state, "shu") ? 15 : 0;
}
// 藏卷·雪鼎锁元：炖/烤/焖回血翻倍——cookMeal 结算 hpRestore 时乘区（现有通道乘算点）。
export const TOME_LOCK_TECHNIQUES = Object.freeze(["炖", "烤", "焖"]);
export function tomeMealHpMul(state, techniqueId) {
  return canStudyTome(state, "zang") && TOME_LOCK_TECHNIQUES.includes(techniqueId) ? 2 : 1;
}
// 滇卷·百草化鲜「邪道负面减半」不在本批——邪道代价结算点在战斗用食链，
// 须持卷事实跨进团战意图通道，留 L1-d 随截杀/实战批一并接线（PR 正文已如实写明）。
