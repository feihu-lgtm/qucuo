export default { quest: {
  // ── 小师妹苏唐三幕成长支线（设计稿 §10.3）──
  // 真实地点（鱼定村村口/废弃小屋/溪边小屋灶房、锦官城天下商行/醉仙楼）、真实 NPC
  // （苏唐、苏酥、余味）、真实行动、回来复命才推进；正文一律交给 AI 按提示写，
  // 这里只出场景与事实提示。标题不露内部 ID。
  sutang_1_xibian: {
    id: "sutang_1_xibian",
    type: "QT_TALK",
    title: "溪边借灶",
    giver: null,
    description: "鱼定村村口，支豆花摊的川西厨娘苏唐被几个赖壳宝恶丐围上——吃了三碗豆花抹嘴不认账，还要掀她的摊子收「地皮钱」。她一手攥着锅铲一手护着钱匣，半步不肯退。",
    stages: [
      {
        id: "s1_gather",
        description: "鱼定村村口界石旁，几名衣衫褴褛、满身酸馊的恶丐聚在豆花摊前骂骂咧咧。为首的赖疮恶丐一脚踩上板凳，借着酒劲横眉竖眼地索要白食，同伙在旁起哄堵路，眼看就要掀翻滚烫的热汤铜锅。苏唐两道细眉倒竖，把围裙带子在掌心死死缠了两圈，硬挺着护住家当。此刻恶丐聚集、剑拔弩张——管不管、帮谁，全凭玩家下一步抉择（不要替玩家做决定）。",
        playerHint: "鱼定村·村口豆花摊有恶丐聚集闹事——去村口看看局势。",
        completionFlag: "quest_sutang1_gather",
        at: "鱼定村·村口",
        requireLocation: { district: "鱼定村", inner: "村口" },
        onReach: { exp: 1 },
      },
      {
        id: "s2_standoff",
        description: "赖疮恶丐抬脚踹向汤锅，起哄恶丐在一旁摩拳擦掌，苏唐一手按住腰间的青铜双剑却不肯先拔，一手攥紧汤勺死守摊前。出手帮苏唐、袖手旁观，还是帮恶丐说话，就在这一念之间。",
        playerHint: "鱼定村·村口抉择：出手帮苏唐，袖手旁观，或帮恶丐说话。",
        completionFlag: [
          "quest_sutang1_help_win",
          "quest_sutang1_help_lose",
          "quest_sutang1_ignore",
          "quest_sutang1_side_beggar",
        ],
        endByFlag: {
          quest_sutang1_ignore: "failed",
          quest_sutang1_side_beggar: "failed",
        },
        at: "鱼定村·村口",
        requireLocation: { district: "鱼定村", inner: "村口" },
        choices: [
          {
            flag: "quest_sutang1_help_win",
            loseFlag: "quest_sutang1_help_lose",
            noLosePenalty: true,
            label: "出手帮苏唐",
            resolve: "combat",
            allyCompanionKey: "suTang",
            preBattle: "玩家跨步挡到豆花摊前，开口表明要助苏唐一臂之力（原话由说书人照玩家的人设现写）。苏唐回头看见有人出头，又惊又喜，反手横起铁勺与玩家并肩站定。赖疮恶丐头目被当众拂了面子，恼羞成怒，招呼同伙一齐扑上来。只写到双方扑近、一触即发为止。",
            combatNpc: {
              name: "赖疮恶丐头目",
              levelCap: 1,
              hostile: true,
              brief: "村口吃白食耍赖的恶丐头目，满脸赖疮，借着酒劲横行霸道",
              follower: {
                name: "起哄恶丐",
                type: "人",
                desc: "跟在赖疮恶丐头目身后起哄堵路的泼皮同伙",
              },
            },
            aftermath: "你与苏唐并肩把两个恶丐打得抱头鼠窜，头目慌乱间从怀里掉出一张油纸包着的「狗不理包子配方」。恶丐退散后，苏唐松开攥得发白的围裙带子，抬眼冲你嫣然一笑道谢，当场改口叫了你一声师兄（原话由说书人照她的人设现写）；可一回头瞥见出摊的汤锅被踹出了裂纹，想到今日答应乡亲们的醪糟红糖羹顿时急得团团转。她忽然想起大娘家南边废弃小屋里还存着一口「苏家老铜锅」，不由得眼巴巴望着你，试探着开口问你能不能帮她跑这一趟，去把那口老铜锅取回来。",
            loseAftermath: "你硬拦在摊前替苏唐挡下恶丐的招，虽未占到上风，终究把这群欺软怕硬的无赖惊退。恶丐退散后，苏唐又心疼又感激，松开攥得发白的围裙带子、抬眼冲你嫣然一笑道谢，当场改口叫了你一声师兄（原话由说书人照她的人设现写），忙拿帕子替你擦汗；可一回头瞥见出摊的汤锅被踹出了裂纹，想到今日答应乡亲们的醪糟红糖羹顿时急得团团转。她想起大娘家南边废弃小屋里还存着一口「苏家老铜锅」，眼巴巴望着你，试探着问你能不能帮她跑这一趟去把锅取回来。",
          },
          {
            flag: "quest_sutang1_ignore",
            label: "袖手旁观",
            resolve: "auto",
            narration: "你站在界石旁冷眼旁观，没有插手。恶丐掀翻了半边摊子扬长而去，苏唐咬着牙默默蹲下收拾碎瓷，从此与你形同陌路，这段缘分就此断了。",
          },
          {
            flag: "quest_sutang1_side_beggar",
            label: "帮恶丐说话",
            resolve: "auto",
            narration: "你反而替恶丐帮腔，劝苏唐破财免灾。恶丐得意大笑，苏唐抬眼望了你一瞬，眼底最后一点亮光熄灭，默默收起残摊，再也不肯理你。",
          },
        ],
        onReach: {
          byFlag: {
            quest_sutang1_help_win: {
              exp: 2,
              reputation: 4,
              favorability: { "苏唐": 15 },
              items: [
                { name: "狗不理包子配方", category: "misc", quality: "绿", tags: ["食谱"], desc: "油纸包得严严实实的古早包子配方，写着十八道褶的揉面发面与调馅秘诀，不知从哪家老字号流落出来。" },
              ],
            },
            quest_sutang1_help_lose: {
              exp: 1,
              reputation: 2,
              favorability: { "苏唐": 12 },
            },
            quest_sutang1_ignore: {
              favorability: { "苏唐": -5 },
            },
            quest_sutang1_side_beggar: {
              reputation: -4,
              favorability: { "苏唐": -20 },
            },
          },
        },
      },
      {
        id: "s2b_key_handoff",
        description: "苏唐盯着裂了缝的汤锅与灶台边待熬的醪糟，双手局促地绞着围裙边，眼巴巴望着你等一个答复——愿不愿替她跑这一趟，去大娘家南边的废弃小屋取回「苏家老铜锅」。",
        playerHint: "鱼定村·村口抉择：应下帮苏唐去取老铜锅，或婉言推辞。",
        completionFlag: [
          "quest_sutang1_accept_key",
          "quest_sutang1_decline_pot",
        ],
        endByFlag: {
          quest_sutang1_decline_pot: "failed",
        },
        at: "鱼定村·村口",
        requireLocation: { district: "鱼定村", inner: "村口" },
        choices: [
          {
            flag: "quest_sutang1_accept_key",
            label: "应下帮忙，去取苏家老铜锅",
            resolve: "auto",
            narration: "你刚一点头答应，苏唐顿时破涕为笑，连忙伸手探进贴身荷包摸出一把锈铜「废弃小屋钥匙」，双手郑重放到你掌心，又踮脚朝东边指路，把去废弃小屋的路细细说了一遍（从村口往东到歇马居，再往南经大娘家，再往南便是），又说老铜锅就扣在墙角灶台边，叮嘱你路上小心（原话由说书人照她的人设现写）",
          },
          {
            flag: "quest_sutang1_decline_pot",
            label: "另有要事，暂且推辞",
            resolve: "auto",
            narration: "你婉言推辞后，苏唐攥着围裙边低下头，隔了一会儿才勉强笑笑，轻声说自己唐突了、不敢耽误你的正事，锅的事她另想办法（原话由说书人照她的人设现写）。说罢转身默默收拾起裂了缝的汤锅。",
          },
        ],
        onReach: {
          byFlag: {
            quest_sutang1_accept_key: {
              items: [
                { name: "废弃小屋钥匙", category: "misc", quality: "白", tags: ["钥匙", "任务"], desc: "苏唐交给你的锈铜钥匙，能打开鱼定村大娘家南边「废弃小屋」的铜锁，里面存着一口苏家老铜锅。" },
              ],
            },
            quest_sutang1_decline_pot: {},
          },
        },
      },
      {
        id: "s3_pot",
        description: "掌心攥着苏唐递来的锈铜「废弃小屋钥匙」，她还站在摊前频频回头叮嘱——从村口往东到歇马居，再往南经大娘家，再往南打开那间鱼定村·废弃小屋的铜锁，墙角灶台边便放着「苏家老铜锅」。她先在村口守着炉火备好醪糟与红糖，只等你把锅取回来。",
        playerHint: "持「废弃小屋钥匙」去鱼定村·废弃小屋（村口→歇马居→大娘家→南）取「苏家老铜锅」，再回鱼定村·村口交给苏唐。",
        completionFlag: "quest_sutang1_pot",
        at: "鱼定村·村口",
        requireLocation: { district: "鱼定村", inner: "村口" },
        collect: {
          item: "苏家老铜锅",
          at: "鱼定村·废弃小屋",
          quality: "绿",
          hint: "用废弃小屋钥匙打开大娘家南边的废弃小屋，取走墙角灶台边的苏家老铜锅",
        },
        deliver: { item: "苏家老铜锅", to: "苏唐" },
        onReach: { exp: 2, favorability: { "苏唐": 10 } },
      },
      {
        id: "s4_report",
        description: "多亏你取回来的苏家老铜锅，苏唐赶在午市前把滚烫香甜的醪糟红糖羹一家家送完。她拎着空竹篮跑回村口时，脸颊被灶火烘得微红，眉眼弯弯冲你扬了扬下巴，把酒曲与小账本往怀里一揣，解下豆花摊的布招子细细卷好——摊子她已托付给相熟的婶子，往后这口灶，她想跟着你。回鱼定村·村口见她，听她亲口把话说完。",
        playerHint: "在鱼定村·村口找苏唐把话说完——她决定随你同行。",
        completionFlag: "quest_sutang1_rescued",
        at: "鱼定村·村口",
        requireLocation: { district: "鱼定村", inner: "村口" },
        isCgMoment: true,
        onReach: { exp: 3, favorability: { "苏唐": 20 }, flags: ["rumor_sutang_joined"] },
      },
    ],
    rewardText: "苏唐拎起酒曲与账本随行，村口豆花摊的布招子换成了「摊主寻灶去也」。",
    followUp: "苏唐还有话要当面跟你说，就在村口。",
  },
  // ── 灶前学艺：溪边借灶与姐姐查岗之间的手把手教灶（docs/任务设计原则.md）──
  // 苏唐入队就在身边，不写信，当面开口：溪边借灶在村口落幕，本章首段也在村口，玩家抬眼就能接。
  // 每一段都要真做到才推得动：锅在包里、灶上真做出菜、菜真端到人跟前、真请了人。
  // description 只给说书人情节要点，人物原话由说书人现写，这里不预制台词。
  sutang_1b_zaoqian: {
    id: "sutang_1b_zaoqian",
    type: "QT_TALK",
    title: "灶前学艺",
    giver: "苏唐",
    description: "苏唐跟定了你，可你那双手只会握剑。她要把苏家灶头的规矩一样一样教给你：架锅、下锅、端给人尝、请客上门。",
    requiresQuestCompleted: "sutang_1_xibian",
    stages: [
      {
        id: "s1_offer",
        description: "鱼定村村口，豆花摊的布招子已经卷好收进苏唐的布兜。苏唐看着你空着的双手，想起你在溪边小屋有一间空着的灶房，提出要教你掌灶。她把那口刚用过的苏家老铜锅擦净，交到你手里，叮嘱你回灶房把锅架上。写她开口提议、交锅、叮嘱的过程，玩家怎么答由玩家自己说。",
        playerHint: "在鱼定村·村口听苏唐把话说完——她想教你掌灶。",
        completionFlag: "quest_sutang1b_offer",
        requireLocation: { district: "鱼定村", inner: "村口" },
        onReach: {
          exp: 1,
          items: [
            { name: "苏家老铜锅", category: "misc", quality: "绿", tags: ["炊具"], desc: "苏家传下来的厚底老铜锅，卷沿磨得发亮，熬醪糟红糖羹压得住火。苏唐交给你，让你架在自家灶上。" },
          ],
        },
      },
      {
        id: "s2_pot",
        description: "溪边小屋的灶房里，灶膛埋着昨夜的余烬。苏唐挽起袖口，教你把苏家老铜锅架上灶眼、扒开余烬添柴，讲这口铜锅导热匀、宜炖宜熬，与溪边旧铁锅各有所长。写架锅、生火的动作与她讲锅的话，不写下锅做菜。",
        playerHint: "带着苏家老铜锅回鱼定村·灶房（溪边小屋：村口·广场往北，再穿过起居室往西），把锅架上灶。",
        completionFlag: "quest_sutang1b_pot",
        requireLocation: { district: "鱼定村", inner: "灶房" },
        collect: { item: "苏家老铜锅", at: "鱼定村·村口", quality: "绿", hint: "苏唐在村口交给你的苏家老铜锅" },
        onReach: { exp: 1 },
      },
      {
        id: "s3_cook",
        description: "苏唐站在灶边看你头一回下锅：挑哪几样料、用什么技法、调什么味型，火候到了没有。菜出锅后她用汤勺挑一点尝，照她记苏唐批的老习惯点评一句。写她怎么从旁指点、怎么尝、怎么评，评语要贴着这道菜的真实用料与火候。",
        playerHint: "在鱼定村·灶房开灶，挑两三样料、定技法与味型，亲手做一道菜。料不够就去鱼定商号买，或到溪边小屋屋侧的菜园子摘。出锅的菜进背包食品栏的食盒。",
        completionFlag: "quest_sutang1b_cook",
        requireLocation: { district: "鱼定村", inner: "灶房" },
        requiresCook: { district: "鱼定村", inner: "灶房" },
        onReach: { exp: 2 },
      },
      {
        id: "s4_taste",
        description: "苏唐在灶房小桌边坐下，说做菜的人要先看吃的人。你把刚做好的菜盛进碗里，端到她面前。写她怎么吃、吃到哪一口停下、说哪里好哪里还差，最后提起光两个人吃不出名堂，该请街坊上门。",
        playerHint: "在灶房开灶迎客，苏唐会在桌边落座；从食盒里挑一道菜端给她。",
        completionFlag: "quest_sutang1b_taste",
        requireLocation: { district: "鱼定村", inner: "灶房" },
        requiresServe: { to: "苏唐" },
        onReach: { exp: 2, favorability: { "苏唐": 5 } },
      },
      {
        id: "s5_invite",
        description: "苏唐掰着指头数村里认识的人：鱼定大娘、老猎户、才旦、乞丐老七。她教你请客的规矩：头一天说定，第二天开灶等人上门。写你们商量请谁、为什么请这人，不替玩家定下请谁。",
        playerHint: "翻开黄历点将，请一两位认识的鱼定村街坊明日来吃饭。",
        completionFlag: "quest_sutang1b_invite",
        requireLocation: { district: "鱼定村" },
        requiresDraft: true,
        onReach: { exp: 1 },
      },
      {
        id: "s6_host",
        description: "请的客人如约上门，在灶房小桌边落座。苏唐在旁边帮你看火、递碗，悄悄提醒客人的口味。写客人进门、落座、吃你端上的菜、说出真实感受的过程，客人的反应照他吃到的那道菜与他自己的脾性来。席散后苏唐说你这灶算是立起来了。",
        playerHint: "次日回鱼定村·灶房开灶迎客，等请的人落座，端一道菜给客人（苏唐之外的人）。",
        completionFlag: "quest_sutang1b_host",
        requireLocation: { district: "鱼定村", inner: "灶房" },
        requiresServe: { exclude: ["苏唐"] },
        onReach: { exp: 3, favorability: { "苏唐": 8 }, flags: ["sutang_kitchen_taught"] },
      },
    ],
    rewardText: "溪边小屋的灶立起来了：苏家老铜锅架在灶上，请得来客，端得出菜。",
  },
  sutang_2_chagang: {
    id: "sutang_2_chagang",
    type: "QT_TALK",
    title: "姐姐查岗",
    giver: "苏唐",
    description: "苏唐入队没多久便一直心神不宁：姐姐苏酥刚带着珠达马队押完一趟川藏货从锦官城抽身，捎话说要亲自上门验收手艺——看妹妹跟了个什么师兄。苏唐央你陪她演好这场双灶联手，她说阿姐眼光毒、剑也快，敷衍不过去。",
    requiresQuestCompleted: "sutang_1b_zaoqian",
    stages: [
      {
        id: "s1_meet_sister",
        // 苏酥常驻锦官城·天下商行；这三段由名册把她请到鱼定村（questVisitors.js），段完回锦官城
        visitors: [{ name: "苏酥" }],
        description: "珠达马队大掌柜苏酥大卷发缠着龙虎菩萨彩帕、腰佩苗家剑，单手按剑跨进村口老槐树下。她先把屋里上下打量一遍，再带着几分审视把你看一遍，言语干脆利落，点明今日要亲口尝一桌兄妹联手的席面，看你这位师兄配不配照看她妹妹（原话由说书人照她的人设现写）。",
        playerHint: "回鱼定村·村口迎苏酥进村——她是来查岗的，礼数别缺。",
        completionFlag: "quest_sutang2_met",
        requireLocation: { district: "鱼定村", inner: "村口" },
        onReach: { exp: 2, favorability: { "苏酥": 8 } },
      },
      {
        id: "s2_double_stove",
        description: "灶房里两口灶同时起火：你掌大灶，苏唐在旁边小灶并行备点心，双灶联手的烟火气得让苏酥从头看到尾。她斜倚门槛单手按在剑柄上，一双含情却带锋芒的眼安静盯着灶火与你切配翻炒的每一手分寸，连半点马虎都瞒不过去。",
        playerHint: "在鱼定村·灶房（溪边小屋内）生火做席——真得下锅做出菜来，苏唐自会在旁并行搭手，让她姐姐看个真切。",
        completionFlag: "quest_sutang2_stove",
        requireLocation: { district: "鱼定村", inner: "灶房" },
        requiresCook: { district: "鱼定村", inner: "灶房" },
        visitors: [{ name: "苏酥" }],
        onReach: { exp: 3, favorability: { "苏酥": 12, "苏唐": 10 } },
      },
      {
        id: "s3_blessing",
        description: "席罢，苏酥把筷子一放，盯着妹妹看了半晌，终于松口，说这口灶她看住了，妹妹托付的人她也看住了（原话由说书人照她的人设现写）。她把珠达马队在锦官城几家相熟商号的名帖留给你——往后分号人脉，从今日打通。回村口听她交代完，这桩查岗才算落幕。",
        playerHint: "回鱼定村·村口听苏酥交代——她松口之后，还有正经事要托付。",
        completionFlag: "quest_sutang2_done",
        requireLocation: { district: "鱼定村", inner: "村口" },
        isCgMoment: true,
        visitors: [{ name: "苏酥" }],
        // 原 QST-001「姐姐查岗·双灶过关」与本线重复，已并入本线：双灶飞燕穿花步改在这里授
        onReach: { exp: 3, favorability: { "苏酥": 15 }, flags: ["sutang_branch_intro"], arts: ["ART-25"] },
      },
    ],
    rewardText: "苏酥的名帖在锦官城几家商号都管用，苏唐悬了几日的心终于放回肚子里。",
  },
  sutang_3_yinzan: {
    id: "sutang_3_yinzan",
    type: "QT_TALK",
    title: "银簪与天烹",
    giver: "苏酥",
    description: "锦官城三年一度的百味大比开榜招人。苏酥捎来名帖：这一届食评压席的正是峨眉出来的余味——她手里的素银鱼尾簪，一支一星，江湖馆子无不眼热。苏唐盯着那张名帖看了半宿，账本翻得哗哗响。",
    requiresQuestCompleted: "sutang_2_chagang",
    stages: [
      {
        id: "s1_signup",
        description: "百味大比在锦官城醉仙楼张榜，各路厨行好手云集。报名需有商号作保——苏酥的名帖正管用。去醉仙楼把名字写上榜。",
        playerHint: "去锦官城·醉仙楼，凭苏酥的名帖报上百味大比的名。",
        completionFlag: "quest_sutang3_signup",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        onReach: { exp: 2 },
      },
      {
        id: "s2_contest",
        description: "大比当日，醉仙楼三层全开，灶火从一楼烧到三楼。你与苏唐双灶联手，大菜小吃同席而出；余味执一双竹木筷逐席评点，鬓边鱼尾银簪随着她挑眉的动作轻轻晃。夺魁与否，凭灶上真章。",
        playerHint: "百味大比开席——去锦官城·醉仙楼·后厨掌灶，做出上品以上的菜才算夺魁，苏唐在旁双灶联手；做完回锦官城·醉仙楼席前听评。",
        completionFlag: "quest_sutang3_champion",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        requiresCook: { district: "锦官城", inner: "醉仙楼·后厨", minTier: "上品" },
        onReach: { exp: 4, reputation: 10, favorability: { "苏唐": 15 } },
      },
      {
        id: "s3_pin",
        description: "夺魁之后，余味把你们叫到席前，从发间取下一支素银鱼尾簪——不是给馆子，是亲手簪在苏唐马尾根的金花冠旁，夸这对师兄妹的一席值这一星（原话由说书人照她的人设现写）。去醉仙楼受簪，听她把话说完。",
        playerHint: "回锦官城·醉仙楼受余味亲授的鱼尾银簪——这一星是簪在苏唐发间的。",
        completionFlag: "quest_sutang3_pin",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        isCgMoment: true,
        onReach: {
          exp: 5,
          reputation: 15,
          favorability: { "余味": 20, "苏唐": 20 },
          items: [{ name: "余味亲授鱼尾银簪", category: "accessory", quality: "橙", desc: "余味从发间取下亲授的素银鱼尾簪，簪在苏唐金花冠旁的那一支——西蜀小厨娘自此升格三江巧厨娘。" }],
          flags: ["sutang_pin_first"],
        },
      },
    ],
    rewardText: "鱼尾银簪簪上金花冠，苏唐记账的小账本厚了半寸——《三江天烹录》的第一页，从这一席起笔。",
  },
} };
