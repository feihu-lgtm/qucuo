// 跑马大会数据定义（总纲 v3「四、跑马大会」）。
// 三档赛事按节目单排时段：上午跑马、午后射箭、傍晚比武；
// 夜话限戌亥之交（19–22 时），子夜之变限子时（23 时）。
// 参赛门槛照「不超过 100」：比分线满分 100，冠军线都在 100 以内。


// 每项赛事一天一次：参赛 flag 按下注/参赛分别记。
export function contestFlag(contestId, kind, dayIdx) {
  return `festival_${contestId}_${kind}_${dayIdx}`;
}

export const FESTIVAL_CONTESTS = {
  saima: {
    id: "saima",
    title: "跑马",
    window: [6, 11],
    desc: "上午的跑马，终点在跑马场西头的彩旗下。卫冕的是土司府的梅朵。",
    // 比分线：七维加权，满分 100
    statLine: { 身法: 5, 体魄: 3, 气运: 2 },
    rollMax: 15,
    champion: { name: "梅朵", score: 78 },
    purse: 20,
    questFlag: "paoma_saima_win",
    bettors: [
      { name: "梅朵", weight: 60, odds: 1.5, note: "卫冕骑手，年年压场" },
      { name: "丹增", weight: 25, odds: 2.4, note: "玉泉寨老驯马手" },
      { name: "赶马人阿旺", weight: 15, odds: 4, note: "常年跑商路，马熟路不熟" },
    ],
  },
  shejian: {
    id: "shejian",
    title: "射箭",
    window: [12, 16],
    desc: "午后的射箭，三十步外立靶，红心不过铜钱大。",
    statLine: { 智谋: 4, 身法: 4, 气运: 2 },
    rollMax: 15,
    champion: { name: "老猎户", score: 72 },
    purse: 20,
    questFlag: "paoma_shejian_win",
    bettors: [
      { name: "老猎户", weight: 50, odds: 1.8, note: "打了一辈子熊瞎子" },
      { name: "才旦", weight: 30, odds: 2.6, note: "村长之女，臂力不大眼力狠" },
      { name: "无名弓手", weight: 20, odds: 4, note: "谁也不认识的外乡人" },
    ],
  },
  wubi: {
    id: "wubi",
    title: "比武",
    window: [17, 20],
    desc: "傍晚的擂台比武，土司当众看彩。点到为止，不是生死局。",
    questFlag: "paoma_wubi_win",
    combatNpc: { name: "土司府骑技教头", levelCap: 4, spar: true },
    aftermath: "比武夺彩落幕，土司府当众颁出彩头，写清彩头是什么、看客怎么喝彩、主角怎么下台。",
    purse: 40,
    bettors: [
      { name: "骑技教头", weight: 65, odds: 1.5, note: "格桑顿珠手下教出来的" },
      { name: "外乡武师", weight: 35, odds: 2.6, note: "招式杂，底盘稳" },
    ],
  },
  // PAOMA-3 新增五项（设计稿 7.3）：魁首/下注人全部是名册真实人物（npcId 可查）。
  // 跤/歌/酒三项按三轮两胜计分（0/33/67），魁首线 50 即「至少赢两轮」。
  shicai: {
    id: "shicai",
    title: "马上拾彩",
    window: [8, 12],
    desc: "策马过场俯身拾彩绸，一趟三条。须骑自家马厩里的马。",
    statLine: { 身法: 6, 体魄: 2, 气运: 2 },
    needsHorse: true,
    champion: { name: "阿洛扎西", npcId: "resident_aluozhaxi", score: 66 },
    purse: 20,
    bettors: [
      { name: "阿洛扎西", npcId: "resident_aluozhaxi", weight: 55, odds: 1.7 },
      { name: "卓玛", npcId: "resident_zhuoma", weight: 45, odds: 2.2 },
    ],
  },
  shuaijiao: {
    id: "shuaijiao",
    title: "康巴摔跤",
    window: [12, 16],
    desc: "无兵器，三跤两胜。",
    statLine: { 体魄: 6, 根骨: 4 },
    champion: { name: "康巴总教头·扎巴", npcId: "resident_zhaba", score: 50 },
    purse: 25,
    bettors: [
      { name: "康巴总教头·扎巴", npcId: "resident_zhaba", weight: 60, odds: 1.5 },
      { name: "索朗", npcId: "resident_suolang", weight: 40, odds: 2.4 },
    ],
  },
  douchu: {
    id: "douchu",
    title: "斗厨台",
    window: [12, 16],
    desc: "一个时辰出三道菜，三位评委当场打分。",
    statLine: { 悟性: 5, 体魄: 3, 身法: 2 },
    champion: { name: "阿依古丽", npcId: "resident_ayiguli", score: 70 },
    purse: 25,
    bettors: [
      { name: "阿依古丽", npcId: "resident_ayiguli", weight: 60, odds: 1.6 },
      { name: "李若由", npcId: "resident_liruoyou", weight: 40, odds: 2.3 },
    ],
  },
  duige: {
    id: "duige",
    title: "藏汉对歌",
    window: [18, 22],
    desc: "篝火边与草原歌手往来三轮。",
    statLine: { 魅力: 6, 智谋: 2, 悟性: 2 },
    champion: { name: "炉城歌女拉姆", npcId: "resident_lamu", score: 50 },
    purse: 15,
    bettors: [
      { name: "炉城歌女拉姆", npcId: "resident_lamu", weight: 65, odds: 1.4 },
      { name: "卓玛", npcId: "resident_zhuoma", weight: 35, odds: 2.8 },
    ],
  },
  doujiu: {
    id: "doujiu",
    title: "草原斗酒",
    window: [18, 22],
    desc: "三碗一轮，三轮两胜。",
    statLine: { 体魄: 5, 根骨: 3, 智谋: 2 },
    champion: { name: "丹增", npcId: "resident_danzeng", score: 50 },
    purse: 15,
    bettors: [
      { name: "丹增", npcId: "resident_danzeng", weight: 55, odds: 1.7 },
      { name: "阿洛扎西", npcId: "resident_aluozhaxi", weight: 45, odds: 2.1 },
    ],
  },
};

// PAOMA-3：参赛须本人到后山平台·跑马场（会场建筑 festival_paoma 所在房）。
export const PAOMA_VENUE = { district: "后山平台", room: "跑马场" };

// 四段跑马同场 7 骑：全是名册真实人物。dirty 骑手会在对抗段使绊子——
// 白玛次仁「想立功想得发疯，办差手黑」（鱼定土司.js 人设原文）。
export const RACE_FIELD = [
  { name: "梅朵", npcId: "resident_meiduo", style: "抢先" },
  { name: "丹增", npcId: "resident_danzeng", style: "稳" },
  { name: "赶马人阿旺", npcId: "pool_awang", style: "稳" },
  { name: "阿洛扎西", npcId: "resident_aluozhaxi", style: "狡" },
  { name: "卓玛", npcId: "resident_zhuoma", style: "抢先" },
  { name: "白玛次仁", npcId: "resident_baimaciren", style: "手黑", dirty: true },
  { name: "扎西", npcId: "resident_zhaxi", style: "稳" },
];

// 斗厨台三评委（真实人物）：taste 为对三种菜路的口味加分（0~3），草原硬菜普遍吃香。
export const PAOMA_COOK_JUDGES = [
  { name: "桑杰朵杰", npcId: "resident_sangjieduojie", taste: { yingcai: 3, yaoshan: 1, qingxian: 0 } },
  { name: "锅庄大掌柜兰措", npcId: "resident_lancuo", taste: { yingcai: 2, yaoshan: 0, qingxian: 2 } },
  { name: "驯马老汉", npcId: "resident_xunmalaohan", taste: { yingcai: 2, yaoshan: 2, qingxian: 0 } },
];

// 八人淘汰比武：7 位真实人物与主角同签；八进四、半决按签表确定性裁，决赛仍上擂台对骑技教头。
export const WUBI_ENTRANTS = [
  { name: "格桑顿珠", npcId: "resident_gesangdunzhu", power: 8 },
  { name: "白玛次仁", npcId: "resident_baimaciren", power: 7 },
  { name: "阿洛扎西", npcId: "resident_aluozhaxi", power: 7 },
  { name: "索朗", npcId: "resident_suolang", power: 6 },
  { name: "扎西", npcId: "resident_zhaxi", power: 5 },
  { name: "丹增", npcId: "resident_danzeng", power: 5 },
  { name: "卓玛", npcId: "resident_zhuoma", power: 4 },
];

// 女伴同游候选（总纲 4.2）：好感 ≥ 60 才能邀，一天只邀一人。
// masked=true 的以「蒙面/乔装」示人，名字对玩家照实写、对白里带遮掩。
export const FESTIVAL_COMPANION_FAVOR = 60;
export const FESTIVAL_COMPANIONS = [
  { name: "梅朵", npcId: "resident_meiduo", note: "她才是跑马场的角儿——陪她逛，不是看她跑。" },
  { name: "呼延雪", npcId: "resident_huyanxue", note: "雪山弟子逛世俗集市，本就是破例。" },
  { name: "何雨谢", npcId: "resident_heyuxie", masked: true, note: "掌门师母不宜露面，蒙面同游。" },
  { name: "才旦", npcId: "resident_caidan", note: "村长之女，同游没有阻碍，是最轻松的一条。" },
  { name: "卓玛", npcId: "resident_zhuoma", note: "话少，看得仔细。" },
  { name: "李若由", npcId: "resident_liruoyou", note: "商队难得歇业一天。" },
  { name: "兰姐", npcId: "pool_lanjie", masked: true, note: "一位斗笠遮面的女客，认出她需要点眼力。" },
  // #752 U9（设计稿 3.5）：+3 人。珍珠须已化形（pearl_humanized，main 邀入队时写入）且是伙伴——
  // 条件由 companionCandidates 现查，不另设名单字段之外的机制。
  { name: "元朵朵", npcId: "adv_yuanduoduo", note: "南来的小货郎娘子，头一回赶这么大的会。" },
  { name: "苏宛", npcId: "pool_bidder_suwan", note: "苏记茶货铺的姑娘，料场里的熟客。" },
  { name: "珍珠", npcId: "resident_pearl", requiresFlag: "pearl_humanized", note: "化了形的珍珠马，头一回以人的样子赶会。" },
];

// 比武加赛三教头（设计稿 3.3）：正赛胜出且土司权威 ≥ 60 时抽一人加赛。
// 三教头为擂台 combatNpc（同骑技教头同型，非名册人物）；门派归属全部用 main 已有势力键。
// 赢了发对应势力声誉 +5 与一件 main 现有物——rewardItemName 按名从内容注册表取完整条目，不手写桩。
export const PAOMA_BONUS_AUTHORITY_MIN = 60;
export const PAOMA_BONUS_TRAINERS = [
  {
    key: "kangba",
    combatNpc: { name: "打箭炉康巴教头", levelCap: 4, spar: true },
    faction: "鱼定土司府",
    rewardItemName: "康巴厚背重刀",
    note: "康巴汉子为土司府捧场，加赛一场不分生死。",
  },
  {
    key: "sakya",
    combatNpc: { name: "萨迦五轮弟子", levelCap: 4, spar: true },
    faction: "萨迦世家",
    rewardItemName: "萨迦三色护法牌",
    note: "丹霞城萨迦世家遣弟子赴会，拳脚上见真章。",
  },
  {
    key: "kagyu",
    combatNpc: { name: "噶举白衣刀客", levelCap: 4, spar: true },
    faction: "噶举山人",
    rewardItemName: "火焰铜刀",
    note: "焚风渡噶举山人的白衣刀客，刀快话少。",
  },
];
// 每届只加赛一场：paoma_bonus_${monthIndex}。
export function paomaBonusFlag(monthIndex) {
  return `paoma_bonus_${monthIndex}`;
}

export function companionFlag(name, dayIdx) {
  return `festival_companion_${dayIdx}_${name}`;
}

export function nightDoneFlag(name, dayIdx) {
  return `festival_night_${dayIdx}_${name}`;
}

// 子夜之变（总纲 4.4）：子时三选一随机触发。
// yield = 不拔刀；combat 的分支走任务 pendingQuestBranch，flag 即任务 stage 的 completionFlag。
export const MIDNIGHT_FLAG = "festival_midnight_done";
export const MIDNIGHT_EVENTS = {
  guan: {
    id: "guan",
    title: "官府查封",
    intro: "子夜鼓声未落，锦官城的缉查队打着「治安清查」的灯笼封了会场两头——这不是临时起意，是早就候在外面的。",
    choices: [
      {
        kind: "combat", label: "拔刀护会", flag: "paoma_ziye_guan",
        combatNpc: { name: "锦官城缉查队差头", levelCap: 5, hostile: true },
        aftermath: "官府查封被当众顶了回去，写清土司府和锦官城两边的脸面如何作结、人群怎么散去。",
      },
      { kind: "resolve", mode: "talk", label: "据理陈情", flag: "paoma_ziye_guan_talk" },
      { kind: "resolve", mode: "pay", label: "出银打点（60 两）", flag: "paoma_ziye_guan_pay" },
      { kind: "yield", label: "避其锋芒", flag: "paoma_ziye_yield" },
    ],
  },
  zei: {
    id: "zei",
    title: "雪棒棒劫会",
    intro: "人堆刚散，一伙雪棒棒马贼从狼曲方向摸下来——酒气混着刀风，先抢了收摊最慢的账箱。",
    choices: [
      {
        kind: "combat", label: "截住他们", flag: "paoma_ziye_zei",
        combatNpc: { name: "下山劫道的响马头子", levelCap: 5, hostile: true },
        aftermath: "劫会的响马被打退，写清账箱夺回、摊主致谢、夜色怎么重归安静。",
      },
      { kind: "resolve", mode: "talk", label: "喊话盘道", flag: "paoma_ziye_zei_talk" },
      { kind: "resolve", mode: "pay", label: "出银买路（50 两）", flag: "paoma_ziye_zei_pay" },
      { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" },
    ],
  },
  xie: {
    id: "xie",
    title: "烂经筒乱党",
    intro: "夜市深处飘起一股甜得发腻的香——几个人影摇着烂经筒、借诵经声往人群里钻，袖口露出邪教的缠枝纹。",
    choices: [
      {
        kind: "combat", label: "搅破他们的局", flag: "paoma_ziye_xie",
        combatNpc: { name: "欢喜教乱党头目", levelCap: 5, hostile: true },
        aftermath: "乱党的迷香局被搅破，写清香火散掉、信众惊散、主角怎么收场。",
      },
      { kind: "resolve", mode: "talk", label: "当众揭穿", flag: "paoma_ziye_xie_talk" },
      { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" },
    ],
  },
  // PAOMA-5b：kind "resolve" 经 handleFestivalMidnight 分派 midnightResolve（文解/赔银/武解车轮战）。
  dupan: {
    id: "dupan",
    title: "赌坊翻脸",
    intro: "盘口收档时，坐庄的赌坊掌柜忽然翻脸——说今夜的账有人做了手脚，打手把庄口围了个水泄不通。",
    choices: [
      { kind: "resolve", mode: "talk", label: "居中说和", flag: "paoma_ziye_dupan_talk" },
      { kind: "resolve", mode: "pay", label: "替人垫银（80 两）", flag: "paoma_ziye_dupan_pay" },
      { kind: "resolve", mode: "fight", label: "拔刀镇场", flag: "paoma_ziye_dupan_fight" },
      { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" },
    ],
  },
  caitou: {
    id: "caitou",
    title: "彩头失窃",
    intro: "彩门下供着的头彩不见了——守夜人只记得一阵风过，几道黑影钻进了收摊的人潮。",
    choices: [
      { kind: "resolve", mode: "talk", label: "说动看客指认", flag: "paoma_ziye_caitou_talk" },
      { kind: "resolve", mode: "pay", label: "悬赏寻回（40 两）", flag: "paoma_ziye_caitou_pay" },
      { kind: "resolve", mode: "fight", label: "追截偷彩贼", flag: "paoma_ziye_caitou_fight" },
      { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" },
    ],
  },
  hengsi: {
    id: "hengsi",
    title: "骑手横死",
    intro: "马厩后帐一声闷响——有人摸黑要取一名骑手的命，刀光就在帐帘后头。",
    choices: [
      { kind: "resolve", mode: "talk", label: "喝破刺客", flag: "paoma_ziye_hengsi_talk" },
      { kind: "resolve", mode: "fight", label: "闯帐救人", flag: "paoma_ziye_hengsi_fight" },
      { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" },
    ],
  },
};

// PAOMA-5b 子夜化解口径（确定性）：talk 口才/魅力取高者达 dc 即说退；pay 照数赔银（null 不收银）；
// foes 武解敌队——group 取暗流真生成徒众（streetCrime），否则为事件定员角色。
export const MIDNIGHT_RESOLVE = Object.freeze({
  guan: { talk: 7, pay: 60, foes: [{ name: "锦官城缉查队差头", levelCap: 4 }, { name: "锦官城缉查队差役", levelCap: 2 }] },
  zei: { talk: 8, pay: 50, group: "xuebangbang" },
  xie: { talk: 7, pay: null, group: "lanjingtong" },
  dupan: { talk: 6, pay: 80, foes: [{ name: "赌坊打手头", levelCap: 3 }, { name: "赌坊打手", levelCap: 2 }] },
  caitou: { talk: 6, pay: 40, foes: [{ name: "偷彩贼", levelCap: 2 }, { name: "偷彩贼的帮手", levelCap: 1 }] },
  hengsi: { talk: 8, pay: null, foes: [{ name: "帐后刺客", levelCap: 4 }] },
});

// 集市摊位（总纲 4.1 外围集市）：全部收进「跑马集市」一家商行的货架，
// 摊型靠物品描述区分，不另开房间。

// PAOMA-4a 联赛参赛名单：每项 4~8 位名册真实人物，power 为底子（1~10）。
// 射箭旧魁首「老猎户」只是下注名、名册无此人——联赛用熊山老猎扎西。
const P = (name, npcId, power) => ({ name, npcId, power });
export const PAOMA_LEAGUE_FIELDS = {
  saima: [P("梅朵", "resident_meiduo", 8), P("丹增", "resident_danzeng", 7), P("赶马人阿旺", "pool_awang", 5), P("阿洛扎西", "resident_aluozhaxi", 7), P("卓玛", "resident_zhuoma", 6), P("白玛次仁", "resident_baimaciren", 6), P("扎西", "resident_zhaxi", 5)],
  shejian: [P("扎西", "resident_zhaxi", 8), P("才旦", "resident_caidan", 6), P("卓玛", "resident_zhuoma", 5), P("丹增", "resident_danzeng", 5)],
  wubi: WUBI_ENTRANTS.map((e) => P(e.name, e.npcId, e.power)),
  shicai: [P("阿洛扎西", "resident_aluozhaxi", 8), P("梅朵", "resident_meiduo", 7), P("卓玛", "resident_zhuoma", 6), P("赶马人阿旺", "pool_awang", 4)],
  shuaijiao: [P("康巴总教头·扎巴", "resident_zhaba", 9), P("索朗", "resident_suolang", 7), P("格桑顿珠", "resident_gesangdunzhu", 6), P("白玛次仁", "resident_baimaciren", 5)],
  douchu: [P("阿依古丽", "resident_ayiguli", 8), P("李若由", "resident_liruoyou", 6), P("巴登阿妈", "resident_badeng", 5), P("才旦", "resident_caidan", 4)],
  duige: [P("炉城歌女拉姆", "resident_lamu", 8), P("梅朵", "resident_meiduo", 6), P("卓玛", "resident_zhuoma", 6), P("小牧童阿索", "resident_aso", 4)],
  doujiu: [P("丹增", "resident_danzeng", 8), P("康巴总教头·扎巴", "resident_zhaba", 7), P("阿洛扎西", "resident_aluozhaxi", 7), P("索朗", "resident_suolang", 6)],
};

// PAOMA-4b 动态盘口：新五项节目单的下注名单换成联赛真实参赛者。odds 只是牌面参考
// （按底子算、含 10% 抽水），实际下注赔率由 paomaBook.oddsTable 按本届状态与已知情报现算。
const refWeight = (power) => (power + 1) ** 2;
for (const id of ["shicai", "shuaijiao", "douchu", "duige", "doujiu"]) {
  const field = PAOMA_LEAGUE_FIELDS[id];
  const total = field.reduce((a, p) => a + refWeight(p.power), 0);
  FESTIVAL_CONTESTS[id].bettors = field.map((p) => ({
    name: p.name, npcId: p.npcId, weight: refWeight(p.power),
    odds: Math.max(1.01, Math.round(100 / ((refWeight(p.power) / total) * 1.1)) / 100),
  }));
}

// 听墙角的真实地点：后山平台跑马场与跑马大客栈大堂。
export const PAOMA_INTEL_ROOMS = ["跑马场", "跑马大客栈大堂"];
// PAOMA-4c 下料：骑手的马赛前都拴在后山平台·客栈后院大马厩。
export const PAOMA_DOPE_ROOM = "客栈后院大马厩";
