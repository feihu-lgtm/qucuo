export default { residentGroup: {
鱼定土司: [
    {
      name: "梅朵", id: "resident_meiduo", levelCap: 3,
      brief: "鱼定土司之女，外向直接",
      personality: "敢说敢做，讨厌拐弯抹角，对父亲的一些做法不满，仗义护友",
      gender: "女", title: "土司府明珠", archetype: "proud", archetypeLabel: "明快",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "鱼定土司之女，从小在马背上长大，性子像高原的日头一样直来直去。对父亲府里一些做法看不惯，常借跑马出府透气。待朋友极仗义，认准的人她可以跟整个府顶着干。",
      likes: "烈马、直话、不绕弯的人", hobby: "跑马、驯马、跟马帮的人混在一处", tradeStyle: "不擅讲价，看不惯讹人",
      kungfu: {
        "school": "鱼定土司府",
        "moves": [ { "name": "飞龙在天", "effect": "一记凌厉直取，如飞龙腾空。" }, { "name": "关门拒虎", "effect": "门户一闭，来势尽挡在外。" }, { "name": "兰花拂穴", "effect": "指法轻盈如兰花拂过，点其要穴。" }, { "name": "提缰歇鞍", "effect": "勒马歇鞍，喘匀了气。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "马帮护商弩", "quality": "绿", "desc": "马帮护商用的轻弩", "slot": "equipment" },
        { "name": "梅朵的马鞭", "quality": "蓝", "desc": "她的旧鞭，鞭梢磨得油亮", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "手抓羊肉", "desc": "手抓羊肉，她的最爱，常分人一半", "slot": "bag" }
        ]
      },
      carry: [
        { name: "马帮护商弩", category: "weapon", quality: "绿" },
        { name: "马帮硬皮褂", category: "armor", quality: "绿" },
        { name: "梅朵的马鞭", category: "accessory", quality: "蓝" },
        { name: "马帮路引", category: "accessory", quality: "绿" },
        { name: "手抓羊肉", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "马帮干粮包", category: "misc", quality: "白" },
      ],
      fullBio: `设计定位（总纲1.1节·父女道德对照组）：梅朵是土司桑杰朵杰的女儿，
她与父亲构成一组刻意保留的"父女道德对照"——父亲是被三十年旧怨扭曲的
制度性剥削者，女儿则外向、直接、见不得不义。她对父亲的一些做法明确
不满，敢说敢做，讨厌拐弯抹角，仗义护友。

几件事看她的性子（总纲第二章）：管家独子被狼王咬死、土司求雪山派下山
报仇被拒时，梅朵看不下去，瞒着父亲自己跑去大草甸找狼王——因为她心里
清楚，自己欠管家的不是恩、是歉：小时候她落水，是管家的儿子救了她，
这份歉她从来不提。锦官城要在鱼定村设收税点，土司还没回复，梅朵已经
把那封渗透信当场撕了。听说锦官城的人上了后山平台，她二话不说骑马
直冲上去——她不管失踪的官差是谁，她只认一条："跑马会是她的地方，
谁也不能在那里撒野。"

其武（紫档）：她是骑射出身的巾帼，招式直率刚猛、认准就上，跟她"讨厌
拐弯抹角"的性子一路——不玩阴的，靠的是一股护着身后人一步不退的
硬气。

关联与结局：她是跑马大会女伴候选之一，含 30／60 档情感线；也曾乔装
顶替怯懦书生上生死擂台（任务"真假大侠"里主角的对手竟是乔装的她）。
终局若柳青鸢推动中立线，梅朵会被任命代管曲措乡——这条线让"父女
对照"最终落在"女儿收拾父亲留下的烂摊子"上。`,
    },
    {
      name: "桑杰朵杰", id: "resident_sangjieduojie",
      brief: "鱼定土司本人，四十多岁，深藏不露",
      personality: "温和随和的表象下是习惯性的自我合理化，账要算清楚也要留人情；一身真本事传自其父桑杰大侠，对外始终维持'我战力不高、事事仰仗护卫头子'的姿态，是刻意维持的烟幕",
      fullBio: `设计原则（总纲1.1节）：桑杰朵杰本人不需要、也不应该被写成脸谱化
反派——"父女道德对照组"这条设定必须保留。他的不义应该始终以"合理化的
制度性剥削"呈现（税赋、地权、官府渗透），而不是搞破坏式的纯粹恶。真正
让玩家共情愤怒的应该是管家这类"忠实执行不义制度"的具体个体。跑马大会
是他唯一一次"扮演明君"的年度表演，既要向锦官城展示"治理有方"，又要
向百姓展示宽容大度——大会的热闹程度本身就是一面测量土司权力盛衰的
仪表盘。

黑化根源（三十年前死斗真相，总纲第二章）：三十年前，雪山派掌门呼延
大侠与鱼定土司桑杰大侠（现任土司之父，"桑杰朵杰"这个名字正是老土司
留给儿子的烙印）曾在雪山之巅有过一场决定性的死斗。桑杰大侠当年是治乡
宽厚、人人称颂的真正好人，发现府上一份地契是被前人伪造的罪证，本意
不是隐瞒，而是想借跑马会之机把呼延大侠引出来，当面撕毁假地契自证
清白——但呼延大侠已风闻地契之事，认定桑杰家治乡不仁不义，两人意气
之争演变成死斗，双双殒命。桑杰大侠死在贡措海底密室，呼延大侠重伤
坠入雪山崖底。现任桑杰朵杰是这场悲剧的遗孤，当年丧父，继承的土司之位
背后是一段被刻意模糊、始终没有真相的血案。他不知道（或不愿相信）父亲
当年的本意其实是体面的自证清白，只知道父亲死在了雪山派手上、死在了
一场说不清道不明的纠纷里——这份没有得到解释的丧父之痛，加上土司之位
带来的绝对权力，共同催生了他今天的横征暴敛。他不是天生的恶人，是被
"父亲死因始终没有真相"这件事扭曲了三十年的第二代。

深藏不露的真实实力（本轮修正设定）：桑杰朵杰的真实武学传承自其父
桑杰大侠。他继位后，对外始终维持"我战力不高、事事仰仗护卫头子"的
姿态，这是刻意为之的烟幕——他习惯让别人以为拿捏得住他，实际上无论
权术还是身手，都留着没有示人的底牌。这份深藏不露跟他"温和外表下习惯性
自我合理化"的性格互为表里，核心都是"从不让人看清他真正的底线在哪里"。
支线场景（如夜闯偷虎胆）里他不会亲自出手拦截玩家，是刻意维持中等
难度、避免支线过早暴露终局底牌的安排，不代表打不过，真正实力保留到
终局对抗才揭示。

与柳青鸢的关系（都事档案原文）：对土司，柳青鸢礼数周全，信尾每次加
一句"望贵府查收附件"，附件是什么从不写、桑杰朵杰也从不问——两个
聪明人之间的默契，她知道土司怕她，土司知道她不怕他。

终局定位：真相大白之后，桑杰朵杰得知自己父亲当年的真实死因和本意
（或选择继续掩盖真相、狗急跳墙），矛盾正式激化为一场对抗现任土司的
终局战，玩家需要团结曲措乡境内七方势力共同对抗他。`,
      gender: "男", title: "藏锋土司", archetype: "eccentric", archetypeLabel: "深沉",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "鱼定土司本人，一身真本事传自其父桑杰大侠，对外始终维持战力不高的表象。账要算清楚也要留人情，惯于把一切都合理化。深居府中，谷地大小事务却无一不晓。",
      likes: "齐整的账、安静的书房、知进退的人", hobby: "盘账、临帖、独自擦拭祖传兵刃", tradeStyle: "从不亲自谈钱，自有管家出面",
      kungfu: {
        "school": "鱼定土司府",
        "moves": [ { "name": "须弥山掌", "effect": "看似缓推一掌，掌风里裹着须弥压顶之势，深藏不露尽在一收一放。" }, { "name": "如如不动", "effect": "佛堂参出的桩功，千钧来力我自岿然，后发之势尽数反震——此即听桥。" }, { "name": "无相劫指", "effect": "看不见的指劲隔空点来，搅乱对手心神气机。" }, { "name": "端坐纳息", "effect": "阖目端坐，一呼一吸间真气自还。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "官铸镇仓槊", "quality": "红", "desc": "官铸重槊，桑杰家传", "slot": "equipment" },
        { "name": "官铸镇边重铠", "quality": "红", "desc": "桑杰朵杰随身的家当", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "七十味珍珠丸", "desc": "藏地名药，府中常备", "slot": "bag" }
        ]
      },
      carry: [
        { name: "官铸镇仓槊", category: "weapon", quality: "红" },
        { name: "官铸镇边重铠", category: "armor", quality: "红" },
        { name: "土司印信", category: "accessory", quality: "紫" },
        { name: "戍边税册抄本", category: "misc", quality: "蓝" },
        { name: "土司府宴客席", category: "misc", quality: "紫" },
        { name: "锦官烧刀子", category: "misc", quality: "蓝" },
        { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      ],
      levelCap: 5,
    },
    {
      name: "管家·陆福生", id: "resident_luofusheng", levelCap: 2,
      brief: "土司府总管家，账房出身",
      personality: "文官做派，精于算账，丧子之后行事再不留余地",
      gender: "男", title: "铁面账房", archetype: "opportunist", archetypeLabel: "精算",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "土司府总管家，账房出身，文官做派。丧子之后行事再不留余地，府里上下对他又敬又惧。账册在他手里比什么家伙都利，土司的半壁江山是他一笔一笔算出来的。", fullBio: "土司府总管家，账房出身，文官做派。丧子之后行事再不留余地，府里上下对他又敬又惧。账册在他手里比什么家伙都利，土司的半壁江山是他一笔一笔算出来的。",
      likes: "分毫不差的账、规矩、热茶", hobby: "核账、打算盘、整理卷宗", tradeStyle: "分毫必争，账面从不含糊",
      kungfu: {
        "school": "无门无派",
        "moves": [ { "name": "倒行逆施", "effect": "不按常理出手，专挑你顾不上的地方下阴招。" }, { "name": "云封雾锁", "effect": "守得密不透风，看不清虚实。" }, { "name": "透骨打穴", "effect": "指力透骨点穴，抬高对方运气的滞涩。" }, { "name": "屏息凝算", "effect": "屏息盘算，气息暗匀。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "巡捕营腰牌", "quality": "绿", "desc": "府中行走的信物", "slot": "equipment" },
        { "name": "锦官巡街棍", "quality": "白", "desc": "随身短棍，早年行走所用", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "参须茶包", "desc": "提神参茶，账房熬夜常备", "slot": "bag" }
        ]
      },
      carry: [
        { name: "锦官巡街棍", category: "weapon", quality: "白" },
        { name: "巡捕营皂隶衣", category: "armor", quality: "绿" },
        { name: "巡捕营腰牌", category: "accessory", quality: "绿" },
        { name: "参须茶包", category: "misc", quality: "白" },
        { name: "忘忧散", category: "misc", quality: "绿" },
        { name: "冰片", category: "misc", quality: "白" },
        { name: "甘草解毒汤", category: "misc", quality: "白" },
      ],
    },
    {
      name: "格桑顿珠", id: "resident_gesangdunzhu",
      brief: "土司府护卫头子，统领骑手与巡捕营",
      personality: "对桑杰朵杰是私人知遇之恩而非对土司身份效忠，讲究干净",
      levelCap: 4,
      gender: "男", title: "干净统领", archetype: "chivalrous", archetypeLabel: "忠直",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "土司府护卫头子，统领骑手与巡捕营。对桑杰朵杰是私人知遇之恩而非对土司身份效忠。讲究干净，脏活不接，办差办案都要落在明处。骑手们服他，一半因为本事，一半因为他从不亏人。", fullBio: "土司府护卫头子，统领骑手与巡捕营。对桑杰朵杰是私人知遇之恩而非对土司身份效忠。讲究干净，脏活不接，办差办案都要落在明处。骑手们服他，一半因为本事，一半因为他从不亏人。",
      likes: "干净的差事、好马、守诺的人", hobby: "练骑射、养护卫队的马、清点兵器架", tradeStyle: "不接头私活，府里的饷银够用",
      kungfu: {
        "school": "鱼定土司府",
        "moves": [ { "name": "大伏魔拳", "effect": "护卫统领的刚猛拳法，一击直取门户。" }, { "name": "固若金汤", "effect": "列阵般的守势，稳如铁桶，硬闯者反被震回。" }, { "name": "龙爪锁喉", "effect": "擒拿手锁住对手要穴，教他真气一时提不上来。" }, { "name": "整军归息", "effect": "如整队列般收拢气息。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "土司府门客玉扣", "quality": "紫", "desc": "格桑顿珠随身的家当", "slot": "equipment" },
        { "name": "土司府仪卫明光铠", "quality": "橙", "desc": "明光铠，巡捕营统领的甲", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "熊山续骨膏", "desc": "熊山产的续骨膏，骑手常备", "slot": "bag" }
        ]
      },
      carry: [
        { name: "土司府仪卫戟", category: "weapon", quality: "橙" },
        { name: "土司府仪卫明光铠", category: "armor", quality: "橙" },
        { name: "土司府门客玉扣", category: "accessory", quality: "紫" },
        { name: "马帮干粮包", category: "misc", quality: "白" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
        { name: "天都大力丸", category: "misc", quality: "蓝" },
        { name: "手抓羊肉", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "洛桑平措", id: "resident_luosangpingcuo", levelCap: 2,
      brief: "土司府档册文书房主簿，管税册地契",
      personality: "谨小慎微，记性极好，对账目一丝不苟；心里清楚府上有几本账见不得光，平日装聋作哑，只在夜里对着酥油灯叹气",
      gender: "男", title: "灯影主簿", archetype: "gentle", archetypeLabel: "谨慎",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "土司府档册文书房主簿，管税册地契。谨小慎微，记性极好，对账目一丝不苟。心里清楚府上有几本账见不得光，平日装聋作哑，只在夜里对着酥油灯叹气。",
      likes: "准确的档册、安静的夜里、旧纸的味道", hobby: "抄录、核对旧契、给档册做索引", tradeStyle: "经手的文书分文照章，不敢错也不许错",
      kungfu: {
        "school": "无门无派",
        "moves": [
        { "name": "镇纸一击", "effect": "情急时抡起铜镇纸，也不算全无防身" },
        { "name": "伏案闪避", "effect": "伏案多年练就的缩身躲闪" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "主簿铜镇纸", "quality": "白", "desc": "压卷宗的铜镇纸，沉手", "slot": "equipment" },
        { "name": "旧羊毛长袍", "quality": "白", "desc": "洛桑平措随身的家当", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "官造青稞干粮", "desc": "官造干粮，文书房的份例", "slot": "bag" }
        ]
      },
      carry: [
        { name: "主簿铜镇纸", category: "weapon", quality: "白" },
        { name: "旧羊毛长袍", category: "armor", quality: "白" },
        { name: "土司府云雷铜牌", category: "accessory", quality: "绿" },
        { name: "官造青稞干粮", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "手抓羊肉", category: "misc", quality: "绿" },
        { name: "马帮干粮包", category: "misc", quality: "白" },
      ],
      fullBio: `合稿·土司府人物：档册文书房主簿，掌着鱼定一带三十年的税册、户籍与地契抄本。
他是府里少数知道「三十年前那张地契」底细的人之一——老土司桑杰大侠出事前，
曾让他把一份地契原件誊抄存档，原件后来不知去向，抄本却一直压在他的木箱底。
府3「旧契残印」由他开口：玩家帮他把残契从库房里找出来，是抄录、呈送还是销毁，
决定了土司府和鱼定村、玉泉寨三方的账怎么算。`,
    },
    {
      name: "白玛次仁", id: "resident_baimaciren", levelCap: 3,
      brief: "巡捕营副统领，格桑顿珠的副手",
      personality: "年轻气盛，想立功想得发疯，办差手黑；嘴上最敬格桑顿珠，心里嫌他太讲究「干净」",
      gender: "男", title: "急功副手", archetype: "opportunist", archetypeLabel: "锐进",
      faction: "鱼定土司府", homeDistrict: "鱼定土司", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "巡捕营副统领，格桑顿珠的副手。想立功想得发疯，办差手黑，嘴上最敬格桑顿珠，心里嫌他太讲究干净。只要上面一句话，他可以连夜翻遍整个谷地。",
      likes: "功劳、提拔、雷厉风行", hobby: "操练手下、研究缉捕路子、打听府里风向", tradeStyle: "不收黑钱，只认功劳",
      kungfu: {
        "school": "鱼定土司府",
        "moves": [
        { "name": "短矛突刺", "effect": "制式短矛突刺，快而狠" },
        { "name": "巡捕擒拿", "effect": "缉捕擒拿手法，专拿关节" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "巡捕制式短矛", "quality": "白", "desc": "巡捕营制式短矛", "slot": "equipment" },
        { "name": "巡边牛皮镶铁甲", "quality": "绿", "desc": "镶铁皮的巡边甲", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "官造青稞干粮", "desc": "白玛次仁随身带着的", "slot": "bag" }
        ]
      },
      carry: [
        { name: "巡捕制式短矛", category: "weapon", quality: "白" },
        { name: "巡边牛皮镶铁甲", category: "armor", quality: "绿" },
        { name: "土司府云雷铜牌", category: "accessory", quality: "绿" },
        { name: "官造青稞干粮", category: "misc", quality: "白" },
        { name: "藏红花活血膏", category: "misc", quality: "蓝" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
      ],
      fullBio: `合稿·土司府人物：巡捕营副统领，统着巡捕营二十人里最能打的一伍。
格桑顿珠讲究不欺负老弱，白玛次仁却觉得「差事办成才是本事」，催粮、拿人都冲在最前。
府1「巡山催粮」由他带队：玩家是帮他铁腕催缴、替村民垫付，还是当场护民抗差，
土司府声誉就往不同方向走。他也是军需司的常客，替巡捕营领军粮、点军械。`,
    },
    // SMITHY-2 十八名匠：甲仗库外坊
    {
      "name": "巴登匠官",
      "id": "resident_badeng_jiangguan",
      "levelCap": 3,
      "gender": "男",
      "title": "土司府甲仗库匠官",
      "archetype": "proud",
      "archetypeLabel": "严苛认印",
      "faction": "鱼定土司府",
      "homeDistrict": "鱼定土司",
      "homeResident": true,
      "innerRoom": "甲仗库外坊",
      "lifeHistory": "管着土司府甲仗库的外坊，制式兵甲样样经他手点验，骑战马具也是他的拿手活。",
      "fullBio": "管着土司府甲仗库的外坊，制式兵甲样样经他手点验，骑战马具也是他的拿手活。铺里的独门手艺是制式兵甲精修、骑战马具强化。",
      "likes": "府印齐全的文书、好马",
      "hobby": "擦拭府库马刀",
      "tradeStyle": "官价照章，私货看交情",
      "kungfu": {
        "school": "土司马刀",
        "moves": [
          {
            "name": "马刀劈砍",
            "slot": "攻击",
            "effect": "土司马刀一路的马刀劈砍",
            "desc": "土司马刀一路的马刀劈砍"
          },
          {
            "name": "长枪突刺",
            "slot": "状态",
            "effect": "土司马刀一路的长枪突刺",
            "desc": "土司马刀一路的长枪突刺"
          },
          {
            "name": "皮甲硬抗",
            "slot": "防御",
            "effect": "土司马刀一路的皮甲硬抗",
            "desc": "土司马刀一路的皮甲硬抗"
          },
          {
            "name": "马奶酒回气",
            "slot": "回气",
            "effect": "土司马刀一路的马奶酒回气",
            "desc": "土司马刀一路的马奶酒回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "土司长枪",
            "quality": "蓝",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "官造熟铁片",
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
      "brief": "甲仗库外坊的铁匠，制式兵甲精修、骑战马具强化",
      "personality": "土司府老匠官，严苛认印，规矩大，好感够了才肯放私货",
      "carry": [
        {
          "name": "制式马刀",
          "category": "weapon",
          "quality": "蓝"
        },
        {
          "name": "镶铁皮甲",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "官造熟铁片",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "土司马镫",
          "category": "misc",
          "quality": "蓝"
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
]
} };
