import { T, camp, catalog } from "./tianlong-3-shared.js";

export default { quest: {
  tianlong_2_xifengruying: {
    id: "tianlong_2_xifengruying",
    type: "QT_TALK",
    title: "西风入营",
    giver: "厉天行",
    giverId: "resident_litianxing",
    localOnly: true,
    requiresQuestCompleted: "tianlong_1_caodianxueshui",
    requiresFactionRep: { [T]: -19 },
    description: "厉天行说龙王要见你。想进帅帐，先在点将台接住玄甲三招，再替龙王办一桩投名状。",
    stages: [
      {
        id: "intro",
        requireLocation: { district: "大草甸", inner: "血刀营地" },
        playerHint: "在血刀营地听厉天行把你引荐给龙王。",
        description: "厉天行把一块刻着龙纹的铁牌拍进你手里：「拿着它过隘口哨卡。龙王不见废物，点将台那三招你自己接。」",
        completionFlag: "quest_tian2_intro",
        onReach: {
          items: [{ name: "龙纹铁牌", category: "misc", quality: "蓝", desc: "厉天行拍进你手里的龙纹铁牌，过隘口哨卡的凭信。" }],
        },
      },
      {
        id: "trial",
        giver: null,
        requireLocation: camp("天龙点将台"),
        playerHint: "在天龙点将台接住玄甲教众的三招考验。",
        description: "点将台上，一名玄甲教众横刀而立：「三招。站着下台，就去帅帐。」",
        completionFlag: "quest_tian2_trial",
        // 上台须持牌：龙纹铁牌不在身上，哨卡那关先过不去。
        requiresItems: ["龙纹铁牌"],
        choices: [
          { flag: "quest_tian2_trial", label: "接玄甲教众三招", resolve: "combat", combatNpc: { name: "玄甲教众", levelCap: 2 }, preBattle: "营地空场沙尘滚滚，玄甲教众按刃出列，铁甲碰撞声沉闷刺耳，冷声喝道：「入营先试胆——接住我这三招再开口！」", aftermath: "三招已过，玄甲教众虎口微颤收刃抱拳，沉声道「好身手」。营中围观教众纷纷收起轻视之色，让出通往大帐的通道。" },
        ],
      },
      {
        id: "order",
        giver: null,
        requireLocation: camp("龙王帅帐"),
        playerHint: "去龙王帅帐面见厉苍龙，领他的投名状。",
        description: "厉苍龙指着沙盘上的曲措乡，毫不遮掩：「这块地，我要。」他命你去大草甸东北荒坡，查明窥探血刀运粮队的雅江青城侦骑，顺路清点土司府管家陆福生送来的五十袋青稞。",
        completionFlag: "quest_tian2_order",
      },
      {
        id: "slope",
        giver: null,
        requireLocation: { district: "大草甸", inner: "草甸深处" },
        playerHint: "到大草甸荒坡找到青城侦骑，决定怎么处置他们。",
        description: "所谓侦骑，是两个年轻的青城护谷弟子。他们伏在草里，正一笔一笔记下陆福生私通天龙教的粮账。",
        completionFlag: ["quest_tian2_a", "quest_tian2_b"],
        choices: [
          { flag: "quest_tian2_a", label: "斩草除根，夺回账目呈给龙王", resolve: "combat", combatNpc: { name: "青城护谷弟子", levelCap: 3 }, preBattle: "山坡松影斑驳，几名青城护谷弟子护着账册退至岩边，见你杀意已决，齐齐拔剑结阵高喝，准备拼死一战。", aftermath: "青城弟子力竭倒地，染尘的账目落入你手。山风掠过松梢，你收刃擦去血迹，带着账目转身下山回营复命。" },
          { flag: "quest_tian2_b", label: "假意交手惊走他们，暗抄一份粮单", resolve: "none",
            narration: "你一刀劈空，故意让他们滚下坡去。临走前，你就着月光把那页粮账抄了一份，揣进贴身衣袋。" },
        ],
        onReach: {
          byFlag: {
            quest_tian2_a: { money: 180, favorability: { 厉苍龙: 15 }, factionRep: { [T]: 20, 青城派: -15 }, reputation: -10 },
            quest_tian2_b: { money: 100, favorability: { 贺兰昭: 10 }, quietFactionRep: { [T]: 10 }, items: catalog("陆福生私通粮单副本") },
          },
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: camp("龙王帅帐"),
        playerHint: "回龙王帅帐复命。",
        description: "回营路过西谷，你看见贺兰昭跪在泥里给一个玄甲卒包扎，几个玄甲亲兵在旁边冷笑。帐里厉苍龙只问了一句：「办妥了？」",
        completionFlag: "quest_tian2_done",
      },
    ],
    rewardText: "你在天龙营算是挂上了号。营里白衣与玄甲的裂缝，你也看见了一角。",
  },

  tianlong_3_shishixunzong: {
    id: "tianlong_3_shishixunzong",
    type: "QT_TALK",
    title: "石室寻踪",
    giver: "贺兰昭",
    giverId: "resident_helanzhao",
    localOnly: true,
    requiresQuestCompleted: "tianlong_2_xifengruying",
    requiresFactionRep: { [T]: 15 },
    description: "贺兰昭托你替西谷的老弱买药。她想先看清你是不是龙王的人，再告诉你天王「闭关」的真相。",
    stages: [
      {
        id: "ask",
        requireLocation: camp("西谷寒庐"),
        playerHint: "在西谷寒庐听贺兰昭的托付。",
        description: "贺兰昭压低声音：西谷的老弱缺退热草药，军需坊不给。她请你去风沙客帐悄悄买三包回来，再捎些炒面。",
        completionFlag: "quest_tian3_ask",
      },
      {
        id: "herbs",
        giver: null,
        requireLocation: camp("风沙客帐"),
        playerHint: "去风沙客帐悄悄买回退热草药和炒面。",
        description: "客帐掌柜看了你一眼，没多问，把三包草药和一袋炒面塞进你怀里。",
        completionFlag: "quest_tian3_herbs",
        onReach: {
          items: [
            ...Array.from({ length: 3 }, () => ({ name: "退热草药包", category: "misc", quality: "白", desc: "风沙客帐悄悄买的退热草药，西谷老弱等着救命。" })),
            { name: "一袋炒面", category: "misc", quality: "白", desc: "客帐掌柜捎带的一袋炒面。" },
          ],
        },
      },
      {
        id: "truth",
        giver: null,
        requireLocation: camp("西谷寒庐"),
        playerHint: "把草药送回西谷寒庐。",
        description: "深夜，贺兰昭终于开口：天王闭关是谎话。厉苍天被龙王下毒软禁在后崖石室，已经整整三年。血刀门徒十三偷偷给了她一张换防更次图。",
        completionFlag: "quest_tian3_truth",
        // 交差须药在手：草药炒面没买回来，贺兰昭不会向你交底。
        requiresItems: ["退热草药包", "一袋炒面"],
        onReach: {
          consumeItems: ["退热草药包", "退热草药包", "退热草药包", "一袋炒面"],
          items: [{ name: "换防更次图", category: "misc", quality: "蓝", desc: "十三偷偷描给贺兰昭的后崖换防更次图，暗哨交接的时辰一笔不落。" }],
          flags: ["tianlong_shishi_unlocked"],
        },
      },
      {
        id: "cliff",
        giver: null,
        requireLocation: camp("断崖石室"),
        playerHint: "照换防更次图夜探后崖，进断崖石室。",
        description: "后崖峭壁上两个玄甲暗哨背对着风。石室的门缝里透出一点油灯光。",
        completionFlag: ["quest_tian3_cliff_fight", "quest_tian3_cliff_sneak"],
        // 夜探须图在手：没有换防更次图，后崖暗哨的交接空档摸不准。
        requiresItems: ["换防更次图"],
        choices: [
          { flag: "quest_tian3_cliff_fight", label: "制伏玄甲暗哨", resolve: "combat", combatNpc: { name: "玄甲暗哨", levelCap: 3 }, preBattle: "崖畔怪石嶙峋，玄甲暗哨察觉行迹立刻翻身跃出，长刀横斩封住窄道，目光森冷不留半点情面。", aftermath: "玄甲暗哨闷哼一声跌坐石旁，再无力示警。你屏息望了眼崖下动静，趁换防未至迅速穿过暗哨防线。" },
          { flag: "quest_tian3_cliff_sneak", label: "趁换防避开暗哨", resolve: "none",
            narration: "你屏住呼吸紧贴冰冷粗糙的崖壁暗影，听着山风掩去心跳，耐心候足一炷香工夫。待两名玄甲暗哨打着哈欠转身交接火把的一瞬，你足尖轻点碎石，悄无声息滑过哨卡隐入夜色。" },
        ],
      },
      {
        id: "vow",
        giver: null,
        requireLocation: camp("断崖石室"),
        playerHint: "与厉苍天长谈，决定站在哪一边。",
        description: "厉苍天放下抄经的笔，讲起三十年前老土司桑杰大侠的旧事。他说经匣里藏着老土司托付的《曲措田亩原契抄录》残卷，问你肯不肯替他看一看曲措乡如今的样子。",
        completionFlag: ["quest_tian3_a", "quest_tian3_b"],
        choices: [
          { flag: "quest_tian3_a", label: "立誓守秘，答应替天王查清曲措、寻机解毒", resolve: "none",
            narration: "厉苍天点点头，把一卷手抄的寒毒方略交到你手里：「贺兰昭会告诉你缺哪味药。」" },
          { flag: "quest_tian3_b", label: "下崖直奔龙王帅帐告密", resolve: "none",
            narration: "你把贺兰昭和十三探监的事一五一十禀给厉苍龙。当夜，两人被玄甲亲兵押走，西谷的药炉灭了。" },
        ],
        onReach: {
          byFlag: {
            quest_tian3_a: {
              money: 150, favorability: { 厉苍天: 20, 贺兰昭: 20 }, quietFactionRep: { [T]: 15 },
              items: catalog("寒毒方略"), flags: ["tianlong_path_tianwang_open"],
            },
            quest_tian3_b: {
              money: 300, favorability: { 厉苍龙: 25, 厉天行: 15 }, factionRep: { [T]: 25 }, reputation: -15,
              items: catalog("黑金密使符"), flags: ["tianlong_path_longwang_locked"],
            },
          },
        },
      },
    ],
    rewardText: "断崖石室里关着的，不只是一个废掉的天王，还有三十年前曲措乡的一笔旧账。",
  },

  tianlong_4_zhigeanhuo: {
    id: "tianlong_4_zhigeanhuo",
    type: "QT_TALK",
    title: "止戈暗火",
    giver: "贺兰昭",
    giverId: "resident_helanzhao",
    localOnly: true,
    requiresQuestCompleted: "tianlong_3_shishixunzong",
    requiresFactionRep: { [T]: 40 },
    requiresFlags: ["tianlong_path_tianwang_open"],
    blockedByFlags: ["tianlong_path_longwang_locked", "tianlong_route_longwang"],
    description: "天王线：替厉苍天解毒，联络血刀部里受过天王旧恩的老卒，再暗中救下龙王要伏击的正道耳目。走了这条线，龙王线就永久关闭。",
    stages: [
      {
        id: "diagnose",
        requireLocation: camp("西谷寒庐"),
        playerHint: "在西谷寒庐听贺兰昭说解毒要什么药。",
        description: "贺兰昭验出天王中的是西域锁脉散，要喇嘛庙达摩药堂的雪域清心丸作引才能根除。",
        completionFlag: "quest_tian4w_diag",
        onReach: { flags: ["tianlong_route_tianwang"] },
      },
      {
        id: "medicine",
        giver: null,
        requireLocation: { district: "喇嘛庙", inner: "达摩药堂" },
        playerHint: "去喇嘛庙达摩药堂求雪域清心丸。",
        description: "药堂师父听说是给天王解毒，沉默片刻，从后间取出一只蜡封的小瓷瓶。",
        completionFlag: "quest_tian4w_med",
        onReach: {
          items: [{ name: "雪域清心丸", category: "misc", quality: "蓝", desc: "达摩药堂师父给的蜡封小瓷瓶，西域锁脉散的药引。" }],
        },
      },
      {
        id: "veterans",
        giver: null,
        requireLocation: { district: "大草甸", inner: "血刀营地" },
        playerHint: "到血刀营地密会十三，联络受过天王旧恩的老卒。",
        description: "十三领来十几个老卒。他们都受过天王的恩，约好以「断崖举白旗」为号。",
        completionFlag: "quest_tian4w_veterans",
      },
      {
        id: "warn",
        giver: null,
        requireLocation: { district: "大草甸", inner: "草甸边缘" },
        playerHint: "厉天行奉命在草甸边伏击去雅江送信的丐帮弟子和青城耳目，暗中给他们报信。",
        description: "草甸边的土坡后伏着一排血刀刀徒。远处，丐帮弟子和青城的耳目正往雅江赶。",
        completionFlag: "quest_tian4w_warn",
        choices: [
          { flag: "quest_tian4w_warn", label: "绕到前头暗中通风报信", resolve: "none",
            narration: "你抢在伏兵之前拦下送信的人，指给他们一条牧道。等厉天行扑过来，坡下只剩一串马蹄印。" },
        ],
      },
      {
        id: "cure",
        giver: null,
        requireLocation: camp("断崖石室"),
        playerHint: "把解药送进断崖石室。",
        description: "厉苍天服下雪域清心丸，逼出一口黑血，功力恢复了七成。他说要在曲措风波爆发前重掌天龙教。",
        completionFlag: "quest_tian4w_done",
        // 解毒须丸在手：雪域清心丸没求来送到，石室里解不了锁脉散。
        requiresItems: ["雪域清心丸"],
        onReach: {
          consumeItems: ["雪域清心丸"],
          money: 200,
          favorability: { 厉苍天: 25 },
          quietFactionRep: { [T]: 25 },
          factionRep: { 青城派: 15, 丐帮三星分舵: 15, 喇嘛庙: 10 },
          reputation: 15,
          flags: ["tianlong_faction_tianwang"],
        },
      },
    ],
    rewardText: "天王的毒解了。断崖上那面白旗，只等一个时辰。",
  },
} };
