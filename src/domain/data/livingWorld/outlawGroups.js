// BATTLE-2 十二路川康暗流：权威势力秩序挤出来的灰色小团体，作轻量 subFaction 标签，
// 不占主势力声誉槽位，给市井恶行的坏人池与过路恶徒现生成供数。
// crimes 用 streetCrime 的恶行类型 id；rivals 是见义勇为时涨声誉的敌对权威势力（须是 FACTIONS 正名）；
// feuds 是不共戴天的另一路暗流；blackMarketFlag 是助纣为虐得手后摸到的黑市识路旗。

export const HAN_POOL = Object.freeze({
  surnames: Object.freeze(["刘", "赵", "王", "张", "周", "胡", "邓", "罗", "赖", "苟", "谭", "廖"]),
  nicknames: Object.freeze(["癞子", "壳宝", "驼背", "豁嘴", "独眼", "歪脖", "麻子", "瘸腿", "酒糟", "耗子", "黑皮", "烂牙", "油嘴", "铁拐", "半仙"]),
});

export const KHAM_POOL = Object.freeze({
  surnames: Object.freeze(["扎西", "多吉", "洛桑", "尼玛", "格桑", "巴桑", "顿珠", "阿旺"]),
  nicknames: Object.freeze(["断耳", "黑牙", "疯狗", "铁腿", "冻手", "瞎眼", "疤脸"]),
});

const g = (spec) => Object.freeze({ ...spec, bases: Object.freeze(spec.bases), crimes: Object.freeze(spec.crimes), rivals: Object.freeze(spec.rivals || []), feuds: Object.freeze(spec.feuds || []), carry: Object.freeze(spec.carry || []) });

export const OUTLAW_GROUPS = Object.freeze([
  g({ id: "waiqianzi", label: "歪签子", kind: "黑化官差", pool: "han", levelCap: 2,
    lore: "盐茶私缉的编外黑差，拿破签子借查私货抄摊讹钱",
    bases: ["锦官城", "天都镇", "打箭炉"], crimes: ["coerce", "ruffian", "oppress"],
    rivals: ["锦官城", "打箭炉"], blackMarketFlag: "jinguan_blackmarket_known", carry: [{ name: "破火签", category: "misc", quality: "白" }, { name: "铁尺", category: "weapon", quality: "绿" }] }),
  g({ id: "wulagui", label: "乌拉鬼", kind: "土司恶仆", pool: "kham", levelCap: 3,
    lore: "替土司逼债催粮的凶悍土兵，背地被牧民骂作乌拉鬼",
    bases: ["鱼定土司", "鱼定村", "大草甸"], crimes: ["oppress", "robbery"],
    rivals: [], feuds: ["hongsuizi"], carry: [{ name: "精钢牛皮鞭", category: "weapon", quality: "绿" }, { name: "土司银牌", category: "accessory", quality: "蓝" }, { name: "催粮木牌", category: "misc", quality: "白" }] }),
  g({ id: "xuebangbang", label: "雪棒棒", kind: "纯马贼", pool: "kham", levelCap: 3,
    lore: "破产马帮伙计与逃兵盘踞雪口，割马鞍抢盐茶，欺软怕硬",
    bases: ["打箭炉", "雅江", "大草甸"], crimes: ["robbery", "ruffian"],
    rivals: ["康巴马帮", "黑风寨"], carry: [{ name: "康巴马刀", category: "weapon", quality: "蓝" }, { name: "雪口护腕", category: "armor", quality: "绿" }] }),
  g({ id: "shuilaizi", label: "水癞子", kind: "水匪混混", pool: "han", levelCap: 2,
    lore: "沿江破产纤夫与码头滚刀肉，扒船顺货、强收泊船钱",
    bases: ["雅江", "玉泉寨", "焚风渡"], crimes: ["pickpocket", "harass", "ruffian"],
    carry: [{ name: "剔骨短刃", category: "weapon", quality: "绿" }, { name: "纤绳", category: "misc", quality: "白" }] }),
  g({ id: "dongsigu", label: "冻死骨", kind: "雪山弃徒", pool: "kham", levelCap: 3,
    lore: "偷练寒功冻坏经脉或倒卖药材被逐下山的弃徒，专抢采药人、卖假雪莲",
    bases: ["雪山派", "大草甸"], crimes: ["robbery", "coerce"],
    rivals: ["雪山派"], carry: [{ name: "残缺寒功心得", category: "book", quality: "蓝" }, { name: "雪山冰露", category: "consumable", quality: "绿" }] }),
  g({ id: "waidaoshi", label: "歪道士", kind: "青城外客", pool: "han", levelCap: 3,
    lore: "青城外门除名的俗家弟子，画假符看风水讹银子，给恶霸当带剑打手",
    bases: ["锦官城", "广汉", "天都镇"], crimes: ["oppress", "ruffian", "coerce"],
    rivals: ["青城派", "三星派"], blackMarketFlag: "jinguan_blackmarket_known", carry: [{ name: "青城青锋剑", category: "weapon", quality: "蓝" }, { name: "驱邪黄符", category: "consumable", quality: "绿" }] }),
  g({ id: "heizhimu", label: "黑指姆", kind: "唐门废炉众", pool: "han", levelCap: 3,
    lore: "唐门炸炉致残或偷卖毒料被逐的旁枝匠人，十指熏黑，专卖迷烟土雷",
    bases: ["蜀南唐堡", "雾隐寨"], crimes: ["robbery", "pickpocket"],
    rivals: ["唐门"], blackMarketFlag: "jinguan_blackmarket_known", carry: [{ name: "唐门震天雷", category: "consumable", quality: "蓝" }, { name: "迷烟筒", category: "consumable", quality: "绿" }] }),
  g({ id: "laikebao", label: "赖壳宝", kind: "丐帮别支", pool: "han", levelCap: 1,
    lore: "丐帮管不住的恶丐，赖在酒楼门口强讨恶要、碰瓷讹钱",
    bases: ["锦官城", "天都镇", "广汉"], crimes: ["ruffian", "pickpocket"],
    rivals: ["丐帮三星分舵"], blackMarketFlag: "gaibang_blackmarket_known", carry: [{ name: "青竹打狗棍", category: "weapon", quality: "绿" }, { name: "破碗", category: "misc", quality: "白" }] }),
  g({ id: "lanjingtong", label: "烂经筒", kind: "康区邪教", pool: "kham", levelCap: 3,
    lore: "借转经筒外壳灌掺毒迷汤，骗逃奴与绝症者交出田契家产",
    bases: ["琼隆古墟", "白塔", "丹霞城"], crimes: ["oppress", "coerce"],
    rivals: ["喇嘛庙", "萨迦世家", "古象雄苯门"], carry: [{ name: "鎏金转经筒", category: "accessory", quality: "蓝" }, { name: "秘制醒神散", category: "consumable", quality: "绿" }] }),
  g({ id: "saopeizi", label: "骚胚子", kind: "欢喜别院", pool: "han", levelCap: 2,
    lore: "欢喜教本宗不认的烂支，拿迷香调戏女客、设仙人跳",
    bases: ["锦官城", "天都镇", "丹霞城"], crimes: ["harass"],
    rivals: ["欢喜教", "百花门", "峨眉派"], blackMarketFlag: "tiandu_blackmarket_known", carry: [{ name: "合欢迷香", category: "consumable", quality: "绿" }, { name: "丝绸护心帕", category: "armor", quality: "绿" }] }),
  g({ id: "fengbeidou", label: "疯背篼", kind: "极端破坏者", pool: "han", levelCap: 3,
    lore: "被重税压垮的破产背夫极端派，背着黑火药炸栈道、烧盐仓、袭官商",
    bases: ["焚风渡", "雅江", "打箭炉"], crimes: ["ruffian", "robbery"],
    rivals: ["锦官城", "打箭炉", "康巴马帮", "鱼定土司府"], carry: [{ name: "精炼火药雷", category: "consumable", quality: "蓝" }, { name: "精铁背架", category: "armor", quality: "绿" }] }),
  g({ id: "hongsuizi", label: "红穗子", kind: "乡野义军", pool: "kham", levelCap: 3, grey: true,
    lore: "抗租抗税的汉藏草根义军，衣襟系红青稞穗，劫土司粮车分贫农，缺粮时也强征富商",
    bases: ["大草甸", "鱼定土司", "黑风寨"], crimes: ["coerce", "oppress"],
    rivals: ["鱼定土司府"], feuds: ["wulagui"], carry: [{ name: "百炼砍刀", category: "weapon", quality: "蓝" }, { name: "青稞行军丸", category: "consumable", quality: "绿" }] }),
]);

export const OUTLAW_BY_ID = Object.freeze(Object.fromEntries(OUTLAW_GROUPS.map((o) => [o.id, o])));
export const OUTLAW_LABELS = Object.freeze(OUTLAW_GROUPS.map((o) => o.label));

// 未写进任何暗流据点的地方，由沿路最常见的两路过路：水癞子、赖壳宝。
export const FALLBACK_GROUP_IDS = Object.freeze(["shuilaizi", "laikebao"]);

export function outlawGroupsAt(district) {
  const hits = OUTLAW_GROUPS.filter((o) => o.bases.includes(district));
  return hits.length ? hits : FALLBACK_GROUP_IDS.map((id) => OUTLAW_BY_ID[id]);
}

export function namePoolOf(group) {
  return group?.pool === "kham" ? KHAM_POOL : HAN_POOL;
}

const EXTRA_OUTLAW_NAME_RE = /(黑风寨山贼|地痞|山贼|马贼|水匪|土匪|劫匪|恶霸|响马|贼首|匪徒)$/;

export function isOutlawName(name) {
  if (!name || typeof name !== "string") return false;
  if (OUTLAW_LABELS.some((label) => name === label || name.startsWith(`${label}·`))) return true;
  return EXTRA_OUTLAW_NAME_RE.test(name);
}
