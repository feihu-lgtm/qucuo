import "../content/loadDefaultContent.js";
import { allContent, getContent } from "../content/registry.js";
// ============================================================================
// 烹饪系统 —— 技法 / 炊具 / 配方 数据与裁决逻辑
// ----------------------------------------------------------------------------
// 设计稿：docs/_archive/烹饪系统_食材调味品设计稿.md
// 六格槽位：料×4（调味料/食材混装）+ 技法×1 + 炊具×1。
// 配方 = 料槽组合（不分先后）× 技法；炊具只加成不锁配方（蒸需蒸笼）。
// 本模块是纯数据 + 纯函数，不碰 React / 存档，方便单测。
// ============================================================================

// ── 技法（COOK-3：27 门，移植自西蜀豆花庄 TECHNIQUES）────────────────────
// 九门基础技法开局就会（受锅具灶性限制）；其余 18 门「练功树」：用前置技法 need 次解锁。
// hpMul / turns / buffAttr：自由组合保底与 buff 口径；train：做这门菜顺带练哪路外功（厨武合一给潜能）。
// unlock：技法难度刻度（五项评分里技法难度一项据此折算）。
// needsSteamer 是旧字段，判定已改走灶性 TECHNIQUE_TRAIT，留着只为兼容旧存档读入。
const tech = (id, icon, spec) => ({ id, icon, hpMul: 1.2, turns: 30, needsSteamer: false, unlock: 0, ...spec });
export const TECHNIQUES = {
  炖: tech("炖", "🍲", { hpMul: 1.5, turns: 40, desc: "文火慢煨，什么都能炖。不挑调料，新手保底。" }),
  炒: tech("炒", "🥘", { turns: 25, buffAttr: "身法", desc: "旺火快炒，锅气足。出餐快，身法 buff 短而实用。" }),
  煎: tech("煎", "🍳", { hpMul: 1.1, turns: 25, desc: "少油慢煎，两面金黄，豆腐鱼排都靠它。" }),
  炸: tech("炸", "🫧", { hpMul: 1.1, turns: 30, buffAttr: "体魄", desc: "宽油旺火，外酥里嫩，酥肉洋芋都离不开。" }),
  烤: tech("烤", "🔥", { hpMul: 1.3, turns: 30, buffAttr: "体魄", unlock: 12, desc: "明火炙烤，肉食加成。焦香入骨，体魄 buff。" }),
  腌: tech("腌", "🫙", { hpMul: 0.6, turns: 50, buffVal: 2, unlock: 10, desc: "盐醋封坛，日久味长。回血低但 buff 最持久，跑图前备。" }),
  蒸: tech("蒸", "♨", { hpMul: 1.8, turns: 40, needsSteamer: true, unlock: 18, desc: "竹笼水汽，原味不夺。效果最强，需能蒸的锅。" }),
  卤: tech("卤", "🍯", { hpMul: 0.9, turns: 45, unlock: 14, desc: "老卤慢浸，五香入骨，一锅老汤养十年。" }),
  凉拌: tech("凉拌", "🥢", { hpMul: 0.8, turns: 25, unlock: 8, desc: "不点火，红油一拌就成，夏天最开胃。" }),
  // 水传热：从「炖」「蒸」练出来
  煨: tech("煨", "🫕", { hpMul: 1.6, turns: 40, unlock: 16, from: "炖", need: 3, desc: "微火久煨，汤浓味醇，一罐煨一夜，急不得。" }),
  焖: tech("焖", "🥘", { hpMul: 1.5, unlock: 28, from: "炖", need: 5, desc: "盖紧锅盖，靠水汽焖透，省水省火。" }),
  炆: tech("炆", "🔥", { hpMul: 1.5, unlock: 32, from: "炖", need: 8, desc: "文火炆烧，汁浓肉耙，川粤同法的慢功夫。" }),
  烩: tech("烩", "🥣", { hpMul: 1.3, unlock: 18, from: "炖", need: 6, desc: "多料同锅，薄芡收汤，汤汤水水一锅烩。" }),
  烧: tech("烧", "🍖", { hpMul: 1.4, buffAttr: "体魄", unlock: 24, from: "炖", need: 4, desc: "先炸后烧，汁浓味厚，红烧的路子。" }),
  焯: tech("焯", "♨", { hpMul: 1.0, turns: 20, unlock: 14, from: "蒸", need: 3, desc: "滚水快焯，断生即起，锁住青菜的脆。" }),
  灼: tech("灼", "♨", { hpMul: 1.2, turns: 25, unlock: 26, from: "蒸", need: 5, desc: "白水灼熟，原汁原味，白灼虾就靠它。" }),
  // 火传热：从「烤」「煎」练出来
  烘: tech("烘", "🔥", { hpMul: 1.0, turns: 40, unlock: 20, from: "烤", need: 3, desc: "炭火余温慢烘，干香回脆，面点干货的巧宗。" }),
  烙: tech("烙", "🥞", { hpMul: 1.1, unlock: 22, from: "烤", need: 5, desc: "平底干烙，两面微焦，饼子锅盔都用它。" }),
  燎: tech("燎", "⚡", { hpMul: 1.2, buffAttr: "体魄", unlock: 30, from: "烤", need: 8, desc: "明火燎烧，去毛燎皮，虎皮椒和猪蹄的狠活。" }),
  贴: tech("贴", "🫓", { hpMul: 1.1, unlock: 34, from: "煎", need: 6, desc: "底贴锅面煎脆，上边焖熟，锅贴的路子。" }),
  // 油传热：从「炒」练出来
  爆: tech("爆", "💥", { turns: 25, buffAttr: "身法", unlock: 20, from: "炒", need: 6, desc: "急火快爆，油花四溅，葱爆腰花的狠劲。" }),
  炝: tech("炝", "🔥", { turns: 25, buffAttr: "身法", unlock: 16, from: "炒", need: 3, desc: "热油炝锅，一炝出香，炝拌菜的底子。" }),
  煸: tech("煸", "🥘", { turns: 25, buffAttr: "身法", unlock: 22, from: "炒", need: 5, desc: "干煸出油，焦香不柴，干煸四季豆。" }),
  熘: tech("熘", "🍽", { turns: 30, unlock: 26, from: "炒", need: 8, desc: "先炸后熘，挂汁挂浆，糖醋里脊的熘。" }),
  // 厨武合一：做这几门菜顺带练外功（给潜能，日上限见 cookArt.js）
  片: tech("片", "🗡", { turns: 25, buffAttr: "身法", unlock: 20, from: "煎", need: 5, train: "剑法", desc: "薄刀轻片，剑走轻灵，片鱼片嫩肉刀光如剑。" }),
  串: tech("串", "🍢", { turns: 30, buffAttr: "体魄", unlock: 20, from: "烤", need: 5, train: "枪法", desc: "竹签穿串，势如枪刺，一签一个准。" }),
  颠: tech("颠", "🥘", { turns: 25, buffAttr: "身法", unlock: 18, from: "炒", need: 5, train: "投掷", desc: "颠勺抛锅，料在空里翻个，练的正是投掷的准头。" }),
};
export const TECHNIQUE_IDS = Object.keys(TECHNIQUES);
export const BASE_TECHNIQUE_IDS = TECHNIQUE_IDS.filter((id) => !TECHNIQUES[id].from);

// ── 味型（COOK-3：15 种，移植自西蜀豆花庄 FLAVORS）──────────────────────
// requires：核心调料必须都在料槽里才算调出此味；六种基础味型开局就会，九种进阶味型用前置味型 need 次解锁。
export const FLAVORS = [
  { id: "xianxiang", name: "鲜香", requires: ["贡措海盐"], desc: "咸鲜为主，宁淡勿咸。盐、酱、孜然皆在此味。" },
  { id: "qingdan", name: "清淡", requires: ["鱼定村野葱油"], desc: "葱油清香，吃的是食材自己的味道。" },
  { id: "mala", name: "麻辣", requires: ["熊山花椒"], desc: "花椒当家，舌尖打颤才够格。" },
  { id: "suanla", name: "酸辣", requires: ["黑风寨苞谷醋"], desc: "苞谷醋的酸，配一点辣，酸得正。" },
  { id: "tian", name: "甜", requires: ["雪山野蜂蜜"], desc: "野蜂蜜入膳，甜得干净。" },
  { id: "tiansuan", name: "甜酸", requires: ["黑风寨苞谷醋", "雪山野蜂蜜"], desc: "糖醋路子，先酸后甜，席面收尾的味。" },
  { id: "hongyou", name: "红油", from: "mala", need: 3, requires: ["二荆条辣椒", "雅江菜籽油"], desc: "红油亮、辣子香，凉拌面食的点睛。" },
  { id: "jiachang", name: "家常", from: "xianxiang", need: 4, requires: ["锦官豆瓣酱"], desc: "豆瓣酱打底，回锅肉、麻婆豆腐都是它。" },
  { id: "yuxiang", name: "鱼香", from: "suanla", need: 4, requires: ["泡海椒"], desc: "鱼香不见鱼，泡椒豆瓣糖醋蒜四味一体。" },
  { id: "suanni", name: "蒜泥", from: "qingdan", need: 4, requires: ["雅江独蒜", "天都镇酱油"], desc: "蒜泥白肉、蒜泥茄子的蒜香路子。" },
  { id: "hula", name: "糊辣", from: "mala", need: 4, requires: ["二荆条辣椒", "熊山花椒"], desc: "干辣椒花椒炸出糊香，宫保鸡丁的魂。" },
  { id: "jiangxiang", name: "酱香", from: "xianxiang", need: 5, requires: ["潼川豆豉"], desc: "豆豉吊出酱香，回锅肉炒饭都吃它。" },
  { id: "jiaoma", name: "椒麻", from: "mala", need: 6, requires: ["汉源清溪花椒", "鱼定村野葱油"], desc: "青花椒配葱油，椒麻鸡的清爽麻香。" },
  { id: "zaoxiang", name: "糟香", from: "tian", need: 5, requires: ["鱼定村醪糟"], desc: "醪糟入菜，糟香四溢，醉鸡糟鱼甜口。" },
  { id: "guaiwei", name: "怪味", from: "tiansuan", need: 6, requires: ["汉源清溪花椒", "黑风寨苞谷醋", "雪山野蜂蜜"], desc: "咸甜麻辣酸五味调和互不压，怪味胡豆怪味鸡。" },
];
export const FLAVOR_BY_ID = Object.fromEntries(FLAVORS.map((f) => [f.id, f]));
export const BASE_FLAVOR_IDS = FLAVORS.filter((f) => !f.from).map((f) => f.id);

// ── 灶性（COOK-1 锅具谱）───────────────────────────────────────────────
// 五种灶性决定能开哪些火；不在下表的技法是「通用」，任何锅都行。
// 表里先登记全 27 门技法的口径（COOK-3 才上线其余 22 门），现行 5 门按此判定。
export const STOVE_TRAITS = Object.freeze(["能蒸", "明火架", "平底", "深油", "封坛"]);
export const TECHNIQUE_TRAIT = Object.freeze({
  蒸: "能蒸", 焯: "能蒸", 灼: "能蒸",
  烤: "明火架", 串: "明火架", 燎: "明火架", 烘: "明火架",
  煎: "平底", 烙: "平底", 贴: "平底",
  炸: "深油", 熘: "深油",
  腌: "封坛", 卤: "封坛",
});

// ── 锅具谱（18 口）───────────────────────────────────────────────────────
// traits 灶性；origin 产地；camp 能否野炊；hpBonus / turnsBonus 按技法键或 all 键加成。
// sellAt：哪个据点的哪类铺子（铁铺 / 杂货）按产地上架；ground：「据点·内层房间」地上可捡；
// groundGate：已得过这么多口锅才在地上现身（红品古鼎要阅锅过半才认得出）；
// dungeon：哪座地宫首领随身；commission：哪个据点铁铺拿「熟铁料」加银两定制；
// gift：靠人情赠礼（COOK-6 接线），这里只登记来路。每口锅全图只掉一次（cookware_found_<id> 旗）。
// 以下字段先登记、后续批次生效：slotBonus（多下一道料）、brewOnly（酿酒专用）、
// tripleSteam / poisonSafe（机关笼）、qualityUp（金银错鼎）、fishAffinity（鱼釜）、doubleBuff（馕坑）。
// default：溪边旧铁锅，灶房自带，永远可用，不进背包也能开火。
const pot = (spec) => Object.freeze({
  hpBonus: {}, turnsBonus: {}, traits: [], camp: false,
  ...spec,
  canSteam: (spec.traits || []).includes("能蒸"),
});
export const COOKWARE = [
  pot({ id: "jiutieguo", name: "溪边旧铁锅", quality: "白", default: true, origin: "鱼定村",
    desc: "锅沿磕了三个豁口，鱼定大娘说补补还能用十年。灶房自带，炖炒皆可。" }),
  pot({ id: "sujia_tongguo", name: "苏家老铜锅", quality: "绿", origin: "鱼定村", traits: ["封坛"], gift: "苏唐", questReward: "sutang_1b_zaoqian",
    hpBonus: { 炖: 0.05, 煨: 0.05 },
    desc: "苏家传下来的厚底老铜锅，卷沿磨得发亮，导热匀，熬醪糟红糖羹压得住火。炖、煨回血 +5%，封坛也使得。" }),
  pot({ id: "taoguan", name: "熊山陶炖罐", quality: "白", origin: "熊山", traits: ["封坛"],
    hpBonus: { 炖: 0.05, 煨: 0.05 }, ground: "鱼定村·猎户小屋", groundDesc: "猎户小屋檐下倒扣着一只熊山红陶罐，罐底还粘着几粒干花椒，像是进山前随手搁下就忘了。", sellAt: [{ district: "鱼定村", shop: "杂货" }],
    desc: "熊山红陶，炖汤不夺味，摔不烂。炖回血 +5%，封坛也使得。" }),
  pot({ id: "caitan", name: "黑风寨腌菜坛", quality: "白", origin: "黑风寨", traits: ["封坛"],
    turnsBonus: { 腌: 10 }, sellAt: [{ district: "黑风寨", shop: "杂货" }],
    desc: "坛沿水封得严实，腌三年不坏。腌 buff +10 回合。" }),
  pot({ id: "shiban", name: "玉泉寨石板", quality: "白", origin: "玉泉寨", traits: ["平底"], camp: true,
    ground: "玉泉寨·狼曲篝火灶台", groundDesc: "篝火灶台边斜靠着一块烧得发黑的青石板，摸上去还温着，石面磨得平滑，烙过不知多少张饼。", sellAt: [{ district: "玉泉寨", shop: "杂货" }],
    desc: "狼曲河滩捡的青石板，火上一架就能烙饼，烙出来带一股石香。能野炊。" }),
  pot({ id: "chaoguo", name: "孟记熟铁炒锅", quality: "绿", origin: "鱼定村", traits: ["深油"],
    turnsBonus: { 炒: 5, 爆: 5 }, sellAt: [{ district: "打箭炉", shop: "铁铺" }], commission: "鱼定村",
    desc: "孟铁匠锻的，锅气足，炒什么都香。炒 buff +5 回合，深油可炸。" }),
  pot({ id: "zhenglong", name: "竹编蒸笼（三层）", quality: "绿", origin: "雅江", traits: ["能蒸"], camp: true,
    sellAt: [{ district: "雅江", shop: "杂货" }],
    desc: "雅江冷箭竹编的，蒸出来带竹香。轻便随身，能野炊。" }),
  pot({ id: "kaojia", name: "跑马会炭烤架", quality: "绿", origin: "大草甸", traits: ["明火架"], camp: true,
    turnsBonus: { 烤: 5 }, sellAt: [{ district: "后山平台", shop: "杂货" }],
    desc: "铁条焊的，烤全羊都架得住。烤 buff +5 回合，野外生火最方便。" }),
  pot({ id: "tonghu", name: "铜吊壶", quality: "绿", origin: "打箭炉", camp: true,
    hpBonus: { 炖: 0.03 }, sellAt: [{ district: "打箭炉", shop: "杂货" }],
    desc: "煮茶煮汤两相宜，铜绿养出来了。炖回血 +3%，篝火上吊着就能用。" }),
  pot({ id: "jiancheng", name: "天都镇平底煎铛", quality: "绿", origin: "天都镇", traits: ["平底"], camp: true,
    sellAt: [{ district: "打箭炉", shop: "铁铺" }], commission: "天都镇",
    desc: "天都镇铁铺打的平底铛，煎饼贴饼出锅更脆。能野炊。" }),
  pot({ id: "yufu", name: "贡措海鱼釜", quality: "绿", origin: "贡措海", traits: ["能蒸"], fishAffinity: 10,
    ground: "贡措海·湖畔", groundDesc: "湖畔礁石后面卡着一只旧鱼釜，釜底结着白碱，系釜的草绳早被湖风吹断了。", gift: "贡措海渔民",
    desc: "湖边渔家用了三代的鱼釜，釜底结着一层白碱，蒸鱼去腥。鱼类配合度 +10。" }),
  pot({ id: "shizaofu", name: "雪山派石灶釜", quality: "蓝", origin: "雪山派", traits: ["能蒸"],
    hpBonus: { all: 0.08 }, sellAt: [{ district: "雪山派", shop: "杂货" }], gift: "雪山派长辈",
    desc: "雪山顶寒铁铸的，导热极匀。全技法回血 +8%，亦可蒸。" }),
  pot({ id: "falan", name: "锦官城珐琅砂锅", quality: "蓝", origin: "锦官城", traits: ["封坛"],
    hpBonus: { 炖: 0.05 }, turnsBonus: { 腌: 10 }, sellAt: [{ district: "锦官城", shop: "杂货" }],
    desc: "官窑珐琅彩，柳青鸢办公桌上炖汤用的同款。炖 +5%，腌 buff +10。" }),
  pot({ id: "suyouhuoguo", name: "打箭炉酥油铜火锅", quality: "蓝", origin: "打箭炉",
    slotBonus: { 烩: 1, 灼: 1 }, sellAt: [{ district: "打箭炉", shop: "铁铺" }],
    desc: "紫铜打的中空火锅，炉膛里烧牛粪饼，锅边抹一圈酥油。烩、灼时多下一道料。" }),
  pot({ id: "nangkeng", name: "焚风渡馕坑", quality: "蓝", origin: "焚风渡", traits: ["明火架", "平底"],
    doubleBuff: ["烘", "贴"], sellAt: [{ district: "焚风渡", shop: "杂货" }],
    desc: "胡商留下的拆装馕坑，泥胎铁箍，贴壁烘饼烤肉。烘、贴增益翻倍。" }),
  pot({ id: "zhengliuqi", name: "锦官城蒸馏器", quality: "蓝", origin: "锦官城", brewOnly: true,
    sellAt: [{ district: "锦官城", shop: "杂货" }],
    desc: "锡顶铜甑的天锅蒸馏器，烧酒、药酒非它不可。酿酒专用，不上灶。" }),
  pot({ id: "jiguanlong", name: "蜀南唐堡机关笼", quality: "紫", origin: "蜀南唐堡", traits: ["能蒸"],
    tripleSteam: true, poisonSafe: true, dungeon: "唐门天机阁", gift: "唐门熟人",
    desc: "唐门机师拿暗器机括改的蒸笼，一次蒸三份，毒料下锅不反噬，能以毒炼鲜。" }),
  pot({ id: "qingtongding", name: "三星堆仿青铜鼎", quality: "紫", origin: "广汉", traits: ["能蒸", "封坛"], dualWeapon: true,
    hpBonus: { all: 0.12 }, turnsBonus: { all: 10 }, dungeon: "归墟青铜宫",
    desc: "鸭子河畔淘沙人挖出来的，仿商周制式。全技法回血 +12%、buff +10，炖肉有金石气。" }),
  pot({ id: "jinyincuoding", name: "琼隆古墟金银错鼎", quality: "红", origin: "琼隆古墟", traits: [...STOVE_TRAITS], dualWeapon: true,
    hpBonus: { all: 0.15 }, qualityUp: true, ground: "琼隆古墟·掘藏奇珍阁", groundGate: 9, groundDesc: "奇珍阁后墙塌开的掘藏洞里，半截金银错铜鼎埋在碎石下，日月纹与大鹏纹在暗处幽幽反光。",
    desc: "古象雄王族祭宴用的金银错铜鼎，纹饰里嵌着日月与大鹏。全部灶性，全技法回血 +15%，出品品阶升一档。" }),
];

export const COOKWARE_BY_ID = Object.fromEntries(COOKWARE.map(c => [c.id, c]));
export const DEFAULT_COOKWARE_ID = "jiutieguo";
export const cookwareFoundFlag = (id) => `cookware_found_${id}`;

// 某口锅能不能开某种火：通用技法任何锅都行；酿酒专用的不上灶。
export function cookwareHasTrait(cookware, trait) {
  return !!cookware && !cookware.brewOnly && (cookware.traits || []).includes(trait);
}

// 一口锅全部的来路（买 / 捡 / 地宫 / 定制 / 相赠 / 灶房自带），给图鉴与缺锅提示用。
export function cookwareSources(cookware) {
  if (!cookware) return [];
  const out = [];
  if (cookware.default) out.push("溪边小屋灶房自带");
  for (const s of cookware.sellAt || []) out.push(`${s.district}${s.shop === "铁铺" ? "铁铺" : "的货郎杂货"}有卖`);
  if (cookware.ground) out.push(`${cookware.ground}地上能捡到${cookware.groundGate ? `（先集够 ${cookware.groundGate} 口锅才认得出）` : ""}`);
  if (cookware.dungeon) out.push(`${cookware.dungeon}守宫首领身上`);
  if (cookware.commission) out.push(`${cookware.commission}铁铺拿熟铁料定制`);
  if (cookware.gift) out.push(`${cookware.gift}交情深了会相赠`);
  return out;
}

// ── 配方（20 道：原 10 道 + COOK-3 川滇 10 道）─────────────────────────────────────────────────────────
// materials：料槽组合，不分先后（裁决时排序归一化比对）。
// hpRestore：基础回血比例（占最大气血）。buffs：临时六维 [{attr,val,turns}]。
export const RECIPES = [
  { name: "牦牛骨汤", technique: "炖", materials: ["牦牛腱子肉", "贡措海盐"],
    hpRestore: 0.18, buffs: [],
    desc: "骨髓熬化了，汤白得像奶。卓玛说这汤是给病人喝的——不是药，但比药暖。" },
  { name: "松茸炖雪鸡", technique: "炖", materials: ["雪山雪鸡肉", "熊山松茸", "贡措海盐"],
    hpRestore: 0.30, buffs: [{ attr: "悟性", val: 1, turns: 30 }],
    desc: "何雨谢亲手炖的，小火煨一天一夜。呼延雪说师母只炖过三次。" },
  { name: "烤藏香猪", technique: "烤", materials: ["藏香猪五花", "大草甸孜然"],
    hpRestore: 0.20, buffs: [{ attr: "体魄", val: 2, turns: 30 }],
    desc: "吃松果野菌长大的，烤起来一股松脂香。呼延雪闻闻味道就当吃过了。" },
  { name: "烤黄羊腿", technique: "烤", materials: ["大草甸黄羊腿", "贡措海盐", "大草甸孜然"],
    hpRestore: 0.25, buffs: [{ attr: "体魄", val: 2, turns: 30 }],
    desc: "跑马大会集市上现烤的，孜然辣椒撒得厚。梅朵每年跑完马都要吃半条。" },
  { name: "冷锅鱼", technique: "炒", materials: ["青衣江团鱼", "熊山花椒", "雅江菜籽油"],
    hpRestore: 0.22, buffs: [{ attr: "身法", val: 2, turns: 25 }],
    desc: "青衣楼招牌。冷锅底料铺七分熟鱼片，不开火先吃鱼。不吃冷锅鱼等于没来过雅江。" },
  { name: "熊猫笋炒腊肉", technique: "炒", materials: ["熊猫笋", "牦牛腱子肉", "熊山花椒"],
    hpRestore: 0.15, buffs: [{ attr: "身法", val: 1, turns: 25 }],
    desc: "熊猫啃剩的冷箭竹笋尖配腊肉，嫩得能掐出水。护谷弟子说别捡——但确实好吃。" },
  { name: "酸汤裂腹鱼", technique: "腌", materials: ["贡措海裂腹鱼", "黑风寨苞谷醋", "贡措海盐"],
    hpRestore: 0.10, buffs: [{ attr: "根骨", val: 2, turns: 50 }],
    desc: "苞谷醋腌的裂腹鱼，酸得开胃。丹增说这鱼自带盐味，是贡措海的眼泪。" },
  { name: "腊牦牛肉", technique: "腌", materials: ["牦牛腱子肉", "贡措海盐", "熊山花椒"],
    hpRestore: 0.08, buffs: [{ attr: "体魄", val: 2, turns: 50 }],
    desc: "盐与花椒封坛，风干半月。含在嘴里慢慢泡软，一块能吃一上午。" },
  { name: "雪莲蒸蛋", technique: "蒸", materials: ["雪山雪莲瓣", "牦牛奶酪", "贡措海盐"],
    hpRestore: 0.35, buffs: [{ attr: "悟性", val: 2, turns: 40 }],
    desc: "雪莲瓣入蛋，竹笼水汽一蒸，清苦回甘。何雨谢一年只许采三瓣雪莲。" },
  { name: "松茸蒸鸡", technique: "蒸", materials: ["雪山雪鸡肉", "熊山松茸", "喇嘛庙藏红花"],
    hpRestore: 0.40, buffs: [{ attr: "悟性", val: 2, turns: 40 }],
    desc: "藏红花染出金黄，松茸提鲜。住持说佛前的东西不能浪费，入膳也是修行。" },
  // ── COOK-3 川滇新增（移植自西蜀豆花庄 RECIPES，回血与 buff 按技法口径补定）──
  { name: "回锅肉", technique: "炒", materials: ["藏香猪五花", "潼川豆豉", "二荆条辣椒"],
    hpRestore: 0.20, buffs: [{ attr: "身法", val: 1, turns: 25 }],
    desc: "灯盏窝儿卷起来，豆豉二荆条下锅，肥而不腻，下饭三碗起步。" },
  { name: "鱼香肉丝", technique: "炒", materials: ["牦牛腱子肉", "泡海椒", "保宁醋"],
    hpRestore: 0.18, buffs: [{ attr: "身法", val: 1, turns: 25 }],
    desc: "没有鱼却有鱼香，泡海椒保宁醋糖醋一兑，咸甜酸辣兼备。" },
  { name: "见手青炒火腿", technique: "炒", materials: ["见手青", "宣威火腿"],
    hpRestore: 0.22, buffs: [{ attr: "悟性", val: 1, turns: 25 }],
    desc: "菌子炒透、火腿煸香，滇人拿命换的一盘鲜，油要宽火要足。" },
  { name: "油鸡枞", technique: "炒", materials: ["鸡枞菌", "雅江菜籽油"],
    hpRestore: 0.12, buffs: [{ attr: "身法", val: 1, turns: 25 }],
    desc: "鸡枞撕丝慢火炸干，油封一罐，拌面夹馍能香一整个冬天。" },
  { name: "烤乳扇", technique: "烤", materials: ["大理乳扇", "玫瑰花酱"],
    hpRestore: 0.15, buffs: [{ attr: "魅力", val: 1, turns: 30 }],
    desc: "乳扇架火上烤到鼓泡，抹一层玫瑰糖，卷起来吃，甜香拉丝。" },
  { name: "小锅米线", technique: "炖", materials: ["过桥米线", "宣威火腿", "酸木瓜"],
    hpRestore: 0.22, buffs: [],
    desc: "小铜锅单锅煮，火腿吊味酸木瓜提酸，米线吸汤，滚烫上桌。" },
  { name: "烧饵块", technique: "烤", materials: ["饵块", "叙府芽菜"],
    hpRestore: 0.15, buffs: [{ attr: "体魄", val: 1, turns: 30 }],
    desc: "饵块烤到微焦抹上芽菜酱，咸甜一口，昆明早点的魂。" },
  { name: "折耳根拌豆腐", technique: "腌", materials: ["折耳根", "雅江嫩豆腐", "单山蘸水"],
    hpRestore: 0.08, buffs: [{ attr: "根骨", val: 1, turns: 50 }],
    desc: "折耳根掐节拌嫩豆腐，单山蘸水一撒，爱的人能吃一整盘。" },
  { name: "香煎石屏豆腐", technique: "煎", materials: ["石屏豆腐", "贡措海盐"],
    hpRestore: 0.16, buffs: [],
    desc: "井水豆腐煎到鼓泡包浆，外焦里嫩，蘸水一碟就够。" },
  { name: "油酥肉", technique: "炸", materials: ["藏香猪五花", "鱼定村青稞"],
    hpRestore: 0.18, buffs: [{ attr: "体魄", val: 2, turns: 30 }],
    desc: "青稞面裹五花宽油一炸，酥得掉渣，下酒一流。" },
  // ── PR-4A 可学专属菜谱（19 道，须在背包研读对应「XX配方」解锁）──
  { name: "狗不理包子", technique: "蒸", materials: ["藏香猪五花", "鱼定村野葱油", "鱼定村青稞", "天都镇酱油"],
    quality: "绿", requiresUnlock: true, scrollName: "狗不理包子配方",
    hpRestore: 0.24, buffs: [{ attr: "体魄", val: 1, turns: 35 }],
    desc: "十八道细褶捏得匀称，青稞发面松软回甜，咬开一包藏香猪鲜汁烫嘴生香。" },
  { name: "麻婆豆腐", technique: "炒", materials: ["雅江嫩豆腐", "锦官豆瓣酱", "熊山花椒", "牦牛腱子肉"],
    quality: "绿", requiresUnlock: true, scrollName: "麻婆豆腐配方",
    hpRestore: 0.22, buffs: [{ attr: "身法", val: 1, turns: 30 }],
    desc: "雅江嫩豆腐裹满锦官豆瓣红油，熊山花椒与牦牛肉臊子在滚汤里激出麻辣鲜香。" },
  { name: "醪糟红糖汤圆", technique: "炖", materials: ["鱼定村醪糟", "内江红糖", "蜀南大米"],
    quality: "白", requiresUnlock: true, scrollName: "醪糟红糖汤圆配方",
    hpRestore: 0.20, buffs: [{ attr: "魅力", val: 1, turns: 30 }],
    desc: "蜀南大米磨浆搓圆，下鱼定村醪糟与内江红糖滚出一碗甜香暖汤，寒夜赶路最舒坦。" },
  { name: "红糖冰粉", technique: "凉拌", materials: ["冰粉籽", "内江红糖", "玫瑰花酱"],
    quality: "白", requiresUnlock: true, scrollName: "红糖冰粉配方",
    hpRestore: 0.16, buffs: [{ attr: "悟性", val: 1, turns: 30 }],
    desc: "冰粉籽手搓凝成晶莹冻，浇满内江红糖与玫瑰花酱，入口清凉滑嫩。" },
  { name: "水煮牦牛肉", technique: "炖", materials: ["牦牛腱子肉", "二荆条辣椒", "汉源清溪花椒", "锦官豆瓣酱"],
    quality: "蓝", requiresUnlock: true, scrollName: "水煮牦牛肉配方",
    hpRestore: 0.28, buffs: [{ attr: "体魄", val: 2, turns: 35 }],
    desc: "牦牛腱子片薄滑熟，铺上二荆条与汉源清溪花椒热油一泼，红亮滚烫、麻香直冲天灵。" },
  { name: "蒜泥白肉", technique: "凉拌", materials: ["藏香猪五花", "雅江独蒜", "天都镇酱油", "二荆条辣椒"],
    quality: "绿", requiresUnlock: true, scrollName: "蒜泥白肉配方",
    hpRestore: 0.20, buffs: [{ attr: "身法", val: 1, turns: 30 }],
    desc: "藏香猪五花片得薄如蝉翼，蘸上雅江独蒜泥、酱油与红油，肥而不腻、蒜香利口。" },
  { name: "香茅烤江鱼", technique: "烤", materials: ["狼曲冷水鱼", "香茅草", "贡措海盐"],
    quality: "绿", requiresUnlock: true, scrollName: "香茅烤江鱼配方",
    hpRestore: 0.22, buffs: [{ attr: "身法", val: 2, turns: 30 }],
    desc: "狼曲冷水鱼腹中塞满拍碎香茅草，抹海盐炭火炙烤，鱼皮焦脆、清香入骨。" },
  { name: "干巴菌炒饭", technique: "炒", materials: ["干巴菌", "蜀南大米", "鸡蛋", "雅江菜籽油"],
    quality: "蓝", requiresUnlock: true, scrollName: "干巴菌炒饭配方",
    hpRestore: 0.26, buffs: [{ attr: "悟性", val: 2, turns: 30 }],
    desc: "干巴菌细撕随鸡蛋与蜀南大米旺火翻炒，米粒金黄分明，异香扑鼻十步可闻。" },
  { name: "酸木瓜焖石斑", technique: "炖", materials: ["熊曲石斑", "酸木瓜", "泡海椒", "贡措海盐"],
    quality: "蓝", requiresUnlock: true, scrollName: "酸木瓜焖石斑配方",
    hpRestore: 0.28, buffs: [{ attr: "根骨", val: 2, turns: 35 }],
    desc: "熊曲石斑肉紧带苔香，配酸木瓜与泡海椒同锅焖煮，果酸清冽、鲜辣回甘。" },
  { name: "宣威火腿蒸山药", technique: "蒸", materials: ["宣威火腿", "熊山铁棍山药", "鱼定村野葱油"],
    quality: "蓝", requiresUnlock: true, scrollName: "宣威火腿蒸山药配方",
    hpRestore: 0.30, buffs: [{ attr: "根骨", val: 2, turns: 40 }],
    desc: "玫瑰色宣威火腿铺在熊山铁棍山药上入笼猛蒸，咸鲜油脂渗进粉糯山药，温补养元。" },
  { name: "椒麻雪鸡", technique: "凉拌", materials: ["雪山雪鸡肉", "汉源清溪花椒", "鱼定村野葱油", "贡措海盐"],
    quality: "蓝", requiresUnlock: true, scrollName: "椒麻雪鸡配方",
    hpRestore: 0.24, buffs: [{ attr: "身法", val: 2, turns: 35 }],
    desc: "雪山雪鸡白煮手撕，浇以汉源清溪花椒与野葱油现激的青麻汁，肉嫩鲜爽。" },
  { name: "老卤藏猪蹄", technique: "卤", materials: ["藏香猪五花", "天都镇酱油", "熊山花椒", "内江红糖"],
    quality: "绿", requiresUnlock: true, scrollName: "老卤藏猪蹄配方",
    hpRestore: 0.24, buffs: [{ attr: "体魄", val: 2, turns: 45 }],
    desc: "藏香猪五花浸入酱油、花椒与内江红糖熬出的老卤慢煨入骨，色泽红亮胶香满口。" },
  { name: "雕梅扣肉", technique: "蒸", materials: ["藏香猪五花", "雕梅", "天都镇酱油", "雪山野蜂蜜"],
    quality: "紫", requiresUnlock: true, scrollName: "雕梅扣肉配方",
    hpRestore: 0.34, buffs: [{ attr: "魅力", val: 2, turns: 40 }, { attr: "体魄", val: 1, turns: 40 }],
    desc: "藏香猪五花炸皮切片夹入大理雕梅，淋酱油野蜂蜜入笼久蒸，酸甜解腻入口即化。" },
  { name: "青稞酥油煎饼", technique: "煎", materials: ["鱼定村青稞", "牦牛奶酪", "雪山野蜂蜜"],
    quality: "白", requiresUnlock: true, scrollName: "青稞酥油煎饼配方",
    hpRestore: 0.18, buffs: [{ attr: "根骨", val: 1, turns: 30 }],
    desc: "鱼定村青稞面混着牦牛奶酪烙成金黄薄饼，出锅淋一勺野蜂蜜，外脆内香最顶饿。" },
  { name: "芽菜脆哨饵块", technique: "炒", materials: ["饵块", "叙府芽菜", "藏香猪五花"],
    quality: "白", requiresUnlock: true, scrollName: "芽菜脆哨饵块配方",
    hpRestore: 0.20, buffs: [{ attr: "体魄", val: 1, turns: 25 }],
    desc: "饵块切条与叙府芽菜、藏香猪脆哨同炒，咸甜焦香裹着米韧劲，市井早点一绝。" },
  { name: "松茸火腿清汤", technique: "炖", materials: ["熊山松茸", "宣威火腿", "锦官城干笋", "贡措海盐"],
    quality: "紫", requiresUnlock: true, scrollName: "松茸火腿清汤配方",
    hpRestore: 0.36, buffs: [{ attr: "悟性", val: 2, turns: 40 }, { attr: "根骨", val: 1, turns: 40 }],
    desc: "熊山松茸、宣威火腿与锦官城干笋文火吊出琥珀清汤，只落几粒海盐，鲜得通透。" },
  { name: "野韭煎土豆饼", technique: "煎", materials: ["玉泉寨土豆", "大草甸野韭", "鸡蛋"],
    quality: "白", requiresUnlock: true, scrollName: "野韭煎土豆饼配方",
    hpRestore: 0.18, buffs: [{ attr: "身法", val: 1, turns: 25 }],
    desc: "玉泉寨土豆擦丝拌入鸡蛋与辛香大草甸野韭，平底少油煎到两面焦脆，野味十足。" },
  { name: "藏红花奶酪雪莲羹", technique: "炖", materials: ["雪山雪莲瓣", "牛奶", "喇嘛庙藏红花", "雪山野蜂蜜"],
    quality: "紫", requiresUnlock: true, scrollName: "藏红花奶酪雪莲羹配方",
    hpRestore: 0.38, buffs: [{ attr: "悟性", val: 2, turns: 45 }, { attr: "魅力", val: 2, turns: 45 }],
    desc: "雪山雪莲瓣佐鲜牛奶、藏红花与野蜂蜜文火慢炖，金丝浮雪、清苦回甘。" },
  { name: "绿豆醪糟冰酪", technique: "凉拌", materials: ["绿豆", "鱼定村醪糟", "牦牛奶酪"],
    quality: "绿", requiresUnlock: true, scrollName: "绿豆醪糟冰酪配方",
    hpRestore: 0.20, buffs: [{ attr: "根骨", val: 1, turns: 35 }],
    desc: "起沙圆绿豆拌入鱼定村甜醪糟与鲜牦牛奶酪，冰爽绵密、豆香酒香奶香层层化开。" },
  // ── COOK-11 八域风土菜谱（200 道：120 常规卷轴 + 80 大厨亲授，来自 content.recipe）──
  ...allContent("recipe"),
];

export const RECIPE_BY_NAME = Object.fromEntries(RECIPES.map((r) => [r.name, r]));
export const RECIPE_BY_SCROLL_NAME = Object.fromEntries(RECIPES.filter((r) => r.scrollName).map((r) => [r.scrollName, r]));

export function isRecipeUnlocked(recipe, unlockedRecipes = []) {
  if (!recipe) return false;
  if (!recipe.requiresUnlock) return true;
  if (unlockedRecipes instanceof Set) return unlockedRecipes.has(recipe.name);
  return Array.isArray(unlockedRecipes) && unlockedRecipes.includes(recipe.name);
}

export function recipeForScrollItem(item) {
  if (!item) return null;
  if (typeof item === "string") return RECIPE_BY_SCROLL_NAME[item] || null;
  if (typeof item !== "object") return null;
  if (typeof item.recipeName === "string" && RECIPE_BY_NAME[item.recipeName]) {
    return RECIPE_BY_NAME[item.recipeName];
  }
  if (!item.noCatalog && typeof item.name === "string" && RECIPE_BY_SCROLL_NAME[item.name]) {
    return RECIPE_BY_SCROLL_NAME[item.name];
  }
  return null;
}

// 料槽组合归一化键：去重、排序、竖线拼接（比对不分先后）
function normKey(names) {
  return [...new Set((names || []).filter(Boolean))].sort().join("|");
}

// ── 食材/调味料风物志（供 AI 出菜时引导想象，"我的描述"）─────────────────
// 键是物品名，值是一句风物白描。cookDesign 把命中料的条目拼进 prompt，
// AI 据此给自由组合的菜起名、写说书人风味介绍——想象有据，不凭空瞎编。
export const INGREDIENT_LORE = {
  // COOK-10 八域 + COOK-14 中原常驻食材风物白描自动并入（不覆盖下方既有手写词条）
  ...Object.fromEntries(
    [
      ...(getContent("itemGroup", "INGREDIENT_GOODS_2") || []),
      ...(getContent("itemGroup", "INGREDIENT_GOODS_ZHONGYUAN") || []),
    ]
      .map((id) => getContent("item", id))
      .filter((it) => it?.name && it?.desc)
      .map((it) => [it.name, it.desc]),
  ),
  // 调味料
  熊山花椒: "麻得舌尖打颤，冷锅鱼底料的灵魂，产自曲措乡熊山。",
  贡措海盐: "咸而微甘，贡措海畔石上自结的霜，不是晒的，是湖水自己结的。",
  锦官豆瓣酱: "咸鲜微辣回甜，晒足一年方出缸，锦官城菜的底子。",
  雅江菜籽油: "青香微辛，冷榨而成，青衣楼冷锅鱼就用这个油。",
  雪山野蜂蜜: "甜带松脂气，量极少，何雨谢一年只收两罐。",
  大草甸孜然: "辛香暖人，马帮从西域带回，跑马会烤肉必备。",
  黑风寨苞谷醋: "酸得粗粝，苞谷酒糟二次发酵，巴桑说酸得正。",
  喇嘛庙藏红花: "微苦暖香，能染色，入药入膳两用，佛前的东西不浪费。",
  天都镇酱油: "咸鲜焦香，黄豆晒制，孟铁匠打铁间隙翻缸。",
  鱼定村野葱油: "辛甜葱香浓，鱼定大娘春天熬的，一罐用半年。",
  // 山珍
  熊山松茸: "菌香浓，不可水洗，洗了就没了山的味道，要用小刀刮泥松针擦。",
  青城山蕨菜: "嫩滑微涩，青城后山所产，松鹤道长说练完剑吃这个清火。",
  熊山铁棍山药: "粉糯黏液多，熊山北坡沙土里挖，一杆下去三尺深。",
  雪山雪莲瓣: "清苦回甘冰凉，雪山顶峰雪莲心里采，何雨谢一年只许采三瓣。",
  贡措海苔花: "鲜而微腥，贡措海浅滩石上刮的，丹增说那是湖底长上来的头发。",
  大草甸野韭: "辛香冲鼻，比家韭冲三倍，春天头茬最嫩。",
  // 水鲜
  狼曲冷水鱼: "肉细刺多鲜甜，狼曲上游石缝里，雪团拍水震鱼嘎则拿草绳串。",
  青衣江团鱼: "肉厚无刺胶质重，冷锅鱼的正主，青衣楼一天用二十条。",
  贡措海裂腹鱼: "肉紧微咸自带盐味，贡措海深处，一年只吃一次是丹增的规矩。",
  熊曲石斑: "肉嫩带苔香，熊曲急流石下，老孙钓的，一年只有两个月肥。",
  // 畜肉
  牦牛腱子肉: "纤维粗肉味浓，玉泉寨牧民散养，炖三时辰才烂，急不得。",
  藏香猪五花: "脂香带松果味，雪山派后山散养，吃松果野菌长大，烤起来满山香。",
  大草甸黄羊腿: "肉紧膻味轻，跑马大会烤全羊用的就是这个。",
  雪山雪鸡肉: "肉紧而嫩清炖最佳，加一味当归就够，加多了尝不出雪鸡自己的味。",
  牦牛奶酪: "奶香带一丝青草味，卓玛用自家牦牛奶做的鲜酪，春天吃野花的牛，奶做的酪是甜的。",
  // 蔬果豆谷
  熊猫笋: "嫩清甜带竹香，熊猫啃剩的冷箭竹笋尖，护谷弟子说别捡但确实好吃。",
  鱼定村青稞: "粗嚼劲足微甜，糌粑和青稞饼的原料。",
  玉泉寨土豆: "粉沙煮烂即化，不挑地，石头缝也长。",
  雅江嫩豆腐: "嫩豆香易碎，青衣江的水点的卤，别处做不出。",
  大草甸蘑菇: "鲜肉厚伞大，雨后草坡上的白伞，不能生吃。",
  锦官城干笋: "脆吸味耐煮，雅江鲜笋晒干运来，泡发要一夜。",
  // COOK-3：西蜀豆花庄移植食材的产地典故
  牛奶: "鱼定村家家户户养的乳牛产的，一大早现挤，还温着，奶皮子厚。",
  鸡蛋: "灶房后头那几只芦花鸡下的，个头不大，蛋黄却红得发亮。",
  二荆条辣椒: "川西二荆条，辣得香不辣得燥，回口还带一点甜。",
  汉源清溪花椒: "贡椒，唐代就进贡的那种，麻得正，不苦不涩。",
  泡海椒: "老坛泡足一年的海椒，鱼香味的魂，剁碎了油一激就出香。",
  保宁醋: "阆中麸醋，酸得柔和回甜，跟苞谷醋两路子，这个温柔。",
  潼川豆豉: "豆豉乌黑发亮，豉香浓，回锅肉离了它就不对。",
  叙府芽菜: "宜宾芽菜，咸甜脆嫩，燃面、咸烧白都靠它吊味。",
  玫瑰花酱: "昆明安宁玫瑰舂的酱，甜里带花香，蘸乳扇是一绝。",
  酸木瓜: "滇西酸木瓜，煮鱼酸汤的酸是果酸，不是醋酸，清香。",
  香茅草: "傣家香茅，手一拍就出柠檬香，烤鱼包肉都用它。",
  单山蘸水: "昆明单山蘸水，辣椒面配了十几种香料，蘸什么都香。",
  雅江独蒜: "独头蒜，辣而不冲，蒜泥白肉的魂，一瓣顶三瓣。",
  鱼定村醪糟: "糯米酒酿，甜润带酒香，醪糟汤圆、糟香菜的底子。",
  宣威火腿: "滇腿，切开是玫瑰色，咸香吊汤第一，切片空口吃也行。",
  见手青: "牛肝菌，手一摸就青，必须炒透——炒不透就见小人。",
  鸡枞菌: "蚁巢上长的，鲜得掉眉毛，撕丝炸油鸡枞能香一罐。",
  干巴菌: "其貌不扬一身褶子，异香，云南人拿它当宝贝。",
  大理乳扇: "牛奶拉成扇，烤到鼓泡蘸玫瑰糖，白族人的甜。",
  石屏豆腐: "井水点的豆腐，烤到鼓泡包浆，外焦里嫩。",
  饵块: "大米舷的，烧饵块抹上酱，昆明人的一天从它开始。",
  过桥米线: "米线细白，汤要滚，料自己往下烫，讲究个顺序。",
  折耳根: "鱼腥草，爱的人爱死，恨的人绕道，凉拌最凶。",
  雕梅: "大理雕梅，用刀雕出纹的梅子，酸甜开胃，炖肉解腻。",
  绿豆: "圆绿豆，煮汤起沙，夏天一锅绿豆汤最解暑。",
  内江红糖: "内江红糖，甜得厚，凉糕冰粉少不了它。",
  冰粉籽: "冰粉籽手搓出浆，点成冰粉，颤巍巍一碗清凉。",
  蜀南大米: "蜀南大米，蒸饭粒粒分明，豆花饭的底。蒸熟了拌曲，就是蜀地酒的根。",
  麦芽: "大麦发芽、晾晒成芽，麦香浓醇，酿麦酒、做麦芽糖的底子。北地酒坊多用此物。",
  甜酒曲: "根霉小曲，米酒快酿的引子，蜀地酒坊家家灶头备着一包。",
  麦曲: "麦子发霉制曲，黄酒的糖化发酵全靠它，越陈的曲越香。",
  大曲: "小麦踩成的大块曲，烧酒的引子——蒸馏酒是打箭炉马帮带回的新货，蜀地人起初嫌它烈。",
  藏曲: "藏地青稞酒曲，掺了高原野花，玉泉寨牧人冬春蒸青稞就靠它。",
  竹签: "削尖的竹签，穿肉穿菜，烤串的家伙什。",
};

// 自由组合（无固定配方）时，AI 出菜名与介绍，数值由系统按技法保底裁决——
// 想象归想象，数值不许 AI 编（与赌石/锻造"创意归 AI、品质归系统"同一铁律）。
export function genericDishEffect(techniqueId, cookware, maxHp) {
  const tech = TECHNIQUES[techniqueId] || TECHNIQUES.炖;
  const base = { 炖: 0.12, 炒: 0.10, 烤: 0.11, 腌: 0.06, 蒸: 0.14, 煨: 0.13, 焖: 0.12, 烧: 0.11, 卤: 0.07 }[techniqueId] ?? 0.10;
  let hpRatio = base;
  let turnsAdd = 0;
  if (cookware) {
    const hb = cookware.hpBonus || {};
    hpRatio += (hb[techniqueId] ?? 0) + (hb.all ?? 0);
    const tb = cookware.turnsBonus || {};
    turnsAdd = (tb[techniqueId] ?? 0) + (tb.all ?? 0);
  }
  const buffs = [];
  if (tech.buffAttr) buffs.push({ attr: tech.buffAttr, val: 1, turns: tech.turns + turnsAdd });
  return {
    hpRatio,
    hpDelta: Math.round((maxHp || 100) * hpRatio),
    buffs,
  };
}

// 裁决：料槽组合 × 技法 × 已解锁菜谱 → 命中配方或 null（未学会的专属配方不会提前解锁）
export function matchRecipe(materialNames, techniqueId, unlockedRecipes = []) {
  const key = normKey(materialNames);
  if (!key) return null;
  return RECIPES.find(
    (r) => r.technique === techniqueId && normKey(r.materials) === key && isRecipeUnlocked(r, unlockedRecipes),
  ) || null;
}

// 技法可用性（COOK-1）：要灶性的技法须锅带对应灶性；通用技法任何锅都行，没锅时也只开通用火。
export function techniqueTrait(techniqueId) {
  return TECHNIQUE_TRAIT[techniqueId] || null;
}

export function canUseTechnique(techniqueId, cookware) {
  if (cookware?.brewOnly) return false;
  const trait = techniqueTrait(techniqueId);
  return !trait || cookwareHasTrait(cookware, trait);
}

// 缺锅提示：缺哪种灶性；包里有哪口锅能开（换上即可）；没有就写听说哪里有（缺口即探索路标）。
// 返回 null 表示这口锅本就能开这火。
export function missingStoveHint(techniqueId, cookware, owned = []) {
  if (canUseTechnique(techniqueId, cookware)) return null;
  const trait = techniqueTrait(techniqueId);
  if (!trait) return "这口锅只管酿酒，上不了灶，换一口锅。";
  const inBag = (owned || []).filter((c) => cookwareHasTrait(c, trait)).map((c) => `「${c.name}」`);
  if (inBag.length) return `「${techniqueId}」要${trait}的锅，包里的${inBag.join("、")}就行，换上再开火。`;
  const rumor = COOKWARE.filter((c) => cookwareHasTrait(c, trait))
    .slice(0, 3)
    .map((c) => `${c.name}（${cookwareSources(c)[0] || `产自${c.origin}`}）`);
  return `「${techniqueId}」要${trait}的锅，你还没有。听说${rumor.join("；")}。`;
}

// 计算成品效果：基础回血 + 炊具加成 + buff（炊具只加成不锁配方）
// 返回 { name, technique, hpRatio, hpDelta, buffs, desc }
export function computeDish(recipe, techniqueId, cookware, maxHp) {
  let hpRatio = recipe.hpRestore;
  let turnsAdd = 0;
  if (cookware) {
    const hb = cookware.hpBonus || {};
    hpRatio += (hb[techniqueId] ?? 0) + (hb.all ?? 0);
    const tb = cookware.turnsBonus || {};
    turnsAdd = (tb[techniqueId] ?? 0) + (tb.all ?? 0);
  }
  return {
    name: recipe.name,
    technique: techniqueId,
    hpRatio,
    hpDelta: Math.round((maxHp || 100) * hpRatio),
    buffs: (recipe.buffs || []).map(b => ({ ...b, turns: b.turns + turnsAdd })),
    desc: recipe.desc,
  };
}

// 玩家拥有的炊具：默认旧铁锅永远在，其余按背包名匹配
export function ownedCookware(inv, { includeBrew = false } = {}) {
  const names = new Set((inv || []).map(it => (typeof it === "object" ? it?.name : it)).filter(Boolean));
  return COOKWARE.filter(c => (c.default || names.has(c.name)) && (includeBrew || !c.brewOnly));
}

// 可烹饪材料判定：tags 含 食材/调味品，或名字在配方用料里（兼容尚未补 tags 的在库件）
const RECIPE_MATERIALS = new Set(RECIPES.flatMap(r => r.materials));
export function isCookingMaterial(item) {
  if (!item) return false;
  const name = typeof item === "object" ? item?.name : item;
  const tags = (typeof item === "object" && Array.isArray(item?.tags)) ? item.tags : [];
  return tags.includes("食材") || tags.includes("调味品") || RECIPE_MATERIALS.has(name);
}

// 背包里可用的材料清单（按名去重计数）
export function availableMaterials(inv) {
  const counts = {};
  for (const it of inv || []) {
    if (!isCookingMaterial(it)) continue;
    const name = typeof it === "object" ? it?.name : it;
    if (!name) continue;
    counts[name] = (counts[name] || 0) + 1;
  }
  return Object.entries(counts).map(([name, count]) => ({ name, count }));
}

export const STOVE_SLOT_COUNT = 5;

export function fillRecipeSlots(recipe, availableMats, slotCount = STOVE_SLOT_COUNT) {
  const slots = Array(slotCount).fill(null);
  const missing = [];
  const bagCounts = new Map((availableMats || []).map((m) => [m.name, m.count]));
  (recipe?.materials || []).forEach((matName, idx) => {
    const cnt = bagCounts.get(matName) || 0;
    if (cnt > 0 && idx < slotCount) {
      slots[idx] = matName;
      bagCounts.set(matName, cnt - 1);
    } else {
      missing.push(matName);
    }
  });
  return { slots, missing };
}

export function reconcileCookingSlots(slots, materials) {
  const remaining = new Map((materials || []).map(({ name, count }) => [name, count]));
  return slots.map(name => {
    if (!name) return null;
    const count = remaining.get(name) || 0;
    if (count === 0) return null;
    remaining.set(name, count - 1);
    return name;
  });
}
