// 正统通用武学（v0.24.22）：开局「选武学」的经典武侠功法池，品阶一律 ≤ 绿。
// 仓库原有的青城剑法（kf_qingchengjian，白）与松风剑法（kf_songfeng，绿）直接复用武馆目录的同一条，
// id 不另起，免得开局学了一门、武馆又能再买一门同名的；其余十三门在此补齐，price 记 0（开局所授）。
// 每门武学带 category（门类，供选武学页分组与筛选）、moves（招式名，展示用）、
// fitWeapons（契合的兵刃大类，供 54 侠客初始功法映射与装备契合提示）。特效键只用 SKILL_EFFECT_KEYS 白名单内的键。
import { SKILL_TYPE } from "./skillType.js";
import { qingcheng } from "./catalog/qingcheng.js";

export const KUNGFU_CATEGORY = Object.freeze({
  SWORD: "剑法",
  BLADE: "刀法",
  FIST: "拳掌",
  POLE: "长兵重器",
  HIDDEN: "暗器火器",
  EXOTIC: "奇门雅器",
  QINGGONG: "身法轻功",
  NEIGONG: "基础内功",
});

// 兵刃大类：与 hero54Profile 的 weaponKind 同一套取值。
export const WEAPON_KIND = Object.freeze({
  SWORD: "剑", BLADE: "刀", FIST: "拳掌", POLE: "长兵", HIDDEN: "暗器", EXOTIC: "奇门",
});

const fromCatalog = (id, extra) => {
  const entry = qingcheng.find((item) => item.id === id);
  if (!entry) throw new Error(`classicKungfu: 武馆目录缺 ${id}`);
  // unlock/price 是武馆语义，开局所授不带；特效与描述原样沿用。
  const { unlock: _unlock, price: _price, ...rest } = entry;
  return Object.freeze({ ...rest, price: 0, ...extra });
};

export const CLASSIC_STARTER_SKILLS = Object.freeze([
  fromCatalog("kf_qingchengjian", { category: KUNGFU_CATEGORY.SWORD, fitWeapons: [WEAPON_KIND.SWORD], moves: ["松风入怀", "鹤唳穿云", "青城十二式"] }),
  fromCatalog("kf_songfeng", { category: KUNGFU_CATEGORY.SWORD, fitWeapons: [WEAPON_KIND.SWORD], moves: ["松涛听涛", "风过千林", "回剑归鞘"] }),
  Object.freeze({
    id: "kf_classic_liangyi", name: "两仪剑法", type: SKILL_TYPE.MOVE, quality: "白", price: 0,
    category: KUNGFU_CATEGORY.SWORD, fitWeapons: [WEAPON_KIND.SWORD], moves: ["阴阳相生", "太极圆转", "两仪归一"],
    moveType: "防御", onCounterSuccessDamageRatio: 0.3,
    desc: "剑分阴阳两路，一守一攻，守的那一路先把来势化开，攻的那一路再顺势还过去。入门剑法里最讲究耐心的一套。",
  }),
  Object.freeze({
    id: "kf_classic_sixiang", name: "四象刀法", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.BLADE, fitWeapons: [WEAPON_KIND.BLADE], moves: ["青龙出海", "白虎跳涧", "朱雀展翅", "玄武镇山"],
    moveType: "攻击", ignoreDefenseRatio: 0.2,
    desc: "刀分四象，每象一路劈砍，四路连环递出，专从护具的缝隙里切进去。镖局趟子手人人会两手。",
  }),
  Object.freeze({
    id: "kf_classic_wuhu", name: "五虎断门刀", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.BLADE, fitWeapons: [WEAPON_KIND.BLADE], moves: ["猛虎下山", "饿虎扑食", "断门三斩"],
    moveType: "攻击", applyStatus: "裂伤", statusChance: 0.3,
    desc: "刀势刚猛，一刀下去不留余地，挨实了的伤口往往一时合不拢。北地武师开馆授徒多从这套刀起手。",
  }),
  Object.freeze({
    id: "kf_classic_kuangfeng", name: "狂风快刀", type: SKILL_TYPE.MOVE, quality: "白", price: 0,
    category: KUNGFU_CATEGORY.BLADE, fitWeapons: [WEAPON_KIND.BLADE], moves: ["风起青萍", "狂风扫叶"],
    moveType: "攻击", forceFirst: true,
    desc: "不求刀重，只求刀快，对手刚摆开架子，刀已经到了跟前。练法简单，全凭手腕上的功夫。",
  }),
  Object.freeze({
    id: "kf_classic_changquan", name: "长拳十路", type: SKILL_TYPE.MOVE, quality: "白", price: 0,
    category: KUNGFU_CATEGORY.FIST, fitWeapons: [WEAPON_KIND.FIST], moves: ["冲拳", "劈拳", "穿拳", "十路连环"],
    moveType: "攻击", lowHpBonus: 0.15,
    desc: "拳打十路，大开大合，是武人打根基的第一套拳。越到苦战，十路连环越打得出精神。",
  }),
  Object.freeze({
    id: "kf_classic_bagua", name: "八卦游身掌", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.FIST, fitWeapons: [WEAPON_KIND.FIST, WEAPON_KIND.EXOTIC], moves: ["走转换掌", "单换掌", "双换掌"],
    moveType: "防御", dodgeChance: 0.3,
    desc: "脚踏八卦方位绕着对手游走，掌随身转，对手的拳脚多半落在空处。",
  }),
  Object.freeze({
    id: "kf_classic_tiesha", name: "铁砂掌", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.FIST, fitWeapons: [WEAPON_KIND.FIST], moves: ["插砂", "拍砂", "开碑手"],
    moveType: "攻击", forceCrit: { multiplier: 1.3 },
    desc: "每日以掌插热砂，练到掌缘起茧如铁。一掌拍实，筋骨都要震上一震。",
  }),
  Object.freeze({
    id: "kf_classic_liuhe", name: "六合大枪", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.POLE, fitWeapons: [WEAPON_KIND.POLE], moves: ["拦拿扎", "中平枪", "六合归一"],
    moveType: "攻击", highHpBonus: 0.2,
    desc: "内三合、外三合，枪随身走，拦拿扎一气呵成。趁自己气力充沛时抢攻，一寸长一寸强。",
  }),
  Object.freeze({
    id: "kf_classic_kaishan", name: "玄铁开山戟", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.POLE, fitWeapons: [WEAPON_KIND.POLE], moves: ["力劈华山", "横扫千军"],
    moveType: "攻击", ignoreDefenseRatio: 0.3,
    desc: "重兵器的路数，戟、斧、锤皆可通用，凭一身蛮力连人带架子一起砸开。",
  }),
  Object.freeze({
    id: "kf_classic_mantian", name: "漫天花雨", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.HIDDEN, fitWeapons: [WEAPON_KIND.HIDDEN], moves: ["一手七星", "袖里乾坤", "满天星斗"],
    moveType: "攻击", applyStatus: "麻穴", statusChance: 0.3,
    desc: "暗器打法的通用诀窍，飞镖、袖箭、弓弩乃至火铳都讲同一个准字，专挑穴道下手。",
  }),
  Object.freeze({
    id: "kf_classic_qimen", name: "奇门八卦阵", type: SKILL_TYPE.MOVE, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.EXOTIC, fitWeapons: [WEAPON_KIND.EXOTIC], moves: ["生门开合", "伤门惑敌", "八门遁甲"],
    moveType: "状态", confuseChance: 0.4,
    desc: "伞、扇、琴、算盘、环刃这类雅器的通用路数，以八门方位乱敌耳目，让对手看不清你下一手从哪来。",
  }),
  Object.freeze({
    id: "kf_classic_taxue", name: "踏雪无痕", type: SKILL_TYPE.QINGGONG, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.QINGGONG, fitWeapons: [], moves: ["提纵", "踏雪"],
    moveType: "轻功", passiveBonus: { speedBonus: 1 },
    desc: "提一口气，足尖点地即走，雪地上只留浅浅一道印子。行走江湖，先学会跑得掉。",
  }),
  Object.freeze({
    id: "kf_classic_taiji", name: "太极吐纳功", type: SKILL_TYPE.NEIGONG, quality: "绿", price: 0,
    category: KUNGFU_CATEGORY.NEIGONG, fitWeapons: [], moves: ["吐故纳新", "气沉丹田"],
    moveType: "内功", passiveBonus: { maxHp: 12 },
    desc: "道门入手的吐纳法，一呼一吸皆有定数，练的是根基。入门时只算白档的养气法，练熟了气血自然厚实。",
  }),
]);

export const CLASSIC_SKILL_BY_ID = Object.freeze(
  Object.fromEntries(CLASSIC_STARTER_SKILLS.map((skill) => [skill.id, skill])),
);
