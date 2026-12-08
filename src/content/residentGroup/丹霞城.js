export default { residentGroup: {
丹霞城: [
  {
    name: "收租管事·旺堆", id: "resident_sajia_wangdui", levelCap: 1,
    gender: "男",
    title: "萨迦世家外城收租管事",
    archetype: "opportunist",
    archetypeLabel: "刻板逢上",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他原是十八溪卡里一户庄户的长子，因识字会算被萨迦世家挑去做收租管事。他对庄户严苛刻板，粮斗量得一粒不差，却从不敢少算城心花墙大院一粒青稞。",
    fullBio: "他原是十八溪卡里一户庄户的长子，因识字会算被萨迦世家挑去做收租管事。他对庄户严苛刻板，粮斗量得一粒不差，却从不敢少算城心花墙大院一粒青稞。庄户们背后叫他铁斗旺堆；他自己说，斗量得准，是因为上头盯得更紧。",
    likes: "按时交齐的租粮、管家的点头、干燥结实的粮仓",
    hobby: "收完租后独自坐在粮仓门口一斗一斗地复量",
    tradeStyle: "租粮一粒不让，私下卖些陈粮给外城穷户，价钱比市面低两成",
    kungfu: {
      school: "外城管事棍",
      moves: [
        { name: "木棓敲斗", desc: "木棓敲击手腕，逼人松手" },
        { name: "斗量逼问", desc: "提着粮斗步步逼近，令人心慌失措" },
        { name: "粮包护身", desc: "抱起粮包挡下来招" },
        { name: "仓门喘息", desc: "靠着仓门歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "萨迦三色护法牌", quality: "绿", desc: "收租时挂在胸前的护法牌，庄户见了就知道是谁来了", slot: "equipment" },
        { name: "旧铜算盘珠手串", quality: "白", desc: "算租粮用的算盘珠串成的手串", slot: "equipment" },
      ],
      sundries: [
        { name: "贡措海盐", desc: "收租收来的盐，按斗折粮", slot: "bag" },
        { name: "三曲炒面干粮袋", desc: "下溪卡收租时带的干粮", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "丹霞外城街萨迦世家收租管事，核验十八溪卡租粮",
    personality: "算盘打得噼啪响，对庄户严苛刻板，却从不敢少算城心花墙大院一粒青稞。",
    carry: [
      { name: "乡勇木棓", category: "weapon", quality: "白" },
      { name: "乡勇布甲", category: "armor", quality: "白" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "雅州边茶砖", category: "misc", quality: "白" },
      { name: "酥油炒面", category: "misc", quality: "白" },
      { name: "青稞饼", category: "misc", quality: "白" },
      { name: "高原酥油膏", category: "misc", quality: "白" },
    ],
  },
  {
    name: "雕版老匠人根秋", id: "resident_genqiu", levelCap: 2,
    gender: "男",
    title: "朱砂印经工坊大匠师",
    archetype: "proud",
    archetypeLabel: "倔强护版",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他自拜入印经工坊起就跟着上一代匠师学雕版，一辈子雕印五明典籍与图谱，指尖常年染着朱砂与松烟墨。工坊里上千块经板，每一块的刻工他都认得。",
    fullBio: "他自拜入印经工坊起就跟着上一代匠师学雕版，一辈子雕印五明典籍与图谱，指尖常年染着朱砂与松烟墨。工坊里上千块经板，每一块的刻工他都认得。他脾气倔强，最恨旁人糟蹋经板；谁把经板随手堆在地上，他能追着骂半条街。",
    likes: "纹理细密的梨木经板、新研的朱砂、肯细心护版的学徒",
    hobby: "夜里一块块翻看旧经板，找出磨损的地方补刻",
    tradeStyle: "印好的经卷按纸墨工本卖给寺院，外人想买秘传图谱，先得让他看看手上有没有茧",
    kungfu: {
      school: "印经刻刀手",
      moves: [
        { name: "刻刀点腕", desc: "刻刀疾点手腕穴位" },
        { name: "朱砂迷目", desc: "弹出朱砂粉，令敌双目刺痛" },
        { name: "经板挡身", desc: "举起经板挡下来招" },
        { name: "松烟定神", desc: "闻着松烟墨定神，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "萨迦三色护法牌", quality: "绿", desc: "工坊匠师的护法牌，背面刻着他的刻工记号", slot: "equipment" },
        { name: "铜框单边镜", quality: "蓝", desc: "刻细字时戴的单片镜", slot: "equipment" },
      ],
      sundries: [
        { name: "朱砂印经残卷", desc: "他早年刻坏的一块经版印出的残卷，留着警醒自己", slot: "bag" },
        { name: "竹青宣", desc: "印经用的上好宣纸", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "朱砂印经工坊大匠师，雕印五明典籍与图谱",
    personality: "指尖常年染着朱砂与松烟墨，脾气倔强，最恨旁人糟蹋经板。",
    carry: [
      { name: "市集杀猪刀", category: "weapon", quality: "白" },
      { name: "三色花纹法袍", category: "armor", quality: "蓝" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "酥油茶", category: "misc", quality: "白" },
      { name: "藏青稞健脾散", category: "misc", quality: "白" },
      { name: "雅州边茶砖", category: "misc", quality: "白" },
    ],
  },
  {
    name: "昆·索朗坚赞", id: "resident_suolangjianzan", levelCap: 3,
    gender: "男",
    title: "萨迦世家三色花墙正门执事",
    archetype: "chivalrous",
    archetypeLabel: "严谨重礼",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他出身昆氏旁支，自小在花墙大院长大，被派去执掌正门，负责考察前来拜师的外客。他看重江湖声望与因明思辨，胜过蛮勇。",
    fullBio: "他出身昆氏旁支，自小在花墙大院长大，被派去执掌正门，负责考察前来拜师的外客。他看重江湖声望与因明思辨，胜过蛮勇。想进花墙大院的人，都得先过他三问；答得好的，他亲自引路；答得差的，他客客气气请出门外。",
    likes: "有理有据的回答、整洁的正门、守礼的客人",
    hobby: "在正门旁的石阶上与守门武僧辩论因明",
    tradeStyle: "萨迦典籍不外卖，拜师礼按规矩收；外客若能在辩论中胜他一场，他愿以一卷印经相赠",
    kungfu: {
      school: "萨迦金铜飞轮",
      moves: [
        { name: "飞轮旋斩", desc: "金铜飞轮回旋斩击" },
        { name: "三问乱心", desc: "连发三问，令敌心神动摇" },
        { name: "正门守势", desc: "立于正门之前寸步不让" },
        { name: "因明静思", desc: "闭目静思，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "八思巴玉印拓片", quality: "紫", desc: "昆氏子弟入门时领的拓片", slot: "equipment" },
        { name: "萨迦三色护法牌", quality: "绿", desc: "正门执事的护法牌", slot: "equipment" },
      ],
      sundries: [
        { name: "朱砂印经残卷", desc: "考察外客时用的经卷", slot: "bag" },
        { name: "藏经阁线香", desc: "在正门供奉时点的香", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "萨迦世家三色花墙正门执事，掌拜师考察",
    personality: "出身昆氏旁支，言辞严谨重规矩，看重江湖声望与因明思辨胜过蛮勇。",
    carry: [
      { name: "萨迦金铜飞轮", category: "weapon", quality: "蓝" },
      { name: "三色花纹法袍", category: "armor", quality: "蓝" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "八思巴玉印拓片", category: "accessory", quality: "紫" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "雪山当归丸", category: "misc", quality: "蓝" },
      { name: "藏红花活血丸", category: "misc", quality: "绿" },
    ],
  },
  {
    name: "金轮护法·达尔巴", id: "resident_daerba", levelCap: 3,
    gender: "男",
    title: "萨迦外姓护法堂长老",
    archetype: "devoted",
    archetypeLabel: "忠勇魁梧",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他是外姓弟子出身，凭一双金铜飞轮从护院武僧做到护法堂长老，执掌护院武僧与法器发放。他对昆氏叔侄唯命是从，从未违背过一道命令。",
    fullBio: "他是外姓弟子出身，凭一双金铜飞轮从护院武僧做到护法堂长老，执掌护院武僧与法器发放。他对昆氏叔侄唯命是从，从未违背过一道命令。他体格魁梧，一双金铜飞轮能开碑裂石；昆氏子弟出门，他总是走在最前头。",
    likes: "昆氏叔侄的信任、擦得发亮的金铜飞轮、一碗热牦牛骨汤",
    hobby: "天不亮就在护法堂前的石坪上练飞轮",
    tradeStyle: "护法堂的法器只发给本门弟子，从不外卖；外客若想换，得先过他一招",
    kungfu: {
      school: "萨迦护法金轮",
      moves: [
        { name: "日月双轮", desc: "日月五轮齐出，开碑裂石" },
        { name: "轮影迷心", desc: "飞轮回旋带出残影，令敌眼花" },
        { name: "护法铁身", desc: "白玛草软甲硬受来招" },
        { name: "骨汤回力", desc: "喝一碗热牦牛骨汤，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "萨迦三色护法牌", quality: "绿", desc: "护法堂长老的护法牌", slot: "equipment" },
        { name: "狼牙护心铜镜", quality: "紫", desc: "护院时贴身戴的护心镜", slot: "equipment" },
      ],
      sundries: [
        { name: "藏红花活血丸", desc: "护院武僧受伤时分发的药丸", slot: "bag" },
        { name: "牦牛骨汤", desc: "伙房每日给他留的一碗骨汤", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "外姓护法堂长老，执掌护院武僧与法器发放",
    personality: "体格魁梧、忠心耿耿，对昆氏叔侄唯命是从，一双金铜飞轮能开碑裂石。",
    carry: [
      { name: "日月五轮", category: "weapon", quality: "紫" },
      { name: "白玛草护法软甲", category: "armor", quality: "紫" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "藏红花活血丸", category: "misc", quality: "绿" },
      { name: "牦牛骨汤", category: "misc", quality: "绿" },
      { name: "雪山当归丸", category: "misc", quality: "蓝" },
      { name: "安魂香", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "昆·阿旺班智达", id: "resident_awangbanzhida", levelCap: 3,
    gender: "男",
    title: "三十六石柱大院因明主讲",
    archetype: "gentle",
    archetypeLabel: "儒雅好辩",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他是昆氏一脉的大学者，主持三十六石柱大院的因明辩经，门下弟子遍布雪域。他出招之前必先击掌问难，论理服人而后动武。",
    fullBio: "他是昆氏一脉的大学者，主持三十六石柱大院的因明辩经，门下弟子遍布雪域。他出招之前必先击掌问难，论理服人而后动武。他儒雅清癯，最喜与人辩理；有外客胜他一场，他会高兴得请人在大院里住上三天。",
    likes: "精彩的辩论、新抄的经卷、肯与他争到底的对手",
    hobby: "每日黄昏在石柱下击掌辩经，直到星斗满天",
    tradeStyle: "经卷与学问不卖钱，只换道理；能在辩论中让他点头的人，他倾囊相授",
    kungfu: {
      school: "因明击掌功",
      moves: [
        { name: "击掌问难", desc: "击掌一声震人耳鼓，令敌心神动摇" },
        { name: "飞轮破执", desc: "金铜飞轮斜斩，专破架势" },
        { name: "石柱护身", desc: "绕柱而行避开来招" },
        { name: "辩后静思", desc: "闭目回想辩理，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "八思巴玉印拓片", quality: "紫", desc: "大学者的身份凭证", slot: "equipment" },
        { name: "老山檀香护心珠", quality: "蓝", desc: "辩经时捻的那串檀香珠", slot: "equipment" },
      ],
      sundries: [
        { name: "天麻提气散", desc: "辩经太久时提神用的药散", slot: "bag" },
        { name: "朱砂印经残卷", desc: "他批注过的一卷印经", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "三十六石柱大院主持因明辩经的大学者",
    personality: "儒雅清癯、好与人辩理，出招之前必先击掌问难，论理服人而后动武。",
    carry: [
      { name: "萨迦金铜飞轮", category: "weapon", quality: "蓝" },
      { name: "三色花纹法袍", category: "armor", quality: "蓝" },
      { name: "八思巴玉印拓片", category: "accessory", quality: "紫" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "藏经阁线香", category: "misc", quality: "蓝" },
      { name: "天麻提气散", category: "misc", quality: "绿" },
      { name: "酥油茶", category: "misc", quality: "白" },
    ],
  },
  {
    name: "大轮法王·卓玛嘉", id: "resident_zhuomajia", levelCap: 4,
    gender: "女",
    title: "金轮武馆宗师·大轮法王",
    archetype: "proud",
    archetypeLabel: "傲岸威严",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "她是金轮武馆的宗师，以五轮回旋与龙象之力独步西域，萨迦世家的护法武学大半出自她门下。她目空余子，只有接得住她五轮回旋而不退半步的人才配入她眼。",
    fullBio: "她是金轮武馆的宗师，以五轮回旋与龙象之力独步西域，萨迦世家的护法武学大半出自她门下。她目空余子，只有接得住她五轮回旋而不退半步的人才配入她眼。武馆里的弟子见了她都不敢抬头；她收徒极少，收下的都是能扛住她三轮的人。",
    likes: "接得住她五轮的对手、武馆清晨的钟声、八思巴玉印",
    hobby: "独自在武馆后院对着石墙练龙象之力",
    tradeStyle: "武馆的东西不卖，只赠给能与她过招不退的人",
    kungfu: {
      school: "萨迦五轮龙象功",
      moves: [
        { name: "金银五轮转", desc: "五只大小飞轮沿石柱弧线交错斩来，防了前胸却难防后心。" },
        { name: "十叠金刚障", desc: "龙象巨力凝于护体罡气，撞上来者反而虎口震裂。" },
        { name: "十三龙象吼", desc: "发出一声沉雷般的低啸，层层叠满十成掌力。" },
        { name: "道果归元", desc: "五轮收归掌心，真气瞬间周天圆满。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "八思巴玉印拓片", quality: "紫", desc: "武馆宗师的玉印拓片", slot: "equipment" },
        { name: "天竺双身古铜擦擦", quality: "紫", desc: "她从天竺带回的古铜擦擦", slot: "equipment" },
      ],
      sundries: [
        { name: "七十味珍珠丸", desc: "武馆里备着的珍贵丸药", slot: "bag" },
        { name: "雪莲清心丸", desc: "法王入定前服一粒的清心丸", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "金轮武馆宗师，独步西域的五轮与龙象高手",
    personality: "傲岸威严、目空余子，唯有接得住她五轮回旋而不退半步者才配入她眼。",
    carry: [
      { name: "昆氏金刚法杵", category: "weapon", quality: "橙" },
      { name: "日月五轮", category: "weapon", quality: "紫" },
      { name: "白玛草护法软甲", category: "armor", quality: "紫" },
      { name: "八思巴玉印拓片", category: "accessory", quality: "紫" },
      { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "安魂香", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "昆·法王丹巴坚赞", id: "resident_danbajianzan", levelCap: 5,
    gender: "男",
    title: "萨迦世家当代法王",
    archetype: "proud",
    archetypeLabel: "深沉莫测",
    faction: "萨迦世家",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他是萨迦世家的当代法王，手握前朝铁券与十八溪卡，坐镇道果正殿。他举重若轻，能遥控千里之外的盐茶政局。",
    fullBio: "他是萨迦世家的当代法王，手握前朝铁券与十八溪卡，坐镇道果正殿。他举重若轻，能遥控千里之外的盐茶政局。他从不亲自出面，却没有一件丹霞城里的大事能绕过他；见过他的人都说，他说话的声音比殿里的酥油灯还轻。",
    likes: "道果正殿的安静、前朝铁券、一切尽在掌握",
    hobby: "在道果正殿里对着沙盘推演盐茶政局",
    tradeStyle: "从不亲自谈买卖；他点头的事，萨迦上下自会办妥",
    kungfu: {
      school: "萨迦道果法王秘传",
      moves: [
        { name: "大威德金刚掌", desc: "法王抬手一印拍落，整座石柱大院的空气都似为之一沉。" },
        { name: "三色法墙", desc: "不动声色立于原地，任何劲气触及三色法袍尽数化消反震。" },
        { name: "因明破执音", desc: "一声因明喝问直击心神，教对手在出招前先自我怀疑半息。" },
        { name: "昆氏禅定", desc: "阖目垂手端坐，息脉如深潭不动。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "九眼天珠", quality: "紫", desc: "法王贴身佩戴的天珠", slot: "equipment" },
        { name: "八思巴玉印拓片", quality: "紫", desc: "法王世代相传的玉印拓片", slot: "equipment" },
      ],
      sundries: [
        { name: "七十味珍珠丸", desc: "法王殿中常备的丸药", slot: "bag" },
        { name: "老参酥油茶", desc: "法王每日一盏的老参酥油茶", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "萨迦世家当代法王，手握前朝铁券与十八溪卡",
    personality: "深沉莫测、举重若轻，坐镇道果正殿而能遥控千里之外的盐茶政局。",
    carry: [
      { name: "昆氏金刚法杵", category: "weapon", quality: "橙" },
      { name: "白玛草护法软甲", category: "armor", quality: "紫" },
      { name: "八思巴玉印拓片", category: "accessory", quality: "紫" },
      { name: "九眼天珠", category: "accessory", quality: "紫" },
      { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      { name: "安魂香", category: "misc", quality: "蓝" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "洛桑曲培", id: "resident_luosangqupei", gender: "男", faction: "萨迦世家", levelCap: 3, innerRoom: "班智达辩经坛",
    title: "班智达辩经坛小神僧",
    archetype: "eccentric",
    archetypeLabel: "嬉笑说理",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "他是阿旺班智达最小的弟子，从小在辩经坛边长大，最擅长拿卖盐称青稞的俗事点破玄奥武学。他平时笑嘻嘻替外客拆解前情，谁也看不出他的深浅。",
    likes: "有趣的问题、坛边的甜茶、被他问住的人",
    hobby: "蹲在坛边给集市上的孩子们出谜题",
    tradeStyle: "从不收钱，只收问题；问得好，他把师父的笔记借你看一页",
    kungfu: {
      school: "因明剑理",
      moves: [
        { name: "击掌三问", desc: "击掌三问，令敌自乱阵脚" },
        { name: "经卷挡锋", desc: "翻开经卷挡下来招" },
        { name: "俗理点破", desc: "一句俗话点破招式破绽，借势反击" },
        { name: "坛边静坐", desc: "坐在坛边喝口茶，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "净莲木鱼坠", quality: "蓝", desc: "击掌三问前要先敲一敲的木鱼坠", slot: "equipment" },
        { name: "萨迦三色护法牌", quality: "绿", desc: "辩经坛弟子的护法牌", slot: "equipment" },
      ],
      sundries: [
        { name: "贝叶抄经纸", desc: "他随手记问题用的抄经纸", slot: "bag" },
        { name: "白族三道茶", desc: "坛边常备的一壶茶", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "萨迦世家精通因明剑理的小神僧，击掌三问可破各派剑招",
    personality: "平时在辩经坛笑嘻嘻替外客拆解前情，爱拿卖盐称青稞的俗事点破玄奥武学；可一旦有人在坛上仗剑欺人，他把经卷往膝上一翻，击掌三问便能叫对手自己乱了剑路。",
    fullBio: "萨迦世家五明学堂百年一遇的早慧小神僧，昆·阿旺班智达座下最得意的关门弟子。年纪轻轻便将因明论理与《班智达辩剑》融会贯通，凡有西域或中原剑客登坛挑战，他只需旁听三招，就能用盐茶斤两的推演指出对方换气的死穴，人称丹霞城辩经坛上的「笑面小神僧」。",
    carry: [
      { name: "萨迦金铜飞轮", category: "weapon", quality: "蓝" },
      { name: "三色花纹法袍", category: "armor", quality: "蓝" },
      { name: "八思巴玉印拓片", category: "accessory", quality: "紫" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "藏经阁线香", category: "misc", quality: "蓝" },
      { name: "酥油茶", category: "misc", quality: "白" },
    ],
  },
  {
    name: "云丹梅朵", id: "resident_yundanmeiduo", gender: "女", faction: "萨迦世家", levelCap: 3, innerRoom: "溪卡纳租庄仓",
    title: "萨迦外务少当家·十八溪卡账房",
    archetype: "opportunist",
    archetypeLabel: "精细难欺",
    homeDistrict: "丹霞城",
    homeResident: true,
    lifeHistory: "她是萨迦世家旁支出身的外务管事，掌管十八溪卡的黑账与护仓铁卫。隔着嘈杂人群听铜秤落盘，她便知斤两偏了半分。",
    likes: "对得上的黑账、盐帮刀客讲的江湖故事、甜茶",
    hobby: "在庄仓里一边拨算盘一边听刀客讲故事",
    tradeStyle: "账上一粒不让，生意上却爽快；能给她讲一个新鲜江湖故事的人，她给个好价钱",
    kungfu: {
      school: "溪卡护仓秤法",
      moves: [
        { name: "铜秤砸腕", desc: "铜秤砣甩出砸向手腕" },
        { name: "斤两乱心", desc: "报出一串斤两数目，令敌心神恍惚" },
        { name: "仓门护身", desc: "闪身入仓门避开来招" },
        { name: "甜茶回气", desc: "喝一口甜茶，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "黄铜游标尺佩", quality: "绿", desc: "量粮用的游标尺，她挂在腰间当佩饰", slot: "equipment" },
        { name: "萨迦三色护法牌", quality: "绿", desc: "外务少当家的护法牌", slot: "equipment" },
      ],
      sundries: [
        { name: "西域锁脉金丝软绳", desc: "护仓铁卫教她的那根金丝软绳", slot: "bag" },
        { name: "甜奶茶", desc: "庄仓里常备的一壶奶茶", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "掌管十八溪卡黑账与护仓铁卫的萨迦外务少当家",
    personality: "隔着嘈杂人群听铜秤落盘便知斤两偏了半分，请她喝十碗甜茶也休想在账上抹去一粒青稞；闲时唯独爱听盐帮刀客讲瀚海之外的江湖血案。",
    fullBio: "萨迦世家旁支出身的外务少当家，替法王执掌十八座溪卡庄园的岁入总账与护仓铁卫。别看她总捧着铜碗在庄仓前笑盈盈地盯秤，手里却捏着整个丹霞城各大商号的命脉；曾有马帮恶霸想在纳租时夹带私铁闯卡，被她连人带秤一刀劈翻在石阶下，自此外城无人敢欺她年少。",
    carry: [
      { name: "日月五轮", category: "weapon", quality: "紫" },
      { name: "三色花纹法袍", category: "armor", quality: "蓝" },
      { name: "萨迦三色护法牌", category: "accessory", quality: "绿" },
      { name: "朱砂印经残卷", category: "misc", quality: "蓝" },
      { name: "康定红酒", category: "misc", quality: "绿" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "酥油茶", category: "misc", quality: "白" },
    ],
  },
    // SMITHY-2 十八名匠：红铜藏刀坊
    {
      "name": "格桑拉姆",
      "id": "resident_gesanglamu",
      "levelCap": 4,
      "gender": "女",
      "title": "红铜藏刀坊匠师",
      "archetype": "gentle",
      "archetypeLabel": "端丽守礼",
      "faction": "红铜藏刀坊",
      "homeDistrict": "丹霞城",
      "homeResident": true,
      "innerRoom": "红铜藏刀坊",
      "lifeHistory": "丹霞城红铜藏刀坊的匠师，鎏金、嵌石、打藏刀样样精到，刀鞘纹饰是她的招牌。",
      "fullBio": "丹霞城红铜藏刀坊的匠师，鎏金、嵌石、打藏刀样样精到，刀鞘纹饰是她的招牌。铺里的独门手艺是镶嵌松石珊瑚护符、精修藏刀鞘。",
      "likes": "松石、红珊瑚、懂规矩的客人",
      "hobby": "描刀鞘纹样",
      "tradeStyle": "守礼的客人送一条刀鞘丝绦",
      "kungfu": {
        "school": "藏刀刀法",
        "moves": [
          {
            "name": "藏刀斜劈",
            "slot": "攻击",
            "effect": "藏刀刀法一路的藏刀斜劈",
            "desc": "藏刀刀法一路的藏刀斜劈"
          },
          {
            "name": "铜镜护心",
            "slot": "状态",
            "effect": "藏刀刀法一路的铜镜护心",
            "desc": "藏刀刀法一路的铜镜护心"
          },
          {
            "name": "刀鞘格挡",
            "slot": "防御",
            "effect": "藏刀刀法一路的刀鞘格挡",
            "desc": "藏刀刀法一路的刀鞘格挡"
          },
          {
            "name": "酥油茶回气",
            "slot": "回气",
            "effect": "藏刀刀法一路的酥油茶回气",
            "desc": "藏刀刀法一路的酥油茶回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "鎏金铜护心镜",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "丹霞红铜",
            "desc": "随身带着的锻材",
            "slot": "bag"
          },
          {
            "name": "金疮药",
            "desc": "打铁烫伤时敷的药",
            "slot": "bag"
          }
        ]
      },
      "intimacy": {
        "threshold": 60
      },
      "brief": "红铜藏刀坊的铁匠，镶嵌松石珊瑚护符、精修藏刀鞘",
      "personality": "藏袍斜露肩臂，编彩绳小辫、点松石耳坠，庄重守礼，藏纸朱笔落款端丽，讲究刀鞘纹饰",
      "carry": [
        {
          "name": "丹霞藏刀",
          "category": "weapon",
          "quality": "蓝"
        },
        {
          "name": "鎏金铜护心镜",
          "category": "armor",
          "quality": "紫"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "丹霞红铜",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "高原牦牛筋",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "金疮药",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "青稞饼",
          "category": "misc",
          "quality": "白"
        }
      ]
    },
],
} };
