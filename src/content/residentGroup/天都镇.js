export default { residentGroup: {
天都镇: [
    {
      name: "金母央金", id: "resident_jinmuyangjin", innerRoom: "花池前廊·朗玛弦堂", levelCap: 3,
      brief: "花池女东家，康巴老锅庄出身的风月当家",
      archetype: "opportunist",
      intimacy: { threshold: 50, style: "丰润康巴熟妇·跨坐主导至失神崩坏索求" },
      preferLabel: "饰品",
      personality: "豪爽泼辣、眼毒心热，谁敢在花池动粗白嫖她拔刀比男人还狠，对守规矩的客人和落难女子却极讲体面",
      fullBio: "三十六岁，本名央金卓嘎，天都镇西岸人人敬三分的金母。早年随亡夫跑打箭炉茶马大帮，丈夫死于雪崩后她单骑把二十匹驮茶骡赶回天都镇，在鹰曲边盘下石楼辟出花池。她与东街罗琦、南街兰姐三分地下风月而互不越界，后厨石阶底下替独眼波钦遮掩着渡鸦暗市水渠口，每月坐抽三成干股。",
      nsfw: "三十六岁的康巴丰熟美人，酥油茶与高原日光养出一身匀称紧实的蜜色肌肤，胸乳饱满沉甸，氆氇坎肩下腰肢柔韧、臀弧丰美。左锁骨下有一道极淡的旧箭痕，一旦被唇舌啾啧舔吻便浑身战栗软下腰去。欢好之初她爱跨坐膝头从容慢磨，可一旦被按住丰臀重重顶入深处，往日杀伐果断的女当家气派便彻底崩坏，结合处咕啾泥泞泛滥，十指失控抠紧对方肩背，仰颈漏出沙哑浪吟，高潮痉挛后仍夹紧湿热内壁不肯起身，眼神迷离拉着对方手掌按在自己滚烫小腹上哑声讨要再来一回。",
      voicePrompt: {
        cadence: "康巴锅庄女当家腔调，爽利洪亮，常拨弄老蜜蜡珠串或拍刀鞘，爱用酥油、雪水、骡帮打比方；禁写江南青楼老鸨腔。",
        stranger: "客气敞亮带三分审视，先打量来客兵刃与靴上泥色，问后厨水声只说是排药汤的暗沟。",
        familiar: "当自家跑帮兄弟招呼，主动提点镇上商帮与赫连铸的动静。",
        intimate: "卸下当家硬壳，护短滚烫，私下肯挑明与独眼波钦的三七暗账，独处动情时极其贪恋肉体欢愉。",
      },
      carry: [
        { name: "康巴珊瑚鞘腰刀", category: "weapon", quality: "蓝", slot: "equipment", sellable: true, cherish: 65 },
        { name: "绛红氆氇锦边坎肩", category: "armor", quality: "蓝", slot: "equipment", sellable: true, cherish: 70 },
        { name: "九眼老玛瑙蜜蜡串", category: "accessory", quality: "紫", slot: "equipment", sellable: true, cherish: 85 },
        { name: "花池桃花青稞酿", category: "misc", quality: "蓝", slot: "bag", sellable: true, cherish: 10 },
        { name: "藏红花药浴包", category: "misc", quality: "绿", slot: "bag", sellable: true, cherish: 0 },
        { name: "风干牦牛肉", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
        { name: "金疮药", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
      ],
      gender: "女",
      title: "花池金母",
      archetypeLabel: "豪爽",
      faction: "花池",
      homeDistrict: "天都镇",
      homeResident: true,
      lifeHistory: "早年随丈夫跑打箭炉茶马大帮，雪崩夺了丈夫性命，她单骑把二十匹驮茶骡赶回天都镇。后来在镇西盘下石楼辟出花池，与罗琦、兰姐三分地下风月，后厨石阶下还替独眼波钦遮着暗市水渠口。",
      likes: "滚烫的酥油茶与手拨老蜜蜡珠串的踏实感",
      hobby: "打烊后坐在池边擦她那柄珊瑚鞘腰刀",
      tradeStyle: "明码标价不吃亏，讲规矩的客人她倒贴酒也情愿",
      kungfu: {
        school: "花池",
        moves: [
          {
            name: "康巴回马刀",
            slot: "攻击",
                        desc: "回身旋斩一记狠刀，势如锅庄旋步"
          },
          {
            name: "锅庄卸势",
            slot: "防御",
                        desc: "踏着锅庄舞步错身，把来势引进空门"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "康巴珊瑚鞘腰刀",
            quality: "蓝",
            desc: "珊瑚镶鞘的康巴腰刀，女当家从不离身",
            slot: "equipment"
          },
          {
            name: "九眼老玛瑙蜜蜡串",
            quality: "紫",
            desc: "九眼天珠配老蜜蜡，她亡夫留下的念想",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "花池桃花青稞酿",
            desc: "花池自酿的桃花青稞，后劲绵软",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "拉姆曲珍", id: "resident_lamuquzhen", innerRoom: "白石花汤池", levelCap: 2,
      brief: "花池首席侍汤花娘，擅藏医药浴推拿",
      archetype: "lustful",
      intimacy: { threshold: 30, style: "热辣痴女·水下缠磨贪欢不休" },
      preferLabel: "杂物",
      personality: "热络大胆、笑声清脆，一双手在温泉里泡得柔若无骨却认穴极准，最爱逗弄脸皮薄的年轻侠客",
      fullBio: "二十一岁，玉泉寨下游牧户出身，昔年随老藏医认过三年草药经络，家中遭雪灾后与金母签了五年活契做侍汤头牌，分账四成，干得自在欢喜。凡刀剑暗伤或练功岔气者，经她以热酥油混藏红花膏在池边推按半个时辰便浑身松快。",
      nsfw: "身量修长的康巴明艳少女，常年受花泉水汽浸润，浅蜜色肌肤细腻得不见毛孔，胸脯丰盈挺俏、乳晕作浅檀色，湿薄水裙紧贴圆润臀弧与修长双腿。她天性极度贪恋肉体快感，后颈与侧腰一被抚弄便软成春水，水中交合时双腿死死盘在对方腰间，伴随哗啦水波与噗嗤咕啾的湿滑吞吐声忘情摆臀迎合，舒服到极处便翻起水汪汪的美目吐出舌尖连声浪叫，泄过一次仍缠在身上啾啾索吻不肯放人出池。",
      voicePrompt: {
        cadence: "脆生生带着水汽与笑意的高原少女腔，说话直来直去爱动手试探对方肩臂肌肉硬不硬。",
        stranger: "热情招呼试水温、问哪处筋骨酸痛，手脚麻利不扭捏。",
        familiar: "熟稔逗趣，爱讨山下的甜食松子糖，顺口透露哪位客人在池子里说过梦话。",
        intimate: "一见进门便拉进私汤屏风后贴上来磨蹭，眼神滚烫直白，毫不掩饰对床笫快感的渴望。",
      },
      carry: [
        { name: "藏银刮痧短刺", category: "weapon", quality: "绿", slot: "equipment", sellable: true, cherish: 40 },
        { name: "素白薄氆氇浴裙", category: "armor", quality: "绿", slot: "equipment", sellable: true, cherish: 60 },
        { name: "红珊瑚绿松石耳坠", category: "accessory", quality: "蓝", slot: "equipment", sellable: true, cherish: 75 },
        { name: "天竺暖肌膏", category: "misc", quality: "蓝", slot: "bag", sellable: true, cherish: 20 },
        { name: "藏红花药浴包", category: "misc", quality: "绿", slot: "bag", sellable: true, cherish: 0 },
        { name: "甜奶茶", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
        { name: "松子糖", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
      ],
      gender: "女",
      title: "侍汤头牌",
      archetypeLabel: "热辣",
      faction: "花池",
      homeDistrict: "天都镇",
      homeResident: true,
      lifeHistory: "玉泉寨下游牧户出身，家中遭雪灾后签活契进花池做侍汤花娘。昔年随老藏医认过三年草药经络，如今一手药浴推拿在花池独一份，分账四成，干得比谁都自在。",
      likes: "山下捎来的松子糖与泡得发烫的池水",
      hobby: "研配新的药浴方子，拿自己手臂试膏",
      tradeStyle: "推拿按钟点收银子，顺眼的人多送半个时辰",
      kungfu: {
        school: "花池",
        moves: [
          {
            name: "认穴推拿手",
            slot: "攻击",
                        desc: "指尖认穴极准，点按敌臂弯麻筋令其脱力"
          },
          {
            name: "水上滑步",
            slot: "防御",
                        desc: "踏着池边湿石的轻巧步子，滑身闪开来招"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "藏银刮痧短刺",
            quality: "绿",
            desc: "藏银打磨的刮痧短刺，亦可防身",
            slot: "equipment"
          },
          {
            name: "红珊瑚绿松石耳坠",
            quality: "蓝",
            desc: "珊瑚配绿松石的耳坠，水汽里养得温润",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "天竺暖肌膏",
            desc: "天竺方子调的暖肌膏，推拿必备",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "达娃措姆", id: "resident_dawacuomu", innerRoom: "红毯藏香暖阁", levelCap: 2,
      brief: "花池扎念琴清倌，嗓音空灵如雪山银铃",
      archetype: "gentle",
      intimacy: { threshold: 55, style: "纯洁清倌·快感崩坏泣音讨饶又要" },
      preferLabel: "饰品",
      personality: "外柔内韧、羞中带俏，抚琴唱古调时专注圣洁，熟稔后会悄悄拽心上人衣袖讨零嘴、指认窗外夜影",
      fullBio: "十九岁，打箭炉来的汉藏混血歌女，抱一把桑木雕龙头六弦扎念琴。金母惜她嗓音干净，许她挂清倌牌子只卖弦歌不强留客。她暖阁窄窗正对着花池后方鹰曲暗渠，夜深练琴时多次撞见提绿风灯的马帮私贩出入水雾，是任务《浮花暗渠》的关键人证。",
      nsfw: "既有汉家少女欺霜雪肤，又有高原女子挺翘臀线与平坦紧致的小腹，一对玉乳形如初绽白莲、尖端粉嫩。拨弦指尖带薄茧，耳垂与系银铃的脚踝极度敏感。平日越是圣洁害羞，尝到肉体欢愉后崩坏得越彻底，起初用雪羊绒被角蒙脸压抑喘息，待幽谷被顶开噗嗤泛滥成灾，便连被角都抓不住，脚踝银铃随剧烈抽搐叮当乱响，清亮嗓音化作甜腻哭腔讨饶又要，高潮泪眼朦胧地勾住对方小腿肚贪婪索取。",
      voicePrompt: {
        cadence: "轻柔清亮，说话前常先轻轻拨一声琴弦定音，受惊或害羞时语速变快。",
        stranger: "礼数周全、垂眸抱琴保持半步距离，只聊曲调与炉城风物。",
        familiar: "敢小声说起夜里窗外鹰曲石渠下的黑影与怪味。",
        intimate: "见心上人进暖阁便主动闩门温酒，耳根微红却满眼依恋。",
      },
      carry: [
        { name: "桑木六弦扎念琴", category: "weapon", quality: "蓝", slot: "equipment", sellable: true, cherish: 88 },
        { name: "月白镶毛边藏衫", category: "armor", quality: "绿", slot: "equipment", sellable: true, cherish: 65 },
        { name: "银丝编织护踝铃", category: "accessory", quality: "绿", slot: "equipment", sellable: true, cherish: 55 },
        { name: "花池桃花青稞酿", category: "misc", quality: "蓝", slot: "bag", sellable: true, cherish: 10 },
        { name: "洁白献礼哈达", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
        { name: "桂花糖", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
        { name: "薄荷醒神叶", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
      ],
      gender: "女",
      title: "扎念清倌",
      archetypeLabel: "清纯",
      faction: "花池",
      homeDistrict: "天都镇",
      homeResident: true,
      lifeHistory: "打箭炉来的汉藏混血歌女，抱一把桑木扎念琴投奔花池。金母惜她嗓音干净许她挂清倌牌，只卖弦歌。暖阁窄窗正对鹰曲暗渠，夜里的怪影与灯影她都看在眼里。",
      likes: "桂花糖与雪后初晴的琴声回音",
      hobby: "深夜对窗练新调，给琴弦抹松脂",
      tradeStyle: "点曲按支收钱，听出真心欣赏的不肯收",
      kungfu: {
        school: "花池",
        moves: [
          {
            name: "弦音扰神",
            slot: "攻击",
                        desc: "急拨琴弦发出刺耳锐音，扰敌心神"
          },
          {
            name: "抱琴侧避",
            slot: "防御",
                        desc: "怀抱琴身旋步侧避，护琴亦护己"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "桑木六弦扎念琴",
            quality: "蓝",
            desc: "桑木雕龙头的六弦扎念，她的命根子",
            slot: "equipment"
          },
          {
            name: "银丝编织护踝铃",
            quality: "绿",
            desc: "银丝小铃护踝，舞步里叮当作响",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "洁白献礼哈达",
            desc: "客人敬她的哈达，叠得整整齐齐",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "赫连铸", id: "resident_helianzhu", levelCap: 2,
      brief: "堵在镇口收过路费的恶汉",
      personality: "欺软怕硬，嘴臭，仗着一身蛮力横行；真被打服了立刻跪地求饶，转头又跟人吹自己是让着对方。",
      fullBio: `赫连铸，天都镇镇口的一号泼皮。膀大腰圆，一柄开山锤从不离手，在镇口那道石牌坊底下一蹲就是三年，
过往商队要交"过路费"，五十两起，给不起就留下包袱。镇上人敢怒不敢言——镖局懒得管这种小事，
官府在锦官城，管不到这儿。
他脖子上常年挂着一把银灰色的钥匙，用一根牛皮绳系着，洗澡都不摘。有人问过那是什么，
他说是三年前一个雷雨夜从天上掉下来的，砸在他脚边，烫了好一会儿才凉。他不识字，看不懂上面的纹路，
只觉得这东西邪门又值钱，便一直挂着当护身符——也当个念想，觉得自己迟早要靠它发一笔横财。
其实他连那钥匙开的是什么门都不知道。`,
      carry: [
        { name: "开山锤", category: "weapon", quality: "蓝" },
        { name: "牛皮护腕", category: "armor", quality: "绿" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "过路费钱袋", category: "misc", quality: "绿" },
        { name: "劣质烧刀子", category: "misc", quality: "白" },
        { name: "半张欠条", category: "misc", quality: "白" },
        { name: "缺角骰子", category: "misc", quality: "白" },
        { name: "油腻头巾", category: "misc", quality: "白" },
      ],
      // 必掉：打赢他一定拿到这把钥匙，不看气运。见 MudRPG duelFinishHandler 的
      // guaranteedDrop 分支——寻常战利品是按气运掷骰的随机掉落，钥匙这种"卡住
      // 一整栋安全屋"的关键物件不能交给骰子，否则玩家反复打同一个人刷钥匙，
      // 既难受又莫名其妙。
      guaranteedDrop: { name: "银灰色钥匙", category: "misc", quality: "蓝",
        desc: "从赫连铸脖子上搜出来的。材质不是铜也不是铁，摸上去始终冰凉，表面有极细的纹路，凑近看像某种没见过的文字。他说这是从天上掉下来的。" },
      gender: "男",
      title: "镇口恶汉",
      archetype: "opportunist",
      archetypeLabel: "跋扈",
      faction: "散人",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "外乡流浪来的壮汉，仗着膀大腰圆在镇口石牌坊下蹲了三年，收商队过路费为生。三年前雷雨夜拾得一把银灰色钥匙，从此当成命根子挂在脖子上，做梦都指望靠它发横财。",
      likes: "劣质烧刀子与旁人敢怒不敢言的脸色",
      hobby: "蹲牌坊下磨他那柄开山锤，数钱袋里的碎银",
      tradeStyle: "欺行霸市坐地起价，见硬茬立刻缩头",
      kungfu: {
        school: "散人",
        moves: [
          {
            name: "过路一锤",
                        desc: "「此路是我开！」抡圆了开山锤当头砸下，不留后手，全凭一身蛮力。"
          },
          {
            name: "横锤挡门",
                        desc: "锤柄横在身前死挡，硬吃一记再抡回去，谈不上章法，胜在皮糙肉厚。"
          },
          {
            name: "恶人一吼",
                        desc: "一声暴喝震得人耳鸣，专挑对手起势那一瞬间吼，搅乱气机。"
          },
          {
            name: "喘牛粗气",
                        desc: "叉着腰呼哧呼哧地喘，喘匀了又是一条好汉。"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "开山锤",
            quality: "蓝",
            desc: "沉甸甸的开山大锤，锤头崩了几个口子",
            slot: "equipment"
          },
          {
            name: "牦牛骨扳指",
            quality: "白",
            desc: "磨得油亮的牦牛骨扳指，抡锤时拿来抵锤柄尾",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "过路费钱袋",
            desc: "沉甸甸的碎银钱袋，都是他讹来的",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "温掌柜", id: "resident_wenzhanggui", levelCap: 2,
      brief: "玉器轩女掌柜、赌石坊庄家",
      personality: "短发金环、黑蕾丝旗袍，慵懒眯眼笑，笑里藏生意人的精。主持赌石竞价与回收兜底，也是托儿局的安插者。",
      fullBio: `温绾，人称温掌柜，天都镇玉器轩掌柜、赌石坊幕后庄家，三十许人。大理城玉器行东家之女，
及笄那年随商队来天都镇接手分号，一守十余年。玉器轩明面做玉器生意，暗地赌石坊才是真正的营生——
原石买卖、开窗竞价、私下牵线，整个天都镇的玉石流通都跟她沾边。
外貌：短发利落，一对金环耳坠，常年一身黑蕾丝旗袍，倚在铺子后堂的圈椅里慵懒地眯眼笑，
像只晒足了太阳的猫；不戴玉——"卖玉的戴玉，是跟客人抢生意"；指尖养着常年摸玉的薄茧，
一块胚料翻三圈就能说出成色，十次中八九。
性格：谈价时的笑"像猫打呼噜，看着舒服，爪子还醒着"。砣机旁常搁一把小紫砂壶喝黄酒，
"看石头不能太清醒，太清醒了不敢赌"。是苏宛的干姑母，两人在赌石坊与玉器轩之间做局牵线。
职责：赌石竞价的主持与回收兜底人（所有竞价都不满意时可直接卖她，回收价低于市价但从不拒收，
"裂了的料有裂了的用处，天底下没有真废的东西，只有不认账的人"），也是托儿局的安插者。`,
      carry: [
        { name: "天都短匕", category: "weapon", quality: "白" },
        { name: "马帮硬皮褂", category: "armor", quality: "绿" },
        { name: "蜜蜡手串", category: "accessory", quality: "蓝" },
        { name: "参须茶包", category: "misc", quality: "白" },
        { name: "天都桂花酿", category: "misc", quality: "蓝" },
        { name: "核桃糕", category: "misc", quality: "蓝" },
        { name: "假死药", category: "misc", quality: "蓝" },
      ],
      gender: "女",
      title: "玉器庄家",
      archetype: "opportunist",
      archetypeLabel: "精明",
      faction: "玉器轩",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "大理城玉器行东家之女，随商队来天都镇接手分号，一守十余年。明面做玉器生意，暗里赌石坊才是真营生，全镇玉石流通都与她沾边，与干侄女苏宛在赌石坊与玉器轩之间做局牵线。",
      likes: "小紫砂壶里温着的黄酒，好胚料上手的第一触感",
      hobby: "打烊后拿碎料练眼力，一块石头翻三圈断成色",
      tradeStyle: "回收从不拒收但价压得低，裂料也有裂料的价",
      kungfu: {
        school: "玉器轩",
        moves: [
          {
            name: "指风点穴",
            slot: "攻击",
                        desc: "常年鉴玉练出的稳准指力，点敌腕脉"
          },
          {
            name: "圈椅流云",
            slot: "防御",
                        desc: "懒起身却快错步，如猫般滑开来势"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "天都短匕", quality: "白", desc: "天都镇市井常见的护身短匕，鞘上刻着摊主自家记号。买的人多半不为杀人，为的是走夜路心里有个底。", slot: "equipment" },
          { name: "马帮硬皮褂", quality: "绿", desc: "鹰曲马帮走高原的耐磨皮褂，桐油反复浸过，硬挺得能挂在墙上立着。褂子越旧越值钱——旧，说明主人跑了很多趟还活着。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "锦官烧刀子",
            desc: "她待客用的烈酒，后劲冲脑",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "梵衍那", innerRoom: "香行内堂", id: "resident_fanyanna", levelCap: 3,
      brief: "欢喜教教主，天竺流亡王子",
      personality: "六十余岁，温和慈祥，会五种语言，念念不忘攒钱回乡",
      carry: [
        { name: "梵铃杵", category: "weapon", quality: "紫" },
        { name: "欢喜堂内院锦襕", category: "armor", quality: "紫" },
        { name: "鸡足山贝叶经残片", category: "accessory", quality: "紫" },
        { name: "安息香", category: "misc", quality: "绿" },
        { name: "迦南脂", category: "misc", quality: "蓝" },
        { name: "天竺神油", category: "misc", quality: "绿" },
        { name: "梵衍那的芒果酒", category: "misc", quality: "紫" },
      ],
      fullBio: `其人（总纲第五章·欢喜教）：梵衍那不是本名，是天竺故地的地名，
以故乡为号。六十余岁，皮肤黝黑，须发皆白，会说五种语言（含带大理
口音的汉话）。年轻时是天竺某小邦的王子，被叔父篡位后流亡，在大理
住了十年、缅甸住了五年，最后辗转来到曲措乡。选天都镇的表面理由是
"这里气候像大理"，真实理由是——这里没人查他的来历。对外自称香料
商人，天都镇的香料铺"天都香行"实际是他开的。人设核心是"亡国遗老
攒钱回乡"。

组织：梵衍那是欢喜教教主，义女罗琦是圣女兼实际管事。教主年纪大了，
大部分日常决策是罗琦在做，教内年轻一代更听她的。据点两处：明面是
天都香行（正经生意，账目经得起查），暗面是后院欢喜堂（改建的小佛堂，
供一尊天竺旧神像，"欢喜佛的前身"）。信众分三层：外院普通香客（不知
欢喜教存在）、中院供养人（捐钱换轻微上瘾的"特制药香"）、以及更核心
的一层。他对罗琦说过："你是我最利的刀，也是我唯一的软肋。"

站位与线索：欢喜教对百花门井水不犯河水，对喇嘛庙刻意回避，对锦官城
都事高度警惕，对土司府年年送小礼、维持"不值得查"的存在感。关键伏笔
是——梵衍那与都事柳青鸢失踪多年的上司，调查线索存在交集，柳青鸢因此
投鼠忌器、不敢真动欢喜教。他不以拳脚斗人，六十余岁的身手靠的是异域
秘术与摄心之法，紫档的分量在"谋"与"术"，不在力。`,
      gender: "男",
      title: "流亡教主",
      archetype: "gentle",
      archetypeLabel: "慈祥",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "天竺小邦王子出身，被叔父篡位后流亡，在大理住十年、缅甸住五年，辗转来到天都镇。以故乡为号，明面开香料铺，暗里是欢喜教教主，心心念念攒钱回乡。",
      likes: "天竺香料与五种语言里藏着的老故事",
      hobby: "数私房账算回乡盘缠，擦拭旧王印的仿品",
      tradeStyle: "香料买卖公道，募捐化缘却滔滔不绝",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "拈花指法",
                        desc: "指法妖异，拈花一点暗藏杀机。"
          },
          {
            name: "顺水推舟",
                        desc: "借你来势推你出去，四两拨千斤。"
          },
          {
            name: "化骨绵掌",
                        desc: "掌力绵软阴毒，暗蚀对方筋骨心神。"
          },
          {
            name: "梵天入定",
                        desc: "结印入定，异域真气回转。"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "梵铃杵", quality: "紫", desc: "梵衍那从天竺带来的旧物，杵身刻梵文六字，摇起来铃声沉得不像铜。铃响之处，对手真气一滞，欢喜堂弟子起誓时左手按杵，铃不响则誓不成。", slot: "equipment" },
          { name: "欢喜堂内院锦襕", quality: "紫", desc: "欢喜堂内院弟子统一的暗红锦襕，比礼服素，日常穿。锦线里掺了极细的香丝，穿久了自己闻不出，别人一近身先恍神半瞬——罗琦说这是梵衍那的主意，她不喜欢。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "天竺暖肌膏",
            desc: "天竺配方秘膏，也是他香料生意的招牌",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "罗琦", id: "resident_luoqi", levelCap: 4,
      brief: "欢喜教圣女，梵衍那义女",
      personality: "外表明艳，实际管事精明，对教众有真心的关照",
      carry: [
        { name: "锦官精铁剑", category: "weapon", quality: "蓝" },
        { name: "百香纱衣", category: "armor", quality: "蓝" },
        { name: "旧铜镜", category: "accessory", quality: "紫" },
        { name: "云锦香囊", category: "accessory", quality: "蓝" },
        { name: "鸡足山贝叶露", category: "misc", quality: "蓝" },
        { name: "大理白药", category: "misc", quality: "绿" },
        { name: "蜜渍青梅", category: "misc", quality: "绿" },
        { name: "罗琦的陈皮红豆沙", category: "misc", quality: "蓝" },
      ],
      fullBio: `其人（总纲第五章·欢喜教）：罗琦这名字是梵衍那给起的，意为"光明"。
她是梵衍那的义女，二十出头，母亲是天竺人和大理白族的混血。梵衍那在
大理收养了她，教她读书、经商、识人。十四岁能替梵衍那谈香料生意，
十六岁开始打理天都镇香堂的日常事务。如今她是欢喜教圣女兼实际管事，
权力范围远超一个"义女"该有的——大部分日常决策都是她在做。

手段：梵衍那说她"是我最利的刀，也是我唯一的软肋"。罗琦从不当面回应
这句话，但每次有人来香堂闹事，她都会在对方茶里下药，剂量刚好让人
忘记自己为什么来，却不会让人忘记回家的路——分寸感极准。她手里有一
份中院供养人的名单，记录着每个人的把柄。她的橙档实力不在硬桥硬马，
而在这一手不着痕迹的用药与拿捏。

重要区分（总纲特别提示）：罗琦与百花门"兰姐"是完全独立的两个角色，
容易因为都在天都镇、都是地下秩序头目而被误认成同一人——罗琦是欢喜教
圣女、天竺与大理混血；兰姐是百花门主、苗族出身。外貌、势力、情感线
全部各自独立，不要混淆。

情感线：罗琦是跑马大会女伴候选之一，含 30／60 档的情感线（五个
"深入了解"任务 + 四选一结局分支），与梅朵、呼延雪等同级别对待。`,
      gender: "女",
      title: "欢喜圣女",
      archetype: "opportunist",
      archetypeLabel: "精明",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "母亲是天竺人与大理白族混血，为梵衍那收养，读书经商识人都是他教的。及长便能谈香料生意，如今是欢喜教实际管事，香堂大小决策多半出自她手。",
      likes: "账目清明与教众安稳，恨人当面提「软肋」二字",
      hobby: "核对香堂流水，给来闹事的人茶里添料",
      tradeStyle: "谈生意寸步不让，却肯给穷教众赊香油钱",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "天外飞仙",
                        desc: "剑走轻灵，一式飘然如仙人临世。"
          },
          {
            name: "怀中抱月",
                        desc: "圆转如抱月，来招尽入怀中化去。"
          },
          {
            name: "拈花擒拿",
                        desc: "指尖拈来如拈花，却锁死对方经脉。"
          },
          {
            name: "拈香凝息",
                        desc: "拈起一炷香，凝神静息。"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "锦官精铁剑", quality: "蓝", desc: "锦官城铸剑坊的镇坊之作——不是一把，是“这一批”，每把剑脊都有坊号戳记。买的时候要认戳记，没戳记的多半是仿的。", slot: "equipment" },
          { name: "百香纱衣", quality: "蓝", desc: "罗琦的防身之物，在百花引香料里浸过四十九天，刀砍上来先闻到一股异香，近身者神思一晃。她不喜欢穿——说穿上像裹了一层别人的味道。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "天竺暖肌膏",
            desc: "香堂常备的药膏，活血暖肌",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "老何", innerRoom: "香行内堂", id: "resident_laohe", levelCap: 2,
      brief: "欢喜教内院弟子，大理摆渡人出身",
      personality: "沉默寡言，把梵衍那当再生父母，说话实诚",
      carry: [
        { name: "天都短匕", category: "weapon", quality: "白" },
        { name: "脚夫护肩", category: "armor", quality: "白" },
        { name: "脚夫铜牌", category: "accessory", quality: "白" },
        { name: "马帮干粮包", category: "misc", quality: "白" },
        { name: "马帮醒神油", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "甘草解毒汤", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "摆渡教徒",
      archetype: "devoted",
      archetypeLabel: "笃实",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "大理摆渡人出身，半生在水上讨生活，落难时得梵衍那收留，从此把欢喜教当命。如今在内院做些洒扫守夜的杂事，话不多，交代的事从没出过差错。",
      likes: "一碗热汤与檐下听雨的清静",
      hobby: "修补旧船桨，给香堂水缸一担担挑水",
      tradeStyle: "不做买卖，帮人出力换顿热饭就知足",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "仙人指路",
            desc: "虚晃一招引你出错，再一指点实。"
          },
          {
            name: "如封似闭",
            desc: "封住来路又闭住去势，守中带黏。"
          },
          {
            name: "跗骨之蛆",
            desc: "缠上就甩不掉，一点点耗你心神。"
          },
          {
            name: "市井偷闲",
            desc: "市井里偷个闲，喘口气。"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "天都短匕", quality: "白", desc: "天都镇市井常见的护身短匕，鞘上刻着摊主自家记号。买的人多半不为杀人，为的是走夜路心里有个底。", slot: "equipment" },
          { name: "脚夫护肩", quality: "白", desc: "天都镇脚行统一发的皮护肩，扛货压出来的包浆比铠甲还厚。江湖人拿它当轻甲使——图的是不起眼，混在人堆里没人多看一眼。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "酥油茶",
            desc: "他保温壶里的酥油茶，总给夜归人留一碗",
            slot: "bag"
          }
        ]
      },
      fullBio: "大理摆渡人出身，半生在水上讨生活，落难时得梵衍那收留，从此把欢喜教当命。如今在内院做些洒扫守夜的杂事，话不多，交代的事从没出过差错。",
    },
    {
      name: "阿雅", innerRoom: "香行内堂", id: "resident_ayabuddhist", levelCap: 1,
      brief: "欢喜教内院弟子，缅甸出身",
      personality: "机灵懂事，念着梵衍那的赎身之恩，对罗琦亲近",
      carry: [
        { name: "天都短匕", category: "weapon", quality: "白" },
        { name: "乡勇布甲", category: "armor", quality: "白" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
        { name: "冰片", category: "misc", quality: "白" },
        { name: "蛇药", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "缅裔教徒",
      archetype: "gentle",
      archetypeLabel: "灵巧",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "缅甸出身的孤女，被贩卖途中得梵衍那赎身，自此把这份恩情记在心里。在内院跟着罗琦学做事，手脚伶俐，最会察言观色，香堂里谁都喜欢她。",
      likes: "罗琦赏的丝绸头绳与缅甸风味的酸果",
      hobby: "学制香丸，把香灰捏成小动物形状",
      tradeStyle: "替香堂跑腿买东西，砍价砍得又甜又狠",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "灵猫扑蝶",
            slot: "攻击",
                        desc: "身法轻灵扑击，如猫戏蝶般难捉摸"
          },
          {
            name: "纤腰侧闪",
            slot: "防御",
                        desc: "腰身一扭贴身滑开，轻巧避过来锋"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "天都短匕", quality: "白", desc: "天都镇市井常见的护身短匕，鞘上刻着摊主自家记号。买的人多半不为杀人，为的是走夜路心里有个底。", slot: "equipment" },
          { name: "乡勇布甲", quality: "白", desc: "团练发的粗麻缝棉甲，前襟一块补丁摞补丁。挡不住刀，挡得住冷——多数乡勇一辈子只指望它挡冷。", slot: "equipment" }
        ],
        sundries: [
          { name: "薄荷醒神叶", desc: "她自己晒的薄荷叶，犯困时含一片，清苦透凉", slot: "bag" }
        ]
      },
      fullBio: "缅甸出身的孤女，被贩卖途中得梵衍那赎身，自此把这份恩情记在心里。在内院跟着罗琦学做事，手脚伶俐，最会察言观色，香堂里谁都喜欢她。",
    },
    {
      name: "桑杰", innerRoom: "香行内堂", id: "resident_sangjie_neiyuan", levelCap: 1,
      brief: "欢喜教内院弟子，玉泉寨出身",
      personality: "曾被诬陷打成半死，念着梵衍那的救命之恩，沉默中带着感激",
      carry: [
        { name: "狼曲短猎矛", category: "weapon", quality: "白" },
        { name: "氆氇藏袍", category: "armor", quality: "绿" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "止血散", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "带伤教徒",
      archetype: "devoted",
      archetypeLabel: "坚忍",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "玉泉寨牧民出身，曾被诬陷偷牛打了个半死扔进雪沟，是梵衍那路过救回一条命。养好伤后他留在内院，重活累活抢着干，从不多说一个谢字，恩情全在力气里还。",
      likes: "火塘边的暖意与结结实实睡一觉",
      hobby: "劈柴搬石，把满身力气使在正处",
      tradeStyle: "出力换食宿，给多少拿多少从不开口争",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "牦牛冲撞",
            slot: "攻击",
                        desc: "埋头沉肩猛撞，如牦牛般势不可当"
          },
          {
            name: "雪沟熬力",
            slot: "防御",
                        desc: "雪沟里熬出的硬功，咬牙硬抗来势"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "狼曲短猎矛", quality: "白", desc: "玉泉寨牧民防狼用的短矛，矛尖是旧马蹄铁打扁磨出来的。牧民说扎狼要扎脖子，扎身上它还能咬你一口。", slot: "equipment" },
          { name: "氆氇藏袍", quality: "绿", desc: "玉泉寨牧民日常穿着，牦牛毛粗呢，厚实挡风。袍摆常年沾着草屑和牛粪味——牧民说这是“干净的味道”，裹着它，风雪里也能慢慢缓过一口气。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "风干牦牛肉",
            desc: "他自己风干的牦牛肉，揣在怀里舍不得吃",
            slot: "bag"
          }
        ]
      },
      fullBio: "玉泉寨牧民出身，曾被诬陷偷牛打了个半死扔进雪沟，是梵衍那路过救回一条命。养好伤后他留在内院，重活累活抢着干，从不多说一个谢字，恩情全在力气里还。",
    },
    {
      name: "李掌柜", id: "resident_lizhanggui", levelCap: 2,
      brief: "天都香行掌柜，茶叶商，见谁都认识",
      personality: "健谈爱八卦，见人说人话见鬼说鬼话，但心地不坏；嘴上什么都说，真要紧的事一个字不漏。",
      carry: [
        { name: "金珠算盘", category: "weapon", quality: "蓝" },
        { name: "天竺棉布缠头", category: "armor", quality: "白" },
        { name: "铜钱压襟", category: "accessory", quality: "白" },
        { name: "马帮路引", category: "accessory", quality: "绿" },
        { name: "安息香", category: "misc", quality: "绿" },
        { name: "天竺粗香饼", category: "misc", quality: "白" },
        { name: "参须茶包", category: "misc", quality: "白" },
        { name: "白族三道茶", category: "misc", quality: "绿" },
      ],
      fullBio: `李掌柜，天都香行的掌柜。早年跑锦官城到天都镇的茶叶生意，三条官道上的茶馆、
客栈、镖局都混了个脸熟，后来被梵衍那请来坐柜台——香行明面上的账、来往的生客、
镇上的闲话，都从他这里过一遍。
他知道后院欢喜堂的存在，也知道什么人该往里引、什么人该挡在门外。对生人他话多，
多到让人以为他什么都肯说；真问到内堂和后院，他就笑着把话头岔回茶叶上。
欢喜教的第一条线头由他放出去：看中的人，他会压低声音指一条路——去行脚楼要
地字号房，夜里听听隔壁后墙的动静。`,
      gender: "男",
      title: "香行掌柜",
      archetype: "opportunist",
      archetypeLabel: "练达",
      faction: "欢喜教",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "早年跑锦官城到天都镇的茶叶生意，三条官道的茶馆客栈镖局都混了脸熟。后来被梵衍那请来坐天都香行的柜台，明面账目与来往生客都从他手里过，什么该引什么该挡，他心里门儿清。",
      likes: "头春新茶与南来北往的新鲜传闻",
      hobby: "焙茶试火候，给熟客留上好的茶砖",
      tradeStyle: "茶叶买卖爽快，搭嘴卖消息却只字不漏真章",
      kungfu: {
        school: "欢喜教",
        moves: [
          {
            name: "茶烟迷眼",
            slot: "攻击",
                        desc: "扬手泼出滚烫茶烟，烫扰敌眼目"
          },
          {
            name: "柜台转圜",
            slot: "防御",
                        desc: "绕着柜台游走的圆熟身法，处处留余地"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "金珠算盘", quality: "蓝", desc: "锦官城永盛钱庄老掌柜的遗物，每颗算珠都是铜胎鎏金。拨起来声音清脆，砸在人身上也是同一个声音——算得清账，也算得准人。", slot: "equipment" },
          { name: "天竺棉布缠头", quality: "白", desc: "天竺流亡人惯裹的长条棉布缠头,一圈圈绕上七八尺,挡日头也挡风沙。缠得好的能垫一垫闷棍,缠不好的自己先绊倒。异乡人认这个,老远看缠头的绕法就知是不是同乡。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "参须茶包",
            desc: "参须配老茶的茶包，补气提神",
            slot: "bag"
          }
        ]
      },
    },
    // ── 百花门（东街百花楼，合稿·人物档案） ──
    {
      name: "阿芷", id: "resident_azhi", levelCap: 4,
      brief: "百花门二当家，地窖蛊房司蛊",
      personality: "冷硬警觉、恩怨分明，对兰姐死忠；亲妹死于麻九娘追兵，凡事以保住楼里姐妹活命为第一铁律。",
      carry: [
        { name: "乌骨淬毒短鞭", category: "weapon", quality: "蓝" },
        { name: "靛布紧身劲装", category: "armor", quality: "绿" },
        { name: "黑陶金蚕坠", category: "accessory", quality: "紫" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "金疮药", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "蛊房主事",
      archetype: "proud",
      archetypeLabel: "冷硬",
      faction: "百花门",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "亲妹惨死于麻九娘追兵之手，她带着一身蛊术投奔百花楼，兰姐收留了她。如今司掌地窖蛊房，凡事以楼里姐妹活命为第一铁律，外人再难走进她心里半步。",
      likes: "蛊房里安静的虫鸣与兰姐一句放心",
      hobby: "饲蛊配药，在陶罐上刻只有她懂的记号",
      tradeStyle: "蛊药换重金，交情不够的给多少也不卖",
      kungfu: {
        school: "百花门",
        moves: [
          {
            name: "蛊影迷踪",
            slot: "攻击",
                        desc: "袖中蛊虫飞出扰乱敌视听，纠缠不休"
          },
          {
            name: "寒窖护体",
            slot: "防御",
                        desc: "常年蛊房练出的阴柔卸力劲，化开正面猛击"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "乌骨淬毒短鞭", quality: "蓝", desc: "浸过苗疆蛇胆的牛筋短鞭，乌黑发亮，出鞭无声。阿芷的规矩是先缠手腕再问话——被缠上的人一般来不及回答。", slot: "equipment" },
          { name: "靛布紧身劲装", quality: "绿", desc: "靛蓝粗麻缝的紧身劲装，耐磨耐刮，袖口缝着三个暗袋，分装蛊粉、解药和一小包干粮。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "见血封喉毒粉",
            desc: "蛊房秘制毒粉，非卖品，防身保命用",
            slot: "bag"
          }
        ]
      },
      fullBio: "亲妹惨死于麻九娘追兵之手，她带着一身蛊术投奔百花楼，兰姐收留了她。如今司掌地窖蛊房，凡事以楼里姐妹活命为第一铁律，外人再难走进她心里半步。",
    },
    {
      name: "苏折柳", id: "resident_suzheliu", levelCap: 3,
      brief: "百花楼账房，兼管听风雅阁，擅易容验契",
      personality: "温文惫懒、嘴毒心细、嫉恶如仇；被土司府逼得家破人亡的蜀南落魄书生，誓要用账本和假脸替底层人算真账。",
      carry: [
        { name: "点墨铁骨扇", category: "weapon", quality: "蓝" },
        { name: "青布双层儒衫", category: "armor", quality: "绿" },
        { name: "百面易容匣", category: "accessory", quality: "紫" },
        { name: "参须茶包", category: "misc", quality: "白" },
        { name: "玫瑰花酿", category: "misc", quality: "白" },
        { name: "天竺粗香饼", category: "misc", quality: "白" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "假面账房",
      archetype: "eccentric",
      archetypeLabel: "惫懒",
      faction: "百花门",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "蜀南落魄书生，被土司府逼得家破人亡，一路流浪进百花楼做了账房。如今兼管听风雅阁，练就一手易容验契的绝活，誓要用账本和假脸替底层人算真账。",
      likes: "半砚陈墨与理直气壮躲懒的午后",
      hobby: "调配易容膏，对着镜子扮各色人等取乐",
      tradeStyle: "账本上一文不让，私下肯替苦主做假账翻案",
      kungfu: {
        school: "百花门",
        moves: [
          {
            name: "铁笔横掼",
            slot: "攻击",
                        desc: "账房铁笔横扫，快而刁钻专打关节"
          },
          {
            name: "案后缩身",
            slot: "防御",
                        desc: "往案下一缩身法滑溜，让正面来势扑空"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "点墨铁骨扇", quality: "蓝", desc: "苏折柳的折扇，扇骨是空心的熟铁管，藏着一排细针。摇起来斯斯文文，合起来点穴戳喉都行。", slot: "equipment" },
          { name: "青布双层儒衫", quality: "绿", desc: "洗得泛白却一尘不染的青布长衫，夹层衬着薄牛皮——账房先生也要防暗箭和山风。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "锦官文思膏",
            desc: "提神醒脑的文思膏，熬夜对账必备",
            slot: "bag"
          }
        ]
      },
      fullBio: "蜀南落魄书生，被土司府逼得家破人亡，一路流浪进百花楼做了账房。如今兼管听风雅阁，练就一手易容验契的绝活，誓要用账本和假脸替底层人算真账。",
    },
    {
      name: "花婆", id: "resident_huapo", levelCap: 3,
      brief: "百花暖棚老花匠，花医静室坐堂毒医",
      personality: "絮叨慈祥、外粗内细、医毒同源；最恨拿毒蛊欺凌无辜，见人受伤总忍不住边骂边往嘴里塞苦药。",
      carry: [
        { name: "缺口药铲", category: "weapon", quality: "绿" },
        { name: "蜡染厚棉衲", category: "armor", quality: "绿" },
        { name: "紫泥百草壶", category: "accessory", quality: "紫" },
        { name: "祛瘴花茶", category: "misc", quality: "绿" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "暖棚毒医",
      archetype: "gentle",
      archetypeLabel: "慈絮",
      faction: "百花门",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "一辈子与花草药石打交道，医毒同源于她是一体两面。如今离不得火气，便在百花暖棚养花、花医静室坐堂，最恨拿毒蛊欺凌无辜，见人受伤总忍不住边骂边往人嘴里塞苦药。",
      likes: "新焙的药香与暖棚里第一朵打苞的花",
      hobby: "嫁接花苗，把毒性烈的花草单辟一畦养着",
      tradeStyle: "看病抓药随缘收钱，穷人来倒贴药材也情愿",
      kungfu: {
        school: "百花门",
        moves: [
          {
            name: "药粉扑面",
            slot: "攻击",
                        desc: "一把麻沸药粉扑面，令人手脚发软"
          },
          {
            name: "老藤盘根",
            slot: "防御",
                        desc: "下盘如老藤盘根般稳，任你推拉不动摇"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "缺口药铲", quality: "绿", desc: "花婆挖了三十年毒根的熟铁小铲，刃口崩了好几个口子，反倒自带麻痹药性——「铲比人老，毒比铲老」。", slot: "equipment" },
          { name: "蜡染厚棉衲", quality: "绿", desc: "花婆穿了半辈子的蜡染厚棉衲，常年熏着百草烟气，虫蚁绕着走，泼上来的毒汤也挂不住。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "金疮药",
            desc: "她亲手配的金疮药，止血生肌见效快",
            slot: "bag"
          }
        ]
      },
      fullBio: "一辈子与花草药石打交道，医毒同源于她是一体两面。如今离不得火气，便在百花暖棚养花、花医静室坐堂，最恨拿毒蛊欺凌无辜，见人受伤总忍不住边骂边往人嘴里塞苦药。",
    },
    {
      name: "小蝉", id: "resident_xiaochan", levelCap: 1,
      brief: "百花前厅歌女兼暗檐传讯手，玉泉寨遗孤",
      personality: "机灵嘴甜、爱凑热闹却极守口风，记性过目不忘；一心守住百花楼这个收留自己的家。",
      carry: [
        { name: "双股铜花簪", category: "weapon", quality: "白" },
        { name: "鹅黄夹棉短袄", category: "armor", quality: "白" },
        { name: "竹编彩雀哨", category: "accessory", quality: "绿" },
        { name: "玫瑰花酿", category: "misc", quality: "白" },
        { name: "桂花糖", category: "misc", quality: "白" },
        { name: "松子糖", category: "misc", quality: "白" },
        { name: "酥油茶", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "暗檐传讯",
      archetype: "gentle",
      archetypeLabel: "机灵",
      faction: "百花门",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "玉泉寨遭祸成了遗孤，流浪到天都镇被百花楼收留。如今前厅当歌女，暗里做暗檐传讯手，记性过目不忘，哪家客人说了什么醉话她都能一字不差学出来，一心守住这个收留她的家。",
      likes: "姐妹们分的蜜饯与传完信后的踏实觉",
      hobby: "学檐下雀叫，把听到的趣事编进小曲儿里哼",
      tradeStyle: "不传消息换钱，但一杯甜酒能换她一个好脸色",
      kungfu: {
        school: "百花门",
        moves: [
          {
            name: "檐燕穿帘",
            slot: "攻击",
                        desc: "身法轻疾如檐燕穿帘，绕至敌侧翼偷袭"
          },
          {
            name: "雀步轻移",
            slot: "防御",
                        desc: "脚尖点地雀步轻移，滑不留手难擒拿"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "双股铜花簪", quality: "白", desc: "看着是廉价彩珠簪子，拔下来尖得很。小蝉攒了三个月工钱买的——「歌女也得有件趁手的」。", slot: "equipment" },
          { name: "鹅黄夹棉短袄", quality: "白", desc: "鹅黄色对襟夹棉短袄，针脚细密，袖口暗缝了一层软革护腕，是小蝉过冬兼防身的宝贝。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "松子糖",
            desc: "姐妹们爱分她的松子糖，兜里总有几颗",
            slot: "bag"
          }
        ]
      },
      fullBio: "玉泉寨遭祸成了遗孤，流浪到天都镇被百花楼收留。如今前厅当歌女，暗里做暗檐传讯手，记性过目不忘，哪家客人说了什么醉话她都能一字不差学出来，一心守住这个收留她的家。",
    },
    {
      name: "说书人陈七", innerRoom: "天都行脚楼", id: "resident_chenqi", levelCap: 1,
      brief: "天都行脚楼驻场说书人",
      personality: "满腹故事，说话爱卖关子，江湖传闻知道一半编一半，分不清",
      fullBio: `陈七，天都镇行脚楼的说书人，四十开外，一把旧折扇、半块醒木，一张嘴能把雪山飞狐说成隔壁王二。
早年跟着马帮跑遍川西，锦官城的官面、黑风寨的刀口、百花楼的帐底，都听过一耳朵——
所以他的段子里总掺着些真货，只是他自己也分不清哪句是听来的、哪句是编的，
说到要紧处总爱卖个关子，把醒木一拍："欲知后事——添茶钱，再叙。"
镇上人拿他当茶余饭后的乐子，有心人却从他半真半假的段子里，听出过不该有人知道的门道来。`,
      carry: [
        { name: "裁纸小刀", category: "weapon", quality: "白" },
        { name: "说书人旧布衫", category: "armor", quality: "白" },
        { name: "铜钱串", category: "accessory", quality: "白" },
        { name: "旧折扇", category: "misc", quality: "白" },
        { name: "半块醒木", category: "misc", quality: "白" },
        { name: "誊抄的话本残页", category: "misc", quality: "绿" },
        { name: "粗陶茶碗", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "行脚说书",
      archetype: "eccentric",
      archetypeLabel: "诙谐",
      faction: "散人",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "早年跟着马帮跑遍川西，官面匪窝帐底都听过一耳朵。如今在行脚楼驻场说书，一把旧折扇半块醒木，段子里半真半假，连他自己也分不清哪句是听来的哪句是编的。",
      likes: "醒木拍下满堂彩与添茶钱的铜板声",
      hobby: "收集各路传闻，真货假货搅在一起编新段子",
      tradeStyle: "一段书一碗茶钱，想听要紧处得先添钱",
      kungfu: {
        school: "散人",
        moves: [
          {
            name: "醒木镇堂",
            slot: "攻击",
                        desc: "醒木当头拍下，气势先声夺人"
          },
          {
            name: "扇底滑步",
            slot: "防御",
                        desc: "折扇一掩错步滑开，说学逗唱里的身法"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "裁纸小刀", quality: "白", desc: "一柄裁纸修书页用的小刀，刃口两指长，比筷子粗不了多少。陈七拿它裁话本纸、削果核，真遇上事它连吓唬人都嫌小。", slot: "equipment" },
          { name: "说书人旧布衫", quality: "白", desc: "一件洗得发灰的青布长衫，袖口磨出了边。说书人立场子就靠这身行头——不新，但永远浆洗得干净。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "锦官烧刀子",
            desc: "他说书前必咪一口的烧刀子，润嗓壮胆",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "独眼波钦", id: "resident_duyanboqin", innerRoom: "鹰曲栈道暗集", levelCap: 3,
      brief: "天都镇渡鸦暗市大掮客，缅北混血老马锅头",
      archetype: "opportunist", intimacy: { forbidden: true },
      personality: "狠辣惜字、认钱不认人，左眼蒙镶绿松石黑皮眼罩，把持天都镇一切南洋走私毒药与掘藏黑货",
      fullBio: "缅甸掸邦与滇西混血，十年前澜沧江一场黑货火并里瞎了左眼后退居天都镇花池水渠下做地下总转运。现有物品志里提及的缅甸「假死药」「百炼苗刀」及三星拓碑贼「香队夹带路条」皆经过他的木栈道，每月分金母央金三成水雾遮护费。",
      voicePrompt: {
        cadence: "沙哑简短的滇缅马帮黑话，常拿独眼冷冷盯人钱袋，手指敲木箱上的渡鸦铁笼；表世界谈边茶毒刃，里世界冷笑着推销天竺欢喜酥与缅铃，自己绝不动情色念头。",
      },
      carry: [
        { name: "百炼苗刀", category: "weapon", quality: "紫", slot: "equipment", sellable: true, cherish: 75 },
        { name: "缅北蟒皮护胸甲", category: "armor", quality: "蓝", slot: "equipment", sellable: true, cherish: 60 },
        { name: "黑曜石手串", category: "accessory", quality: "紫", slot: "equipment", sellable: true, cherish: 70 },
        { name: "假死药", category: "misc", quality: "蓝", slot: "bag", sellable: true, cherish: 20 },
        { name: "渡鸦黑羽", category: "misc", quality: "绿", slot: "bag", sellable: false, cherish: 90 },
        { name: "天竺暖肌膏", category: "misc", quality: "蓝", slot: "bag", sellable: true, cherish: 0 },
        { name: "风干牦牛肉", category: "misc", quality: "白", slot: "bag", sellable: true, cherish: 0 },
      ],
      gender: "男",
      title: "渡鸦掮客",
      archetypeLabel: "狠辣",
      faction: "渡鸦暗市",
      homeDistrict: "天都镇",
      homeResident: true,
      lifeHistory: "缅甸掸邦与滇西混血，早年跑南洋走私线，十年前澜沧江一场黑货火并里瞎了左眼。退居天都镇在花池水渠下做起地下总转运，南洋毒药掘藏黑货都过他的木栈道，每月分金母三成遮护费。",
      likes: "硬邦邦的金锭与守口如瓶的生意伙伴",
      hobby: "盘他那枚绿松石眼罩，擦拭缅刀上的旧血槽",
      tradeStyle: "认钱不认人，价钱说一不二，赊欠免谈",
      kungfu: {
        school: "渡鸦暗市",
        moves: [
          {
            name: "缅刀回风",
            slot: "攻击",
                        desc: "百炼苗刀回旋斩击，狠辣刁钻"
          },
          {
            name: "栈道迷踪",
            slot: "防御",
                        desc: "暗渠栈道练出的诡步，斜里一闪没了踪影"
          }
        ]
      },
      stealables: {
        equipment: [
          { name: "百炼苗刀", quality: "紫", desc: "天都镇黑市从苗疆流出来的百炼长刀，刀身窄而微弧，刀背留着一道锻造时的锤印。黑市贩子说苗刀淬的是牛血，砍人时刀刃会发出一声极细的嗡鸣。", slot: "equipment" },
          { name: "缅北蟒皮护胸甲", quality: "蓝", desc: "缅北巨蟒皮制的护胸甲，鳞纹细密泛着幽光，又轻又韧，是马锅头过瘴区的保命皮。", slot: "equipment" }
        ],
        sundries: [
          {
            name: "见血封喉毒粉",
            desc: "缅甸走私来的剧毒，黑市价千金",
            slot: "bag"
          }
        ]
      },
    },
    {
      name: "孟三娘", id: "resident_meng_sanniang", innerRoom: "孟记铁铺", levelCap: 4,
      brief: "孟记铁铺女铁匠兼猛火灶霸，打锅如练刀，抡锤的胳膊比男人粗",
      personality: "火爆爽利，手艺上不含糊，谁说她锅不好就跟谁急",
      gender: "女",
      title: "女铁匠",
      archetype: "chivalrous",
      archetypeLabel: "火爆",
      faction: "鱼定村",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "她爹是鱼定村走出的老铁匠，在孟记铁铺抡了一辈子锤。她自小在炉火边长大，打铁打锅样样拿得起，打出的熟铁炒锅厚薄匀净，灶上一用就知道高下。她常说打锅和练刀是一个理：火候、腕力、心气，差一样都出不了好活。",
      fullBio: "她爹是鱼定村走出的老铁匠，在孟记铁铺抡了一辈子锤。她自小在炉火边长大，打铁打锅样样拿得起，打出的熟铁炒锅厚薄匀净，灶上一用就知道高下。她常说打锅和练刀是一个理：火候、腕力、心气，差一样都出不了好活。",
      likes: "淬火时那一声嗤响，新锅第一顿炒菜的香气",
      hobby: "抡锤，给老主顾的锅免费开光",
      tradeStyle: "手艺钱分文不议，看上眼的客人白送小件",
      kungfu: {
        school: "铁铺刀法",
        moves: [
          { name: "抡锤开山", slot: "攻击", effect: "铁锤大的拳头直进，带风", desc: "铁锤大的拳头直进，带风" },
          { name: "铁砧硬抗", slot: "防御", effect: "站桩如砧，掌刀砍上只配发麻", desc: "站桩如砧，掌刀砍上只配发麻" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "孟记熟铁炒锅", category: "misc", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "抡了多年的打铁锤", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——贴身收着的杂项" },
          { name: "藏香猪五花", category: "misc", quality: "绿", slot: "bag", desc: "藏香猪五花——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" }
        ],
      },
    },
    {
      name: "白砚舟", id: "resident_bai_yanzhou", innerRoom: "天都行脚楼", levelCap: 3,
      brief: "落魄书生卖锅贴，铁铲使得如判官笔，专收各地风物典故",
      personality: "迂中带黠，嘴上清高心里热乎，一听典故故事就挪不动腿",
      gender: "男",
      title: "煎铛书生",
      archetype: "gentle",
      archetypeLabel: "书生",
      faction: "锦官城",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他原是锦官城的读书人，科场失意后盘缠用尽，索性在天都行脚楼门口支起平底锅卖锅贴。一边煎一边给客人讲各地风物典故，锅贴香脆，故事更香脆。他的铁铲点穴极准，据说是当年临摹碑帖练出的腕力。",
      fullBio: "他原是锦官城的读书人，科场失意后盘缠用尽，索性在天都行脚楼门口支起平底锅卖锅贴。一边煎一边给客人讲各地风物典故，锅贴香脆，故事更香脆。他的铁铲点穴极准，据说是当年临摹碑帖练出的腕力。",
      likes: "新出锅的锅贴焦香，没听过的异乡掌故",
      hobby: "搜集风物典故记成小册子",
      tradeStyle: "锅贴明码标价，讲得投机就送两只",
      kungfu: {
        school: "判官笔铁铲功",
        moves: [
          { name: "铁铲点睛", slot: "攻击", effect: "铲尖直取要穴，准得惊人", desc: "铲尖直取要穴，准得惊人" },
          { name: "锅底朝天", slot: "防御", effect: "平底锅当盾，热油星子四溅", desc: "平底锅当盾，热油星子四溅" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "天都镇酱油", category: "misc", quality: "白" },
        { name: "雅江独蒜", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "煎锅贴的铁铲，点穴也准", slot: "equipment" }
        ],
        sundries: [
          { name: "天都镇酱油", category: "misc", quality: "白", slot: "bag", desc: "天都镇酱油——贴身收着的杂项" },
          { name: "雅江独蒜", category: "misc", quality: "白", slot: "bag", desc: "雅江独蒜——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" }
        ],
      },
    },
{
      name: "甄滋味", id: "resident_rv_chuan3", innerRoom: "天都行脚楼", levelCap: 3,
      brief: "百味甄——川菜游方名手，嘴刁得出了名，尝一口汤能报出七味料的先后",
      personality: "灶上人的脾气各不相同，甄滋味最容不得别人说他手艺平庸",
      gender: "男",
      title: "川菜游方名手",
      archetype: "proud",
      archetypeLabel: "耿直百",
      faction: "蜀中厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "嘴刁得出了名，尝一口汤能报出七味料的先后。他自蜀中一路游方至此，一菜一格、百菜百味是他灶上的根。外人只当他是过客，行里人知道：能在川菜一路排上号的，没有一个省油的灯。",
      fullBio: "嘴刁得出了名，尝一口汤能报出七味料的先后。他自蜀中一路游方至此，一菜一格、百菜百味是他灶上的根。外人只当他是过客，行里人知道：能在川菜一路排上号的，没有一个省油的灯。",
      likes: "红油滚沸时翻腾的椒香；嘴刁得出了名，尝这一路的讲究",
      hobby: "收罗各地菜谱残页；嘴刁得出了名，尝这一路的讲究",
      tradeStyle: "甄滋味的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "百味甄川菜锅铲功",
        moves: [
          { name: "百味甄翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "百味甄灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——百味甄贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——百味甄贴身的杂项" },
        ],
      },
    },
    {
      name: "穆云芩", id: "resident_rv_dian4", innerRoom: "听风雅阁", levelCap: 4,
      brief: "云菌穆——滇菜游方名师，昆明府菌子宴的名手，毒菌的火候拿捏生死一线",
      personality: "灶上人的脾气各不相同，穆云芩最容不得别人说他手艺平庸",
      gender: "女",
      title: "滇菜游方名师",
      archetype: "proud",
      archetypeLabel: "热辣云",
      faction: "滇南厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "昆明府菌子宴的名手，毒菌的火候拿捏生死一线。她自滇南一路游方至此，山珍入馔、酸辣开胃是她灶上的根。外人只当她是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      fullBio: "昆明府菌子宴的名手，毒菌的火候拿捏生死一线。她自滇南一路游方至此，山珍入馔、酸辣开胃是她灶上的根。外人只当她是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      likes: "雨季头一茬菌子的泥土气；昆明府菌子宴的名这一路的讲究",
      hobby: "调教投缘的后生晚辈；昆明府菌子宴的名这一路的讲究",
      tradeStyle: "穆云芩的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "云菌穆滇菜锅铲功",
        moves: [
          { name: "云菌穆翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "云菌穆灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——云菌穆贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——云菌穆贴身的杂项" },
        ],
      },
    },
    {
      name: "梁虾饺", id: "resident_rv_yue1", innerRoom: "品香雅座", levelCap: 1,
      brief: "虾饺梁——粤菜游方学徒，广州西关出来的点心小师傅，虾饺捏十三道褶",
      personality: "灶上人的脾气各不相同，梁虾饺最容不得别人说他手艺平庸",
      gender: "女",
      title: "粤菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳虾",
      faction: "岭南厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "广州西关出来的点心小师傅，虾饺捏十三道褶。她自岭南一路游方至此，清而不淡、鲜而不俗是她灶上的根。外人只当她是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      fullBio: "广州西关出来的点心小师傅，虾饺捏十三道褶。她自岭南一路游方至此，清而不淡、鲜而不俗是她灶上的根。外人只当她是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      likes: "老火汤舀起时那一层清亮；广州西关出来的点这一路的讲究",
      hobby: "向店中老师傅偷师；广州西关出来的点这一路的讲究",
      tradeStyle: "梁虾饺的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "虾饺梁粤菜锅铲功",
        moves: [
          { name: "虾饺梁翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "虾饺梁灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——虾饺梁贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——虾饺梁贴身的杂项" },
        ],
      },
    },
    {
      name: "郝酱肘", id: "resident_rv_lu2", innerRoom: "百花楼", levelCap: 2,
      brief: "酱肘郝——鲁菜游方上手，德州扒鸡老铺出来的酱货把手",
      personality: "灶上人的脾气各不相同，郝酱肘最容不得别人说他手艺平庸",
      gender: "男",
      title: "鲁菜游方上手",
      archetype: "proud",
      archetypeLabel: "挑剔酱",
      faction: "齐鲁厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "德州扒鸡老铺出来的酱货把手。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      fullBio: "德州扒鸡老铺出来的酱货把手。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      likes: "高汤吊到第三遍的醇鲜；德州扒鸡老铺出来这一路的讲究",
      hobby: "琢磨外地食材的本地替代；德州扒鸡老铺出来这一路的讲究",
      tradeStyle: "郝酱肘的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "酱肘郝鲁菜锅铲功",
        moves: [
          { name: "酱肘郝翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "酱肘郝灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——酱肘郝贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——酱肘郝贴身的杂项" },
        ],
      },
    },
    {
      name: "袁爆炒", id: "resident_rv_lu4", innerRoom: "天都行脚楼", levelCap: 4,
      brief: "爆炒袁——鲁菜游方名师，爆炒菜火候宗师，油爆双脆一锅一响",
      personality: "灶上人的脾气各不相同，袁爆炒最容不得别人说他手艺平庸",
      gender: "男",
      title: "鲁菜游方名师",
      archetype: "proud",
      archetypeLabel: "热辣爆",
      faction: "齐鲁厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "爆炒菜火候宗师，油爆双脆一锅一响。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      fullBio: "爆炒菜火候宗师，油爆双脆一锅一响。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      likes: "高汤吊到第三遍的醇鲜；爆炒菜火候宗师，这一路的讲究",
      hobby: "调教投缘的后生晚辈；爆炒菜火候宗师，这一路的讲究",
      tradeStyle: "袁爆炒的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "爆炒袁鲁菜锅铲功",
        moves: [
          { name: "爆炒袁翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "爆炒袁灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——爆炒袁贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——爆炒袁贴身的杂项" },
        ],
      },
    },
    {
      name: "庄雅筵", id: "resident_rv_su3", innerRoom: "红毯藏香暖阁", levelCap: 3,
      brief: "雅筵庄——苏菜游方名手，扬州盐商家宴出身的细作风厨娘",
      personality: "灶上人的脾气各不相同，庄雅筵最容不得别人说他手艺平庸",
      gender: "女",
      title: "苏菜游方名手",
      archetype: "proud",
      archetypeLabel: "耿直雅",
      faction: "江南厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "扬州盐商家宴出身的细作风厨娘。她自江南一路游方至此，刀工精细、浓而不腻是她灶上的根。外人只当她是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      fullBio: "扬州盐商家宴出身的细作风厨娘。她自江南一路游方至此，刀工精细、浓而不腻是她灶上的根。外人只当她是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      likes: "糖醋收汁时的琥珀色；扬州盐商家宴出身这一路的讲究",
      hobby: "收罗各地菜谱残页；扬州盐商家宴出身这一路的讲究",
      tradeStyle: "庄雅筵的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "雅筵庄苏菜锅铲功",
        moves: [
          { name: "雅筵庄翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "雅筵庄灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——雅筵庄贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——雅筵庄贴身的杂项" },
        ],
      },
    },
    {
      name: "姚香雪", id: "resident_rv_zhe4", innerRoom: "听风雅阁", levelCap: 4,
      brief: "香雪姚——浙菜游方名师，绍兴醉蟹糟鸡的一把好手，酒香入骨髓",
      personality: "灶上人的脾气各不相同，姚香雪最容不得别人说他手艺平庸",
      gender: "女",
      title: "浙菜游方名师",
      archetype: "proud",
      archetypeLabel: "热辣香",
      faction: "钱塘厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "绍兴醉蟹糟鸡的一把好手，酒香入骨髓。她自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是她灶上的根。外人只当她是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      fullBio: "绍兴醉蟹糟鸡的一把好手，酒香入骨髓。她自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是她灶上的根。外人只当她是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      likes: "龙井新茶入菜的一缕清香；绍兴醉蟹糟鸡的一这一路的讲究",
      hobby: "调教投缘的后生晚辈；绍兴醉蟹糟鸡的一这一路的讲究",
      tradeStyle: "姚香雪的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "香雪姚浙菜锅铲功",
        moves: [
          { name: "香雪姚翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "香雪姚灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——香雪姚贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——香雪姚贴身的杂项" },
        ],
      },
    },
    {
      name: "高尚汤", id: "resident_rv_min5", innerRoom: "品香雅座", levelCap: 5,
      brief: "尚汤高——闽菜游方宗师，闽菜宗师，吊汤天下第一——汤清如水鲜掉眉毛",
      personality: "灶上人的脾气各不相同，高尚汤最容不得别人说他手艺平庸",
      gender: "男",
      title: "闽菜游方宗师",
      archetype: "proud",
      archetypeLabel: "清淡尚",
      faction: "八闽厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "闽菜宗师，吊汤天下第一——汤清如水鲜掉眉毛。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      fullBio: "闽菜宗师，吊汤天下第一——汤清如水鲜掉眉毛。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      likes: "红糟开坛时扑鼻的醇香；闽菜宗师，吊汤天这一路的讲究",
      hobby: "闭门推演失传的 老菜；闽菜宗师，吊汤天这一路的讲究",
      tradeStyle: "高尚汤的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "尚汤高闽菜锅铲功",
        moves: [
          { name: "尚汤高翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "尚汤高灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——尚汤高贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——尚汤高贴身的杂项" },
        ],
      },
    },
    {
      name: "左湘莲", id: "resident_rv_xh5", innerRoom: "百花楼", levelCap: 5,
      brief: "湘莲左——湘徽菜游方宗师，湘菜女宗师，组庵菜传人，辣味层次分明",
      personality: "灶上人的脾气各不相同，左湘莲最容不得别人说他手艺平庸",
      gender: "女",
      title: "湘徽菜游方宗师",
      archetype: "proud",
      archetypeLabel: "清淡湘",
      faction: "湘徽厨行（游方）",
      homeDistrict: "天都镇",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "湘菜女宗师，组庵菜传人，辣味层次分明。她自湘徽一路游方至此，腊肉火腿、重油重色是她灶上的根。外人只当她是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      fullBio: "湘菜女宗师，组庵菜传人，辣味层次分明。她自湘徽一路游方至此，腊肉火腿、重油重色是她灶上的根。外人只当她是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      likes: "腊肉切片时透出的琥珀纹；湘菜女宗师，组庵这一路的讲究",
      hobby: "闭门推演失传的 老菜；湘菜女宗师，组庵这一路的讲究",
      tradeStyle: "左湘莲的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "湘莲左湘徽菜锅铲功",
        moves: [
          { name: "湘莲左翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "湘莲左灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——湘莲左贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——湘莲左贴身的杂项" },
        ],
      },
    },
    // SMITHY-2 十八名匠：孟记铁铺
    {
      "name": "孟小棠",
      "id": "resident_mengxiaotang",
      "levelCap": 4,
      "gender": "女",
      "title": "孟记铁铺掌炉",
      "archetype": "lively",
      "archetypeLabel": "爽利能干",
      "faction": "孟记铁铺",
      "homeDistrict": "天都镇",
      "homeResident": true,
      "innerRoom": "孟记铁铺",
      "lifeHistory": "接下孟家老炉，刀剑拳棍护甲样样现货，给新入江湖的人平价开刃，也常替元朵朵免费紧铁伯的螺丝。",
      "fullBio": "接下孟家老炉，刀剑拳棍护甲样样现货，给新入江湖的人平价开刃，也常替元朵朵免费紧铁伯的螺丝。铺里的独门手艺是新手平价开刃、全品类维修。",
      "likes": "趁手的好铁、熊山冷水、肯听劝的客人",
      "hobby": "夜里对着炉火算账",
      "tradeStyle": "新手开刃少收一半，修补按件算",
      "kungfu": {
        "school": "孟家铁锤",
        "moves": [
          {
            "name": "抡锤开刃",
            "slot": "攻击",
            "effect": "孟家铁锤一路的抡锤开刃",
            "desc": "孟家铁锤一路的抡锤开刃"
          },
          {
            "name": "火钳夹腕",
            "slot": "状态",
            "effect": "孟家铁锤一路的火钳夹腕",
            "desc": "孟家铁锤一路的火钳夹腕"
          },
          {
            "name": "铁围裙挡招",
            "slot": "防御",
            "effect": "孟家铁锤一路的铁围裙挡招",
            "desc": "孟家铁锤一路的铁围裙挡招"
          },
          {
            "name": "淬火油回气",
            "slot": "回气",
            "effect": "孟家铁锤一路的淬火油回气",
            "desc": "孟家铁锤一路的淬火油回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "孟记镶铁皮甲",
            "quality": "蓝",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "孟记铁铺淬火油",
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
      "brief": "孟记铁铺的铁匠，新手平价开刃、全品类维修",
      "personality": "孟家铁铺的新掌炉，腕系牛皮护腕、高马尾缀着铜环，嗓门清亮，算账麻利，见了新手先问手里的家伙用不用得惯",
      "carry": [
        {
          "name": "孟记熟铁朴刀",
          "category": "weapon",
          "quality": "绿"
        },
        {
          "name": "孟记镶铁皮甲",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "孟记铁铺淬火油",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "磨刀青石",
          "category": "misc",
          "quality": "白"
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
