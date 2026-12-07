// KITCHEN-3 十八厨侠谱（设计稿第九章）：厨武双绝，一人一锅一绝学。
// 纯事实数据层——活性据点/本命锅具全部对真实名录核验（守卫测试锁）；
// 人物本体以 residentGroup 常驻 NPC 落房间（可交谈可挑战），本表只持谱系事实。
// 跨批红线：余味 tier 只升不降、奖励物全在名录、不预制玩家可见正文。
import { COOKWARE } from "../economy/cooking.js";

// 本命锅具以 COOKWARE.name 为准（名录核验）；activeRooms 为真实据点房间锚点。
export const CHEF_ROSTER = Object.freeze([
  { key: "yu_wei", name: "余味", epithet: "小鱼儿", gender: "女", faction: "峨眉派（破戒）",
    districts: ["锦官城"], roaming: true, cookware: null, dims: ["软功"], arts: ["奇门"],
    // 峨眉湘妃木筷为奇门兵刃（设计稿 8.x 兵刃表），不在 COOKWARE 18 口锅名录——如实置 null 不虚指
    flavors: ["酸辣"], techniques: ["凉拌"], role: "品馔录人·三城大赛首席评委",
    hook: "执鱼尾银簪定星，持《蜀卷》线索" },
  { key: "lao_sun", name: "老孙", epithet: "孙长灶", gender: "男", faction: "鱼定村",
    districts: ["鱼定村"], cookware: "溪边旧铁锅", dims: ["硬功"], arts: ["棍法"],
    flavors: ["鲜香"], techniques: ["炖", "卤"], role: "村口饭馆掌勺",
    hook: "旧丐帮外门棍手；后厨学艺引路师父，莫逆传「卤」" },
  { key: "am_quzhen", name: "阿姆曲珍", epithet: "熊山屠婆", gender: "女", faction: "鱼定土司府",
    districts: ["大草甸"], cookware: "熊山陶炖罐", dims: ["硬功"], arts: ["斧法"],
    flavors: ["酱香"], techniques: ["煨", "焖"], role: "高原女屠户",
    hook: "陶罐养十年老汤；拿重斧可换绝世炖方" },
  { key: "lu_dawan", name: "鲁大碗", epithet: "黑风酸坛", gender: "男", faction: "黑风寨",
    districts: ["黑风寨"], cookware: "黑风寨腌菜坛", dims: ["硬功"], arts: ["拳法"],
    flavors: ["酸辣"], techniques: ["腌", "爆"], role: "寨里伙房大头领",
    hook: "扳手腕赢腌菜坛，拼酒换秘制老酸汤" },
  { key: "jiang_bandu", name: "江半渡", epithet: "石板浪客", gender: "男", faction: "玉泉寨",
    districts: ["玉泉寨"], cookware: "玉泉寨石板", dims: ["轻功"], arts: ["腿法"],
    flavors: ["清淡"], techniques: ["烙", "焯"], role: "狼曲河滩摆渡隐士",
    hook: "专考轻功与野炊，河畔收徒传步法" },
  { key: "meng_sanniang", name: "孟三娘", epithet: "铁火", gender: "女", faction: "鱼定村",
    // 设计稿落鱼定村，但孟记铁铺真实房间在天都镇——如实修订落点，锅具 origin 仍鱼定村（报备）
    districts: ["天都镇"], cookware: "孟记熟铁炒锅", dims: ["硬功"], arts: ["刀法"],
    flavors: ["麻辣"], techniques: ["炒", "爆"], role: "孟记铁铺女铁匠",
    hook: "打锅如练刀；定制锅具触发「以刀论火」切磋" },
  { key: "xie_zhuxi", name: "谢竹溪", epithet: "青竹蒸客", gender: "男", faction: "雅江",
    districts: ["雅江"], cookware: "竹编蒸笼（三层）", dims: ["软功"], arts: ["剑法"],
    flavors: ["鲜香"], techniques: ["蒸", "片"], role: "青衣楼雅客",
    hook: "百味大比常胜亚军，以剑谱换绝品河鲜方" },
  { key: "ba_te_er", name: "巴特尔", epithet: "草甸炙王", gender: "男", faction: "康巴武盟",
    // 设计稿落大草甸/跑马山——跑马山武馆真实房间在打箭炉，本谱记大草甸（断鞍古驿落位），报备
    districts: ["大草甸"], cookware: "跑马会炭烤架", dims: ["内功"], arts: ["枪法"],
    flavors: ["糊辣"], techniques: ["烤", "串"], role: "跑马会夜市霸主",
    hook: "斗厨台卫冕冠军，拿康巴良驹换烤方" },
  { key: "zhaxi_tiejian", name: "扎西铁肩", epithet: "马帮锅头", gender: "男", faction: "康巴马帮",
    districts: ["打箭炉"], cookware: "铜吊壶", dims: ["轻功"], arts: ["刀法"],
    flavors: ["鲜香"], techniques: ["炖", "炝"], role: "茶马古道首席锅头",
    hook: "押运调料车队抗雪棒棒的核心战友" },
  { key: "bai_yanzhou", name: "白砚舟", epithet: "煎铛书生", gender: "男", faction: "锦官城",
    districts: ["天都镇"], cookware: "天都镇平底煎铛", dims: ["眼功"], arts: ["奇门"],
    flavors: ["家常"], techniques: ["煎", "贴"], role: "落魄书生卖锅贴",
    hook: "铁铲判官笔点穴极准；以食谱换文人奇兵" },
  { key: "gongbusang", name: "贡布桑", epithet: "冰湖渔隐", gender: "男", faction: "雪山派（外客）",
    districts: ["贡措海"], cookware: "贡措海鱼釜", dims: ["耳功"], arts: ["枪法"],
    flavors: ["清淡"], techniques: ["蒸", "灼"], role: "贡措冰鱼引路人",
    hook: "听冰下鱼群辨位；传「听沸辨火」耳功" },
  { key: "leng_shuanghua", name: "冷霜华", epithet: "雪灶寒姬", gender: "女", faction: "雪山派",
    districts: ["雪山派"], cookware: "雪山派石灶釜", dims: ["内功"], arts: ["掌法"],
    flavors: ["甜"], techniques: ["蒸", "冰镇"], role: "雪山派司膳长老",
    hook: "清剿冻死骨可换寒玉酒葫芦与《藏卷》线索" },
  { key: "liu_hanyan", name: "柳含烟", epithet: "官窑厨娘", gender: "女", faction: "锦官城",
    districts: ["锦官城"], cookware: "锦官城珐琅砂锅", dims: ["眼功"], arts: ["剑法"],
    flavors: ["鱼香"], techniques: ["炖", "熘"], role: "醉仙楼总掌勺",
    hook: "百味大比守擂王，可签正统联名菜谱" },
  { key: "gesang_wangmu", name: "格桑旺姆", epithet: "紫铜炉主", gender: "女", faction: "打箭炉",
    districts: ["打箭炉"], cookware: "打箭炉酥油铜火锅", dims: ["内功"], arts: ["掌法"],
    flavors: ["麻辣"], techniques: ["烩", "灼"], role: "茶马行馆女东家",
    hook: "以至阳内功催沸铜锅；打箭炉茶马宴大评委" },
  { key: "a_bu_du", name: "阿卜杜", epithet: "赤沙胡厨", gender: "男", faction: "西域客（噶举山人）",
    districts: ["焚风渡"], cookware: "焚风渡馕坑", dims: ["硬功"], arts: ["拳法"],
    flavors: ["糊辣"], techniques: ["烘", "贴"], role: "丝路商队馕王",
    hook: "自带异域奇香★货源，中原名茶剑器可换西域秘料" },
  { key: "zui_bancheng", name: "醉半城", epithet: "天锅酒仙", gender: "男", faction: "丐帮三星分舵",
    districts: ["锦官城", "天都镇"], cookware: "锦官城蒸馏器", dims: ["内功"], arts: ["棍法"],
    flavors: ["糟香"], techniques: ["酿", "煸"], role: "嗜酒宿老",
    hook: "酒窖酿出90+烈酒可逼他现身传内功催酿绝技" },
  { key: "tang_wuwei", name: "唐无味", epithet: "机括毒厨", gender: "男", faction: "唐门",
    districts: ["蜀南唐堡"], cookware: "蜀南唐堡机关笼", dims: ["眼功"], arts: ["暗器投掷", "毒术药理"],
    flavors: ["怪味"], techniques: ["蒸", "颠"], role: "唐门试毒执事·怪人知音",
    hook: "专爱黑暗料理，手握《滇卷》下落与唐门玄机铁勺" },
  { key: "gu_xuanyi", name: "古玄衣", epithet: "青铜祭厨", gender: "男", faction: "三星派",
    districts: ["广汉", "琼隆古墟"], cookware: "三星堆仿青铜鼎", cookwareAlt: "琼隆古墟金银错鼎", dims: ["内功", "眼功", "耳功", "硬功", "软功", "轻功"], arts: ["奇门"],
    flavors: ["百味归真"], techniques: ["全技法"], role: "隐世厨武大宗师",
    hook: "集齐10口锅或持任意一卷《三江天烹录》方能邀其论道" },
]);

export const CHEF_BY_NAME = Object.freeze(Object.fromEntries(CHEF_ROSTER.map((c) => [c.name, c])));

// 名录核验用：本命锅名 → COOKWARE 里查得到才算真实锚定（测试锁）
export function chefCookwareOf(chef) {
  return COOKWARE.find((c) => c.name === chef.cookware) || null;
}

// ── 余味鱼尾银簪定星（设计稿 4.1/第九章）：75/85/95 分档拿一至三支 ─────────
// tier 只升不降——账记 varTree.世界.灶艺.余味星（并入既有灶艺树，不另开平行账）。
export const PIN_TIERS = Object.freeze([
  { score: 95, tier: 3, label: "三支鱼尾银簪" },
  { score: 85, tier: 2, label: "两支鱼尾银簪" },
  { score: 75, tier: 1, label: "一支鱼尾银簪" },
]);

// 大阵仗定星判定：四样（≤3 菜 + 1 酒）各占 25%，由各项 cook.score 均值定档。
// 输入为真实结算出的分数数组（调用方必须传 cookMeal 实际 cook.score，只认阶段激活后指定地点的菜——闸在调用侧）。
export function pinTierForScores(scores) {
  // 三段评鉴口径（调度复核修）：不限定颗数——余味游历线三段各一道达标菜即三颗判档；
  // 非空有限分数组求均值，照 PIN_TIERS 分数线判档，零颗/含非有限值不判。
  if (!Array.isArray(scores) || !scores.length || scores.some((v) => !Number.isFinite(v))) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  for (const { score, tier } of PIN_TIERS) {
    if (avg >= score) return tier;
  }
  return 0;
}

// ── 大阵仗定星（COOK-8）：主菜/汤/小吃/酒水四线各占 25%，缺一不可用总分凑 ──
export const GRAND_LINES = Object.freeze(["主菜", "汤", "小吃", "酒水"]);

// lines: { 主菜, 汤, 小吃, 酒水 } 各线实际呈菜分（cook.score 事实快照）；
// riceWineSweetBonus：米酒配甜事实成立时小吃线 +10（SU_TANG_RICE_WINE_SWEET_BONUS，消费方传入），封顶 100。
// 任一线缺失/非有限→0 不判档（四线各 25% 是硬结构，不许三菜一酒凑数、不许总分拆账）。
export function pinTierForGrand(lines, { riceWineSweetBonus = 0 } = {}) {
  if (!lines || typeof lines !== "object") return 0;
  const scores = GRAND_LINES.map((k) => Number(lines[k]));
  if (scores.some((v) => !Number.isFinite(v) || v <= 0)) return 0;
  const snackIdx = GRAND_LINES.indexOf("小吃");
  if (riceWineSweetBonus > 0) scores[snackIdx] = Math.min(100, scores[snackIdx] + riceWineSweetBonus);
  const avg = scores.reduce((a, b) => a + b, 0) / GRAND_LINES.length;
  for (const { score, tier } of PIN_TIERS) {
    if (avg >= score) return tier;
  }
  return 0;
}

export function readYuweiStars(varTree) {
  const raw = varTree?.世界?.灶艺?.余味星 || {};
  return {
    tier: Math.max(0, Math.min(3, Math.round(Number(raw.tier) || 0))),
    pinned: Array.isArray(raw.pinned) ? raw.pinned : [],
  };
}

// 落账：tier 只升不降（设计稿验收红线），pinned 记录每次定星事实（day/avg/tier）。
export function awardYuweiStars(varTree, { tier, avg, day }) {
  const cur = readYuweiStars(varTree);
  const nextTier = Math.max(cur.tier, Math.round(Number(tier) || 0));
  const pinned = [...cur.pinned, { day, avg: Math.round(Number(avg) || 0), tier: nextTier }].slice(-20);
  return { tier: nextTier, pinned };
}
