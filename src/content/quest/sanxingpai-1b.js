import { SX, GB, at, catalog } from "./sanxingpai-1-shared.js";

export default { quest: {
  sanxingpai_side_2_chiluhuo: {
    id: "sanxingpai_side_2_chiluhuo",
    type: "QT_TALK",
    title: "赤炉缺炭",
    giver: "樊枯",
    giverId: "resident_fanku",
    localOnly: true,
    requiresQuestCompleted: "sanxingpai_2_sanmianjianzhen",
    description: "神树的一根铜枝裂了，樊枯要重新浇铸，偏偏赤炉的炭快烧完了。普通炭火候不够，雪山上的寒木炭才压得住古铜。",
    stages: [
      {
        id: "bellows",
        requireLocation: at("铸铜地窖·赤炉窟"),
        playerHint: "替樊枯拉一夜风箱，把炉温稳住。",
        description: "炽热炉火映红了狭小铸坊，樊枯满脸炭灰、双目死死盯着坩埚里翻滚的赤红铜汁，一把将滚烫光滑的风箱拉杆塞进你手里，声音沙哑而急促：「火候正到紧要处，风绝不能断——你来拉，我盯着炉口！」",
        completionFlag: "quest_sxs2_bellows",
      },
      {
        id: "charcoal",
        requireLocation: at("铸铜地窖·赤炉窟"),
        playerHint: "给赤炉添炭：用镇上的普通炭凑合，或花六十两托人从雪山捎寒木炭。",
        description: "炉里最后一层炭烧成了白灰，铜水还没化透。樊枯盯着炉口，等你拿主意。",
        completionFlag: ["quest_sxs2_common", "quest_sxs2_cold"],
        choices: [
          { flag: "quest_sxs2_common", label: "用普通炭", resolve: "none",
            narration: "普通炭烧得急，铜枝浇是浇上了，接缝处留了一道发黑的纹。樊枯摸了摸，没说话。" },
          { flag: "quest_sxs2_cold", label: "花六十两买寒木炭", resolve: "none", requiresMoney: 60,
            narration: "寒木炭一进炉，火色从红变成了青白。铜枝接得严丝合缝，樊枯用剩下的铜水顺手给你浇了一副护腕。" },
        ],
        onReach: {
          money: 150,
          factionRep: { [SX]: 12 },
          byFlag: {
            quest_sxs2_common: { items: catalog("古蜀艾草宁神香", 2) },
            quest_sxs2_cold: { money: -60, items: catalog("赤炉青铜护腕"), favorability: { 樊枯: 20 } },
          },
        },
      },
    ],
    rewardText: "神树的铜枝补上了，夜里风过，九枝的声音又齐了。",
  },

  sanxingpai_side_3_shenniaocanye: {
    id: "sanxingpai_side_3_shenniaocanye",
    type: "QT_TALK",
    title: "太阳神鸟残片",
    giver: "姜泠",
    giverId: "resident_jiangling",
    localOnly: true,
    requiresFactionRep: { [SX]: 30 },
    description: "神树底座的暗室要一面太阳神鸟才能打开。那面金箔盘三十年前碎成了三片，流落在外。",
    stages: [
      {
        id: "jade",
        giver: null,
        requireLocation: at("玉器轩", "天都镇"),
        playerHint: "在天都镇玉器轩找到第一片：花八十两赎回，或从盗墓掮客手里抢回来。",
        description: "玉器轩的柜台里摆着一片薄薄的金箔，掌柜说是「西域来的旧货」，开价八十两。旁边一个掮客也盯上了它。",
        completionFlag: ["quest_sxs3_buy", "quest_sxs3_fight"],
        choices: [
          { flag: "quest_sxs3_buy", label: "花八十两赎回", resolve: "none", requiresMoney: 80,
            narration: "你干脆利落数出八十两银子拍在柜面上，掌柜眉开眼笑地忙用红纸把金箔残页仔细包好双手递来。门外那名盗墓掮客见势被截胡，气急败坏地啐了一口骂骂咧咧拂袖而去。" },
          { flag: "quest_sxs3_fight", label: "抢在掮客前头", resolve: "combat", combatNpc: { name: "盗墓掮客", levelCap: 3 }, preBattle: "摊前灯火摇曳，盗墓掮客见你抢先盯上金箔残页，脸色一沉、带着跟班恶狠狠挤上前伸手硬夺，嘴里不干不净地威吓起来。", aftermath: "掮客捂着乌青的眼眶骂骂咧咧地逃出巷口，掌柜吓出一身冷汗，连忙把残页小心包好双手奉上，再不敢坐地起价。" },
        ],
        onReach: {
          items: [{ name: "神鸟金箔残片·其一", category: "misc", quality: "蓝", desc: "太阳神鸟金箔盘三残片之一，从玉器轩赎回。" }],
          byFlag: { quest_sxs3_buy: { money: -80 } },
        },
      },
      {
        id: "beggar",
        giver: null,
        requireLocation: at("土地庙正殿·聚义堂"),
        playerHint: "去破庙聚义堂问严九斤要第二片。",
        description: "严九斤从烟袋锅底抠出一片金箔：「三十年前一个戴面具的托我保管的，说总有人来拿。」第三片他也知道下落——在哑巴七的竹板夹层里。",
        completionFlag: "quest_sxs3_beggar",
        onReach: {
          items: [
            { name: "神鸟金箔残片·其二", category: "misc", quality: "蓝", desc: "严九斤烟袋锅底抠出的那片，三十年前戴面具的人所托。" },
            { name: "神鸟金箔残片·其三", category: "misc", quality: "蓝", desc: "从哑巴七竹板夹层里讨回的那片。" },
          ],
          favorability: { 严九斤: 5 },
        },
      },
      {
        id: "weld",
        giver: null,
        requireLocation: at("铸铜地窖·赤炉窟"),
        playerHint: "把三片残片带给樊枯焊合，再决定交还古墟，还是私自拿去变卖。",
        description: "樊枯用最细的金丝把三片焊在一起，十二道光芒转成一圈，四只神鸟首尾相衔。他把神鸟放在你掌心：「交给古墟，暗室为你开；拿去卖，三星派从此不认你。」",
        completionFlag: ["quest_sxs3_return", "quest_sxs3_sell"],
        // 焊合须三片齐聚：残片没找齐带回赤炉窟，樊枯的金丝无处下手。
        requiresItems: ["神鸟金箔残片·其一", "神鸟金箔残片·其二", "神鸟金箔残片·其三"],
        choices: [
          { flag: "quest_sxs3_return", label: "交还古墟", resolve: "none",
            narration: "你把神鸟放回樊枯手里。他摇摇头又推回来：「钥匙得在走那条路的人身上。」剩下的一缕金箔，他压进铜框给你做了块佩。" },
          { flag: "quest_sxs3_sell", label: "私自变卖", resolve: "none",
            narration: "你把神鸟揣进怀里走出地窖。身后赤炉的锤声停了，青铜面人站在坑口，一动不动地看着你离开。" },
        ],
        onReach: {
          byFlag: {
            quest_sxs3_return: { money: 220, items: [...catalog("太阳神鸟残片"), ...catalog("神鸟金箔佩")], factionRep: { [SX]: 18 }, favorability: { 樊枯: 10, 姜泠: 10 } },
            quest_sxs3_sell: { money: 800, factionRep: { [SX]: -45 }, favorabilitySet: { 樊枯: 0, 姜泠: 0 }, flags: ["sanxing_shenniao_sold"] },
          },
        },
      },
    ],
    rewardText: "神树底座的暗门，只认那面太阳神鸟。",
  },

  sanxingpai_4_sanshinianjiushi: {
    id: "sanxingpai_4_sanshinianjiushi",
    type: "QT_TALK",
    // 私卖太阳神鸟者三星派从此不认——主线整线关闭，不留「井能下、试剑开不了」的半开软锁。
    blockedByFlags: ["sanxing_shenniao_sold"],
    title: "三十年前的旧客",
    giver: "纵目者",
    giverId: "resident_zongmuzhe",
    localOnly: true,
    requiresQuestCompleted: "sanxingpai_3_tongyinxuanji",
    requiresAnyOf: ["xueshan_4_yadi_zhenxiang", "yudingtusi_3_jiuqi_canyin"],
    requiresFactionRep: { [SX]: 65 },
    description: "你在雪山崖底或土司府库房里摸到的那桩三十年旧事，传进了古墟。纵目者第一次睁开眼：「三十年前，也有一个外人站在你这个位置。」",
    stages: [
      {
        id: "summon",
        requireLocation: at("青铜神树下"),
        playerHint: "在青铜神树下听纵目者说三十年前的旧客。",
        description: "纵目者没有下树，声音像从青铜里传出来：「碑廊最深处有一只封了三十年的铜盒。姜泠带你去，打开它。」",
        completionFlag: "quest_sx4_summon",
      },
      {
        id: "box",
        giver: null,
        requireLocation: at("古蜀石刻廊"),
        playerHint: "去古蜀石刻廊最深处，打开那只封了三十年的青铜小盒。",
        description: "盒里没有剑谱，只有一枚裂了一角的藏地老白玉佩和一张泛黄的拓片。拓片上是老土司桑杰的亲笔：他当年万里奔波，把流落雪山古道的神鸟残片送还古墟，只求「山外无欺、草场无争」。",
        completionFlag: "quest_sx4_box",
        onReach: {
          items: [
            { name: "裂角老白玉佩", category: "misc", quality: "蓝", desc: "铜盒里裂了一角的藏地老白玉佩，老土司桑杰旧物。" },
            { name: "桑杰亲笔拓片", category: "misc", quality: "蓝", desc: "泛黄的拓片，老土司亲笔：但求「山外无欺、草场无争」。" },
          ],
        },
      },
      {
        id: "quarrel",
        giver: null,
        requireLocation: at("古蜀石刻廊"),
        playerHint: "樊枯闻讯赶来，要古墟封墟断念。劝服他，或不理他、只凭剑心去说服纵目者。",
        description: "樊枯一锤砸在碑脚：「旧客死了，他儿子烂了，古墟凭什么再开门？」纵目者的声音从廊外传来：「明知旧友之子借古墟的泥鱼肉乡里，闭目不见，是守道，还是同谋？」",
        completionFlag: ["quest_sx4_persuade", "quest_sx4_persuade_forge", "quest_sx4_alone"],
        choices: [
          { flag: "quest_sx4_persuade", label: "以匠心论道，劝服樊枯", resolve: "none", requiresFavor: { 樊枯: 30 },
            narration: "「铜器被人拿去造假，污的是祖宗的名声。不讨回来，才叫辱没先祖。」樊枯攥着锤子半天没说话，最后把锤子往腰后一插：「……守墟的人，跟你走。」" },
          { flag: "quest_sx4_persuade_forge", label: "提赤炉补枝的旧情，劝服樊枯", resolve: "none", requiresQuestCompleted: "sanxingpai_side_2_chiluhuo",
            narration: "你指了指神树上那根你帮他补过的铜枝。樊枯盯着它看了很久，骂了一句「拉风箱笨手笨脚」，转身去收拾他的铜锤：「守墟的人，跟你走。」" },
          { flag: "quest_sx4_alone", label: "不理樊枯，只凭剑心说服纵目者", resolve: "none",
            narration: "你没再看樊枯一眼，朝廊外的神树递了一记问心剑。剑风过处，纵目者轻轻「嗯」了一声。樊枯啐了一口，回赤炉窟去了。" },
        ],
        onReach: {
          byFlag: {
            quest_sx4_persuade: { flags: ["sanxing_fanku_persuaded"], favorability: { 樊枯: 10 } },
            quest_sx4_persuade_forge: { flags: ["sanxing_fanku_persuaded"], favorability: { 樊枯: 10 } },
            quest_sx4_alone: { favorability: { 樊枯: -10 } },
          },
        },
      },
      {
        id: "mirror",
        giver: null,
        requireLocation: at("金乌暗室·归墟秘井"),
        playerHint: "持太阳神鸟拨开神树底座的暗门，下归墟秘井受「纵目问心」：以己身武学击败自己的执念镜像。",
        description: "井底那块圆台亮了起来。水面里站起一个和你一模一样的人，出的是你最熟的那一招，比你快半分。",
        completionFlag: ["quest_sx4_mirror"],
        // 暗门只认神鸟：太阳神鸟不在身上，归墟秘井的暗门拨不开。
        requiresItems: ["太阳神鸟残片"],
        choices: [
          { flag: "quest_sx4_mirror", label: "直面执念镜像", resolve: "combat", combatNpc: { name: "纵目问心·执念镜像", levelCap: 4 }, preBattle: "青铜古镜骤然幽光大盛，雾气翻涌间竟凝出一道与你身形招式如出一辙的执念镜像，提兵无声逼近，逼你直面心底最深的犹疑。", aftermath: "最后一击落定，镜像如琉璃般寸寸碎散，化作点点微光没入古镜。石室寒意尽褪，你胸中豁然一清，纵目问心这一关终究勘破。" },
        ],
        onReach: {
          items: [{ name: "归墟井底金叶", category: "misc", quality: "蓝", desc: "执念镜像散作的一枚金叶，纵目问心的凭证。" }],
        },
      },
      {
        id: "verdict",
        requireLocation: at("青铜神树下"),
        playerHint: "带着井底金叶回青铜神树下，见纵目者。",
        description: "纵目者收下你带出来的金叶，沉声道：「古墟闭门三十年，今日为你开一道缝。」他把那枚老白玉佩还到你手里：「桑杰朵杰认得这块玉。」",
        completionFlag: "quest_sx4_done",
        // 复命须叶在手：井底金叶没带出来，纵目者不会认这趟问心。
        requiresItems: ["归墟井底金叶"],
        onReach: {
          money: 400,
          items: catalog("老土司藏玉誓佩"),
          factionRep: { [SX]: 30 },
          favorability: { 姜泠: 10 },
        },
      },
    ],
    rewardText: "金乌破妄剑的修习资格为你开了。老土司藏玉誓佩，是终局里震慑桑杰朵杰的铁证。",
  },

  sanxingpai_5_jinwupowang: {
    id: "sanxingpai_5_jinwupowang",
    type: "QT_TALK",
    title: "金乌破妄",
    giver: "纵目者",
    giverId: "resident_zongmuzhe",
    localOnly: true,
    requiresQuestCompleted: "sanxingpai_4_sanshinianjiushi",
    requiresFactionRep: { [SX]: 80 },
    description: "曲措乡大战在即。你带着土司伪契和三十年前的旧佩重返神树台，请这座闭门千年的古墟出一次手。",
    stages: [
      {
        id: "plea",
        requireLocation: at("青铜神树下"),
        playerHint: "在青铜神树下向纵目者递上曲措乡的战书。",
        description: "你把战书、伪契和老白玉佩一一摆在神树下的青石上。纵目者看了很久：「三星派不结江湖之盟。要我们出墟，先让我看你的剑。」",
        completionFlag: "quest_sx5_plea",
        // 请墟须凭铁证：伪契与老白玉佩不在身上，神树下无物可摆。
        requiresItems: ["伪造地契样本", "老土司藏玉誓佩"],
      },
      {
        id: "spar",
        requireLocation: at("青铜神树下"),
        playerHint: "与纵目者在神树下过招三合，不问胜负，只看剑意是否清明。",
        description: "三合过后，你的剑停在半空，纵目者的剑也停在半空。九只铜鸟同时振了一下翅。「剑里没有私心。够了。」",
        completionFlag: "quest_sx5_spar",
      },
      {
        id: "pact",
        requireLocation: at("青铜神树下"),
        playerHint: "定下三星派入局曲措终局的方式：请下金乌符、三面压阵；或请纵目者破戒出墟。",
        description: "纵目者站在神树最高的一枝上，望着曲措乡的方向：「怎么出墟，你说。」",
        completionFlag: ["quest_sx5_seal", "quest_sx5_descend"],
        choices: [
          { flag: "quest_sx5_seal", label: "请下金乌符·三面压阵", resolve: "none",
            narration: "纵目者把一片金箔按进你掌心：「我不下树。甲、乙、丙替我走一趟。」三名青铜面人摘下剑，第一次跨出了界碑林。" },
          { flag: "quest_sx5_descend", label: "破戒出墟·请纵目者亲临", resolve: "none",
            requiresFactionRep: { [SX]: 100 }, requiresFlag: ["sanxing_fanku_persuaded"],
            narration: "纵目者从神树上一步步走下来，三十年来第一次踩到地面。樊枯在树下替他系好麻袍：「守墟的人，都跟你走。」" },
        ],
        onReach: {
          money: 600,
          factionRep: { [SX]: 35, 鱼定土司府: -20 },
          flags: ["endgame_ally_sanxing"],
          byFlag: {
            quest_sx5_seal: { items: catalog("金乌破妄符"), flags: ["endgame_buff_sanxing_mask_array"] },
            quest_sx5_descend: { flags: ["flag_sanxing_zongmu_ally", "endgame_ally_sanxing_full"] },
          },
        },
      },
      {
        id: "farewell",
        giver: null,
        requireLocation: at("鸭子河畔"),
        playerHint: "出墟前去鸭子河畔，姜泠在界碑林送你。",
        description: "姜泠把一只油布信筒交给你：「古墟的动向，我托丐帮的鹰捎去曲措。你走前头，我们跟着。」",
        completionFlag: "quest_sx5_farewell",
      },
    ],
    rewardText: "终局战三星派以「七客」入局：请下金乌符，则青铜面人甲乙丙三面剑阵硬破桑杰朵杰的绝杀连招，古蜀验印镜当众击溃土司私兵斗志；请动纵目者亲临，则他以一记金乌破妄剑正面压制桑杰朵杰，抛出老土司藏玉誓佩击溃其心防，局势归于「古蜀照真·无争尾声」。",
  },

} };
