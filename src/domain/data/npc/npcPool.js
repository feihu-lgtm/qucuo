// 游走 NPC 池：每天按权重随机出现在各据点，营造活世界感
// routineWeights：各据点出现概率权重（0-100），总和不必为100，按比例采样
// timeSlot：[最早出场时间百分比, 最晚收场时间百分比]，time%100 在此区间内才可能出现
// personality：注入 system prompt 的简短性格描述，AI 据此生成对话

import { seededRand, weightedSample } from "../../../utils/seededRandom.js";

export const NPC_POOL = [
  // ── 商旅人口 ──
  {
    id: "pool_zhang_shang", name: "张商人", brief: "走南闯北的布料商",
    gender: "男",
    title: "走南闯北的布料商",
    archetype: "opportunist",
    archetypeLabel: "精明随和",
    faction: "行商",
    homeDistrict: "天都镇",
    lifeHistory: "他常年背着布样在天都镇、玉泉寨和鱼定村之间往返，哪里的蜀锦紧俏、哪里的粗布滞销，他一清二楚。他嘴严，打听来的消息只说三分。",
    fullBio: "他常年背着布样在天都镇、玉泉寨和鱼定村之间往返，哪里的蜀锦紧俏、哪里的粗布滞销，他一清二楚。他嘴严，打听来的消息只说三分。生人找他买布，他先报个高价看人；熟客来了，他把压箱底的好料子都翻出来。",
    likes: "新到的蜀锦花样、爽快的熟客、路上的好天气",
    hobby: "每到一处先摸摸当地人身上的布料，猜它的产地",
    tradeStyle: "习惯性砍价，也容许别人砍；买卖成了，常多送一尺零头",
    kungfu: {
      school: "行商短匕",
      moves: [
        { name: "短匕护身", desc: "精铁短匕快刺" },
        { name: "布匹缠身", desc: "抖开布匹缠住对手" },
        { name: "侧身避让", desc: "侧身让开来招" },
        { name: "歇脚喘息", desc: "找个地方歇脚，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "铜框单边镜", quality: "蓝", desc: "看布料经纬时戴的单片镜", slot: "equipment" },
        { name: "精铁护腕", quality: "绿", desc: "背布样磨肩时戴的护腕", slot: "equipment" },
      ],
      sundries: [
        { name: "大集状元红绸", desc: "压箱底的一匹红绸，说要卖给办喜事的人家", slot: "bag" },
        { name: "马帮醒神油", desc: "赶长路时抹太阳穴的醒神油", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "精明随和，习惯性砍价，消息灵通但嘴严，对生人先戒备后热络",
    routineWeights: { 天都镇: 40, 玉泉寨: 35, 鱼定村: 25 },
    timeSlot: [15, 85],
  },
  {
    id: "pool_hua_sao", name: "花嫂", brief: "卖糌粑的藏族妇人",
    gender: "女",
    title: "卖糌粑的藏族妇人",
    archetype: "gentle",
    archetypeLabel: "热情豪爽",
    faction: "散户",
    homeDistrict: "鱼定村",
    lifeHistory: "她挑着糌粑担子走村串镇，嗓门大、笑声更大。她的儿子在雪山派做外门弟子，她逢人便要夸两句，夸完又叹口气说山上冷。",
    fullBio: "她挑着糌粑担子走村串镇，嗓门大、笑声更大。她的儿子在雪山派做外门弟子，她逢人便要夸两句，夸完又叹口气说山上冷。她的糌粑捏得结实，路过的脚夫都爱买她的；遇上手头紧的，她也肯赊。",
    likes: "儿子从雪山派捎来的口信、晴天的集市、爱说笑的客人",
    hobby: "收摊后坐在路边给儿子缝护膝",
    tradeStyle: "价钱实在，从不缺斤短两；跟她说几句雪山派的好话，她多给一团",
    kungfu: {
      school: "担子棍法",
      moves: [
        { name: "扁担横扫", desc: "扁担横扫下盘" },
        { name: "泼辣喝骂", desc: "一通骂声，令敌心神动摇" },
        { name: "担子挡身", desc: "举起担子挡下来招" },
        { name: "糌粑回力", desc: "啃一口糌粑，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "格桑花染布衣", quality: "绿", desc: "她赶集时穿的花布衣", slot: "equipment" },
        { name: "铜铃竹哨", quality: "绿", desc: "挑担时挂着叫卖的铜铃", slot: "equipment" },
      ],
      sundries: [
        { name: "老孙饭馆的糌粑", desc: "担子里剩下的糌粑", slot: "bag" },
        { name: "雪山姜枣干粮", desc: "准备捎给儿子的干粮", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "热情豪爽爱说笑，儿子在雪山派当外门弟子，骄傲又担心",
    routineWeights: { 鱼定村: 55, 天都镇: 30, 玉泉寨: 15 },
    timeSlot: [5, 65],
  },
  {
    id: "pool_da_hu", name: "大胡子朱四", brief: "商队头领，带队走货",
    gender: "男",
    title: "商队头领",
    archetype: "chivalrous",
    archetypeLabel: "粗豪重义",
    faction: "朱四商队",
    homeDistrict: "锦官城",
    lifeHistory: "他带着一支商队在锦官城、天都镇与鱼定村之间走货，满脸大胡子，嗓门像打雷。他手下管得严，私下却重义气，遇到强盗宁可绕路也不正面硬拼。",
    fullBio: "他带着一支商队在锦官城、天都镇与鱼定村之间走货，满脸大胡子，嗓门像打雷。他手下管得严，私下却重义气，遇到强盗宁可绕路也不正面硬拼。伙计们说跟朱四走货最踏实，他宁可少赚一趟，也不让一个伙计折在路上。",
    likes: "平安到站的货驮、守规矩的伙计、宽敞的官道",
    hobby: "扎营后挨个检查骡马的蹄铁",
    tradeStyle: "货价公道，不压价不抬价；伙计家里有难，他先垫钱",
    kungfu: {
      school: "商队护货刀",
      moves: [
        { name: "长刀开路", desc: "护商长刀横劈" },
        { name: "大嗓门喝退", desc: "一声大喝，令敌心生怯意" },
        { name: "货驮掩身", desc: "躲到货驮后避开来招" },
        { name: "干粮回力", desc: "啃一口干粮，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "马帮路引", quality: "绿", desc: "商队过关用的路引", slot: "equipment" },
        { name: "马帮硬皮褂", quality: "绿", desc: "走货时穿的硬皮褂", slot: "equipment" },
      ],
      sundries: [
        { name: "马帮干粮包", desc: "商队备的干粮", slot: "bag" },
        { name: "过路费钱袋", desc: "准备打点关卡的钱袋", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "粗豪直爽，手下管得严，私下重义气，遇到强盗绕路不正面冲突",
    routineWeights: { 锦官城: 35, 天都镇: 35, 鱼定村: 30 },
    timeSlot: [20, 80],
  },
  // ── 武林人口 ──
  {
    id: "pool_dao_scar", name: "刀疤镖师", brief: "脸上有刀疤的老镖师",
    gender: "男",
    title: "过气老镖师",
    archetype: "chivalrous",
    archetypeLabel: "冷峻仗义",
    faction: "散人",
    homeDistrict: "天都镇",
    lifeHistory: "他脸上一道刀疤从眉角斜到嘴边，当年走镖的事他从不提，只说现在不走镖了。他话少冷峻，可路上遇到有麻烦的人，总忍不住帮一把。",
    fullBio: "他脸上一道刀疤从眉角斜到嘴边，当年走镖的事他从不提，只说现在不走镖了。他话少冷峻，可路上遇到有麻烦的人，总忍不住帮一把。镖局里还有人记得他当年的名号；他自己只说，那是过去的事了。",
    likes: "安静的路、讲规矩的对手、一壶粗茶",
    hobby: "夜里在路边坐着擦拭旧兵器",
    tradeStyle: "不做买卖；帮了人也不要谢礼",
    kungfu: {
      school: "老镖师刀法",
      moves: [
        { name: "雁翎快斩", desc: "雁翎刀快斩" },
        { name: "冷眼慑人", desc: "冷眼一扫，令敌心生怯意" },
        { name: "旧镖步法", desc: "踏着旧镖步避开来招" },
        { name: "歇息回力", desc: "坐下歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "精铁护腕", quality: "绿", desc: "走镖时戴的旧护腕", slot: "equipment" },
        { name: "老兵烟斗", quality: "白", desc: "他歇脚时抽的烟斗", slot: "equipment" },
      ],
      sundries: [
        { name: "金疮药", desc: "随身备着的金疮药", slot: "bag" },
        { name: "马帮金创贴", desc: "帮人包扎用的金创贴", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "话少冷峻，但对遇到麻烦的人有帮一把的习惯，是过了气的好手",
    routineWeights: { 天都镇: 40, 锦官城: 35, 鱼定村: 25 },
    timeSlot: [10, 80],
  },
  {
    id: "pool_young_xia", name: "愣头侠客", brief: "年轻气盛的江湖人",
    gender: "男",
    title: "愣头侠客",
    archetype: "chivalrous",
    archetypeLabel: "冲动热血",
    faction: "散人",
    homeDistrict: "天都镇",
    lifeHistory: "他背着行囊闯江湖，自以为天下没有不平事管不了，常常一言不合就动手。碰壁多了，他也开始学着先问清楚再出手。",
    fullBio: "他背着行囊闯江湖，自以为天下没有不平事管不了，常常一言不合就动手。碰壁多了，他也开始学着先问清楚再出手。他输过很多场，每输一场都记在小本上，说是要一场场赢回来。",
    likes: "打抱不平、江湖传闻里的大侠、肯指点他的高手",
    hobby: "在路边对着树桩练剑",
    tradeStyle: "身上没几个钱，买东西从不还价；遇到不平事，倒贴钱也要管",
    kungfu: {
      school: "愣头青锋剑",
      moves: [
        { name: "青锋直刺", desc: "青锋剑直刺" },
        { name: "怒喝冲阵", desc: "怒喝着冲上前，令敌一时慌乱" },
        { name: "翻滚躲闪", desc: "就地一滚避开来招" },
        { name: "咬牙再战", desc: "咬牙站起，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "精铁护腕", quality: "绿", desc: "他攒钱买的护腕", slot: "equipment" },
        { name: "旧护身符", quality: "绿", desc: "离家时母亲塞给他的护身符", slot: "equipment" },
      ],
      sundries: [
        { name: "马帮金创贴", desc: "他常备的金创贴", slot: "bag" },
        { name: "马帮干粮包", desc: "路上的干粮", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "自以为是，容易冲动，但本质上是个热血少年，碰壁多了会成长",
    routineWeights: { 锦官城: 30, 天都镇: 35, 鱼定村: 20, 大草甸: 15 },
    timeSlot: [10, 90],
  },
  {
    id: "pool_gui_yin", name: "归隐剑客", brief: "不问江湖事的隐士",
    gender: "男",
    title: "不问江湖事的归隐剑客",
    archetype: "devoted",
    archetypeLabel: "淡泊宁静",
    faction: "散人",
    homeDistrict: "雪山派",
    lifeHistory: "他早已不问江湖事，在雪山派、后山平台与玉泉寨之间云游，话语里偶尔透出深意。他不轻易出手，一出手就稳。",
    fullBio: "他早已不问江湖事，在雪山派、后山平台与玉泉寨之间云游，话语里偶尔透出深意。他不轻易出手，一出手就稳。有人说他曾是名震一方的剑客，他只笑笑说认错人了。",
    likes: "山间的松风、安静的溪水、懂得收剑的人",
    hobby: "在山崖边静坐看云",
    tradeStyle: "身外之物看得淡，有人需要便送",
    kungfu: {
      school: "归隐剑法",
      moves: [
        { name: "松风一剑", desc: "一剑如松风拂过" },
        { name: "剑意慑心", desc: "剑意外放，令敌心神动摇" },
        { name: "守拙不动", desc: "守拙不动卸去来招" },
        { name: "静坐调息", desc: "静坐调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "达摩药堂念珠", quality: "绿", desc: "他静坐时捻的念珠", slot: "equipment" },
        { name: "旧铜镜", quality: "紫", desc: "他留在身边的一面旧铜镜", slot: "equipment" },
      ],
      sundries: [
        { name: "参须茶包", desc: "山间煮水用的参须茶包", slot: "bag" },
        { name: "薄荷醒神叶", desc: "静坐时嚼的薄荷叶", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "淡泊宁静，话语里偶尔透着深意，不轻易出手但一出手就稳",
    routineWeights: { 雪山派: 40, 后山平台: 35, 玉泉寨: 25 },
    timeSlot: [30, 70],
  },
  {
    id: "pool_lai_fang", name: "来访武者", brief: "慕名找雪山派切磋的剑客",
    gender: "男",
    title: "慕名访雪山派的剑客",
    archetype: "gentle",
    archetypeLabel: "谦逊好学",
    faction: "散人",
    homeDistrict: "雪山派",
    lifeHistory: "他慕名来雪山派切磋，见到同行就爱套近乎打听武学，身手实际上相当不错。他把每一场切磋都记在心里，回去再细细琢磨。",
    fullBio: "他慕名来雪山派切磋，见到同行就爱套近乎打听武学，身手实际上相当不错。他把每一场切磋都记在心里，回去再细细琢磨。雪山派弟子说，这人看着谦和，真动起手来一点也不含糊。",
    likes: "高手的指点、新学的招式、肯切磋的同行",
    hobby: "切磋后找个僻静处把对手的招式比划一遍",
    tradeStyle: "不爱做买卖，更愿意拿自己的心得换别人的心得",
    kungfu: {
      school: "来访剑客心法",
      moves: [
        { name: "素心剑合", desc: "剑势朴素中正，一剑合身而进。" },
        { name: "借力打力", desc: "横剑一挡，还留回敬一剑的余力。" },
        { name: "隔空点穴", desc: "剑气遥点，封人一穴。" },
        { name: "凝神静气", desc: "剑尖下垂，凝神静气。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "断耳牦牛角坠", quality: "绿", desc: "路上与人切磋赢来的牦牛角坠", slot: "equipment" },
        { name: "精铁护腕", quality: "绿", desc: "他练剑时戴的护腕", slot: "equipment" },
      ],
      sundries: [
        { name: "天麻提气散", desc: "切磋前服的药散", slot: "bag" },
        { name: "狼曲酥油炒面", desc: "上山前在狼曲镇买的炒面", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "谦逊好学，见到同行爱套近乎打听武学，身手实际上相当不错",
    routineWeights: { 雪山派: 45, 后山平台: 30, 锦官城: 25 },
    timeSlot: [15, 85],
    levelCap: 2,
  },
  // ── 市井人口 ──
  // 说书人陈七已从游走池移除，改为天都镇「天都行脚楼」固定驻场（见 residentGroup/天都镇.js），
  // 归属按任务文本「天都镇的说书人陈七」定据点，避免同一人在驻场表与游走池并存重复。
  {
    id: "pool_pian_zi", name: "油嘴小贩", brief: "卖杂货的行商小贩",
    gender: "男",
    title: "卖杂货的行商小贩",
    archetype: "opportunist",
    archetypeLabel: "嘴甜胆大",
    faction: "散人",
    homeDistrict: "天都镇",
    lifeHistory: "他挑着一担杂货走街串巷，嘴甜得像抹了蜜，什么都卖，什么都敢说。担子里有时会冒出几件来路不明的东西，问起来他就打哈哈。",
    fullBio: "他挑着一担杂货走街串巷，嘴甜得像抹了蜜，什么都卖，什么都敢说。担子里有时会冒出几件来路不明的东西，问起来他就打哈哈。天都镇、锦官城、广汉、打箭炉，处处都有他的熟客，也处处都有人想找他算账。",
    likes: "好卖的新货、爱听奉承的客人、跑得快的腿",
    hobby: "在集市角落数今天赚了多少",
    tradeStyle: "价钱随口报，看人下菜碟；担子里的稀罕货，从不说是哪来的",
    kungfu: {
      school: "小贩短匕",
      moves: [
        { name: "短匕偷袭", desc: "精铁短匕偷袭" },
        { name: "花言巧语", desc: "一通好话，令敌心神恍惚" },
        { name: "担子挡身", desc: "担子一横挡下来招" },
        { name: "溜之大吉", desc: "后撤喘口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "响铃铜钱串", quality: "绿", desc: "他叫卖时摇的铜钱串", slot: "equipment" },
        { name: "红绳铜哨", quality: "绿", desc: "招揽客人用的铜哨", slot: "equipment" },
      ],
      sundries: [
        { name: "核桃糕", desc: "担子上卖剩的核桃糕，自己先吃两块", slot: "bag" },
        { name: "半张欠条", desc: "不知谁欠他的半张欠条", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "嘴甜，什么都卖，什么都敢说，有时候会带点来路不明的东西",
    routineWeights: { 天都镇: 30, 锦官城: 25, 广汉: 20, 打箭炉: 15, 鱼定村: 10 },
    timeSlot: [10, 80],
  },
  {
    id: "pool_lao_qi", name: "乞丐老七", brief: "鱼定村一带的流浪汉",
    gender: "男",
    title: "鱼定村一带的流浪汉",
    archetype: "eccentric",
    archetypeLabel: "邋遢深藏",
    faction: "散人",
    homeDistrict: "鱼定村",
    lifeHistory: "他看起来邋遢，其实见多识广，曾是有来头的人，只是从不说过去。他在鱼定村、天都镇、玉泉寨和大草甸之间流浪，哪里有热饭就在哪里歇。",
    fullBio: "他看起来邋遢，其实见多识广，曾是有来头的人，只是从不说过去。他在鱼定村、天都镇、玉泉寨和大草甸之间流浪，哪里有热饭就在哪里歇。村里人给他一碗饭，他回一句话；那句话有时候比一碗饭值钱得多。",
    likes: "一碗热饭、晒太阳的墙根、不问他过去的人",
    hobby: "靠在墙根晒太阳，眯着眼看来往行人",
    tradeStyle: "不做买卖；给他一碗饭，他告诉你一件你不知道的事",
    kungfu: {
      school: "流浪棍法",
      moves: [
        { name: "破棍乱打", desc: "晒干青竹棍乱打" },
        { name: "装疯卖傻", desc: "装疯卖傻，令敌摸不着头脑" },
        { name: "就地一滚", desc: "就地一滚避开来招" },
        { name: "墙根歇息", desc: "靠着墙根歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "旧银长命锁", quality: "绿", desc: "不知从哪捡的长命锁，他说是自己小时候的", slot: "equipment" },
        { name: "旧护身符", quality: "绿", desc: "他从不离身的旧护身符", slot: "equipment" },
      ],
      sundries: [
        { name: "牦牛粪饼", desc: "讨来的粪饼，冬夜里烧来取暖", slot: "bag" },
        { name: "百味囊", desc: "讨来的零碎吃食都塞这个囊里", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "看起来邋遢，其实见多识广，曾经是有来头的人，不说过去",
    routineWeights: { 鱼定村: 40, 天都镇: 30, 玉泉寨: 20, 大草甸: 10 },
    timeSlot: [0, 100],
  },
  {
    id: "pool_xi_ban", name: "戏班旦角", brief: "戏班里的花旦",
    gender: "女",
    title: "戏班花旦",
    archetype: "lustful",
    archetypeLabel: "风情心深",
    faction: "戏班",
    homeDistrict: "锦官城",
    lifeHistory: "她是戏班里的花旦，风情万种但心机深，看人很准。她在锦官城有不少人脉，谁和谁有来往，她比谁都清楚。",
    fullBio: "她是戏班里的花旦，风情万种但心机深，看人很准。她在锦官城有不少人脉，谁和谁有来往，她比谁都清楚。台下的看客为她痴迷，她却只记得谁欠了她人情。",
    likes: "满堂的喝彩、锦官城的人脉、懂她的知音",
    hobby: "散场后对镜卸妆，顺便回想今天台下坐了谁",
    tradeStyle: "买东西爱讲价，卖人情却很大方；她的人情，迟早要还",
    kungfu: {
      school: "花旦水袖",
      moves: [
        { name: "水袖缠腕", desc: "水袖一甩缠住手腕" },
        { name: "眼波迷心", desc: "眼波一转，令敌心神恍惚" },
        { name: "回身闪避", desc: "台步回身避开来招" },
        { name: "对镜调息", desc: "对镜调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "赤金步摇", quality: "绿", desc: "她上台时戴的步摇", slot: "equipment" },
        { name: "云锦香囊", quality: "蓝", desc: "上台前挂在衣襟里的香囊", slot: "equipment" },
      ],
      sundries: [
        { name: "鹅梨帐中香饼", desc: "她房里点的香饼", slot: "bag" },
        { name: "浣花留香帕", desc: "她随身的手帕", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "风情万种但心机深，看人很准，在锦官城有不少人脉",
    routineWeights: { 锦官城: 60, 天都镇: 40 },
    timeSlot: [30, 90],
  },
  {
    id: "pool_shi_sheng", name: "落第书生", brief: "屡试不中的文人",
    gender: "男",
    title: "屡试不中的落第书生",
    archetype: "eccentric",
    archetypeLabel: "迂腐愤世",
    faction: "散人",
    homeDistrict: "锦官城",
    lifeHistory: "他一肚子学问但迂腐，屡试不中，被现实打击多了有点愤世嫉俗。他在锦官城、天都镇和鱼定村之间游荡，替人写信糊口。",
    fullBio: "他一肚子学问但迂腐，屡试不中，被现实打击多了有点愤世嫉俗。他在锦官城、天都镇和鱼定村之间游荡，替人写信糊口。他写的诗没人看，写的信倒是人人都夸；他说这就是世道。",
    likes: "好诗、懂诗的人、一支好笔",
    hobby: "在路边写诗，写完自己念一遍",
    tradeStyle: "替人写信按字收钱，遇上不识字的穷人只收半价",
    kungfu: {
      school: "书生笔法",
      moves: [
        { name: "铁笔点穴", desc: "淬毒判官铁笔点穴" },
        { name: "酸文乱心", desc: "念一段酸文，令敌头昏脑涨" },
        { name: "书箱挡身", desc: "书箱一挡卸去来招" },
        { name: "吟诗调息", desc: "吟一首诗，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "青玉断纹琴轸佩", quality: "蓝", desc: "典当了琴，只留下这枚琴轸佩", slot: "equipment" },
        { name: "铜框单边镜", quality: "蓝", desc: "他读书时戴的单片镜", slot: "equipment" },
      ],
      sundries: [
        { name: "竹青宣", desc: "他写诗用的宣纸", slot: "bag" },
        { name: "誊抄的话本残页", desc: "他替人誊抄的话本残页", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "一肚子学问但迂腐，被现实打击多了有点愤世嫉俗，喝酒写诗",
    routineWeights: { 锦官城: 40, 天都镇: 35, 鱼定村: 25 },
    timeSlot: [20, 85],
  },
  {
    id: "pool_za_shu", name: "杂耍艺人", brief: "耍把式的江湖艺人",
    gender: "男",
    title: "耍把式的江湖艺人",
    archetype: "gentle",
    archetypeLabel: "乐观灵活",
    faction: "散人",
    homeDistrict: "天都镇",
    lifeHistory: "他耍把式走江湖，身手灵活，走到哪里都能混口饭吃。他乐观爱笑，摔了跟头也能笑着翻起来接着耍。",
    fullBio: "他耍把式走江湖，身手灵活，走到哪里都能混口饭吃。他乐观爱笑，摔了跟头也能笑着翻起来接着耍。天都镇的孩子们最爱看他耍把式，他一来，整条街都热闹起来。",
    likes: "围观的人群、喝彩声、晴天的空场",
    hobby: "收摊后教街边的孩子翻跟头",
    tradeStyle: "看把式随人赏，不赏也笑；买他的小玩意儿，价钱很低",
    kungfu: {
      school: "江湖把式",
      moves: [
        { name: "飞刀连掷", desc: "竹叶镖连掷" },
        { name: "翻跟头闪", desc: "连翻跟头避开来招" },
        { name: "耍宝逗乐", desc: "耍宝逗乐，令敌一时失神" },
        { name: "喝彩回力", desc: "听一声喝彩，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "铜马铃串", quality: "白", desc: "他耍把式时挂在腰间的铜铃", slot: "equipment" },
        { name: "红绳铜哨", quality: "绿", desc: "招揽看客用的铜哨", slot: "equipment" },
      ],
      sundries: [
        { name: "缺角骰子", desc: "他变戏法用的骰子", slot: "bag" },
        { name: "油腻头巾", desc: "他擦汗用的头巾", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "乐观爱笑，身手灵活，走到哪里都能混口饭吃",
    routineWeights: { 天都镇: 45, 锦官城: 35, 鱼定村: 20 },
    timeSlot: [20, 80],
  },
  // ── 藏地本土 ──
  // 卓玛、扎西已从游走池移除，改为玉泉寨固定驻场专属（见 residentNpcs.js），
  // 避免同一个人既在驻场表又在游走池、导致两套 levelCap/人设并存的重复问题。
  {
    id: "pool_awang", name: "赶马人阿旺", brief: "赶着骡马跑路的汉子",
    gender: "男",
    title: "赶马人",
    archetype: "devoted",
    archetypeLabel: "老实硬扛",
    faction: "散人",
    homeDistrict: "鱼定村",
    lifeHistory: "他赶着骡马跑路，老实巴交，方向感极好，风雪天也不会迷路。碰到麻烦他只会低头硬扛，从不跟人争。",
    fullBio: "他赶着骡马跑路，老实巴交，方向感极好，风雪天也不会迷路。碰到麻烦他只会低头硬扛，从不跟人争。马帮的人都说阿旺的骡子最稳，跟着他走从没丢过货。",
    likes: "健壮的骡马、晴朗的山路、按时结的脚钱",
    hobby: "夜里给骡马喂草料，顺便数一数天上的星星认方向",
    tradeStyle: "脚钱按路程收，从不多要；货丢了他赔",
    kungfu: {
      school: "赶马鞭法",
      moves: [
        { name: "长鞭抽打", desc: "草原驯马长鞭抽打" },
        { name: "骡马冲撞", desc: "吆喝骡马冲撞，令敌站立不稳" },
        { name: "低头硬扛", desc: "低头硬扛来招" },
        { name: "星下歇息", desc: "歇口气认方向，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "铜马铃串", quality: "白", desc: "他骡马脖子上的铜铃", slot: "equipment" },
        { name: "马帮油布斗篷", quality: "白", desc: "风雪天披的斗篷", slot: "equipment" },
      ],
      sundries: [
        { name: "一袋青稞精料", desc: "给骡马备的精料", slot: "bag" },
        { name: "晒干的苜蓿草", desc: "骡马的草料", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "老实巴交，方向感极好，碰到麻烦只会低头硬扛",
    routineWeights: { 鱼定村: 35, 天都镇: 35, 玉泉寨: 30 },
    timeSlot: [15, 75],
  },
  {
    id: "pool_mu_tong", name: "小牧童阿索", brief: "放牧的藏族少年",
    gender: "男",
    title: "放牧的藏族牧童",
    archetype: "eccentric",
    archetypeLabel: "好奇心旺",
    faction: "玉泉寨",
    homeDistrict: "大草甸",
    lifeHistory: "他在大草甸放牧，好奇心旺盛，什么都想凑过去看一看。天黑前他必须把羊赶回家，否则阿妈要骂。",
    fullBio: "他在大草甸放牧，好奇心旺盛，什么都想凑过去看一看。天黑前他必须把羊赶回家，否则阿妈要骂。草甸上哪里有新开的花、哪里有狐狸洞，他都知道。",
    likes: "新开的格桑花、会讲故事的过客、自家的羊群",
    hobby: "躺在草甸上数天上的云",
    tradeStyle: "不懂买卖；拿一块糖就能换他带路",
    kungfu: {
      school: "牧童石索",
      moves: [
        { name: "甩石打", desc: "牛毛编织抛石索甩石" },
        { name: "口哨唤羊", desc: "吹口哨唤羊冲撞，令敌手忙脚乱" },
        { name: "草丛躲藏", desc: "钻进草丛避开来招" },
        { name: "草地打滚", desc: "在草地上打个滚，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "红绳铜哨", quality: "绿", desc: "他唤羊用的红绳铜哨", slot: "equipment" },
        { name: "铜铃竹哨", quality: "绿", desc: "头羊脖子上的铜铃", slot: "equipment" },
      ],
      sundries: [
        { name: "熊山野蜂蜜", desc: "放牛时掏的野蜂蜜，抹在手指上舔", slot: "bag" },
        { name: "松子糖", desc: "过客给他的糖", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "好奇心旺盛，什么都感兴趣，天黑前必须赶羊回家",
    routineWeights: { 大草甸: 45, 玉泉寨: 35, 鱼定村: 20 },
    timeSlot: [5, 65],
  },
  {
    id: "pool_da_niang", name: "鱼定大娘", brief: "村里的老婆婆",
    gender: "女",
    title: "鱼定村的热心大娘",
    archetype: "gentle",
    archetypeLabel: "热心爱叨",
    faction: "鱼定村",
    homeDistrict: "鱼定村",
    lifeHistory: "她是鱼定村出了名的热心肠，爱叨叨，村里什么八卦都清楚。她就喜欢给人牵线搭桥，谁家的事她都要操一份心。",
    fullBio: "她是鱼定村出了名的热心肠，爱叨叨，村里什么八卦都清楚。她就喜欢给人牵线搭桥，谁家的事她都要操一份心。村里人说，大娘一张嘴，半个村子的事就都知道了。",
    likes: "村里的喜事、肯听她叨叨的人、晒太阳的门槛",
    hobby: "坐在门槛上跟路过的人拉家常",
    tradeStyle: "买东西爱讲价，卖东西却常多给；对她好的人，她记一辈子",
    kungfu: {
      school: "大娘擀面杖",
      moves: [
        { name: "擀面杖敲", desc: "擀面杖一敲" },
        { name: "叨叨不休", desc: "一通叨叨，令敌头昏脑涨" },
        { name: "门槛挡身", desc: "退回门槛内避开来招" },
        { name: "门槛歇息", desc: "坐在门槛上歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "松石小坠", quality: "绿", desc: "早年陪嫁的小坠子，一直戴着", slot: "equipment" },
        { name: "村社护佑结", quality: "白", desc: "村社分的护佑结，她给自己也留了一个", slot: "equipment" },
      ],
      sundries: [
        { name: "一串糖葫芦", desc: "给村口孩子买的糖葫芦，总多买一串", slot: "bag" },
        { name: "老阿雅婶的止咳散", desc: "咳起来没完，药是邻居给的", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "热心肠，爱叨叨，什么八卦都清楚，就喜欢把年轻人凑成对",
    routineWeights: { 鱼定村: 65, 玉泉寨: 25, 天都镇: 10 },
    timeSlot: [5, 70],
  },
  // ── 宗教人口 ──
  {
    id: "pool_you_seng", name: "行脚僧", brief: "云游四方的行脚僧",
    gender: "男",
    title: "云游四方的行脚僧",
    archetype: "devoted",
    archetypeLabel: "平静慈悲",
    faction: "喇嘛庙",
    homeDistrict: "喇嘛庙",
    lifeHistory: "他云游四方，平静慈悲，遇事不惊。他在喇嘛庙、白塔、鱼定村与后山平台之间行脚，偶尔会说出一句令人深思的话。",
    fullBio: "他云游四方，平静慈悲，遇事不惊。他在喇嘛庙、白塔、鱼定村与后山平台之间行脚，偶尔会说出一句令人深思的话。见过他出手的人说，他的拳头像山一样稳，却从不伤人性命。",
    likes: "安静的寺院、虔诚的信众、行脚路上的晨光",
    hobby: "每到一处先在寺院门口静坐一炷香",
    tradeStyle: "不做买卖；化缘所得都布施给穷人",
    kungfu: {
      school: "行脚僧空明拳",
      moves: [
        { name: "空明拳法", desc: "拳意空明，看似无力，落处却裂石。" },
        { name: "磐石不移", desc: "负笈千里的下盘，风雨不动，来力尽卸入地再原样奉还。" },
        { name: "摄魂梵唱", desc: "低沉梵唱压来，扰得对手心神恍惚。" },
        { name: "行脚调息", desc: "拄杖站定，随行随息。" },
        { name: "易筋洗髓", desc: "一身云游练就的易筋功夫运转开来，筋骨间的暗伤被真气一寸寸涤荡回元。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "达摩药堂念珠", quality: "绿", desc: "他行脚时捻的念珠", slot: "equipment" },
        { name: "黄铜经筒", quality: "绿", desc: "他随身的经筒", slot: "equipment" },
      ],
      sundries: [
        { name: "藏经阁线香", desc: "他在寺院门口点的香", slot: "bag" },
        { name: "喇嘛庙酥油灯芯丸", desc: "喇嘛庙僧人送他的丸药", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "平静慈悲，遇事不惊，但偶尔会说出令人深思的话",
    routineWeights: { 喇嘛庙: 40, 白塔: 30, 鱼定村: 20, 后山平台: 10 },
    timeSlot: [5, 85],
    levelCap: 5,
  },
  {
    id: "pool_xiang_ke", name: "香客老夫人", brief: "来还愿的信众",
    gender: "女",
    title: "来还愿的香客老夫人",
    archetype: "gentle",
    archetypeLabel: "虔诚善良",
    faction: "信众",
    homeDistrict: "喇嘛庙",
    lifeHistory: "她虔诚善良，见人先念佛号，常来喇嘛庙和白塔还愿。她过去有一段不便说的经历，每次还愿都要在佛前跪很久。",
    fullBio: "她虔诚善良，见人先念佛号，常来喇嘛庙和白塔还愿。她过去有一段不便说的经历，每次还愿都要在佛前跪很久。寺里的僧人都认得她；她每次来，都会给门口的乞丐施一碗饭。",
    likes: "寺院的钟声、佛前的酥油灯、行善积德",
    hobby: "在佛前静静跪拜，一跪就是半个时辰",
    tradeStyle: "买香烛从不讲价；施舍从不吝啬",
    kungfu: {
      school: "香客护身法",
      moves: [
        { name: "拐杖点击", desc: "紫檀铜头戒尺点击" },
        { name: "佛号慑心", desc: "一声佛号，令敌心神动摇" },
        { name: "佛珠护身", desc: "佛珠一挡卸去来招" },
        { name: "念佛调息", desc: "念佛调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "达摩药堂念珠", quality: "绿", desc: "她念佛用的念珠", slot: "equipment" },
        { name: "旧护身符", quality: "绿", desc: "她从寺里求来的护身符", slot: "equipment" },
      ],
      sundries: [
        { name: "藏红花药浴包", desc: "还愿路上备的药浴包，夜里泡脚", slot: "bag" },
        { name: "洁白献礼哈达", desc: "她献给佛前的哈达", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "虔诚善良，见人先念佛号，过去有段不便说的经历",
    routineWeights: { 喇嘛庙: 55, 白塔: 25, 鱼定村: 20 },
    timeSlot: [10, 60],
  },
  {
    id: "pool_chao_sheng", name: "磕长头的朝圣者", brief: "远道来朝圣的藏民",
    gender: "男",
    title: "磕长头的朝圣者",
    archetype: "devoted",
    archetypeLabel: "虔诚执拗",
    faction: "朝圣者",
    homeDistrict: "喇嘛庙",
    lifeHistory: "他从远方一步一叩首来朝圣，虔诚到执拗，路再远再苦都不停。他心里只有信仰，额头上磕出了一层厚茧。",
    fullBio: "他从远方一步一叩首来朝圣，虔诚到执拗，路再远再苦都不停。他心里只有信仰，额头上磕出了一层厚茧。路上的人都给他让道；他从不抬头看人，只看前方的路。",
    likes: "前方的寺院、手掌下的土地、同行的朝圣者",
    hobby: "每磕一个长头，就在心里默念一句经文",
    tradeStyle: "不做买卖；路人施舍，他回一句祝福",
    kungfu: {
      school: "朝圣者护身法",
      moves: [
        { name: "护板拍击", desc: "护板一拍" },
        { name: "长头不退", desc: "俯身长头，卸去来招" },
        { name: "经文慑心", desc: "默念经文，令敌心神动摇" },
        { name: "叩首调息", desc: "叩首调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "黄铜经筒", quality: "绿", desc: "他随身的经筒", slot: "equipment" },
        { name: "达摩药堂念珠", quality: "绿", desc: "他念经用的念珠", slot: "equipment" },
      ],
      sundries: [
        { name: "洁白献礼哈达", desc: "他准备献给寺院的哈达", slot: "bag" },
        { name: "牦牛骨髓粉", desc: "路上补身的骨髓粉", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "虔诚到执拗，路再远再苦都不停，心里只有信仰",
    routineWeights: { 喇嘛庙: 45, 白塔: 35, 后山平台: 20 },
    timeSlot: [0, 75],
  },
  // ── 游方道士 ──
  {
    id: "pool_dao_ren", name: "游方道人", brief: "云游的道士，不知哪个门派",
    gender: "男",
    title: "不知门派的游方道人",
    archetype: "eccentric",
    archetypeLabel: "神神道道",
    faction: "散人",
    homeDistrict: "鱼定村",
    lifeHistory: "他云游四方，说不清自己是哪个门派，神神道道，说话爱打哑谜。可有时候他随口一句，确实能说出点有用的东西。",
    fullBio: "他云游四方，说不清自己是哪个门派，神神道道，说话爱打哑谜。可有时候他随口一句，确实能说出点有用的东西。有人说他是青城派的弃徒，有人说他是武当的高人，他自己只笑不答。",
    likes: "打哑谜、听得懂哑谜的人、山间的清泉",
    hobby: "在路边摆摊给人算卦，算完说一句谁也听不懂的话",
    tradeStyle: "算卦随缘收钱，说的话真假参半",
    kungfu: {
      school: "游方道术",
      moves: [
        { name: "拂尘扫面", desc: "拂尘扫向面门" },
        { name: "哑谜乱心", desc: "一句哑谜，令敌心神恍惚" },
        { name: "踏罡步斗", desc: "踏罡步斗避开来招" },
        { name: "吐纳调息", desc: "吐纳调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "桃木平安牌", quality: "白", desc: "他卖给人的平安牌", slot: "equipment" },
        { name: "灵芝玉如意", quality: "蓝", desc: "云游路上人家谢的玉如意，他随手挂着", slot: "equipment" },
      ],
      sundries: [
        { name: "青城柏香符", desc: "他画的符", slot: "bag" },
        { name: "甘草解毒汤", desc: "云游路上煎的甘草汤，装在竹筒里", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "神神道道，说话爱打哑谜，但有时候确实能说出点有用的东西",
    routineWeights: { 鱼定村: 30, 喇嘛庙: 25, 后山平台: 25, 雪山派: 20 },
    timeSlot: [15, 80],
    levelCap: 3,
  },
  // ── 混混/灰色人口 ──
  {
    id: "pool_hun_hun", name: "街头混混", brief: "在锦官城讨生活的小混混",
    gender: "男",
    title: "锦官城街头混混",
    archetype: "opportunist",
    archetypeLabel: "欺软怕硬",
    faction: "市井混混",
    homeDistrict: "锦官城",
    lifeHistory: "他在锦官城讨生活，欺软怕硬，见风使舵，被逼急了才动手。其实他胆子不大，见了官差就躲。",
    fullBio: "他在锦官城讨生活，欺软怕硬，见风使舵，被逼急了才动手。其实他胆子不大，见了官差就躲。街坊都知道他的底细，懒得跟他计较；他自己倒觉得自己是一号人物。",
    likes: "好欺负的外地人、赢来的铜板、没人管的巷子",
    hobby: "蹲在巷口盯着来往行人看谁好欺负",
    tradeStyle: "见软就压价，见硬就让步",
    kungfu: {
      school: "混混拳脚",
      moves: [
        { name: "乱拳乱打", desc: "一通乱拳" },
        { name: "虚张声势", desc: "虚张声势，令敌一时愣住" },
        { name: "抱头鼠窜", desc: "抱头避开来招" },
        { name: "巷口喘气", desc: "躲进巷口喘口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "铁指环", quality: "绿", desc: "他打架时戴的铁指环", slot: "equipment" },
        { name: "响铃铜钱串", quality: "绿", desc: "他抢来的铜钱串", slot: "equipment" },
      ],
      sundries: [
        { name: "缺角骰子", desc: "他随身的骰子", slot: "bag" },
        { name: "劣质烧刀子", desc: "他藏在怀里的烈酒", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "欺软怕硬，见风使舵，被逼急了才动手，其实胆子不大",
    routineWeights: { 锦官城: 55, 天都镇: 30, 大草甸: 15 },
    timeSlot: [25, 95],
  },
  {
    id: "pool_lao_bing", name: "老兵退伍汉", brief: "退伍的老兵，在路上漂着",
    gender: "男",
    title: "退伍的老兵",
    archetype: "devoted",
    archetypeLabel: "沉默坚韧",
    faction: "锦官城",
    homeDistrict: "锦官城",
    lifeHistory: "他是锦官城退下来的老兵，在路上漂着，沉默寡言，见过大风浪。他不抱怨也不诉说，只管往前走。",
    fullBio: "他是锦官城退下来的老兵，在路上漂着，沉默寡言，见过大风浪。他不抱怨也不诉说，只管往前走。有人在路上遇险，他会默默挡在前面；事后问他名字，他只说是个老兵。",
    likes: "安静的路、老战友的消息、一双结实的鞋",
    hobby: "夜里坐在火堆边擦拭旧腰牌",
    tradeStyle: "不做买卖；身上的东西，有人需要就给",
    kungfu: {
      school: "边军马刀",
      moves: [
        { name: "马刀劈砍", desc: "边军铁柄马刀劈砍" },
        { name: "军阵喝令", desc: "一声军令，令敌心生怯意" },
        { name: "盾式格挡", desc: "举臂格挡来招" },
        { name: "火堆歇息", desc: "坐在火堆边歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "旧护身符", quality: "绿", desc: "战友临别送他的护身符", slot: "equipment" },
        { name: "老兵烟斗", quality: "白", desc: "他歇脚时抽的烟斗", slot: "equipment" },
      ],
      sundries: [
        { name: "三七活血散", desc: "旧伤阴天发作时服的活血散", slot: "bag" },
        { name: "官造青稞干粮", desc: "军中带出来的干粮", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "沉默寡言，见过大风浪，不抱怨也不诉说，只管往前走",
    routineWeights: { 锦官城: 35, 天都镇: 30, 鱼定村: 25, 大草甸: 10 },
    timeSlot: [10, 85],
    levelCap: 2,
  },

  // ── 赌石竞价者（正式人物：完整 fullBio/carry/levelCap；gambleBidder 标记 + 落点锁料场）──
  // 他们是别处也能投放的真 NPC 分身。温掌柜是驻场庄家（residentNpcs），主持竞价+回收兜底，不在此池。
  // 本轮换人（交接文档§三）：天都富商→李若由、石料小商贩→才旦、跟风牧民→苏宛。
  // 李若由/才旦另有 residentNpcs 驻场实体（玉泉寨/鱼定村）——分身与驻场不同据点不撞名，
  // 好感度按名字在 varTree.角色 合一，正好是同一个人两地行走。
  {
    id: "pool_bidder_liruoyou", name: "李若由", brief: "玉泉小栈女掌柜，来料场淘石",
    gender: "女",
    title: "玉泉小栈女掌柜",
    archetype: "opportunist",
    archetypeLabel: "精明重情",
    faction: "玉泉寨",
    homeDistrict: "天都镇",
    lifeHistory: "她是玉泉小栈的女掌柜，常来天都镇料场淘石。初见她只谈价格，出价贴市价、利润算死，见裂立刻压价或退出。",
    likes: "算得过来的买卖、信得过的朋友、玉泉小栈的生意",
    hobby: "在料场边拨弄紫檀小算盘，算每块石头的成本",
    tradeStyle: "出价贴市价，利润算死；见裂立刻压价或退出",
    kungfu: {
      school: "小栈掌柜算盘",
      moves: [
        { name: "算盘砸击", desc: "金珠算盘砸击" },
        { name: "算账乱心", desc: "报出一串账目，令敌头昏脑涨" },
        { name: "侧身让开", desc: "侧身让开来招" },
        { name: "算盘定神", desc: "拨两下算盘定神，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "缺齿黄杨算盘", quality: "蓝", desc: "她早年用旧了的算盘", slot: "equipment" },
        { name: "藏银耳坠", quality: "白", desc: "她常戴的耳坠", slot: "equipment" },
      ],
      sundries: [
        { name: "过路费钱袋", desc: "她进料场时带的钱袋", slot: "bag" },
        { name: "雅州边茶砖", desc: "小栈里给熟客泡的茶砖", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "初见只谈价格，语气精明现实；出价贴市价、利润算死，见裂立刻压价或退出。相处久了才露出重情重义的一面。",
    fullBio: `玉泉寨玉泉小栈的经营者，商人之女，二十四五，一身利落的靛青窄袖，算盘打得比说话快。
父亲走马帮攒下小栈，她接手后把生意越盘越活，隔三差五赶到天都镇进货，顺道进料场淘石——
小栈柜上摆的玉件、镇纸，多半是她在这儿捡的漏。买料只认数：料要看死、价要算尽，
见裂当场压价或起身走人，从不为热闹加价，是料场里出了名的冷面女买家。
初见她只谈价格，句句精明现实；可跟她处久了才知道，这人重情重义——认下的交情，比契纸还硬。`,
    routineWeights: { 天都镇: 100 }, timeSlot: [0, 23], levelCap: 1,
    gambleBidder: true, lockInnerRoom: "玉石料场", bidderKind: "cash",
    carry: [{ name: "紫檀小算盘", category: "misc", quality: "蓝" }],
  },
  {
    id: "pool_bidder_caidan", name: "才旦", brief: "鱼定村年轻账房，替村里采买石料",
    gender: "女",
    title: "替鱼定村采买石料的账房",
    archetype: "opportunist",
    archetypeLabel: "心计缜密",
    faction: "鱼定村",
    homeDistrict: "天都镇",
    lifeHistory: "她是鱼定村的账房，替村里采买石料，工于心计，说话不留破绽，账算得滴水不漏。她嘴上永远贬低窗口，可她肯出价的石头里往往有货。",
    likes: "滴水不漏的账、村里的信任、捡到漏的石料",
    hobby: "在料场里低头记账，偷偷看别人出价",
    tradeStyle: "嘴上贬低窗口，心里算得清楚；她肯出价，石里就有货",
    kungfu: {
      school: "账房铁尺",
      moves: [
        { name: "铁尺敲腕", desc: "铁算盘尺敲击手腕" },
        { name: "贬价乱心", desc: "一通贬低，令敌心神动摇" },
        { name: "账本挡身", desc: "账本一挡卸去来招" },
        { name: "算账定神", desc: "默算一遍账，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "缺齿黄杨算盘", quality: "蓝", desc: "她算账用的算盘", slot: "equipment" },
        { name: "铜框单边镜", quality: "蓝", desc: "她看石头窗口时戴的单片镜", slot: "equipment" },
      ],
      sundries: [
        { name: "雅州边茶砖", desc: "替村里采买的茶砖", slot: "bag" },
        { name: "才旦的薄荷脑", desc: "看账看久了往太阳穴抹一点", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "工于心计说话不留破绽，账算得滴水不漏。嘴上永远贬低窗口，但她肯出价=石里有货（反向信号最可信）。",
    fullBio: `鱼定村村长之女，替村里管账，账算得滴水不漏，说话不留破绽。村里翻修经堂、置办器物
要用石料玉料，都是她赶到天都镇料场来办——既是采买，也是替村里的钱袋子把关。
她看窗口有一套祖传的损法："这窗发闷""种嫩得很""怕是要垮"，一路贬到底，
可行家都懂她的门道：嘴上越损、心里越馋，真肯掏钱出价的必是石里有货；
她要真闭嘴摇头走人，那料多半废了。这张嘴是反着听的信号，比谁的吆喝都准。
卸下算盘和防备的时候，才露出与年纪相符的少女心性——但在料场里，没人见过。`,
    routineWeights: { 天都镇: 100 }, timeSlot: [0, 23], levelCap: 1,
    gambleBidder: true, lockInnerRoom: "玉石料场", bidderKind: "cash",
    carry: [{ name: "鱼定酥油茶砖", category: "misc", quality: "绿" }],
  },
  {
    id: "pool_bidder_chaiyi", name: "锦官差役", brief: "只收武器胚料的官差",
    gender: "男",
    title: "只收武器胚料的锦官差役",
    archetype: "opportunist",
    archetypeLabel: "唯利是图",
    faction: "锦官城",
    homeDistrict: "天都镇",
    lifeHistory: "他是锦官城的差役，面有横肉不凶，官场养出一身虚胖，眼神只跟着钱走。他只收武器胚料，散场会走到赢家身边递一句话，不是邀请是备案。",
    likes: "武器胚料、赢家的名字、官府的赏钱",
    hobby: "在料场边记下每个赢家的样貌",
    tradeStyle: "只收武器胚料，出价按官价；不收别的",
    kungfu: {
      school: "差役腰刀",
      moves: [
        { name: "腰刀劈砍", desc: "巡捕营制式腰刀劈砍" },
        { name: "官威压人", desc: "亮出腰牌，令敌心生怯意" },
        { name: "官服护身", desc: "锦官城官袍挡下来招" },
        { name: "歇脚回力", desc: "找个地方歇脚，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "巡捕营腰牌", quality: "绿", desc: "他的差役腰牌", slot: "equipment" },
        { name: "锦官城官袍", quality: "白", desc: "他当差时穿的官袍", slot: "equipment" },
      ],
      sundries: [
        { name: "北衙空白路引", desc: "他手里的空白路引", slot: "bag" },
        { name: "戍边税册抄本", desc: "他抄的税册", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "面有横肉不凶，官场养出的虚胖；眼神只跟着钱走。只收武器胚料；散场会走到赢家身边递句话，不是邀请是备案。",
    fullBio: `锦官城派驻天都镇的一名皂隶，姓崔，面有横肉却不显凶相，是官场养出的那种虚胖，
一身靛蓝皂衣、腰悬水火棍，说话慢条斯理。他来赌石坊不为玩，专收能打制兵器的硬胚料——
替锦官城军坊采买，只认武器料、玉料一概不碰。出价略高于寻常买家，因为背后是官家的钱。
散场后他常踱到当日赢家身边，不咸不淡递一句"这位好手气，贵姓啊"——不是套近乎，是记档备案，
锦官城要摸清曲措乡谁手里有钱有料。眼睛只跟着钱走，谁赢了他记谁。`,
    routineWeights: { 天都镇: 100 }, timeSlot: [0, 23], levelCap: 2,
    gambleBidder: true, lockInnerRoom: "玉石料场", bidderKind: "cash",
    carry: [{ name: "巡捕营腰牌", category: "accessory", quality: "绿" }],
  },
  {
    id: "pool_bidder_xueshan", name: "雪山弟子", brief: "以物易物的雪山派后生",
    gender: "男",
    title: "以物易物的雪山派弟子",
    archetype: "proud",
    archetypeLabel: "清冷少话",
    faction: "雪山派",
    homeDistrict: "天都镇",
    lifeHistory: "他是雪山派的弟子，穿着灰白练功服、腕缠防寒绷带，清冷少话。他下山来料场以物易物，付的是丹药和练功秘籍残页。",
    likes: "雪山的寒风、清净的练功场、懂得雪山派分量的人",
    hobby: "在料场边闭目调息，等别人出价",
    tradeStyle: "只以物易物，付丹药或秘籍残页，不收银子",
    kungfu: {
      school: "雪山传习剑",
      moves: [
        { name: "雪山快剑", desc: "雪山派传习剑快刺" },
        { name: "寒气逼人", desc: "寒气外放，令敌手脚发僵" },
        { name: "雪地步法", desc: "雪地步法避开来招" },
        { name: "当归回气", desc: "服一丸雪山当归丸，回复气血" },
      ],
    },
    stealables: {
      equipment: [
        { name: "旧护身符", quality: "绿", desc: "下山前师兄塞给他的护身符", slot: "equipment" },
        { name: "雪山练功服", quality: "白", desc: "他的练功服", slot: "equipment" },
      ],
      sundries: [
        { name: "雪山当归丸", desc: "他用来交换的丹药", slot: "bag" },
        { name: "雪山派晨练餐", desc: "换货换来的干粮，还是晨练那份口味", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "灰白练功服、腕缠防寒绷带，清冷少话。以物易物——付丹药、练功秘籍残页。",
    fullBio: `雪山派下山采买的年轻外门弟子，姓孟名霜，二十岁出头，一身洗得发白的灰白练功服，
腕上缠着防寒的旧绷带，眉眼清冷、话极少。雪山派银钱不宽裕，他来赌石坊不带多少现银，
惯以物易物——拿门中的雪山当归丸、防冻的秘制药膏、乃至练功心得残页来换料。
他要料多半是替师门配药或琢磨暗器胚子，出价不高但换的东西对练武之人金贵。
急着提升武功、缺丹药秘籍的赌客，跟他换比拿银子实惠。`,
    routineWeights: { 天都镇: 100 }, timeSlot: [0, 23], levelCap: 3,
    gambleBidder: true, lockInnerRoom: "玉石料场", bidderKind: "barter",
    carry: [{ name: "雪山当归丸", category: "misc", quality: "蓝" }, { name: "雪山练功服", category: "armor", quality: "白" }],
  },
  {
    id: "pool_bidder_heifeng", name: "黑风寨采买", brief: "拿人情债换料的敦实汉子",
    gender: "男",
    title: "拿人情债换料的黑风寨采买",
    archetype: "opportunist",
    archetypeLabel: "话少眼活",
    faction: "黑风寨",
    homeDistrict: "天都镇",
    lifeHistory: "他是黑风寨的采买，敦实汉子，一道旧疤斜拉过颧骨，穿牦牛皮短褂，话少眼活。他出价最低，但每次都要加一句人情债。",
    likes: "能讨到的人情债、结实的石料、黑风寨的规矩",
    hobby: "在料场边默默记下谁欠了黑风寨人情",
    tradeStyle: "出价最低，但加一句人情债",
    kungfu: {
      school: "黑风采买刀",
      moves: [
        { name: "分发刀劈", desc: "黑风寨分发刀劈砍" },
        { name: "人情压人", desc: "一句人情债，令敌心神动摇" },
        { name: "短褂护身", desc: "牦牛皮短褂挡下来招" },
        { name: "土烧回力", desc: "喝一口黑风寨土烧，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "黑风令", quality: "白", desc: "黑风寨采买的令牌", slot: "equipment" },
        { name: "盐帮旧皮背心", quality: "蓝", desc: "他走山路时穿的皮背心", slot: "equipment" },
      ],
      sundries: [
        { name: "黑风寨草药包", desc: "寨里配的草药包", slot: "bag" },
        { name: "黑风寨土烧", desc: "他随身的烈酒", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "旧刀疤斜拉过颧骨、牦牛皮短褂，话少眼活。出价最低，但加一句人情债。",
    fullBio: `黑风寨下山采买的敦实汉子，人唤"石头巴桑"，三十五六，一道旧刀疤斜拉过颧骨，
穿件油亮的牦牛皮短褂，话少眼活。黑风寨规矩克制、不劫妇孺，采买也守寨规、不硬抢。
他兜里现银最少，出价常压到最低，可他给的不止银子——肯搭一句实打实的人情债：
"巴桑记着，往后过狼曲河谷，报我名字，寨里弟兄不为难你。"这份交情在那条道上比银子好使。
认人不认钱，谁跟他结过善缘，下回见了格外照应。`,
    routineWeights: { 天都镇: 100 }, timeSlot: [0, 23], levelCap: 2,
    gambleBidder: true, lockInnerRoom: "玉石料场", bidderKind: "favor",
    carry: [{ name: "黑风令", category: "accessory", quality: "白" }],
  },
  {
    id: "pool_bidder_suwan", name: "苏宛", brief: "苏记茶货铺姑娘，料场里的熟客",
    gender: "女",
    title: "苏记茶货铺姑娘",
    archetype: "opportunist",
    archetypeLabel: "嘴甜眼毒",
    faction: "苏记茶货铺",
    homeDistrict: "天都镇",
    lifeHistory: "她是苏记茶货铺的姑娘，料场里的熟客，嘴甜眼毒心算快。她端着茶壶不推销，等你主动开口，局才开始。",
    likes: "苏记茶货铺的新货、主动开口的客人、干姑母的夸奖",
    hobby: "端着茶壶在料场里转，看谁先开口",
    tradeStyle: "从不主动推销；客人开口了，她再报价",
    kungfu: {
      school: "茶铺姑娘巧手",
      moves: [
        { name: "茶壶泼烫", desc: "茶壶一泼，热水溅向对手" },
        { name: "甜言迷心", desc: "几句甜话，令敌心神恍惚" },
        { name: "侧身闪避", desc: "侧身让开来招" },
        { name: "小憩回气", desc: "坐下小憩，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "藏银耳坠", quality: "白", desc: "她常戴的耳坠", slot: "equipment" },
        { name: "赤金步摇", quality: "绿", desc: "干姑母送她的步摇", slot: "equipment" },
      ],
      sundries: [
        { name: "蒙顶甘露花茶", desc: "苏记茶货铺的新货", slot: "bag" },
        { name: "酥油曲奇", desc: "铺子里待客的酥油曲奇，她自己偷吃得最多", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "嘴甜眼毒心算快，端着茶壶不推销，等你主动开口局才开始。抬价爽快得有点蹊跷——像替干姑母温掌柜的场子暖局。",
    fullBio: `天都镇苏记茶货铺老板的女儿，二十岁，汉人。铺子开在玉器轩斜对面，卖普洱和滇红，
她从小在柜台后泡茶，练出一双识人的眼睛——哪个客人有钱、哪个好面子、哪个赌输了心情不好
需要多加点糖，一眼看穿。温掌柜是她干姑母，称她"天生的生意胚子"，让她在赌石坊和玉器轩之间
当牵线人：碰到赌红了眼的客人，她递杯茶、聊两句，不着痕迹把人引去玉器轩"看看成品散散心"。
料场是她的猎场。她也下场竞价，出价爽快嘴又甜，只是有时抬价抬得蹊跷——懂行的都咂摸出味来：
这姑娘是在替姑母的场子暖局。可她从头到尾没说过一句假话，你挑不出她半点错处。`,
    // 同镇两地、单一实体（照兰姐先例）：白天(8-17)在玉石料场竞价，入夜回苏记茶货铺。
    // 不进 RESIDENT_NPCS——同据点同名驻场会让游走池把她滤掉；好感/心账同一「苏宛」键。
    schedule: [
      { slot: [8, 18], weights: { 天都镇: 100 }, lockInnerRoom: "玉石料场" },
      { slot: [18, 24], weights: { 天都镇: 100 }, lockInnerRoom: "苏记茶货铺" },
      { slot: [0, 8], weights: { 天都镇: 100 }, lockInnerRoom: "苏记茶货铺" },
    ],
    homeGuaranteed: true,
    levelCap: 1, gambleBidder: true, bidderKind: "cash",
    carry: [{ name: "今年的春尖普洱", category: "misc", quality: "绿" }],
  },
  // ── 兰姐（百花门主·游走特殊：白天赌石坊竞价，入夜回百花楼坐镇）──
  // 苗族出身，与欢喜教罗琦是完全独立两人（总纲红线，不可混）。用 schedule 分昼夜落点。
  {
    id: "pool_lanjie", name: "兰姐", brief: "百花门主，昆明流亡而来",
    gender: "女",
    title: "百花门主",
    archetype: "proud",
    archetypeLabel: "华丽多防",
    faction: "百花门",
    homeDistrict: "天都镇",
    lifeHistory: "她是从昆明流亡而来的百花门主，华丽张扬做排场，实则处处提防。她对虎胆志在必得，谈价爱加附加条件。",
    likes: "排场、虎胆、值钱的附加条件",
    hobby: "在料场上让手下摆开排场，自己坐在中间看石",
    tradeStyle: "谈价爱加附加条件，附加条件有时比银子值钱",
    kungfu: {
      school: "百花门秘传",
      moves: [
        { name: "玉女穿梭", desc: "身法灵巧，掌影如梭穿花绕柳。" },
        { name: "移花接木", desc: "四两巧劲把来力引到别处，顺势回敬。" },
        { name: "幻阴指劲", desc: "阴柔指劲扰人心脉。" },
        { name: "拢袖调息", desc: "拢袖轻笑间气息已匀。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "苗银花丝耳坠", quality: "蓝", desc: "百花门主常戴的耳坠", slot: "equipment" },
        { name: "百花引残香囊", quality: "蓝", desc: "百花门的香囊", slot: "equipment" },
      ],
      sundries: [
        { name: "百花引瓷瓶", desc: "百花门的秘药瓷瓶", slot: "bag" },
        { name: "百花蛊香囊", desc: "百花门的蛊香囊", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    personality: "华丽张扬做排场，实则处处提防，对虎胆志在必得。谈价爱加附加条件，附加条件有时比银子值钱。",
    fullBio: `百花门门主，苗族人，昆明流亡而来，三十许人风韵犹存。一身苗银盛装华丽张扬——
牛角银冠、层叠银项圈、蜡染百褶裙，走动间环佩叮当，做排场是她立威的手段，实则处处提防、
灵狐一般机警。百花门是天都镇地下秩序的一极，她对熊山"虎胆"志在必得，为的是门中一味秘药。

【总纲红线·重要区分】兰姐与欢喜教圣女罗琦是完全独立的两个人，容易因都在天都镇、都是地下秩序头目
而被误认成同一人——兰姐是百花门主、苗族出身；罗琦是欢喜教圣女、天竺与大理混血。外貌、势力、
情感线全部各自独立，绝不可混淆。

在赌石坊里她出价未必最高，却总带一句附加条件——"这料我要了，打磨费我出，另请你到百花楼喝盏桂花酿"，
附加条件里藏着交情与算计，有时比银子更值钱。入夜她便回百花楼坐镇，那才是她真正的地盘。`,
    // 白天(辰至酉,8-17)在天都镇赌石坊竞价；入夜(酉末至次日,18-23 及 0-7)回百花楼
    schedule: [
      { slot: [8, 18], weights: { 天都镇: 100 }, lockInnerRoom: "玉石料场" },
      { slot: [18, 24], weights: { 天都镇: 100 }, lockInnerRoom: "百花楼" },
      { slot: [0, 8], weights: { 天都镇: 100 }, lockInnerRoom: "百花楼" },
    ],
    levelCap: 4, bidderKind: "condition",
    carry: [{ name: "百花刺", category: "weapon", quality: "蓝" }, { name: "苗银花丝耳坠", category: "accessory", quality: "蓝" }],
  },
];

// 给定据点名 + 游戏时间 → 今天在此的游走 NPC 列表（3-8 个）
// 同一天同一地点多次调用结果完全一致（纯函数，依赖种子随机）
export function getScheduledNpcs(locationName, time) {
  // 时间制：24 回合/天（与 getTimeStr 的 t%24 对齐）。dayIdx 分天固化随机，hour 判昼夜时段。
  const dayIdx = Math.floor(time / 24);
  const hour = ((time % 24) + 24) % 24; // 0-23：0=子初…夜；8-9=辰（清晨）；12-13=午；18+=酉戌亥（入夜）
  const rng = seededRand(dayIdx, locationName);

  const eligible = [];
  for (const npc of NPC_POOL) {
    // 分时段落点（schedule）优先：白天/夜晚去不同地方（兰姐等）。
    // 每段 {slot:[startHour,endHour], weights:{据点:权重}, lockInnerRoom?}。
    if (Array.isArray(npc.schedule)) {
      const seg = npc.schedule.find(s => hour >= s.slot[0] && hour < s.slot[1]);
      if (!seg) continue;
      const w = seg.weights[locationName];
      if (!w) continue;
      eligible.push({ ...npc, _w: w, lockInnerRoom: seg.lockInnerRoom ?? npc.lockInnerRoom });
      continue;
    }
    // 老机制：单一 routineWeights + timeSlot（timeSlot 现按小时 0-23 解释；
    // 旧数据是 0-100 百分比，兼容处理：>23 的上界按全天算）。
    const w = npc.routineWeights?.[locationName];
    if (!w) continue;
    const [lo, hiRaw] = npc.timeSlot || [0, 23];
    const hi = hiRaw > 23 ? 23 : hiRaw;
    const loH = lo > 23 ? 0 : lo;
    if (hour < loH || hour > hi) continue;
    eligible.push({ ...npc, _w: w });
  }

  const count = Math.min(eligible.length, 3 + Math.floor(rng() * 6));
  return weightedSample(eligible, "_w", count, rng);
}

// 把游走 NPC 转成 room.npcs 可用的格式（让现有 NpcActionMenu 可以互动）
export function toRoomNpc(poolNpc) {
  return {
    id: `pool_${poolNpc.id}`,
    name: poolNpc.name,
    brief: poolNpc.brief,
    isPoolNpc: true,
    carriedItems: [],
    ...(poolNpc.innerRoom ? { innerRoom: poolNpc.innerRoom } : {}),
  };
}
