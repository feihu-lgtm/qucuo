// LORE-1 L1-b：三卷绝学与研读效果——全部挂现有通道，不建新武学/装备子系统。
// 绝学＝现有招式槽条目（type/energyCost/baseDamageMultiplier + resolveTurn 白名单特效字段，
// learnedFromMaster 持久化通道与拜师学艺一致）；研读效果接 cookScore synergyBonus 等现有评分通道。
// 研读资格铁律：须真实持卷（背包实物）或真实抄录事实（varTree.世界.天烹录抄录 ai:false），AI 不可写。
import { SCROLL_IDS } from "./heavenlyTome.js";

// 三套独立绝学（设计稿 §11.4）：招式数值走 resolveTurn 现有通道。
export const TOME_ART_MOVES = Object.freeze({
  shu: Object.freeze({
    id: "tome_art_paoding", name: "庖丁游刃诀", type: "攻击", weaponKinds: ["剑法", "刀法"],
    energyCost: 4, baseDamageMultiplier: 1.35, ignoreDefense: true, critBonus: 0.25,
    learnedFromMaster: true, tomeArt: "shu",
    desc: "游刃于经脉腠理之间，专寻破绽——高暴击破防。",
  }),
  zang: Object.freeze({
    id: "tome_art_xueding", name: "雪鼎燃阳功", type: "攻击", weaponKinds: ["掌法"],
    energyCost: 5, baseDamageMultiplier: 1.3, counterBurn: true, immuneControl: true,
    learnedFromMaster: true, tomeArt: "zang",
    desc: "至阳厚重、百寒不侵，受击灼伤反震。",
  }),
  dian: Object.freeze({
    id: "tome_art_baicao", name: "百草拈花经", type: "状态", weaponKinds: ["指爪"],
    energyCost: 3, baseDamageMultiplier: 0, applyStatus: "麻穴", statusChance: 0.7,
    learnedFromMaster: true, tomeArt: "dian",
    desc: "一指活人一指封脉——拈花封穴，亦可解毒救人。",
  }),
});

// 抄录事实账本键（ai:false 在 fields.js 登记）
export const tomeCopyKey = (scroll) => `天烹录抄录_${scroll}`;

// 研读资格：背包有该卷实物，或 varTree flags/抄录账本有真实抄录事实。
export function canStudyTome(state, scroll) {
  if (!SCROLL_IDS.includes(scroll)) return false;
  const held = (state?.inv || []).some((it) => it?.scrollId === scroll);
  if (held) return true;
  const flags = state?.flags || [];
  return flags.includes(tomeCopyKey(scroll));
}

// 已研习绝学清单：按资格过滤（抄录/持卷才生效——卖卷后只靠抄录留住）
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
// 滇卷·百草化鲜：邪道负面（词条状态命中率）减半——cookAlchemy TROPE 判定概率乘区。
export function tomeEvilTropeMul(state) {
  return canStudyTome(state, "dian") ? 0.5 : 1;
}

// 研读落账：抄录事实写入（唯一真实来源——持卷人处抄录事件调用，AI 不可写）。
// 返回 flags 追加写（经 applyResult 落账）；已抄/非法卷返回 null。
export function recordTomeCopy(flags, scroll) {
  if (!SCROLL_IDS.includes(scroll)) return null;
  const key = tomeCopyKey(scroll);
  if ((flags || []).includes(key)) return null;
  return [...(flags || []), key];
}
