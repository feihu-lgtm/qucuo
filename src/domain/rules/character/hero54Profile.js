// 54 位侠客「捏人预设 ↔ 冒险者池」字段挂载（v0.24.22）。
// HERO54_PORTRAIT_PRESETS 只登记立绘与一句 tag，角色本身的全部字段在 ADVENTURER_POOL_IP 里。
// 两张表此前只靠立绘文件名间接对应，捏人页读不到冒险者池的称号、门派、来历、随身装备与功法，
// 形貌步甚至只在八张旧立绘里查选中项，选了新人也显示第一张旧立绘的名字与 tag。
// 这里按 preset.artNpc === adventurer.name 一一对上，把字段整份读出来，UI 一律走这里，不再各自拼。
import { HERO54_PORTRAIT_PRESETS } from "./bodyPresets.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/dungeon/adventurersIP.js";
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
