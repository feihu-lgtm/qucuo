// BATTLE-2 气血占比换算：占位态留精确数字给玩家看账，喂给说书人的只是档位。
// 打击力度看 dmg / 对方气血上限，剩余体态看 hpAfter / 气血上限，回气看 heal / 自身上限。
// 归零按战斗性质写：切磋「力竭认输」，敌对「重伤倒地」，生死战敌方「气绝身亡」，玩家恒「重伤倒地」。

const ratio = (part, max) => {
  const m = Number(max) || 0;
  if (m <= 0) return 0;
  return Math.max(0, Number(part) || 0) / m;
};

export const SEVERITY_TIERS = Object.freeze([
  { max: 0.05, tag: "擦皮轻伤", anchor: "仅拂破衣衫或留道浅白印，对方浑不在意" },
  { max: 0.15, tag: "轻创", anchor: "皮肉吃痛、身形微晃，远未伤及元气" },
  { max: 0.30, tag: "实打实受创", anchor: "闷哼一声、气血翻涌、衣袂震裂" },
  { max: 0.50, tag: "沉重一击", anchor: "踉跄后退、口角溢血、筋骨剧震" },
  { max: 0.80, tag: "骇人重创", anchor: "鲜血喷出、倒飞数步、几乎站立不稳" },
  { max: Infinity, tag: "致命绝杀", anchor: "沛然巨力透体而过，防线彻底崩碎" },
]);

export const VITALITY_TIERS = Object.freeze([
  { min: 0.85, tag: "游刃有余", anchor: "气息匀长、神色从容，几乎毫发无损" },
  { min: 0.60, tag: "气血微乱", anchor: "呼吸略促、衣衫带尘，尚有大半余力" },
  { min: 0.35, tag: "伤势渐显", anchor: "面色发白、额角见汗，出招已带吃力" },
  { min: 0.15, tag: "摇摇欲坠", anchor: "步履虚浮、血染襟袖，全凭硬气撑着" },
  { min: 0, tag: "强弩之末", anchor: "气息奄奄、眼神涣散，随时倒下" },
]);

export const HEAL_TIERS = Object.freeze([
  { max: 0.10, tag: "略微顺气" },
  { max: 0.25, tag: "气血回转" },
  { max: Infinity, tag: "精气复振" },
]);

export const FIGHT_KINDS = Object.freeze(["spar", "hostile", "lethal"]);
export const normalizeFightKind = (kind) => (FIGHT_KINDS.includes(kind) ? kind : "spar");

// 打击力度：伤害把对方打到归零也算致命绝杀。
export function severityTier(dmg, targetMaxHp, { hpAfter = null } = {}) {
  if (!(Number(dmg) > 0)) return null;
  if (hpAfter != null && Number(hpAfter) <= 0) return SEVERITY_TIERS[SEVERITY_TIERS.length - 1];
  const r = ratio(dmg, targetMaxHp);
  return SEVERITY_TIERS.find((t) => r < t.max) || SEVERITY_TIERS[SEVERITY_TIERS.length - 1];
}

// 归零的写法：玩家恒「重伤倒地」；其余按战斗性质。
export function fallenTag({ isPlayer = false, fightKind = "spar" } = {}) {
  if (isPlayer) return "重伤倒地";
  const kind = normalizeFightKind(fightKind);
  if (kind === "lethal") return "气绝身亡";
  if (kind === "hostile") return "重伤倒地";
  return "力竭认输";
}

// 剩余体态：大于零而不足 1% 的仍算强弩之末，只有真归零才倒下。
export function vitalityTier(hpAfter, maxHp, { isPlayer = false, fightKind = "spar" } = {}) {
  const hp = Math.max(0, Number(hpAfter) || 0);
  if (hp <= 0) return { tag: fallenTag({ isPlayer, fightKind }), anchor: "", fallen: true };
  const r = ratio(hp, maxHp);
  return VITALITY_TIERS.find((t) => r >= t.min) || VITALITY_TIERS[VITALITY_TIERS.length - 1];
}

export function healTier(heal, selfMaxHp) {
  if (!(Number(heal) > 0)) return null;
  const r = ratio(heal, selfMaxHp);
  return HEAL_TIERS.find((t) => r < t.max) || HEAL_TIERS[HEAL_TIERS.length - 1];
}

// 去数字检查：伤害/气血点数一律不得出现在回填正文（招式名、银两另由调用方放行）。
const CN_NUM = "[零一二三四五六七八九十百千万两]";
const HP_NUMBER_RE = new RegExp(`(\\d+|${CN_NUM}+)\\s*(点|分气血|成气血)|余\\s*(\\d+|${CN_NUM}+)|打掉\\s*(\\d+|${CN_NUM}+)`);
export function hasHpNumber(text) {
  return HP_NUMBER_RE.test(String(text || ""));
}
