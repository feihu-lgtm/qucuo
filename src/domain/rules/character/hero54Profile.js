// 54 位侠客「捏人预设 ↔ 冒险者池」字段挂载（v0.24.22）。
// HERO54_PORTRAIT_PRESETS 只登记立绘与一句 tag，角色本身的全部字段在 ADVENTURER_POOL_IP 里。
// 两张表此前只靠立绘文件名间接对应，捏人页读不到冒险者池的称号、门派、来历、随身装备与功法，
// 形貌步甚至只在八张旧立绘里查选中项，选了新人也显示第一张旧立绘的名字与 tag。
// 这里按 preset.artNpc === adventurer.name 一一对上，把字段整份读出来，UI 一律走这里，不再各自拼。
import { HERO54_PORTRAIT_PRESETS, getPortraitPreset } from "./bodyPresets.js";
import { HERO54_BODY_TEXT, INTIMACY_HABIT } from "./hero54Body.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";
import { CLASSIC_SKILL_BY_ID, WEAPON_KIND } from "../../data/kungfu/classicKungfu.js";

// 捏人页与冒险者池共用的字段清单；nsfw 照挂（null 也挂），由 UI 决定是否展示。
export const HERO54_PROFILE_FIELDS = Object.freeze([
  "title", "archetype", "archetypeLabel", "faction", "homeDistrict", "gender",
  "brief", "personality", "lifeHistory", "fullBio", "likes", "hobby", "tradeStyle",
  "nsfw", "carry", "kungfu", "follower",
]);

// tag 第二段（「男 · 剑客」的「剑客」）→ 兵刃大类。伞、扇、琴、算盘、环刃一类雅器归奇门。
const TAG_WEAPON_KIND = Object.freeze({
  剑客: WEAPON_KIND.SWORD, 剑器: WEAPON_KIND.SWORD, 重剑: WEAPON_KIND.SWORD,
  刀客: WEAPON_KIND.BLADE, 弯刀: WEAPON_KIND.BLADE, 短刃: WEAPON_KIND.BLADE,
  掌法: WEAPON_KIND.FIST, 拳法: WEAPON_KIND.FIST, 毒掌: WEAPON_KIND.FIST, 爪法: WEAPON_KIND.FIST,
  长戟: WEAPON_KIND.POLE, 长枪: WEAPON_KIND.POLE, 枪盾: WEAPON_KIND.POLE,
  巨斧: WEAPON_KIND.POLE, 链锤: WEAPON_KIND.POLE, 盾法: WEAPON_KIND.POLE,
  暗器: WEAPON_KIND.HIDDEN, 飞针: WEAPON_KIND.HIDDEN, 弓箭: WEAPON_KIND.HIDDEN, 火铳: WEAPON_KIND.HIDDEN,
  伞剑: WEAPON_KIND.EXOTIC, 铜环: WEAPON_KIND.EXOTIC, 算盘: WEAPON_KIND.EXOTIC, 折扇: WEAPON_KIND.EXOTIC,
  铃索: WEAPON_KIND.EXOTIC, 念珠: WEAPON_KIND.EXOTIC, 软鞭: WEAPON_KIND.EXOTIC, 长鞭: WEAPON_KIND.EXOTIC,
  乐武: WEAPON_KIND.EXOTIC, 拂尘: WEAPON_KIND.EXOTIC, 瞳术: WEAPON_KIND.EXOTIC,
});

// 主修候选：同一兵刃大类内按侠客序号轮转，免得 54 人同门类全挤一套。
const PRIMARY_BY_KIND = Object.freeze({
  [WEAPON_KIND.SWORD]: ["kf_qingchengjian", "kf_songfeng", "kf_classic_liangyi"],
  [WEAPON_KIND.BLADE]: ["kf_classic_sixiang", "kf_classic_wuhu", "kf_classic_kuangfeng"],
  [WEAPON_KIND.FIST]: ["kf_classic_tiesha", "kf_classic_bagua", "kf_classic_changquan"],
  [WEAPON_KIND.HIDDEN]: ["kf_classic_mantian"],
  [WEAPON_KIND.EXOTIC]: ["kf_classic_qimen"],
});
// 长兵里枪走六合大枪，戟斧锤盾走玄铁开山戟。
const POLE_SPEAR_TAGS = new Set(["长枪", "枪盾"]);
// 身形轻灵的路数辅修轻功，其余辅修内功。
const AGILE_TAGS = new Set(["短刃", "弯刀", "爪法"]);

export function presetWeaponTag(preset) {
  const parts = String(preset?.tag || "").split("·").map((part) => part.trim());
  return parts[1] || "";
}

export function weaponKindForPreset(preset) {
  return TAG_WEAPON_KIND[presetWeaponTag(preset)] || null;
}

function presetIndex(preset) {
  const match = /^h54_(\d+)$/.exec(preset?.id || "");
  return match ? Number(match[1]) - 1 : 0;
}

// 54 位侠客的开局功法：[主修, 辅修]，都是正统通用武学（品阶 ≤ 绿）。
export function starterKungfuIdsForPreset(preset) {
  const kind = weaponKindForPreset(preset);
  if (!kind) return [];
  const tag = presetWeaponTag(preset);
  let primary;
  if (kind === WEAPON_KIND.POLE) {
    primary = POLE_SPEAR_TAGS.has(tag) ? "kf_classic_liuhe" : "kf_classic_kaishan";
  } else {
    const options = PRIMARY_BY_KIND[kind];
    primary = options[presetIndex(preset) % options.length];
  }
  const agile = kind === WEAPON_KIND.HIDDEN || kind === WEAPON_KIND.EXOTIC || AGILE_TAGS.has(tag);
  return [primary, agile ? "kf_classic_taxue" : "kf_classic_taiji"];
}

// 同一组功法换成冒险者池 kungfu 的形状（school + moves[{name, desc}]），供 NPC 侧/生成侧兼容读取。
export function classicKungfuAsNpcKungfu(ids) {
  const skills = (ids || []).map((id) => CLASSIC_SKILL_BY_ID[id]).filter(Boolean);
  return {
    school: "正统武学",
    moves: skills.map((skill) => ({ name: skill.name, desc: skill.desc })),
  };
}

const EQUIP_CATEGORIES = new Set(["weapon", "armor", "accessory"]);
const CATEGORY_TEXT = { weapon: "兵刃", armor: "护身", accessory: "佩饰" };

// 随身 carry 里真正能上身的那几件（兵刃/护身/佩饰），酒肉药材这些行囊杂物不算开局装备。
export function starterEquipmentFromCarry(carry) {
  return (Array.isArray(carry) ? carry : [])
    .map((item) => (typeof item === "string" ? { name: item } : item))
    .filter((item) => item && item.name && EQUIP_CATEGORIES.has(item.category))
    .map((item) => ({
      name: item.name,
      category: item.category,
      categoryText: CATEGORY_TEXT[item.category],
      quality: item.quality || "白",
      desc: item.desc || "",
    }));
}

export function findHero54Preset(presetOrId) {
  const id = typeof presetOrId === "string" ? presetOrId : presetOrId?.id;
  return HERO54_PORTRAIT_PRESETS.find((preset) => preset.id === id) || null;
}

// 捏人预设的完整侠客档案；不是 54 侠客（旧八张立绘）返回 null。
export function getHero54Profile(presetOrId) {
  const preset = findHero54Preset(presetOrId);
  if (!preset) return null;
  const adv = ADVENTURER_IP_BY_NAME[preset.artNpc] || null;
  const fields = Object.fromEntries(HERO54_PROFILE_FIELDS.map((key) => [key, adv ? adv[key] ?? null : null]));
  const starterKungfuIds = starterKungfuIdsForPreset(preset);
  return {
    ...fields,
    presetId: preset.id,
    advId: adv?.id || null,
    name: adv?.name || preset.name,
    gender: fields.gender || preset.defaultGender,
    weaponTag: presetWeaponTag(preset),
    weaponKind: weaponKindForPreset(preset),
    equipment: starterEquipmentFromCarry(adv?.carry),
    starterKungfuIds,
    starterKungfu: classicKungfuAsNpcKungfu(starterKungfuIds),
  };
}

// ── v0.24.22 选人对齐：54 侠客体貌 12 项 ─────────────────────────────────────
// 此前 HERO54_PORTRAIT_PRESETS 不挂 profile，applyBodyPreset 见 !preset.profile 原样返回，
// 先默认男侠再点雪满弓，体貌仍是男侠那份、性别也不跟着换。这里按冒险者池真实档案生成整份 12 项。
const firstClause = (text) => String(text || "").split(/[，。；;,.]/)[0].trim();
const nameOf = (item) => (typeof item === "string" ? item : item?.name);
// 女侠专属 nsfw 偶有提到对方的身体部位，挂进女侠体貌时换成中性部位，确保女侠 12 项不出男性字眼。
const sanitizeFemale = (text) => String(text || "").replace(/喉结/g, "颈侧");

export function buildHero54BodyProfile(presetOrId) {
  const preset = findHero54Preset(presetOrId);
  if (!preset) return null;
  const adv = ADVENTURER_IP_BY_NAME[preset.artNpc] || {};
  const female = (adv.gender || preset.defaultGender) === "女";
  const kind = weaponKindForPreset(preset) || WEAPON_KIND.SWORD;
  const idx = presetIndex(preset);
  const T = female ? HERO54_BODY_TEXT.F : HERO54_BODY_TEXT.M;
  const carry = Array.isArray(adv.carry) ? adv.carry : [];
  const weapon = nameOf(carry.find((i) => i?.category === "weapon")) || presetWeaponTag(preset);
  const armor = nameOf(carry.find((i) => i?.category === "armor"));
  const home = adv.homeDistrict || "江湖";
  const brief = firstClause(adv.brief) || preset.name;
  const like = firstClause(adv.likes).replace(/^(偏爱|喜爱|爱吃|爱喝|爱|好|喜欢)/, "");
  const tagOverride = HERO54_BODY_TEXT.TAG_OVERRIDE[presetWeaponTag(preset)] || {};
  const profile = {
    height: T.height[kind],
    build: T.build[kind],
    face: `${brief}，${adv.faction ? `${adv.faction}出身，` : ""}眉眼间一身${adv.archetypeLabel || presetWeaponTag(preset) || "江湖人"}的架势`,
    skin: female
      ? `常年在${home}一带行走，肤色白里透着风吹出来的红润`
      : `常年在${home}一带风吹日晒，肤色偏深，颧骨上有晒痕`,
    hair: (female ? tagOverride.hairF : tagOverride.hairM) || T.hair[kind],
    voice: `说话带着${firstClause(adv.personality) || "江湖人"}的口吻，${female ? "声音清亮，尾音轻快" : "嗓音低沉，语速不疾不徐"}`,
    clothing: `${armor ? `惯穿${armor}` : "一身江湖行装"}，${weapon}从不离身`,
    scars: tagOverride.scars || HERO54_BODY_TEXT.SCARS[kind],
    scent: `凑近了闻得到${home}的风尘气${like ? `，混着一点${like}的味道` : ""}`,
    intimate: female ? sanitizeFemale(adv.nsfw) || `${T.build[kind]}` : T.intimate[kind],
    sensitive: T.sensitive[idx % T.sensitive.length],
    habit: INTIMACY_HABIT[adv.intimacy?.style] || (female ? "亲近时先红了耳根，再慢慢放开" : "亲近时话少，动作却笃定"),
  };
  if (female) for (const key of Object.keys(profile)) profile[key] = sanitizeFemale(profile[key]);
  return profile;
}

// 选人页统一取预设：54 侠客挂上整份体貌，其余（旧存档里的八张旧立绘）回落 getPortraitPreset。
export function resolvePortraitBodyPreset(presetOrId) {
  const preset = findHero54Preset(presetOrId);
  if (preset) return { ...preset, profile: buildHero54BodyProfile(preset) };
  return getPortraitPreset(typeof presetOrId === "string" ? presetOrId : presetOrId?.id);
}

// 新角色按性别给的默认可选立绘：女 → 雨水·青箬笠，男与其他 → 立春·折柳剑。
export function defaultSelectablePortraitIdForGender(gender) {
  return gender === "女" ? "h54_02" : "h54_01";
}
