export default { quest: {
  lamamiao_1_xianghuoanying: {
    id: "lamamiao_1_xianghuoanying",
    type: "QT_TALK",
    title: "香火暗影",
    giver: "洛桑",
    giverId: "resident_luosang",
    localOnly: true,
    requiresFactionRep: { 喇嘛庙: 0 },
    description: "行脚僧洛桑在山门外拉住你：土司府管家陆福生今日派人押了三车「香火青稞」上山，米袋底下渗出怪异的黑油味，车夫还鬼祟地往藏经阁后窗张望。",
    stages: [
      {
        id: "intercept",
        requireLocation: { district: "喇嘛庙", inner: "山门" },
        playerHint: "在山门石阶截查土司府的运粮车队。",
        description: "表层是好青稞，底层竟掺着受潮霉米，更藏着一封陆福生写给寺中暗桩的密条：「趁冬至前烧掉甲字号旧册。」押车差役见事败露，拔刀威吓。",
        completionFlag: ["quest_lama1_fight", "quest_lama1_awe"],
        choices: [
          { flag: "quest_lama1_fight", label: "拔刀截车", resolve: "combat", combatNpc: { name: "土司府押车差役", levelCap: 5 }, preBattle: "山道弯口车轮吱呀，土司府押车差役见你拔刀横在路中，脸色骤沉、齐声喝骂，抽刀护在货车两侧摆开架势。", aftermath: "押车差役被打得丢盔弃甲、仓皇退走。你掀开油布查验车厢，果然见里面藏着见不得光的私货与账单，山风卷着经幡声，证据已稳稳落入你手。" },
          { flag: "quest_lama1_awe", label: "凭威望震慑", resolve: "none", narration: "你把密条往差役眼前一亮：「这字是谁的，你比我清楚。」差役脸色煞白，刀到底没敢拔出鞘。" },
        ],
        // 截下车队起出证物——霉米样本与密条真进背包，下一程去大殿禀报须带在身上。
        onReach: {
          items: [
            { name: "霉米样本", category: "misc", quality: "白", desc: "从土司府运粮车底层起出的受潮霉米，黑油味冲鼻。" },
            { name: "陆福生密条", category: "misc", quality: "蓝", desc: "「趁冬至前烧掉甲字号旧册。」押车差役贴身藏的密条。" },
          ],
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: { district: "喇嘛庙", inner: "大殿" },
        playerHint: "携霉米样本与密条去大殿禀报住持。",
        description: "住持嘉措神色晦暗，让你莫把事情闹大，只淡淡打发差役下山。守塔首座罗布桑在殿柱后冷冷看着。",
        completionFlag: ["flag_lama_exposed_rice", "flag_lama_stealth_rice"],
        // 禀报须实证在手：没在车队起出霉米与密条，大殿这一步不展开。
        requiresItems: ["霉米样本", "陆福生密条"],
        choices: [
          { flag: "flag_lama_exposed_rice", label: "当众揭穿，交罗布桑处理", resolve: "none", narration: "罗布桑当场把霉米倾倒在山门外，退回土司府，狠狠折了陆福生的颜面。住持望着山门叹了口气。" },
          { flag: "flag_lama_stealth_rice", label: "听住持劝告，暗留密条", resolve: "none", narration: "你放差役体面下山，暗地把密条交给洛桑与次仁顺藤摸瓜。住持合十：「施主肯给老衲留这分体面。」" },
        ],
        onReach: {
          money: 60,
          items: [{ name: "藏红花平安袋", fromCatalog: true }],
          factionRep: { 喇嘛庙: 15 },
          flags: ["lama_introduced"],
          byFlag: {
            flag_lama_exposed_rice: { factionRep: { 鱼定土司府: -8, 鱼定村: 3 }, favorability: { 罗布桑: 10, 喇嘛庙住持: -5 } },
            flag_lama_stealth_rice: { favorability: { 喇嘛庙住持: 10 } },
          },
        },
      },
    ],
    rewardText: "洛桑把一只藏红花平安袋塞进你手里：「施主这回替寺里挡了一刀，往后山门里的人都认得你了。」",
  },

  lamamiao_2_canjuanjiuhui: {
    id: "lamamiao_2_canjuanjiuhui",
    type: "QT_TALK",
    title: "残卷与旧灰",
    giver: "次仁",
    giverId: "resident_ciren",
    localOnly: true,
    requiresQuestCompleted: "lamamiao_1_xianghuoanying",
    requiresFactionRep: { 喇嘛庙: 15 },
    description: "藏经沙弥次仁在角落悄悄拦住你：昨夜有人潜入阁中烧毁了甲字号木匣，他浇水抢出半卷烧焦的《功德田亩录》，上面还夹着一页前任经师强巴的亲笔夹注。",
    stages: [
      {
        id: "ashes",
        requireLocation: { district: "喇嘛庙", inner: "藏经阁" },
        playerHint: "在藏经阁听次仁说昨夜的火。",
        description: "次仁捧出那半卷焦边残页，手指夹在经页里直发抖：「窗外雪地上有脚印，一路往素斋去了。」",
        completionFlag: "quest_lama2_ashes",
      },
      {
        id: "trail",
        giver: null,
        requireLocation: { district: "喇嘛庙", inner: "素斋" },
        playerHint: "循着雪地脚印去素斋炉灰里找纵火的人。",
        description: "炉灰里埋着一截没烧完的火绳。你揪出受陆福生银钱胁迫的寺外杂役，他跪在灶边求饶。",
        completionFlag: ["quest_lama2_spare", "quest_lama2_seize"],
        choices: [
          { flag: "quest_lama2_spare", label: "放其生路换口供", resolve: "none", narration: "杂役哆嗦着招了：是陆管家的人给了他五两银子，让他烧甲字号木匣。你放他从后山小路走了。" },
          { flag: "quest_lama2_seize", label: "扭送戒律堂", resolve: "none", narration: "你把杂役扭送戒律堂，戒律僧审到半夜，他供出了陆福生的名字。" },
        ],
        onReach: {
          items: [{ name: "焦边功德录残页", fromCatalog: true }],
        },
      },
      {
        id: "confront",
        giver: null,
        requireLocation: { district: "喇嘛庙", inner: "西厢僧舍" },
        playerHint: "携残卷与夹注去西厢僧舍质问住持。",
        description: "夹注里赫然写着：「庚午冬月，雪崖双雄绝命，吾拾残剑半枚、玉佩一方，封于白塔之下，恐生灭门大祸，唯嘉措知其半。」住持手抖打翻了酥油灯，仍咬牙不肯吐露全貌：「若真想查，先去问问雪山派的人还愿不愿见血。」",
        completionFlag: ["flag_lama2_share_caidan", "flag_lama2_seal"],
        // 质问须挟物而往：残页不在身上，住持那盏酥油灯不会打翻。
        requiresItems: ["焦边功德录残页"],
        choices: [
          { flag: "flag_lama2_share_caidan", label: "抄本交予鱼定村才旦", resolve: "none", narration: "你把《功德田亩录》誊了一份，托人送下山交给才旦。地契的事，鱼定村也该知道。" },
          { flag: "flag_lama2_seal", label: "封存藏经阁，只查白塔旧案", resolve: "none", narration: "你把残卷封回藏经阁暗格，不打草惊蛇。次仁点头：「先查白塔。」" },
        ],
        onReach: {
          money: 100,
          factionRep: { 喇嘛庙: 20 },
          byFlag: {
            flag_lama2_share_caidan: { factionRep: { 鱼定村: 10, 鱼定土司府: -5 }, favorability: { 才旦: 10 } },
            flag_lama2_seal: { factionRep: { 喇嘛庙: 5 } },
          },
        },
      },
    ],
    rewardText: "罗布桑听说了夹注，在护法禅院里对着空钟站了一夜——他愿意教你《听钟·无畏》了。",
  },

  lamamiao_3_xuenihongzhua: {
    id: "lamamiao_3_xuenihongzhua",
    type: "QT_TALK",
    title: "雪泥鸿爪",
    giver: "罗布桑",
    giverId: "resident_luobusang",
    localOnly: true,
    requiresQuestCompleted: "lamamiao_2_canjuanjiuhui",
    requiresFactionRep: { 喇嘛庙: 30 },
    description: "罗布桑在白塔下等你。师父圆寂前从未把「双雄绝命」的详情告诉他，只把开启白塔地宫的半枚转经铜钥留给了住持，另半枚交由守塔人保管。",
    stages: [
      {
        id: "pagoda",
        requireLocation: { district: "白塔", inner: "塔基石柱前院" },
        playerHint: "在白塔塔基石柱前院见守塔首座罗布桑。",
        description: "罗布桑递给你一封乌金手信：「持此去雪山派，见何雨谢夫人。夹注里那枚玉佩若真是呼延大侠的，她认得。」",
        completionFlag: "quest_lama3_letter",
        onReach: {
          items: [{ name: "乌金手信", category: "misc", quality: "蓝", desc: "罗布桑的亲笔信，乌金纸封，请雪山派何雨谢亲启。" }],
        },
      },
      {
        id: "xueshan",
        giver: null,
        requireLocation: { district: "雪山派", inner: "内堂" },
        playerHint: "北上雪山派内堂，拿夹注请何雨谢核验玉佩。",
        description: "何雨谢闻言久久沉默，旧疾微发。良久，她确认玉佩确为亡夫贴身之物，取出一块能与地宫机关合榫的雪山冰纹玉扣。",
        completionFlag: ["flag_xueshan_lama_reconciled", "quest_lama3_blunt"],
        // 北上须持信而往：乌金手信不在身上，雪山派内堂不会为你开门。
        requiresItems: ["乌金手信"],
        choices: [
          { flag: "flag_xueshan_lama_reconciled", label: "替住持求情", resolve: "none", narration: "你告诉何雨谢：嘉措当年只是十六岁的少年，强巴经师封塔是为息祸。她闭目良久：「三十年了，雪山派也不想再见血。」" },
          { flag: "quest_lama3_blunt", label: "直言喇嘛庙有愧雪山派", resolve: "none", narration: "你直言喇嘛庙瞒了三十年。何雨谢冷然：「那就请住持亲自登雪山致歉。」" },
        ],
        onReach: {
          items: [{ name: "雪山冰纹玉扣", fromCatalog: true }],
          byFlag: {
            flag_xueshan_lama_reconciled: { factionRep: { 雪山派: 5 } },
            quest_lama3_blunt: { favorability: { 罗布桑: 15, 喇嘛庙住持: -10 } },
          },
        },
      },
      {
        id: "key",
        giver: null,
        requireLocation: { district: "喇嘛庙", inner: "西厢僧舍" },
        playerHint: "带冰纹玉扣回喇嘛庙西厢僧舍，摆在住持案前。",
        description: "住持看着与自己缺了一颗的蜜蜡念珠并排放置的冰纹玉扣，三十年心防终于松动，交出另一半转经铜钥，准你入白塔地宫问心。",
        completionFlag: "quest_lama3_key",
        // 回山复命须带信物：冰纹玉扣不在手里，住持不会交出另半枚铜钥。
        requiresItems: ["雪山冰纹玉扣"],
        onReach: {
          money: 150,
          items: [{ name: "转经铜钥", fromCatalog: true }],
          factionRep: { 喇嘛庙: 25, 雪山派: 15 },
          flags: ["white_pagoda_crypt_clue"],
        },
      },
    ],
    rewardText: "两半转经铜钥合在一处。塔基第三座暗纹经筒逆转三圈，白塔地宫的石门从此为你开着。",
  },

  lamamiao_4_digongwenxin: {
    id: "lamamiao_4_digongwenxin",
    type: "QT_TALK",
    title: "地宫问心",
    giver: "喇嘛庙住持",
    giverId: "resident_lama_abbot",
    localOnly: true,
    requiresQuestCompleted: "lamamiao_3_xuenihongzhua",
    requiresFactionRep: { 喇嘛庙: 40 },
    description: "住持终于肯与你、罗布桑一同下白塔地宫。守塔僧团依三十年古规拦路：入地宫者须过「戒、定、慧」三关。",
    stages: [
      {
        id: "resolve",
        requireLocation: { district: "喇嘛庙", inner: "西厢僧舍" },
        playerHint: "在西厢僧舍见住持，约定同下白塔地宫。",
        description: "住持吹灭了禅房里多点的三盏酥油灯：「老衲怕了三十年。这一回，施主走在前头。」",
        completionFlag: "quest_lama4_resolve",
      },
      {
        id: "trial",
        giver: null,
        requireLocation: { district: "白塔", inner: "白塔地宫" },
        playerHint: "下白塔地宫，闯「戒、定、慧」三关。",
        description: "第一关文斗问心，第三关在寒石阵中静守不动明王印三息；第二关，罗布桑提杵立在石阶尽头：「接我十招。」",
        completionFlag: "quest_lama4_trial",
        choices: [
          { flag: "quest_lama4_trial", label: "与守塔僧团过招", resolve: "combat", combatNpc: { name: "白塔守塔护法僧", levelCap: 4, spar: true }, preBattle: "白塔地宫石阶幽深，守塔护法僧横杖当关，眼神澄明而肃穆：「经师旧训，无胆无力者不得入内——施主，得罪了！」", aftermath: "护法僧收杖合十，微微喘息着侧身让出石阶，神色间多了几分敬重：「施主招正气沉，确非妄闯之辈，请入内一观罢。」" },
        ],
      },
      {
        id: "truth",
        giver: null,
        requireLocation: { district: "白塔", inner: "白塔地宫" },
        playerHint: "打开地宫最深处的玄石龛。",
        description: "玄石龛里封着死斗遗落的断刃、玉佩，还有强巴经师临终刻在石壁上的血书：老土司与呼延大侠原是遭人挑拨误会而战，临终双双悔悟。龛底压着老土司的真地契原本。住持跪在师父舍利塔前痛哭失声，与罗布桑师兄弟相拥释怀。",
        completionFlag: "quest_lama4_truth",
        // 开龛须钥：两半转经铜钥不在身上，玄石龛打不开。
        requiresItems: ["转经铜钥"],
        onReach: {
          money: 200,
          items: [
            { name: "老土司真地契原件", fromCatalog: true },
            { name: "前任经师舍利护符", fromCatalog: true },
          ],
          factionRep: { 喇嘛庙: 30, 雪山派: 10, 鱼定土司府: -15 },
          flags: ["lama_crypt_truth"],
        },
      },
    ],
    rewardText: "寺中静守派与守塔派从此合一。老土司的真地契在你手里——这是终局最硬的一件铁证。",
  },
} };
