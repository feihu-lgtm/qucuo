// 物品形制（form）：物品图按形制和品阶档取图，不再按名字里的字猜（设计稿「曲措物品图设计稿」）。
// 每件物品的 form 优先取实例字段 item.form，其次查 itemFormAssign.json（按名索引，由
// scripts/art/labelItemForms.mjs 生成、人工审过），最后才用 guessFormFromName 只看名字的保守猜测；
// 猜不出就是 null，取图层落中性兜底，绝不再把杂物一律画成一把草。
import FORM_ASSIGN from "./itemFormAssign.json" with { type: "json" };

// size：该形制计划出图数。6 = 凡精珍各 2 变体；3 = 凡精珍各 1；2 = 凡精各 1（珍档向下取精）。
// 食物、食材不分品阶，size 张变体按地域器皿区分。legacy：现有通用图直接充当凡档。
const F = (id, name, cat, size, legacy = null) => ({ id, name, cat, size, legacy });

export const ITEM_FORMS = Object.freeze([
  // ── 兵器 32 ──
  F("weapon.sword", "剑", "weapon", 6, "weapon-sword"),
  F("weapon.saber", "刀", "weapon", 6, "weapon-saber"),
  F("weapon.soft_whip", "软鞭与索", "weapon", 6, "weapon-whip"),
  F("weapon.heavy_saber", "重刀苗刀", "weapon", 3),
  F("weapon.curved_saber", "弯刀藏刀戒刀", "weapon", 3),
  F("weapon.dagger", "匕首短刃", "weapon", 3, "weapon-dagger"),
  F("weapon.emei_pick", "峨眉刺分水刺", "weapon", 3),
  F("weapon.spear", "枪", "weapon", 3, "weapon-spear"),
  F("weapon.lance", "矛与槊", "weapon", 3),
  F("weapon.fork", "叉", "weapon", 3),
  F("weapon.axe", "斧与钺", "weapon", 3),
  F("weapon.hammer", "锤", "weapon", 3, "weapon-hammer"),
  F("weapon.vajra", "金刚杵", "weapon", 3),
  F("weapon.cudgel", "棍棒", "weapon", 3),
  F("weapon.monk_staff", "禅杖拐杖", "weapon", 3, "weapon-staff"),
  F("weapon.needle", "针匣", "weapon", 3),
  F("weapon.sleeve_arrow", "袖箭吹箭", "weapon", 3),
  F("weapon.bow", "弓", "weapon", 3),
  F("weapon.crossbow", "弩", "weapon", 3, "weapon-crossbow"),
  F("weapon.fan", "扇", "weapon", 3),
  F("weapon.brush_ruler", "笔尺算盘圭", "weapon", 3),
  F("weapon.lute", "琴琵琶与法铃", "weapon", 3),
  F("weapon.halberd", "戟", "weapon", 2),
  F("weapon.mace", "锏与硬鞭", "weapon", 2),
  F("weapon.knuckle", "拳套指虎", "weapon", 2),
  F("weapon.claw", "爪与钩", "weapon", 2),
  F("weapon.dart", "镖与飞刀", "weapon", 2, "weapon-hidden"),
  F("weapon.umbrella", "伞", "weapon", 2),
  F("weapon.wheel", "轮", "weapon", 2),
  F("weapon.firearm", "火器", "weapon", 2),
  F("weapon.cookware", "灶具兵器", "weapon", 2),
  F("weapon.farm_tool", "农具", "weapon", 2),
  // ── 衣甲 18 ──
  F("armor.soft_armor", "软甲锦衣", "armor", 6, "armor-soft"),
  F("armor.jacket", "短打劲装", "armor", 6, "armor-cloth"),
  F("armor.long_robe", "长衫长袍", "armor", 6),
  F("armor.fur", "裘皮坎肩", "armor", 3, "armor-fur"),
  F("armor.bracer", "护腕护臂", "armor", 3, "armor-guard"),
  F("armor.monk_robe", "僧袍袈裟", "armor", 3, "armor-monk"),
  F("armor.dress", "女装衣裙袄", "armor", 3),
  F("armor.tibetan_robe", "藏袍氆氇大氅", "armor", 3),
  F("armor.heavy_armor", "重甲铠", "armor", 3, "armor-heavy"),
  F("armor.taoist_robe", "道袍法衣", "armor", 3, "armor-taoist"),
  F("armor.leather_armor", "皮甲", "armor", 3, "armor-leather"),
  F("armor.apron", "围裙", "armor", 3, "armor-apron"),
  F("armor.chest_mirror", "护心镜", "armor", 3),
  F("armor.cloak", "披风斗篷蓑衣", "armor", 2),
  F("armor.headwear", "冠帽头巾", "armor", 2),
  F("armor.mail", "锁子鳞甲", "armor", 2),
  F("armor.boots", "靴履", "armor", 2),
  F("armor.greaves", "护膝绑腿", "armor", 2),
  // ── 饰品 18 ──
  F("accessory.charm", "护符与结", "accessory", 6, "accessory-charm"),
  F("accessory.jade", "玉佩璧坠", "accessory", 6, "accessory-jade"),
  F("accessory.sachet", "香囊荷包", "accessory", 6, "accessory-sachet"),
  F("accessory.token", "令牌腰牌路引", "accessory", 6, "accessory-token"),
  F("accessory.beads", "念珠手串", "accessory", 6, "accessory-beads"),
  F("accessory.bell", "铃", "accessory", 3),
  F("accessory.fang", "牙骨角坠", "accessory", 3, "accessory-fang"),
  F("accessory.hairpin", "簪钗", "accessory", 3, "accessory-hairpin"),
  F("accessory.ring", "戒指扳指", "accessory", 3, "accessory-ring"),
  F("accessory.seal", "印", "accessory", 3),
  F("accessory.bangle", "镯项圈长命锁", "accessory", 3),
  F("accessory.mirror", "镜", "accessory", 2, "accessory-mirror"),
  F("accessory.earring", "耳坠", "accessory", 2),
  F("accessory.mask", "面具", "accessory", 2),
  F("accessory.horse_gear", "马具", "accessory", 2),
  F("accessory.pipe_flint", "火镰烟斗", "accessory", 2),
  F("accessory.prayer_wheel", "转经轮", "accessory", 2),
  F("accessory.map", "地图", "accessory", 2),
  // ── 杂物 20 ──
  F("misc.incense", "香油蜡", "misc", 6),
  F("misc.ore", "矿料金属", "misc", 6),
  F("misc.herb", "草药", "misc", 6, "misc-herb"),
  F("misc.ledger", "账册文书凭据", "misc", 6),
  F("misc.salve", "药膏药瓶", "misc", 6),
  F("misc.pill", "丹丸", "misc", 6, "misc-pill"),
  F("misc.sutra", "经卷秘籍", "misc", 6, "misc-sutra"),
  F("misc.powder", "散与药粉", "misc", 6),
  F("misc.wine", "酒", "misc", 6, "misc-wine"),
  F("misc.gu", "蛊与毒虫", "misc", 3),
  F("misc.beast_part", "兽材", "misc", 3),
  F("misc.tea", "茶饮", "misc", 3),
  F("misc.shard", "残片碎件拓片", "misc", 3),
  F("misc.letter", "书信密函", "misc", 3, "misc-letter"),
  F("misc.money", "钱袋银两", "misc", 3, "misc-silver"),
  F("misc.talisman", "符箓", "misc", 3, "misc-talisman"),
  F("misc.cloth", "布料丝线", "misc", 2),
  F("misc.tool", "器皿工具绳索", "misc", 2),
  F("misc.key", "钥匙", "misc", 2, "misc-key"),
  F("misc.box", "匣盒盲盒", "misc", 2),
  // ── 成品食物 11（不分品阶，变体按地域器皿）──
  F("food.meat_dish", "肉菜", "food", 3),
  F("food.soup", "汤羹锅子", "food", 3),
  F("food.pastry", "饼糕包点", "food", 3),
  F("food.sweet", "甜品糖食", "food", 3),
  F("food.roast", "烤肉", "food", 3),
  F("food.noodle", "面与米线", "food", 3),
  F("food.feast", "席宴", "food", 3),
  F("food.fish_dish", "鱼鲜", "food", 3),
  F("food.veg_dish", "素菜", "food", 3),
  F("food.rice", "饭", "food", 3),
  F("food.ration", "干粮行囊", "food", 3, "misc-food"),
  // ── 食材 14：12 个奇珍母版（cookAlchemy.js TREASURE_TEMPLATES）＋谷物、酱醋油 ──
  F("ingredient.wild_beast", "荒野兽肉", "ingredient", 1),
  F("ingredient.wild_fowl", "山林珍禽", "ingredient", 1),
  F("ingredient.ice_fish", "冰湖珍鱼", "ingredient", 1),
  F("ingredient.cliff_mushroom", "绝壁山菌", "ingredient", 1),
  F("ingredient.wild_greens", "山野时蔬", "ingredient", 1),
  F("ingredient.mystic_fruit", "秘境灵果", "ingredient", 1),
  F("ingredient.exotic_spice", "异域奇香", "ingredient", 1),
  F("ingredient.mystic_salt", "秘境矿盐", "ingredient", 1),
  F("ingredient.highland_butter", "高原奶酥", "ingredient", 1),
  F("ingredient.aged_brew", "古窖陈酿", "ingredient", 1),
  F("ingredient.venom_oddity", "剧毒怪料", "ingredient", 1),
  F("ingredient.otherworld_junk", "异界杂物", "ingredient", 1),
  F("ingredient.grain", "谷物豆粮", "ingredient", 1),
  F("ingredient.condiment", "酱醋油", "ingredient", 1),
  // ── 配方：不出图，取对应菜肴图合成配方笺 ──
  F("recipe", "配方", "recipe", 0),
]);

export const FORM_BY_ID = Object.freeze(Object.fromEntries(ITEM_FORMS.map((f) => [f.id, f])));

// 品阶档：白绿为凡，蓝紫为精，橙红为珍（红档另由守门测试要求专图）。
export const TIER_BANDS = Object.freeze(["凡", "精", "珍"]);
const BAND_OF_QUALITY = Object.freeze({ 白: "凡", 绿: "凡", 蓝: "精", 紫: "精", 橙: "珍", 红: "珍" });
export function tierBandOf(quality) {
  return BAND_OF_QUALITY[quality] || "凡";
}

// ── 只看名字的保守猜测：给导入角色卡、说书人造物这类无法预先标注的名字兜底 ──
// 只认名字，不读描述（描述里一句「像剑」曾把飞轮画成剑）；按大类分规则表，
// 次序从具体到笼统；都不中返回 null，不按大类硬塞默认图。
const R = (re, form) => [re, form];
// 跨大类先行规则：名字里这几样东西压过大类本身（「冥斧随身符」是护符不是斧，「青稞烧刀子」是酒）。
const ANY_RULES = [
  R(/随身符$|剑穗$/, "accessory.charm"),
  R(/烧刀子/, "misc.wine"),
  R(/磨刀石|磨剑石|磨刀青石/, "misc.ore"),
  R(/腰牌|木牌|牙牌|信物$/, "accessory.token"),
];

const NAME_RULES = {
  weapon: [
    R(/弓弦/, null),
    R(/火铳|火绳枪|火球|铳/, "weapon.firearm"),
    R(/伞/, "weapon.umbrella"),
    R(/琴|琵琶|笛|箫|法铃|铃串|马铃/, "weapon.lute"),
    R(/扇/, "weapon.fan"),
    R(/算盘|笏|圭|镇纸|戒尺|判官笔|铁笔|笔|尺/, "weapon.brush_ruler"),
    R(/袖箭|吹箭|吹香筒|吹筒|箭筒/, "weapon.sleeve_arrow"),
    R(/弩/, "weapon.crossbow"),
    R(/弓/, "weapon.bow"),
    R(/针/, "weapon.needle"),
    R(/镖|飞刀|透骨钉|梭|飞蝗石/, "weapon.dart"),
    R(/飞轮|金轮|五轮|轮/, "weapon.wheel"),
    R(/指虎|拳套|掌套|手套|拳|掌心刺/, "weapon.knuckle"),
    R(/爪|钩/, "weapon.claw"),
    R(/峨眉刺|分水刺|刺/, "weapon.emei_pick"),
    R(/匕|短刃/, "weapon.dagger"),
    R(/戒刀|弯刀|藏刀|弯月|月刀/, "weapon.curved_saber"),
    R(/大刀|斩马|重刀|斩骨|鬼头|朴刀|苗刀|战刀|砍刀|大弯刀/, "weapon.heavy_saber"),
    R(/短刀|小刀|猎刀|茶刀/, "weapon.dagger"),
    R(/刀/, "weapon.saber"),
    R(/剑/, "weapon.sword"),
    R(/戟/, "weapon.halberd"),
    R(/槊|矛|镋/, "weapon.lance"),
    R(/枪/, "weapon.spear"),
    R(/叉/, "weapon.fork"),
    R(/斧|钺/, "weapon.axe"),
    R(/锤/, "weapon.hammer"),
    R(/杵|橛/, "weapon.vajra"),
    R(/锏|硬鞭|节鞭/, "weapon.mace"),
    R(/鞭|索|绳|拂尘/, "weapon.soft_whip"),
    R(/禅杖|锡杖|杖|拐/, "weapon.monk_staff"),
    R(/棍|棒|棓/, "weapon.cudgel"),
    R(/鼎|锅|铛|勺|铲/, "weapon.cookware"),
    R(/镰|锄|镐|钎/, "weapon.farm_tool"),
  ],
  armor: [
    R(/围裙|围腰|皮围/, "armor.apron"),
    R(/袈裟|僧袍|僧衣|百衲|衲|禅衣/, "armor.monk_robe"),
    R(/道袍|道衣|法衣|鹤氅|法袍/, "armor.taoist_robe"),
    R(/护心/, "armor.chest_mirror"),
    R(/靴|履|鞋/, "armor.boots"),
    R(/护膝|护腿|绑腿|护胫/, "armor.greaves"),
    R(/护腕|护臂|护手|护肩/, "armor.bracer"),
    R(/帽|冠|头巾|缠头|盔|笠|发箍/, "armor.headwear"),
    R(/锁子|鳞甲|锁甲/, "armor.mail"),
    R(/重甲|铁甲|铠|札甲|玄甲|战甲|片甲/, "armor.heavy_armor"),
    R(/披风|斗篷|披肩|蓑衣/, "armor.cloak"),
    R(/氆氇|藏袍|大氅|氅/, "armor.tibetan_robe"),
    R(/裘|狐皮|貂|豹皮|熊皮|羊皮|坎肩|毡袍/, "armor.fur"),
    R(/皮甲|皮衣|皮背心|皮褂|犀皮|革甲/, "armor.leather_armor"),
    R(/软甲|纱衣|绸衣|锦衣|绫|锦襕/, "armor.soft_armor"),
    R(/裙|袄|襦/, "armor.dress"),
    R(/甲/, "armor.leather_armor"),
    R(/长衫|袍|衫/, "armor.long_robe"),
    R(/短打|劲装|练功服|骑装|布衣|衣/, "armor.jacket"),
  ],
  accessory: [
    R(/面具|鬼面/, "accessory.mask"),
    R(/经轮|转经/, "accessory.prayer_wheel"),
    R(/地图|舆图/, "accessory.map"),
    R(/烟斗|烟杆|火镰/, "accessory.pipe_flint"),
    R(/马鞍|金鞍|马镫|缰|马鞭/, "accessory.horse_gear"),
    R(/耳坠|耳环|耳珰/, "accessory.earring"),
    R(/簪|钗|步摇/, "accessory.hairpin"),
    R(/镜/, "accessory.mirror"),
    R(/扳指|戒指|指环|戒$/, "accessory.ring"),
    R(/镯|项圈|长命锁|锁片|项饰|璎珞/, "accessory.bangle"),
    R(/印信|私印|印$|金印|铜印|火印/, "accessory.seal"),
    R(/铃/, "accessory.bell"),
    R(/念珠|佛珠|手串|珠串|天珠|蜜蜡/, "accessory.beads"),
    R(/香囊|荷包|囊|袋/, "accessory.sachet"),
    R(/护身符|平安符|符|红线|守宫砂|结|穗/, "accessory.charm"),
    R(/令|腰牌|牙牌|牌|路引|帖|券/, "accessory.token"),
    R(/牙|角|骨/, "accessory.fang"),
    R(/玉|翠|翡|珏|璧|佩|坠/, "accessory.jade"),
  ],
  misc: [
    R(/配方|秘方|食谱/, "recipe"),
    R(/钥|匙/, "misc.key"),
    R(/盲盒|匣|盒/, "misc.box"),
    R(/密函|密信|书信|家书|信笺|急报|密折|密谕|手札|信$/, "misc.letter"),
    R(/账|册|契|凭证|凭据|欠条|货单|证物|抄本|路条|文书/, "misc.ledger"),
    R(/拓片|残片|碎片|碎陶|残件|残纹/, "misc.shard"),
    R(/经|谱|秘籍|残卷|残页|贝叶|诀|心法|话本/, "misc.sutra"),
    R(/符箓|符/, "misc.talisman"),
    R(/钱袋|银两|元宝|金子|铜板|铜钱|碎银|半文钱/, "misc.money"),
    R(/丹$|丸$|丹|丸/, "misc.pill"),
    R(/膏|露$|药水|药瓶|贴$/, "misc.salve"),
    R(/散$|粉$/, "misc.powder"),
    R(/蛊|蝎|蜈|蟾|蛇胆|蛇药|蚕/, "misc.gu"),
    R(/茶/, "misc.tea"),
    R(/酒|酿|醪糟/, "misc.wine"),
    R(/香$|安息香|线香|藏香|油$|灯芯|蜡/, "misc.incense"),
    R(/牙$|角$|皮$|筋$|胆$|骨$|爪$/, "misc.beast_part"),
    R(/锦$|布$|丝$|线$|绸$|蜀锦|绣帕|锦帕|丝带/, "misc.cloth"),
    R(/草|花|参|归|莲|茸|苓|芪|根$|叶$|天麻|红景天|籽|当归|陈皮/, "misc.herb"),
    R(/矿|铁料|铜料|陨铁|玄铁|冰魄|原石|石子|晶$/, "misc.ore"),
    R(/绳|碟|碗|壶|剪|钳|锅/, "misc.tool"),
  ],
  food: [
    R(/席|宴|全羊|全席/, "food.feast"),
    R(/烤|串|炙/, "food.roast"),
    R(/汤|羹|锅|炖|煲|釜/, "food.soup"),
    R(/米线|饵丝|面$|面条|粉$|凉粉/, "food.noodle"),
    R(/饭/, "food.rice"),
    R(/糖|冰粉|蜜|甜|酪|糕/, "food.sweet"),
    R(/饼|酥|包子|饺|馍|糌粑|圆|炒面|干粮/, "food.pastry"),
    R(/鱼|虾|蟹|鳝/, "food.fish_dish"),
    R(/肉|腿|鸡|鸭|鹅|排|蹄|牛|羊|猪|肝/, "food.meat_dish"),
    R(/豆腐|菌|笋|菜|蔬|土豆|蕨/, "food.veg_dish"),
  ],
};

export function guessFormFromName(name, category) {
  const text = String(name || "");
  if (!text) return null;
  const cat = category === "sundry" ? "misc" : category;
  if (cat === "misc" && /配方|秘方|食谱/.test(text)) return "recipe";
  const rules = NAME_RULES[cat];
  if (!rules) return null;
  for (const [re, form] of ANY_RULES) if (re.test(text)) return form;
  for (const [re, form] of rules) if (re.test(text)) return form;
  return null;
}

// 取一件物品的形制：实例字段 → 标注表 → 只看名字的保守猜测。
export function itemFormOf(itemOrName) {
  if (!itemOrName) return null;
  const item = typeof itemOrName === "object" ? itemOrName : { name: String(itemOrName) };
  if (item.form && FORM_BY_ID[item.form]) return item.form;
  const assigned = item.name ? FORM_ASSIGN[item.name] : null;
  if (assigned && FORM_BY_ID[assigned]) return assigned;
  return guessFormFromName(item.name, item.category);
}

// ── 说书人造物时自选形制：尾章物件券按券的大类列出可选形制名，说书人照抄一个，
// 这里按名字精确换回形制 id；抄错或没填返回 null，取图再退回名字猜测。
const CHOICE_CATS = Object.freeze({ weapon: ["weapon"], armor: ["armor"], accessory: ["accessory"], misc: ["misc"], food: ["food"] });
export function formChoicesFor(category) {
  const cats = CHOICE_CATS[category];
  return cats ? ITEM_FORMS.filter((f) => cats.includes(f.cat)) : [];
}
export function formIdFromChoice(category, text) {
  const t = String(text || "").trim();
  if (!t) return null;
  if (FORM_BY_ID[t] && (!category || FORM_BY_ID[t].cat === category)) return t;
  return formChoicesFor(category).find((f) => f.name === t)?.id || null;
}

export { FORM_ASSIGN as ITEM_FORM_ASSIGN };
