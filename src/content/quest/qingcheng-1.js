// 青城派主线（雅江）。按《雅江_据点设计稿》§九预留钩子落地：
//   青1 = 青城线·讨公道（松鹤道长：拜山门遇受罚弟子，自主抉择是否相助讨回被扣药材）
//   青2 = 青城线·冒名（玉真子：有人冒青城派名行骗）
//   青3 = 伏龙观下的三十年前剑约（青霞子亲授线，武学表 kf_fulong 的 unlock.note 引用了这条任务）
// 门槛一律走 PR237 顶层 requiresFactionRep / requiresPrestige，全档 ≤100。
// 派系加分的「拒收人」沿用各势力惯例 -19。
export default { quest: {
  qingcheng_1_taogongdao: {
    id: "qingcheng_1_taogongdao",
    type: "QT_TALK",
    title: "码头讨公道",
    giver: "松鹤道长",
    giverId: "resident_songhe",
    localOnly: true,
    requiresFactionRep: { 青城派: 0 },
    requiresPrestige: -19,
    description: "初登青城山门，剑坪上正跪着一名衣摆沾泥的年轻弟子受罚——他奉命去江门街码头接应马帮送来的三船药材，却遭码头一霸盘老七坐地起价、扣货不放。松鹤道长见外客登门，敛了怒色拱手道「让少侠见笑了」，是否出手相助，全凭你自行定夺。",
    stages: [
      {
        id: "brief",
        requireLocation: { district: "雅江", inner: "剑坪" },
        playerHint: "在剑坪观望青城师徒问责：可主动提出相助，也可袖手旁观。",
        description: "你踏上青城剑坪拜山门，正撞见一名年轻弟子垂首跪在青石上领罚，衣摆溅满江泥。他奉命去雅江·江门街码头接应马帮给药圃送来的三船药材，却被码头一霸盘老七坐地起价、翻倍勒索过路钱，硬是扣着货不肯放，弟子讨要无果，只得空手回山受责。松鹤道长见有江湖客登门，立刻收了训斥，略一拱手，神色微有赧然：「家门管教不严，反叫市井无赖拿捏了去，倒让少侠见笑了。」",
        completionFlag: ["quest_qc1_accept", "quest_qc1_decline"],
        endByFlag: {
          quest_qc1_decline: "failed",
        },
        choices: [
          {
            flag: "quest_qc1_accept",
            label: "主动相助，替青城去码头讨回药材",
            resolve: "auto",
            narration: "你抱拳表明愿代跑一趟江门街码头。松鹤道长先是一怔，连声推辞「素昧平生，岂敢劳烦少侠」，见你态度诚恳执意相帮，这才略显局促地从道袍袖中摸出一卷盖着青城朱砂印戳的货单账本，双手郑重递到你面前：「实不相瞒，这三船药材是药圃急着入灶的，玉真子那边一日也拖不得，贫道身为一派长老又不便亲自下场与市井泼皮动武。少侠既肯援手，请持此货单账本去雅江·江门街码头找盘老七——拿账本讲理压他也好，拔剑教训他也好，务请保全药材，讨回『被扣的青城药材』后押回剑坪，亲手交贫道当面验货。青城上下，郑重拜谢。」话音未落，跪在石坪上的年轻弟子抬起头，朝你投来一道满怀感激的眼神。",
          },
          {
            flag: "quest_qc1_decline",
            label: "事不关己，拱手告辞袖手旁观",
            resolve: "auto",
            narration: "你只作未闻，拱手回了一礼便错身下坪。松鹤道长神色如常，淡淡还礼道「少侠请便」，待你走远，才转身继续训诫跪在青石上的弟子。青城门内的风波，终究与你无干。",
          },
        ],
        onReach: {
          byFlag: {
            quest_qc1_accept: { favorability: { 松鹤道长: 3 } },
            quest_qc1_decline: {},
          },
        },
      },
      {
        id: "dock",
        giver: null,
        requireLocation: { district: "雅江", inner: "江门街" },
        playerHint: "持货单账本去雅江·江门街码头找盘老七讨回三船药材。",
        description: "雅江·江门街码头上，盘老七正蹲在一摞封箱的青城草药上剥胡豆，身后七八个脚夫拎着棍棒围上来。见你手里攥着青城货单账本，他斜眼冷笑：「刚才那个小道士夹着尾巴滚回去了，怎么，青城山没人出头，倒请外客来替他们讨账？青城来了也得按码头的规矩办！」",
        completionFlag: ["quest_qc1_fight", "quest_qc1_talk"],
        choices: [
          { flag: "quest_qc1_fight", label: "动手教训", resolve: "combat", combatNpc: { name: "码头一霸盘老七", levelCap: 5 }, preBattle: "渡口江风扑面，码头一霸盘老七腆着肚子冷笑，挥手招呼喽啰抄起挠钩围拢过来，唾沫横飞地扬言要教你懂懂码头规矩。", aftermath: "盘老七被你一招放翻在泥地里哼哼唧唧，喽啰们吓得丢下挠钩作鸟兽散。船夫与商客纷纷围上来称快，盘老七灰头土脸地连声讨饶，答应再不敢克扣船钱。" },
          { flag: "quest_qc1_talk", label: "亮出货单账本压人", resolve: "none", narration: "你把松鹤道长的货单账本拍在箱子上，把朱砂印戳与「青城」二字一笔一划念给他听，又点破他坐地起价欺压门下弟子的行径。盘老七掂了掂腰带，到底让开了路——雅江城里敢明着跟青城撕破脸的，还没有第二个。" },
        ],
        onReach: {
          byFlag: {
            quest_qc1_fight: { reputation: 4 },
            quest_qc1_talk: { favorability: { 松鹤道长: 10 } },
          },
        },
      },
      {
        id: "report",
        requireLocation: { district: "雅江", inner: "剑坪" },
        playerHint: "把码头上被扣的药材装箱押回剑坪，亲手交松鹤道长验货复命。",
        description: "三船药材整整齐齐押进山门，此前受罚的年轻弟子连忙迎上来帮着卸货，朝你深深一揖。松鹤道长逐一核过货单账本，难得地露出笑意，郑重拱手：「药材分毫未损，全赖少侠仗义。这份情，青城记下了。」",
        collect: { item: "被扣的青城药材", at: "雅江·江门街", quality: "绿", hint: "盘老七让路后码头上封箱的三船药材" },
        deliver: { item: "被扣的青城药材", to: "松鹤道长" },
        completionFlag: "quest_qc1_done",
        onReach: {
          money: 60,
          items: Array.from({ length: 2 }, () => ({ name: "青城老酒", fromCatalog: true })),
          factionRep: { 青城派: 15 },
        },
      },
    ],
    rewardText: "松鹤道长在剑坪上郑重谢过你，说往后剑坪的场子永远给你留着。",
  },
  qingcheng_2_maoming: {
    id: "qingcheng_2_maoming",
    type: "QT_TALK",
    title: "冒名行骗",
    giver: "玉真子",
    giverId: "resident_yuzhenzi",
    localOnly: true,
    requiresQuestCompleted: "qingcheng_1_taogongdao",
    requiresFactionRep: { 青城派: 0 },
    description: "药圃里，玉真子正忙着给两名误服假丹而抽搐的客商煎解毒汤。有人披着青城道袍在雅江·青衣楼外兜售掺了河沙硫磺的假丹药，玉真子脱不开身救人，见你来访，便把这桩烦心事细细道出。",
    stages: [
      {
        id: "victim",
        requireLocation: { district: "雅江", inner: "药圃" },
        playerHint: "在药圃听玉真子说明假丹案情：可应下替青城去青衣楼查探，也可婉辞。",
        description: "玉真子停下手里的药杵，先拱手谢过你前番帮青城讨回药材之恩，随即指了指竹榻上脸色青紫的两名客商，眉宇间压着倦意：「有人披着青城道袍在雅江·青衣楼外兜售假丹，里头掺的是河沙与硫磺，已吃倒了两个外地客商。贫道此刻须守着药炉救人脱不开身，门下弟子涉世未深又怕打草惊蛇——少侠若得空，不知可愿帮青城跑一趟青衣楼？」",
        completionFlag: ["quest_qc2_brief", "quest_qc2_decline"],
        endByFlag: {
          quest_qc2_decline: "failed",
        },
        choices: [
          {
            flag: "quest_qc2_brief",
            label: "应下相助，接过假丹去青衣楼查探",
            resolve: "auto",
            narration: "你点头应下。玉真子松了口气，郑重道谢后用油纸包好一丸「掺沙假丹丸」递给你作证物：「劳少侠持这丸假丹去雅江·青衣楼外寻那冒名卖药人，当众拆穿也好，顺藤摸瓜问出背后上家也好，查明后把这丸证物带回药圃交还贫道复命。」",
          },
          {
            flag: "quest_qc2_decline",
            label: "另有要事，暂且婉辞",
            resolve: "auto",
            narration: "你抱拳婉辞，玉真子也不勉强，只拱手道「不敢强劳少侠，救人要紧，待这两位客商稳住，贫道再另请师兄下山查办便是」，转身重新照看起药炉。",
          },
        ],
        onReach: {
          byFlag: {
            quest_qc2_brief: { items: [{ name: "掺沙假丹丸", category: "misc", quality: "白", desc: "丹衣工整里头掺着河沙硫磺的假丹，冒名者行骗的证物。" }] },
            quest_qc2_decline: {},
          },
        },
      },
      {
        id: "inn",
        giver: null,
        requireLocation: { district: "雅江", inner: "青衣楼" },
        playerHint: "去雅江·青衣楼找卖假丹的「青城仙人」。",
        description: "一个披着青城式道袍的外乡人正在楼外高谈阔论，身后竹匾上大字写着「青城仙丹」。见你的眼神落在他道袍的领口上，他的笑慢了半拍。",
        completionFlag: ["quest_qc2_expose", "quest_qc2_trace"],
        choices: [
          { flag: "quest_qc2_expose", label: "当众拆穿", resolve: "combat", combatNpc: { name: "冒名卖药人", levelCap: 4 }, preBattle: "客栈堂中人声嘈杂，你当众拆穿那冒名卖药人的破绽，对方恼羞成怒掀翻药箱，从袖中摸出暗器恶狠狠扑来，企图趁乱脱身。", aftermath: "冒名卖药人被你当众制伏按在条凳上，假药丸滚了一地。围观茶客恍然大悟、纷纷斥骂，青城门人随后赶来押走此人，向你拱手致谢。", narration: "你伸手点了点他袍子的针脚——青城道袍领口收三褶，他身上这件收了五褶。「青城弟子，没你这么穿衣服的。」" },
          { flag: "quest_qc2_trace", label: "放线钓背后人", resolve: "none", narration: "你压住火气，买了他两丸丹跟他称兄道弟。他拍着胸脯说丹药是「上家」按方子配的，上家在西城门的骡马棚交货。" },
        ],
        onReach: {
          byFlag: {
            quest_qc2_expose: { reputation: 6, flags: ["qc2_imposter_publicly_shamed"] },
            quest_qc2_trace: { favorability: { 玉真子: 12 }, flags: ["qc2_supply_line_found"] },
          },
        },
      },
      {
        id: "report",
        requireLocation: { district: "雅江", inner: "药圃" },
        playerHint: "回药圃，把假丹证物交还玉真子并回话。",
        description: "玉真子听完，把那丸假丹碾碎了倒进药渣，向你长揖一礼：「青城的脸面，蒙少侠替我们保住了。」",
        collect: { item: "掺沙假丹丸", at: "雅江·青衣楼", quality: "白", hint: "旧档兜底：青衣楼摊位上还没收走的假丹" },
        deliver: { item: "掺沙假丹丸", to: "玉真子" },
        completionFlag: "quest_qc2_done",
        onReach: {
          money: 80,
          factionRep: { 青城派: 20 },
        },
      },
    ],
    rewardText: "玉真子给你递了一碗药茶：「药圃的草药，以后你要，先来跟我说一声。」",
  },
  qingcheng_3_jianyue: {
    id: "qingcheng_3_jianyue",
    type: "QT_TALK",
    title: "伏龙观下的三十年前剑约",
    giver: "青霞子",
    giverId: "resident_qingxiazi",
    localOnly: true,
    requiresQuestCompleted: "qingcheng_2_maoming",
    requiresFactionRep: { 青城派: 40 },
    description: "你屡次为青城解围，声望已传进练功堂。铜镜前的红袍老者青霞子破例邀你一叙：三十年前他在伏龙观下曾与一位过路的塞外剑客论剑立约，如今想托你代走一趟伏龙观，取回当年压在观后石匣里的剑约残页。",
    stages: [
      {
        id: "mirror",
        requireLocation: { district: "雅江", inner: "练功堂" },
        playerHint: "在练功堂听青霞子讲明三十年前的剑约与取页托付。",
        description: "青霞子抚着铜镜旁的旧剑痕，向你微微颔首：「少侠两番为青城解困，剑心稳重，老道才敢托你一桩私事。三十年前，呼延家的剑客路过青城，约我在伏龙观下论剑，临别将半卷剑谱残页封在观后青石石匣中作信物。老道久不出关，烦请少侠代走一趟雅江·伏龙观，向观中老道士说明老道之意，取回那卷『剑约残页』，带回练功堂亲手交还老道。」",
        completionFlag: "quest_qc3_story",
      },
      {
        id: "fulong",
        giver: null,
        requireLocation: { district: "雅江", inner: "伏龙观" },
        playerHint: "去雅江·伏龙观向老道士说明来意，取回压在观后石匣里的「剑约残页」。",
        description: "伏龙观的老道士听完来意，引你绕到观后，撬开一方青石：石匣里躺着半卷残页，纸色黄得发脆，题款是三十年前那场论剑的日期。",
        completionFlag: "quest_qc3_relic",
        collect: { item: "剑约残页", at: "雅江·伏龙观", quality: "橙", hint: "伏龙观后青石下石匣里的半卷残页" },
      },
      {
        id: "return",
        requireLocation: { district: "雅江", inner: "练功堂" },
        playerHint: "把「剑约残页」带回练功堂，亲手交还给青霞子。",
        description: "青霞子把残页按在胸口，良久才放下：「他没再来，我也没能出蜀赴约。今天这页东西，青城替你收着——你的剑路，自己走远一点。」",
        deliver: { item: "剑约残页", to: "青霞子" },
        completionFlag: "quest_qc3_done",
        onReach: {
          factionRep: { 青城派: 25 },
          favorability: { 青霞子: 15 },
          flags: ["qingcheng_jianyue_done", "endgame_qingcheng_sword_pledge"],
        },
      },
    ],
    rewardText: "青霞子把铜镜转向你：「青城认剑不认人。往后剑坪上，你的剑痕自己往里嵌。」",
  },
} };
