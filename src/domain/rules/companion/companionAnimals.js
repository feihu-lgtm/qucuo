// 具名伙伴实例与解锁逻辑（雪豹→白栖雪 / 珍珠→夏明珠 / 墨团 / 明日香）
import { generateNpcAttributes, getTierPower, hpFromNeigong, deriveSignatureMoveset } from "../npc/npcGeneration.js";
import { createEmptyStatusSlots } from "../combat/statusEffects.js";
import { COMPANION_SLOTS } from "./companionSlots.js";
import { COMPANION_PROFILES, HUMAN_PROFILE_REV } from "../../data/npc/companionProfiles.js";

const SNOW_LEOPARD_LEVEL_CAP = 2; // 蓝档

export const SNOW_LEOPARD_PROFILE = {
  moveWeights: { 攻击: 0.55, 防御: 0.2, 状态: 0.25 },
  riskAppetite: 0.75,
  avoidRepeat: 0.15,
};

function attachHumanProfile(npcShape, profile) {
  return {
    ...npcShape,
    humanName: profile.humanName,
    beastName: profile.beastName,
    nativeName: profile.nativeName,
    aliases: [...profile.aliases],
    title: profile.title,
    gender: profile.gender,
    age: profile.age,
    faction: profile.faction,
    brief: profile.brief,
    beastBrief: profile.beastBrief,
    personality: profile.personality,
    lifeHistory: profile.lifeHistory,
    fullBio: profile.fullBio,
    likes: profile.likes,
    hobby: profile.hobby,
    tradeStyle: profile.tradeStyle,
    kungfu: profile.kungfu,
    nsfw: profile.nsfwProfile.summary,
    nsfwProfile: profile.nsfwProfile,
    bodyProfile: profile.bodyProfile,
    carry: profile.carry.map((item) => ({ ...item })),
    stealables: {
      equipment: profile.stealables.equipment.map((item) => ({ ...item })),
      sundries: profile.stealables.sundries.map((item) => ({ ...item })),
    },
    humanProfileRev: HUMAN_PROFILE_REV,
  };
}

function deactivateOtherSlots(companionState, activeKey) {
  const next = { ...companionState };
  const keys = new Set([...COMPANION_SLOTS.map((s) => s.key), ...Object.keys(next)]);
  for (const k of keys) {
    if (k !== activeKey && next[k] && typeof next[k] === "object") {
      next[k] = { ...next[k], active: false };
    }
  }
  return next;
}

export function createSnowLeopard() {
  const levelCap = SNOW_LEOPARD_LEVEL_CAP;
  const special = generateNpcAttributes({ levelCap });
  special.身法 = Math.min(10, special.身法 + 2);
  special.体魄 = Math.min(10, special.体魄 + 1);
  special.悟性 = Math.max(1, special.悟性 - 2);

  const { baseAtk, neigong, waigong } = getTierPower(levelCap);
  const maxHp = hpFromNeigong(neigong, special.体魄);
  const profile = COMPANION_PROFILES.snowLeopard;

  const npcShape = { name: "雪豹", id: "companion_snow_leopard", levelCap, special, waigong, neigong, baseAtk };
  const moveset = deriveSignatureMoveset(npcShape, { levelCap });

  return attachHumanProfile({
    ...npcShape,
    beast: true,
    profile: SNOW_LEOPARD_PROFILE,
    moveset,
    equipAtk: 0,
    equipDef: 0,
    combatStats: {
      hp: [maxHp, maxHp],
      energy: [10, 10],
      statusSlots: createEmptyStatusSlots(),
    },
  }, profile);
}

export function unlockSnowLeopard(companionState, { now = null } = {}) {
  const cur = companionState?.snowLeopard;
  if (cur?.unlocked && cur?.data) return companionState;
  const profile = COMPANION_PROFILES.snowLeopard;
  return {
    ...deactivateOtherSlots(companionState, "snowLeopard"),
    snowLeopard: {
      unlocked: true,
      active: true,
      data: createSnowLeopard(),
      form: "human",
      transformed: true,
      humanName: profile.humanName,
      beastName: profile.beastName,
      transformedAt: now,
      voice: "human",
      cannotSpeak: false,
      affectionable: true,
    },
  };
}

export function isSnowLeopardAvailable(companionState) {
  return !!(companionState?.snowLeopard?.unlocked && companionState?.snowLeopard?.active && companionState?.snowLeopard?.data);
}

const PEARL_LEVEL_CAP = 2; // 蓝档

export const PEARL_PROFILE = {
  moveWeights: { 攻击: 0.4, 防御: 0.35, 状态: 0.25 },
  riskAppetite: 0.5,
  avoidRepeat: 0.25,
};

export function createPearl() {
  const levelCap = PEARL_LEVEL_CAP;
  const special = generateNpcAttributes({ levelCap });
  special.体魄 = Math.min(10, special.体魄 + 2);
  special.身法 = Math.min(10, special.身法 + 1);
  special.悟性 = Math.max(1, special.悟性 - 2);

  const { baseAtk, neigong, waigong } = getTierPower(levelCap);
  const maxHp = hpFromNeigong(neigong, special.体魄);
  const profile = COMPANION_PROFILES.pearl;

  const npcShape = { name: "珍珠", id: "companion_pearl", levelCap, special, waigong, neigong, baseAtk };
  const moveset = deriveSignatureMoveset(npcShape, { levelCap });

  return attachHumanProfile({
    ...npcShape,
    beast: true,
    profile: PEARL_PROFILE,
    moveset,
    equipAtk: 0,
    equipDef: 0,
    combatStats: {
      hp: [maxHp, maxHp],
      energy: [10, 10],
      statusSlots: createEmptyStatusSlots(),
    },
  }, profile);
}

export function unlockPearl(companionState, { now = null } = {}) {
  const cur = companionState?.pearl;
  if (cur?.unlocked && cur?.data) return companionState;
  const profile = COMPANION_PROFILES.pearl;
  return {
    ...deactivateOtherSlots(companionState, "pearl"),
    pearl: {
      unlocked: true,
      active: true,
      data: createPearl(),
      form: "human",
      transformed: true,
      humanName: profile.humanName,
      beastName: profile.beastName,
      transformedAt: now,
      voice: "human",
      cannotSpeak: false,
      affectionable: true,
    },
  };
}

const PANDA_LEVEL_CAP = 3; // 紫档

export const PANDA_PROFILE = {
  moveWeights: { 攻击: 0.45, 防御: 0.35, 状态: 0.2 },
  riskAppetite: 0.3,
  avoidRepeat: 0.4,
};

// 墨团是纯兽：不化形、不说人话，只出声；可养好感。
export function createPanda() {
  const levelCap = PANDA_LEVEL_CAP;
  const special = generateNpcAttributes({ levelCap });
  special.体魄 = Math.min(10, special.体魄 + 2);
  special.身法 = Math.max(1, special.身法 - 1);

  const { baseAtk, neigong, waigong } = getTierPower(levelCap);
  const maxHp = hpFromNeigong(neigong, special.体魄);

  const npcShape = { name: "墨团", id: "companion_panda", levelCap, special, waigong, neigong, baseAtk };
  const moveset = deriveSignatureMoveset(npcShape, { levelCap });

  return {
    ...npcShape,
    beast: true,
    // 命定同伴：入队后的同伴条目带上它，hasNoAffectionTrack 才不把墨团当普通野兽（送礼照样涨好感）。
    companionCandidate: true,
    affectionable: true,
    profile: PANDA_PROFILE,
    moveset,
    brief: "雅江熊猫谷的熊猫，一身黑白，力大无穷而不自知",
    equipAtk: 0,
    equipDef: 0,
    combatStats: {
      hp: [maxHp, maxHp],
      energy: [10, 10],
      statusSlots: createEmptyStatusSlots(),
    },
  };
}

export function unlockPanda(companionState) {
  const cur = companionState?.panda;
  if (cur?.unlocked && cur?.data) return companionState;
  return {
    ...deactivateOtherSlots(companionState, "panda"),
    panda: {
      unlocked: true,
      active: true,
      data: createPanda(),
      form: "beast",
      voice: "beast",
      cannotSpeak: true,
      affectionable: true,
    },
  };
}

const ASUKA_LEVEL_CAP = 5; // 红档

export function createAsuka() {
  const levelCap = ASUKA_LEVEL_CAP;
  const special = generateNpcAttributes({ levelCap });
  special.身法 = Math.min(10, special.身法 + 2);
  special.气运 = Math.min(10, special.气运 + 1);
  special.体魄 = Math.max(1, special.体魄 - 1);

  const { baseAtk, neigong, waigong } = getTierPower(levelCap);
  const maxHp = hpFromNeigong(neigong, special.体魄);

  const npcShape = { name: "明日香", id: "companion_asuka", levelCap, special, waigong, neigong, baseAtk };
  const moveset = deriveSignatureMoveset(npcShape, { levelCap });

  return {
    ...npcShape,
    beast: false,
    moveset,
    brief: "红衣长枪的女侠，自称本女侠",
    carry: [
      { name: "朗基努斯", category: "weapon", quality: "红" },
      { name: "红缎发带", category: "accessory", quality: "蓝" },
      { name: "藏银经轮", category: "accessory", quality: "紫" },
      { name: "布偶猴子", category: "misc", quality: "白" },
      { name: "没有标签的药瓶", category: "misc", quality: "蓝" },
      { name: "半块酥油曲奇", category: "misc", quality: "绿" },
    ],
    equipAtk: 0,
    equipDef: 0,
    combatStats: {
      hp: [maxHp, maxHp],
      energy: [10, 10],
      statusSlots: createEmptyStatusSlots(),
    },
  };
}

export function unlockAsuka(companionState) {
  const cur = companionState?.asuka;
  if (cur?.unlocked && cur?.data) return companionState;
  return {
    ...deactivateOtherSlots(companionState, "asuka"),
    asuka: { unlocked: true, active: true, data: createAsuka() },
    snowLeopard: { ...(companionState?.snowLeopard || { unlocked: false, active: false, data: null }), active: false },
  };
}

export function isAsukaAvailable(companionState) {
  return !!(companionState?.asuka?.unlocked && companionState?.asuka?.active && companionState?.asuka?.data);
}

// ── 小师妹苏唐（人类同伴，非化形）──────────────────────────────────────
// 设计稿第十章：初始蓝档（levelCap 2），厨武合一最高成长至橙档——成长线在三幕
// 支线里推进，本批只落初始档位。招式走 kungfu.moves 显式 slot（先传入 npcShape
// 再 deriveSignatureMoveset，ownCard 路径逐招落位），不重随、不吃通用保底。
const SU_TANG_LEVEL_CAP = 2;

export const SU_TANG_PROFILE = {
  moveWeights: { 攻击: 0.4, 防御: 0.3, 状态: 0.3 },
  riskAppetite: 0.4,
  avoidRepeat: 0.45,
};

export function createSuTang() {
  const levelCap = SU_TANG_LEVEL_CAP;
  const special = generateNpcAttributes({ levelCap });
  special.身法 = Math.min(10, special.身法 + 2);
  special.悟性 = Math.min(10, special.悟性 + 1);
  special.体魄 = Math.max(1, special.体魄 - 1);

  const { baseAtk, neigong, waigong } = getTierPower(levelCap);
  const maxHp = hpFromNeigong(neigong, special.体魄);
  const profile = COMPANION_PROFILES.suTang;

  const npcShape = {
    name: "苏唐", id: "comp_su_tang", levelCap, special, waigong, neigong, baseAtk,
    kungfu: profile.kungfu,
  };
  const moveset = deriveSignatureMoveset(npcShape, { levelCap });

  return {
    ...npcShape,
    beast: false,
    humanName: profile.humanName,
    aliases: [...profile.aliases],
    title: profile.title,
    gender: profile.gender,
    faction: profile.faction,
    archetype: profile.archetype,
    archetypeLabel: profile.archetypeLabel,
    intimacy: { ...profile.intimacy },
    homeDistrict: profile.homeDistrict,
    brief: profile.brief,
    personality: profile.personality,
    lifeHistory: profile.lifeHistory,
    fullBio: profile.fullBio,
    likes: profile.likes,
    hobby: profile.hobby,
    tradeStyle: profile.tradeStyle,
    profile: SU_TANG_PROFILE,
    moveset,
    nsfw: profile.nsfwProfile.summary,
    nsfwProfile: profile.nsfwProfile,
    bodyProfile: profile.bodyProfile,
    carry: profile.carry.map((item) => ({ ...item })),
    stealables: {
      equipment: profile.stealables.equipment.map((item) => ({ ...item })),
      sundries: profile.stealables.sundries.map((item) => ({ ...item })),
    },
    humanProfileRev: HUMAN_PROFILE_REV,
    equipAtk: 0,
    equipDef: 0,
    combatStats: {
      hp: [maxHp, maxHp],
      energy: [10, 10],
      statusSlots: createEmptyStatusSlots(),
    },
  };
}

export function unlockSuTang(companionState, { now = null } = {}) {
  const cur = companionState?.suTang;
  if (cur?.unlocked && cur?.data) return companionState;
  return {
    ...deactivateOtherSlots(companionState, "suTang"),
    suTang: {
      unlocked: true,
      active: true,
      data: createSuTang(),
      affectionable: true,
      brewing: 0,
      mood: "开心",
      unlockedAt: now,
    },
  };
}

// 随行语义（Review 0003 修）：active 是出战位不是随行籍——switchCompanion 只换谁上场，
// 不换谁跟着走（roundNotes 的随行名单看 unlocked+非留守）。只要她在队且未留守，
// 副厨小灶就照转；换别人出战不该断她的点心。
export function isSuTangAvailable(companionState) {
  const entry = companionState?.suTang;
  return !!(entry?.unlocked && entry?.data && !entry?.stationed);
}
