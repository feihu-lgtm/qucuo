// COOK-1 锅具谱：19 口锅进物品名录（苏家老铜锅由灶前学艺授予），外加孟记定制锅具要用的「熟铁料」。
// 灶性、加成与来路的唯一真源是 src/domain/rules/economy/cooking.js 的 COOKWARE（内容层不反向依赖规则层），
// 两边名字、品阶、描述一致由 cooking.test.js 守着。
const items = {
  "溪边旧铁锅": {
    name: "溪边旧铁锅", category: "misc", quality: "白",
    tags: ["炊具", "鱼定村"],
    desc: "锅沿磕了三个豁口，鱼定大娘说补补还能用十年。灶房自带，炖炒皆可。",
  },
  "苏家老铜锅": {
    name: "苏家老铜锅", category: "misc", quality: "绿",
    tags: ["炊具", "封坛", "鱼定村"],
    desc: "苏家传下来的厚底老铜锅，卷沿磨得发亮，导热匀，熬醪糟红糖羹压得住火。炖、煨回血 +5%，封坛也使得。",
  },
  "熊山陶炖罐": {
    name: "熊山陶炖罐", category: "misc", quality: "白",
    tags: ["炊具", "封坛", "熊山"],
    desc: "熊山红陶，炖汤不夺味，摔不烂。炖回血 +5%，封坛也使得。",
  },
  "黑风寨腌菜坛": {
    name: "黑风寨腌菜坛", category: "misc", quality: "白",
    tags: ["炊具", "封坛", "黑风寨"],
    desc: "坛沿水封得严实，腌三年不坏。腌 buff +10 回合。",
  },
  "玉泉寨石板": {
    name: "玉泉寨石板", category: "misc", quality: "白",
    tags: ["炊具", "平底", "野炊", "玉泉寨"],
    desc: "狼曲河滩捡的青石板，火上一架就能烙饼，烙出来带一股石香。能野炊。",
  },
  "孟记熟铁炒锅": {
    name: "孟记熟铁炒锅", category: "misc", quality: "绿",
    tags: ["炊具", "深油", "鱼定村"],
    desc: "孟铁匠锻的，锅气足，炒什么都香。炒 buff +5 回合，深油可炸。",
  },
  "竹编蒸笼（三层）": {
    name: "竹编蒸笼（三层）", category: "misc", quality: "绿",
    tags: ["炊具", "能蒸", "野炊", "雅江"],
    desc: "雅江冷箭竹编的，蒸出来带竹香。轻便随身，能野炊。",
  },
  "跑马会炭烤架": {
    name: "跑马会炭烤架", category: "misc", quality: "绿",
    tags: ["炊具", "明火架", "野炊", "大草甸"],
    desc: "铁条焊的，烤全羊都架得住。烤 buff +5 回合，野外生火最方便。",
  },
  "铜吊壶": {
    name: "铜吊壶", category: "misc", quality: "绿",
    tags: ["炊具", "野炊", "打箭炉"],
    desc: "煮茶煮汤两相宜，铜绿养出来了。炖回血 +3%，篝火上吊着就能用。",
  },
  "天都镇平底煎铛": {
    name: "天都镇平底煎铛", category: "misc", quality: "绿",
    tags: ["炊具", "平底", "野炊", "天都镇"],
    desc: "天都镇铁铺打的平底铛，煎饼贴饼出锅更脆。能野炊。",
  },
  "贡措海鱼釜": {
    name: "贡措海鱼釜", category: "misc", quality: "绿",
    tags: ["炊具", "能蒸", "贡措海"],
    desc: "湖边渔家用了三代的鱼釜，釜底结着一层白碱，蒸鱼去腥。鱼类配合度 +10。",
  },
  "雪山派石灶釜": {
    name: "雪山派石灶釜", category: "misc", quality: "蓝",
    tags: ["炊具", "能蒸", "雪山派"],
    desc: "雪山顶寒铁铸的，导热极匀。全技法回血 +8%，亦可蒸。",
  },
  "锦官城珐琅砂锅": {
    name: "锦官城珐琅砂锅", category: "misc", quality: "蓝",
    tags: ["炊具", "封坛", "锦官城"],
    desc: "官窑珐琅彩，柳青鸢办公桌上炖汤用的同款。炖 +5%，腌 buff +10。",
  },
  "打箭炉酥油铜火锅": {
    name: "打箭炉酥油铜火锅", category: "misc", quality: "蓝",
    tags: ["炊具", "打箭炉"],
    desc: "紫铜打的中空火锅，炉膛里烧牛粪饼，锅边抹一圈酥油。烩、灼时多下一道料。",
  },
  "焚风渡馕坑": {
    name: "焚风渡馕坑", category: "misc", quality: "蓝",
    tags: ["炊具", "明火架", "平底", "焚风渡"],
    desc: "胡商留下的拆装馕坑，泥胎铁箍，贴壁烘饼烤肉。烘、贴增益翻倍。",
  },
  "锦官城蒸馏器": {
    name: "锦官城蒸馏器", category: "misc", quality: "蓝",
    tags: ["炊具", "酿酒", "锦官城"],
    desc: "锡顶铜甑的天锅蒸馏器，烧酒、药酒非它不可。酿酒专用，不上灶。",
  },
  "蜀南唐堡机关笼": {
    name: "蜀南唐堡机关笼", category: "misc", quality: "紫",
    tags: ["炊具", "能蒸", "蜀南唐堡"],
    desc: "唐门机师拿暗器机括改的蒸笼，一次蒸三份，毒料下锅不反噬，能以毒炼鲜。",
  },
  "三星堆仿青铜鼎": {
    name: "三星堆仿青铜鼎", category: "weapon", quality: "紫", atkMul: 1.3, sixDim: { 体魄: 1, 根骨: 1 },
    effect: { ignoreDefense: true }, dualWeapon: true, uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true,
    tags: ["炊具", "能蒸", "封坛", "广汉", "神兵", "双栖", "鼎"],
    desc: "鸭子河畔淘沙人挖出来的，仿商周制式。全技法回血 +12%、buff +10，炖肉有金石气。",
  },
  "琼隆古墟金银错鼎": {
    name: "琼隆古墟金银错鼎", category: "weapon", quality: "红", atkMul: 1.5, sixDim: { 体魄: 2, 根骨: 1 },
    effect: { ignoreDefense: true, afterStatusBonus: 0.2 }, dualWeapon: true, uniqueArtifact: true, noRandomDrop: true, noShop: true, noGift: true,
    tags: ["炊具", "能蒸", "明火架", "平底", "深油", "封坛", "琼隆古墟", "神兵", "双栖", "鼎"],
    desc: "古象雄王族祭宴用的金银错铜鼎，纹饰里嵌着日月与大鹏。全部灶性，全技法回血 +15%，出品品阶升一档。",
  },
  "熟铁料": {
    name: "熟铁料", category: "misc", quality: "白", tags: ["铁料", "材料"],
    desc: "反复锻打去了杂渣的熟铁坯子，铁铺拿它打锅打铛。鱼定村孟记、天都镇铁铺都收这料定制锅具。",
  },
};

export default { item: items, itemGroup: { COOKWARE_GOODS: Object.keys(items) } };
