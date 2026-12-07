export default { quest: {
"huanxijiao_1_xiangzhongyi": {
    id: "huanxijiao_1_xiangzhongyi",
    type: "QT_TALK",
    title: "香中异",
    giver: "李掌柜",
    requiresFactionRep: { 欢喜教: 0 },
    description: "天都镇弥漫奇异香气，闻之心神松弛，但有老商贩私下嘀咕——闻多了睡得死沉，醒来钱包在哪都记不清。张商人的老主顾在天都行脚楼住三天，退房时少了两锭银子想不起是花了还是被拿了。",
    stages: [
      {
        id: "s1_investigate",
        description: "李掌柜压低声音指路——去天都行脚楼要「地字号房」（隔壁就是天都香行后墙）。入夜后后墙传来极轻的杵臼声，持续约一个时辰，香气子时最浓。推开后窗可见天都香行后院有白衣身影在月下碾药。",
        playerHint: "李掌柜给了线索——去天都行脚楼要地字号房，夜里留意天都香行后墙的动静。",
        completionFlag: "quest_huanxijiao1_s1",
        onReach: { exp: 1, favorability: { "李掌柜": 10 }, flags: ["lore_baixiangzhai_yebanchusheng"] },
      },
      {
        id: "s2_report",
        description: "把夜里所见带回天都香行说给李掌柜听时，竹帘掀起，圣女罗琦端着一杯淡香清茶缓步现身，笑问你打算怎么把这事说出去。",
        playerHint: "回天都香行，决定是稳妥压下，还是当众戳穿敲一笔竹杠。",
        completionFlag: ["quest_huanxijiao1_quiet", "quest_huanxijiao1_extort"],
        // 跑腿闭环：夜里蹲行脚楼扫取香行后院墙根的药渣为证（物真的落在行脚楼地上），
        // 带回天都香行交李掌柜过目——证据不到手、人不到他跟前，点 ❢ 不推进。
        collect: { item: "香行药渣", at: "天都镇·天都行脚楼", quality: "白", hint: "地字号房窗外、香行后院墙根下扫出的碾药余渣，子时香气最浓时墙根新扫出来一堆" },
        deliver: { item: "香行药渣", to: "李掌柜", keep: true },
        choices: [
          { flag: "quest_huanxijiao1_quiet", label: "如实相告、稳妥压下", resolve: "none" },
          { flag: "quest_huanxijiao1_extort", label: "当众戳穿、借机敲竹杠", resolve: "none" },
        ],
        onReach: {
          items: [{ name: "安神檀香", fromCatalog: true }, { name: "安神檀香", fromCatalog: true }],
          byFlag: {
            quest_huanxijiao1_quiet: { money: 80, quietFactionRep: { 欢喜教: 12 } },
            quest_huanxijiao1_extort: { money: 140, quietFactionRep: { 欢喜教: 6 }, flags: ["huanxi_xiang1_extorted"] },
          },
        },
      },
    ],
    rewardText: "获得线索「天都香行的夜半杵声」与「每月初五比武招贤」。",
  },
"huanxijiao_2_biwuzhaoxian": {
    id: "huanxijiao_2_biwuzhaoxian",
    type: "QT_TALK",
    title: "比武招贤",
    giver: "罗琦",
    description: "对外说「以武会友，广结善缘」，实际借比武筛选可控制或不能留的人。场地在天都香行后院空地，每月初五举办。规则：连胜三场可跟「教主的女儿」罗琦切磋一场，胜了她欢喜堂大门就对你敞开——目前无人胜过。",
    requiresQuestCompleted: "huanxijiao_1_xiangzhongyi",
    requiresFactionRep: { 欢喜教: 10 },
    stages: [
      {
        id: "s1_tournament",
        description: "天都香行前院搭擂台，管家手下一个姓马的差役也在人群中抱着胳膊观望。参赛者各色人等，其中一个「专程来品香」的愣头侠客其实是真心来的，另有一个冒充者用土司府巡捕营擒拿手打斗，可被识破。连胜三场（或识破冒充者替代一场战斗）。",
        playerHint: "去天都香行前院的擂台参赛，留意人群里的差役。",
        requireLocation: { district: "天都镇", inner: "天都香行" },
        completionFlag: "quest_huanxijiao2_s1",
        choices: [
          { flag: "quest_huanxijiao2_s1", label: "擂台第一场：对「专程来品香」的愣头侠客", resolve: "combat", combatNpc: { name: "愣头侠客", levelCap: 1, hostile: false }, preBattle: "擂台四周香风浮动，那名自称「专程来品香」的愣头侠客满脸通红，憋着一股表现欲拔剑拱手，不等你开口便急吼吼抢攻上来。", aftermath: "愣头侠客被你几招卸去剑势跌出线外，坐在台下挠头叹气、满脸羞臊。看客席间爆发出一阵善意的哄笑，罗琦在帘后轻摇团扇，眼尾微扬。" },
        ],
        onReach: { exp: 2 },
      },
      {
        id: "s1_bout2",
        description: "第二场上来的汉子自称山货客，一出手却是土司府巡捕营的擒拿手，台下姓马的差役眼皮都没抬。",
        playerHint: "留在天都香行前院擂台，打第二场。",
        requireLocation: { district: "天都镇", inner: "天都香行" },
        completionFlag: "quest_huanxijiao2_bout2",
        choices: [
          { flag: "quest_huanxijiao2_bout2", label: "擂台第二场：对使擒拿手的冒充者", resolve: "combat", streakFrom: "s1_tournament", combatNpc: { name: "擂台冒充者", levelCap: 2 }, preBattle: "第二场锣声未落，那名冒充者眼神阴冷、十指成爪暗藏擒拿狠劲，借着行礼之机骤然欺身直锁你咽喉，招招不似寻常切磋。", aftermath: "你反扣其腕将他压跪在地，顺势扯落他衣领间暗藏的异派腰牌。全场顿时一片哗然，罗琦眸光一冷，命人将这冒充者押下细审，望向你的眼神多了几分深意。" },
        ],
      },
      {
        id: "s1_bout3",
        description: "第三场是个连胜了两轮的外乡刀客，刀沉力猛，专等你前两场耗尽了气力。",
        playerHint: "留在天都香行前院擂台，打第三场，连胜三场才算数。",
        requireLocation: { district: "天都镇", inner: "天都香行" },
        completionFlag: "quest_huanxijiao2_bout3",
        choices: [
          { flag: "quest_huanxijiao2_bout3", label: "擂台第三场：对外乡刀客", resolve: "combat", streakFrom: "s1_tournament", combatNpc: { name: "外乡刀客", levelCap: 2 }, preBattle: "外乡刀客沉默登台，手按厚背长刀缓步逼近，刀未出鞘已有一股久历沙场的凌厉气势扑面而来，台下喧嚣顿时静了三分。", aftermath: "长刀归鞘发出一声清越轻鸣，外乡刀客微一颔首，沉声道「承让」便利落跃下擂台。四周掌声雷动，你稳稳立于台心，赢得满堂喝彩。" },
        ],
      },
      {
        id: "s2_tea",
        description: "第三场后罗琦端茶示意，压低声音说明茶是为了压一压内堂更浓的香，不是下药。入内堂后罗琦开门见山：最近比武总有人混进来，不是冲品香，是冲天都香行的香料账本，需要帮手。",
        playerHint: "打到第三场后罗琦请茶，跟她进内堂听她要说什么。",
        requireLocation: { district: "天都镇", inner: "香行内堂" },
        completionFlag: "quest_huanxijiao2_s2",
        onReach: { exp: 2, favorability: { "罗琦": 10 } },
      },
      {
        id: "s2_spar",
        description: "按比武招贤的规矩，连胜三场的人可以跟罗琦切磋一场，胜了她，欢喜堂的大门就对你敞开。她放下茶盏：「点到为止。」",
        playerHint: "在香行内堂跟罗琦切磋一场，胜了才开欢喜堂。",
        requireLocation: { district: "天都镇", inner: "香行内堂" },
        completionFlag: "quest_huanxijiao2_luoqi",
        choices: [
          { flag: "quest_huanxijiao2_luoqi", label: "与罗琦切磋", resolve: "combat", combatNpc: { name: "罗琦", id: "resident_luoqi", levelCap: 4, hostile: false }, preBattle: "罗琦轻笑一声步入场中，衣袂翻飞间暗香浮动，纤指微扬起手便是灵动凌厉的身法：「台下看客都散了，现在轮到我亲自试试你的成色。」", aftermath: "两人错身收势，罗琦拂了拂微乱的鬓发，眼底笑意真切了几分：「难怪能连过三场——这份底气，倒真没让我白看这一出戏。」" },
        ],
      },
      {
        id: "s3_heart",
        description: "试心一关：罗琦领你入欢喜堂正殿，初见教主梵衍那。老人抽着水烟问你：「这世道最贵的，是银子、性命，还是体面？」",
        playerHint: "在欢喜堂正殿回答梵衍那的问话。",
        requireLocation: { district: "天都镇", inner: "欢喜堂" },
        completionFlag: ["quest_huanxijiao2_ambition", "quest_huanxijiao2_protect", "quest_huanxijiao2_watch"],
        choices: [
          { flag: "quest_huanxijiao2_ambition", label: "强者开路，野心最贵", resolve: "none" },
          { flag: "quest_huanxijiao2_protect", label: "护住身边人，安稳活命", resolve: "none" },
          { flag: "quest_huanxijiao2_watch", label: "冷眼看戏，拿钱办事", resolve: "none" },
        ],
        onReach: {
          money: 120,
          items: [{ name: "欢喜堂通行木牌", fromCatalog: true }],
          quietFactionRep: { 欢喜教: 15 },
          flags: ["huanxijiao_xiang2_passed"],
          byFlag: {
            quest_huanxijiao2_ambition: { favorability: { "梵衍那": 10 } },
            quest_huanxijiao2_protect: { favorability: { "罗琦": 10 } },
            quest_huanxijiao2_watch: { favorability: { "梵衍那": 5, "罗琦": 5 } },
          },
        },
      },
    ],
    rewardText: "赢得罗琦初步信任；若当场识破冒充者，她对你愈发另眼相看，后续管家动向也会更早透出口风。",
  },
"huanxijiao_dive_1_caimaixiangliao": {
    id: "huanxijiao_dive_1_caimaixiangliao",
    type: "QT_DELIVERY",
    title: "采买香料",
    giver: "罗琦",
    description: "罗琦因管家眼线盯得紧走不开，托玩家去锦官城天下商行采买安息香、曼陀罗花、迦南脂、冰片。特别说明她的香料走大草甸而非熊山口——「不要走别人给你留的路。」",
    requiresQuestCompleted: "huanxijiao_2_biwuzhaoxian",
    requiresFactionRep: { 欢喜教: 15 },
    stages: [
      {
        id: "s1_buy",
        description: "天下商行备齐了大半，唯独缺一味调安魂香的紫背龙涎草——全天都镇只有东街百花楼的兰姐存着几捆，她不收欢喜教的银子，要么替她去大草甸采三株雪毒参以物易物，要么喝下她一杯微毒花茶再接她三招。天下商行掌柜核对清单，托带一句话给罗琦「去年的陈皮我找到了」；李掌柜提醒「都事跟管家不是一路人，但也不是她的朋友」；回程大草甸遭遇野狼，赶马人阿旺路过帮忙，透露罗琦给的脚钱比别家高——「命值多少钱，她就给多少钱。」",
        playerHint: "去锦官城天下商行按清单采买香料；缺的那味紫背龙涎草只有东街百花楼的兰姐有。",
        completionFlag: ["quest_huanxijiao_dive1_barter", "quest_huanxijiao_dive1_spar"],
        // 跑腿闭环：去锦官城天下商行按清单把香料备齐打包（货真的在商行柜上），
        // 紫背龙涎草那一段仍是分支抉择；末了整包回香行内堂交罗琦清点才算办妥。
        collect: { item: "采买的香料", at: "锦官城·天下商行", quality: "绿", hint: "天下商行柜上按罗琦的清单打包好的安息香、曼陀罗花、迦南脂、冰片" },
        deliver: { item: "采买的香料", to: "罗琦" },
        choices: [
          { flag: "quest_huanxijiao_dive1_barter", label: "替兰姐采三株雪毒参以物易物", resolve: "none" },
          { flag: "quest_huanxijiao_dive1_spar", label: "饮下兰姐的花茶，硬接她三招", resolve: "none" },
        ],
        onReach: {
          byFlag: {
            quest_huanxijiao_dive1_barter: { quietFactionRep: { 百花门: 5 } },
            quest_huanxijiao_dive1_spar: { quietFactionRep: { 百花门: 8 }, favorability: { "罗琦": 8 } },
          },
          exp: 2,
          money: 100,
          quietFactionRep: { 欢喜教: 12 },
          favorability: { "罗琦": 15, "阿旺": 10 },
          items: [{ name: "滇南醒神香", fromCatalog: true }, { name: "滇南醒神香", fromCatalog: true }, { name: "去年的陈皮", category: "misc", quality: "绿", desc: "罗琦娘去世那年存的陈皮，她走后罗琦再没做过陈皮红豆沙。" }],
          flags: ["perk_baixiangzhai_discount"],
        },
      },
    ],
    rewardText: "此后天都香行购物永久八折。",
  },
"huanxijiao_dive_2_paomahuideyaoqing": {
    id: "huanxijiao_dive_2_paomahuideyaoqing",
    type: "QT_TALK",
    title: "跑马会的邀请",
    giver: "罗琦",
    description: "罗琦第一次主动要求陪同参加跑马会——「天都镇的人当我是卖香料的印度女人。土司府的人当我是来历不明的商人。喇嘛庙的人当我是异教徒。跑马会是他们的事，不是我的事……你想不想去？带上我。」",
    requiresQuestCompleted: "huanxijiao_dive_1_caimaixiangliao",
    stages: [
      {
        id: "s1_invite",
        description: "罗琦在香行内堂少见地踌躇了一回，才开口说想去看跑马会——「天都镇的人当我是卖香料的印度女人。土司府的人当我是来历不明的商人。跑马会是他们的事，不是我的事……你想不想去？带上我。」她第一次主动要人陪。",
        playerHint: "罗琦在香行内堂有话想说——去听她提跑马会的事。",
        completionFlag: "quest_huanxijiao_dive2_s1",
        onReach: { exp: 1 },
      },
      {
        id: "s2_festival",
        description: "鱼定村界石前，罗琦注意到基座修补痕迹（若已完成村6会说「补得很好，是自己人的手艺」，否则说「这里好像有人动过」）；土司府门口偶遇梅朵，罗琦一句「土司府的马，不归管家管吧」让梅朵笑了；后山平台看台，罗琦精准数出到场人头画出势力版图，点破管家不来是因为不方便公开露面；归途夜话，罗琦说「今天是我来曲措乡之后最高兴的一天」。",
        playerHint: "陪罗琦去鱼定村——界石前、土司府门口、后山平台看台，陪她走完这一场。",
        completionFlag: "quest_huanxijiao_dive2_s2",
        requireLocation: { district: "鱼定村" },
        isCgMoment: true,
        onReach: { exp: 3, favorability: { "罗琦": 25, "梅朵": 10 } },
      },
    ],
    rewardText: "此后情感线里罗琦会重提这一天。",
  },
"huanxijiao_dive_3_gongyangyishi": {
    id: "huanxijiao_dive_3_gongyangyishi",
    type: "QT_TALK",
    title: "供养仪式",
    giver: "罗琦",
    description: "每月十五的供养仪式，罗琦邀玩家「只看不参与」——「你没欠我们的，看完之后还是没欠。」",
    requiresQuestCompleted: "huanxijiao_dive_1_caimaixiangliao",
    requiresFactionRep: { 欢喜教: 25 },
    stages: [
      {
        id: "s1_ceremony",
        description: "三节仪式：念名（梵语念出去年死去的三个供养人名字，「去者已去，来者还来」）；供香（弟子撒的不是欢喜丹，是普通檀香粉，代表「自己今年做过的好事」，坏事写在纸背面年底一起烧）；摸顶（教主对每个弟子说一句话，唯独不给罗琦摸顶——「我是要替他管事的人，摸顶是给需要被庇护的人。他说我不需要庇护」，语气里有骄傲也有不易察觉的失落）。",
        playerHint: "参加欢喜教的供养仪式；仪式尾声有个交不出供奉的绸缎商发疯拔刀，制住他后决定怎么处置。",
        completionFlag: ["quest_huanxijiao_dive3_debt", "quest_huanxijiao_dive3_mercy"],
        // 跑腿闭环：仪式前罗琦请你帮手备香——晒香天井的匾上烘着供养用的檀香粉，
        // 取一份送到她手上，仪式才开得起来（只看不参与，但备香的活计她真交给了你）。
        collect: { item: "供养檀香粉", at: "天都镇·晒香天井", quality: "白", hint: "晒香天井竹匾上烘着的细粉，供养仪式撒用的那份" },
        deliver: { item: "供养檀香粉", to: "罗琦" },
        choices: [
          { flag: "quest_huanxijiao_dive3_debt", label: "依教规交老何扣押逼债", resolve: "none" },
          { flag: "quest_huanxijiao_dive3_mercy", label: "劝罗琦发减瘾方放他回家", resolve: "none" },
        ],
        onReach: { exp: 2, money: 120, factionRep: { 欢喜教: 14, 锦官城: -4 }, favorability: { "罗琦": 15, "梵衍那": 10 },
          byFlag: {
            quest_huanxijiao_dive3_debt: { money: 80, reputation: -5, favorability: { "梵衍那": 8 } },
            quest_huanxijiao_dive3_mercy: { reputation: 5, favorability: { "罗琦": 12 }, flags: ["lore_tusi_dijia_jiaqiang"] },
          }, items: [{ name: "旧檀香粉", category: "misc", quality: "白", desc: "纸面空白，背面没写字。收着，等明年。" }] },
      },
    ],
    rewardText: "",
  },
"huanxijiao_dive_4_yaobobiandegushi": {
    id: "huanxijiao_dive_4_yaobobiandegushi",
    type: "QT_TALK",
    title: "药钵边的故事",
    giver: "罗琦",
    description: "罗琦邀玩家认香料，实为讲述五味香料背后的私人记忆。",
    requiresQuestCompleted: "huanxijiao_2_biwuzhaoxian",
    requiresFactionRep: { 欢喜教: 30 },
    stages: [
      {
        id: "s1_stories",
        description: "曼陀罗（缅甸换方子的往事，梵衍那用亡妻的镯子换药方，「不是舍不得，是不好意思说穷」）；安息香（大理波斯商人教她认字，后来再没来过，生死不明）；迦南脂（「供神的香跟控制人的药是同一种东西，区别只是用量」）；冰片（自己试出的止血方子，「每次配新方子，我都拿自己先试」）；陈皮（母亲留下的最后念想，嫁给梵衍那后再没回过村子，是回不去还是不想回，罗琦自己也不知道）。讲完后罗琦反问玩家的师承来历。",
        playerHint: "听罗琦讲那几味香料背后的往事。",
        completionFlag: "quest_huanxijiao_dive4_s1",
        // 跑腿闭环：罗琦邀你认香料，先让你把天井里那钵粗药碾细——活计做完
        // 把药粉交到她手上，她才打开话匣子讲那五味香料的往事。
        collect: { item: "新碾的药粉", at: "天都镇·晒香天井", quality: "白", hint: "晒香天井石臼里碾细的安息香末，罗琦交代碾好的那份" },
        deliver: { item: "新碾的药粉", to: "罗琦" },
        onReach: { exp: 2, money: 100, items: [{ name: "天竺净心香", fromCatalog: true }, { name: "天竺净心香", fromCatalog: true }], quietFactionRep: { 欢喜教: 12, 喇嘛庙: 8 }, favorability: { "罗琦": 20, "梵衍那": 10 } },
      },
    ],
    rewardText: "若你以诚相待，日后她会主动记挂此事，在闲谈间再提起当日心声。",
  },
"huanxijiao_dive_5_dizidegusi": {
    id: "huanxijiao_dive_5_dizidegusi",
    type: "QT_TALK",
    title: "弟子的过去",
    giver: "罗琦",
    description: "帮忙碾药换一顿晚饭，三个老弟子在无聊的碾药时间里主动讲述各自的来历。",
    requiresQuestCompleted: "huanxijiao_3_guanjiadetanzi",
    requiresFactionRep: { 欢喜教: 40 },
    stages: [
      {
        id: "s1_stories",
        description: "老何（大理摆渡人，梵衍那不懂大理话却让他觉得自己在「渡人」，从此追随他从大理走到曲措乡）；阿雅（缅甸集市偷窃被抓要砍手，梵衍那用亡妻镯子赎她，撒谎说她「跟我女儿差不多大」其实差三岁——「他说谎是为了让我好受，这辈子只有他替我编过谎话」）；桑杰（玉泉寨出身，曾被管家手下诬陷偷窃打成半死丢在熊山口，梵衍那路过背他回天都镇——「喇嘛庙的和尚在山上修行，我被打的时候谁都没下山」）。晚饭是青稞面饼配杂菜汤，三人像普通家人一样拌嘴，罗琦低声总结「这就是欢喜教，不是你想的那样」。",
        playerHint: "听罗琦讲欢喜教几个弟子的来历。",
        completionFlag: "quest_huanxijiao_dive5_s1",
        // 跑腿闭环：帮忙碾药换一顿晚饭——天井石臼里把今日份的药材碾完，
        // 交到罗琦手上，三个老弟子才在碾药的空当里讲起各自的来历。
        collect: { item: "碾好的药材粉", at: "天都镇·晒香天井", quality: "白", hint: "晒香天井石臼里今日份的药材，碾细过筛装成小包" },
        deliver: { item: "碾好的药材粉", to: "罗琦" },
        onReach: {
          exp: 2,
          money: 150,
          quietFactionRep: { 欢喜教: 18, 玉泉寨: 8 },
          favorability: { "罗琦": 10, "老何": 20, "阿雅": 20, "桑杰": 20 },
          items: [{ name: "内院同心结", fromCatalog: true }, { name: "粗糙的药碾石", category: "misc", quality: "白", desc: "它碾过的药，有的救人，有的害人。石头不知道，碾药的人知道。" }],
        },
      },
    ],
    rewardText: "",
  },
} };
