export default { residentGroup: {
鱼定村: [
    {
      name: "苏唐", innerRoom: "村口", id: "resident_su_tang", levelCap: 2,
      companionCandidate: true, affectionable: true,
      brief: "村口豆花摊的川西厨娘，成年女子，高马尾系金花冠，鬓挂饕餮半面，腰悬菱纹青铜双剑，嘴甜手快护短",
      personality: "川西姑娘的娇俏烟火气，明快灵动、嘴甜护短、爱吃醋不记仇；得意时扬下巴讨夸，吃醋时拿锅铲敲案板嘟囔。对外精打细算，对师兄永远倒贴。口吻：「这位小哥，豆花要甜口还是咸口呀——哎，是你？」",
      carry: [
        { name: "菱纹青铜双剑", category: "weapon", quality: "蓝" },
        { name: "饕餮纹皮围裙", category: "armor", quality: "绿" },
        { name: "鎏金饕餮半面具", category: "accessory", quality: "蓝" },
        { name: "绣花围裙带", category: "misc", quality: "绿" },
        { name: "白瓷调味小碟", category: "misc", quality: "白" },
        { name: "甜酒曲纸包", category: "misc", quality: "绿" },
        { name: "桂花糖粒", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "西蜀小厨娘",
      archetype: "lively",
      archetypeLabel: "明快护短",
      faction: "散人",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "康定出身，早年与姐姐苏酥被拐至成都得苗婆婆收留；姐姐送她入广汉三星派赤炉窟跟着樊枯看火铸铜，练成一手菱纹青铜双剑，自己则拉起珠达马队坐镇锦官城天下商行。出墟后她回到鱼定村，一个人把村口豆花摊支了起来，醪糟红糖羹的香气勾得浣衣婶子们天天来坐。那对青铜剑她挂在灶边不轻易拔，心里一直念着要把川菜正正经经做出来。",
      likes: "甜酸味、糟香味、内江红糖与玫瑰花酱，最盼师兄刚出锅的头一口菜",
      hobby: "守着酒坛听发酵冒泡，趴在摊前写「苏唐批」小账本",
      tradeStyle: "小本买卖明码实价，生客一文不让，熟客添汤添饭不添钱",
      kungfu: {
        school: "三星赤炉双剑",
        moves: [
          {
            name: "纵目双锋",
            slot: "攻击",
            desc: "双剑并出直刺，一剑取目一剑取喉，专抓对手换气的空当"
          },
          {
            name: "双锋交杖",
            slot: "防御",
            desc: "双剑在身前交成十字，来力撞上剑脊便卸向两旁，卸完反挑一记"
          },
          {
            name: "饕餮张口",
            slot: "状态",
            desc: "双剑左右大开如兽口吞来，剑光晃得敌手心神大乱、命中大减"
          },
          {
            name: "赤炉回温",
            slot: "回气",
            desc: "收剑抱元运起赤炉温养诀，气血回匀、气力渐复"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "绣花围裙带",
            quality: "绿",
            desc: "饕餮纹皮围裙的红系带，针脚细密，尾端绣着一朵极小的辛夷花",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "白瓷调味小碟",
            desc: "巴掌大的白瓷小碟，调蘸水品咸淡专用",
            slot: "bag"
          },
          {
            name: "桂花糖粒",
            desc: "小陶罐装的桂花糖粒，闲时含一颗，做菜时撒一撮",
            slot: "bag"
          }
        ]
      },
      fullBio: "康定出身，早年与姐姐苏酥被拐至成都得苗婆婆收留；姐姐送她入广汉三星派赤炉窟跟着樊枯看火铸铜，练成一手菱纹青铜双剑，自己则拉起珠达马队坐镇锦官城天下商行。出墟后她回到鱼定村，一个人把村口豆花摊支了起来，醪糟红糖羹的香气勾得浣衣婶子们天天来坐。那对青铜剑她挂在灶边不轻易拔，心里一直念着要把川菜正正经经做出来。",
    },
    {
      name: "周铭章", id: "resident_zhoumingzhang", levelCap: 2,
      brief: "鱼定商号大掌柜，圆滑精明，暗有茶马分利",
      personality: "圆滑世故、利己怯乱、重商轻义；见人先拱手带三分温和笑意，眼底算盘打得比霜还冷，既帮陆管家游说村民换签新契，又忌惮锦官城设卡抢生意。口吻：「咱们做买卖的，和气才生财嘛。」",
      carry: [
        { name: "铁骨湘妃折扇", category: "weapon", quality: "绿" },
        { name: "蜀锦暗纹夹袍", category: "armor", quality: "蓝" },
        { name: "冰种翡翠扳指", category: "accessory", quality: "蓝" },
        { name: "雅江细盐包", category: "misc", quality: "绿" },
        { name: "三曲炒面干粮袋", category: "misc", quality: "绿" },
        { name: "酥油炒面", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "茶马掌柜",
      archetype: "opportunist",
      archetypeLabel: "精明",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "早年随马帮在茶马古道上跑腿记账，攒下第一笔本钱后盘下鱼定商号。这些年明里收山货换茶盐，暗里在土司与锦官城两边押注分利，商号柜底的暗账比明账厚出三倍。",
      likes: "滚烫的酥油茶与成都来的细点，最烦别人动他柜上的算盘",
      hobby: "夜深人静时独自对账，把碎银按成色分成小堆",
      tradeStyle: "笑脸迎人，价钱咬死不含糊，熟客才肯赊账",
      kungfu: {
        school: "鱼定商号",
        moves: [
          {
            name: "算珠点穴",
            slot: "攻击",
                        desc: "甩出算珠击打敌手腕穴位，干扰其出招节奏"
          },
          {
            name: "柜台身法",
            slot: "防御",
                        desc: "侧身如绕柜滑步，借势卸开来袭劲力"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "铁骨湘妃折扇",
            quality: "绿",
            desc: "扇骨精铁打造，开合间可点穴格挡",
            slot: "equipment"
          },
          {
            name: "冰种翡翠扳指",
            quality: "蓝",
            desc: "水头十足的老坑翡翠，商帮身份的象征",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "三曲炒面干粮袋",
            desc: "跑茶马道的老伴侣，炒面里掺了酥油和碎肉干",
            slot: "bag"
          }
        ]
      },
      fullBio: "早年随马帮在茶马古道上跑腿记账，攒下第一笔本钱后盘下鱼定商号。这些年明里收山货换茶盐，暗里在土司与锦官城两边押注分利，商号柜底的暗账比明账厚出三倍。",
    },
    {
      name: "泽仁", id: "resident_zeren", levelCap: 3,
      brief: "鱼定村老村长，才旦之父，握黑檀烟杆",
      personality: "外懦内韧：在土司差役面前赔笑弯腰比谁都快，背地里却把老土司留下的真账册捂了整整三十年；怕流血、怕连累乡邻，真被逼到绝境时骨头比青石还硬。口吻：「年轻人，刀出鞘只需一眨眼，可收进鞘里要拿一村人的命去填……」",
      carry: [
        { name: "黑檀铜嘴旱烟杆", category: "weapon", quality: "绿" },
        { name: "旧羊皮毡袍", category: "armor", quality: "绿" },
        { name: "老土司赐村正铜印", category: "accessory", quality: "紫" },
        { name: "旧界石泥拓", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "老村长",
      archetype: "gentle",
      archetypeLabel: "隐忍",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "自父辈手里接下乡约铜印，带着村民在土司与商帮的夹缝里讨生活。当年老土司倒下那一夜他在场，真账册至今缝在他炕头的羊皮褥子里，连女儿才旦也只知一半。",
      likes: "旱烟锅里烧得透亮的烟叶，开春头一场化雪水",
      hobby: "蹲在村口磨那杆黑檀烟杆，看牦牛群过河",
      tradeStyle: "不大会讲价，拿村产换东西只求公道的本分老人",
      kungfu: {
        school: "鱼定村",
        moves: [
          {
            name: "烟杆点穴",
            slot: "攻击",
                        desc: "黑檀烟杆戳点敌手臂麻筋，令其劲道一滞"
          },
          {
            name: "青石蹲守",
            slot: "防御",
                        desc: "沉腰坐胯如村口青石，稳稳架开来势"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "黑檀铜嘴旱烟杆",
            quality: "绿",
            desc: "老土司赏下的烟杆，铜嘴包浆乌亮",
            slot: "equipment"
          },
          {
            name: "旧羊皮毡袍",
            quality: "绿",
            desc: "穿了半辈子的毡袍，肘部补过三回，下乡看青稞就穿它",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "桃木平安牌",
            desc: "老伴当年求来的平安牌，桃木被拇指磨得发亮",
            slot: "bag"
          }
        ]
      },
      fullBio: "自父辈手里接下乡约铜印，带着村民在土司与商帮的夹缝里讨生活。当年老土司倒下那一夜他在场，真账册至今缝在他炕头的羊皮褥子里，连女儿才旦也只知一半。",
    },
    {
      name: "才旦", innerRoom: "才旦家", id: "resident_caidan", levelCap: 1, archetype: "gentle",
      brief: "村长之女，鱼定村算账最精明的年轻账房",
      personality: "工于心计说话不留破绽，卸下防备才露出年纪相符的脆弱",
      carry: [
        { name: "鱼定猎刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "才旦的薄荷脑", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "止血散", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "小账房",
      archetypeLabel: "灵慧",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 55
      },
      lifeHistory: "自小跟着父亲泽仁认字算账，村里各家各户的粮账、商号的流水都在她肚子里。土司差役来催捐时她出面应对，账目做得滴水不漏，暗地里替父亲抄过几页真账册的副本。",
      likes: "薄荷脑清凉气，细算之后一笔轧平的痛快",
      hobby: "把收支誊成小册，在页脚画谁也看不懂的小记号",
      tradeStyle: "讨价还价寸厘必争，却从不占糊涂人的便宜",
      kungfu: {
        school: "鱼定村",
        moves: [
          {
            name: "笔走龙蛇",
            slot: "攻击",
                        desc: "竹笔疾点敌虎口，逼得对方兵刃脱手一颤"
          },
          {
            name: "账台侧闪",
            slot: "防御",
                        desc: "像让开翻倒的账台一般侧身卸力"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "鱼定猎刀",
            quality: "白",
            desc: "村里猎人常用的剥皮短刀",
            slot: "equipment"
          },
          {
            name: "村社护佑结",
            quality: "白",
            desc: "村人编结的护身绳结，针脚细密",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "才旦的薄荷脑",
            desc: "她常备提神的薄荷脑，气凉沁鼻",
            slot: "bag"
          }
        ]
      },
      fullBio: "自小跟着父亲泽仁认字算账，村里各家各户的粮账、商号的流水都在她肚子里。土司差役来催捐时她出面应对，账目做得滴水不漏，暗地里替父亲抄过几页真账册的副本。",
    },
    {
      name: "老孙", innerRoom: "老孙饭馆", id: "resident_laosun", levelCap: 1,
      brief: "老孙饭馆掌柜，颠勺走镖出身的汉人汉子",
      personality: "实在憨厚，藏着当年被岳父嫌弃的心结，嘴上不饶人心里认账",
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "熊皮坎肩", category: "armor", quality: "绿" },
        { name: "脚夫铜牌", category: "accessory", quality: "白" },
        { name: "老孙饭馆的糌粑", category: "misc", quality: "白" },
        { name: "熊曲鱼汤面", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "牦牛粪饼", category: "misc", quality: "白" },
      ],
      gender: "男",
      title: "饭馆掌柜",
      archetype: "gentle",
      archetypeLabel: "憨厚",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "早年随镖队走南闯北押镖跑腿，入赘鱼定村后被岳父嫌弃拿不出手，一咬牙盘下这间小饭馆，一口大锅颠了十几年，硬生生把生意外乡人做成了村里离不开的老孙。",
      likes: "滚锅里翻腾的鱼汤面，客人抹嘴喊添汤的动静",
      hobby: "打烊后拿剩菜炒一盘下酒，自斟自饮哼川北小调",
      tradeStyle: "老实买卖不还价，多给一文都要追出去退还",
      kungfu: {
        school: "鱼定村",
        moves: [
          {
            name: "颠勺连云",
            slot: "攻击",
                        desc: "勺影翻飞泼出热油星子，烫得敌人睁不开眼"
          },
          {
            name: "灶台稳架",
            slot: "防御",
                        desc: "双脚钉地如老灶台，硬架正面来招"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "市集杀猪刀",
            quality: "白",
            desc: "厚重趁手的屠刀，切骨如切菜",
            slot: "equipment"
          },
          {
            name: "熊皮坎肩",
            quality: "绿",
            desc: "猎户换给他的老熊皮坎肩，挡风御寒",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "熊曲鱼汤面",
            desc: "老孙招牌，奶白汤头一碗下肚寒气尽消",
            slot: "bag"
          }
        ]
      },
      fullBio: "早年随镖队走南闯北押镖跑腿，入赘鱼定村后被岳父嫌弃拿不出手，一咬牙盘下这间小饭馆，一口大锅颠了十几年，硬生生把生意外乡人做成了村里离不开的老孙。",
    },
    {
      name: "鱼定大娘", id: "resident_yudingdaniang", levelCap: 1,
      brief: "村里厨娘兼媒婆，热心肠，曲措乡活地图",
      personality: "爽利豪快爱张罗，主张藏汉不分家（「水都不分家，人分什么家」），儿子小孙与张商人之女私定终身，正为两家老人不点头发愁",
      carry: [
        { name: "熊山柴斧", category: "weapon", quality: "白" },
        { name: "乡勇布甲", category: "armor", quality: "白" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "艾草止血贴", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
        { name: "甜奶茶", category: "misc", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
      ],
      gender: "女",
      title: "活地图",
      archetype: "gentle",
      archetypeLabel: "热肠",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "娘家在藏地、婆家在汉村，一辈子在曲措乡两头跑，谁家红白喜事都少不得她张罗。如今腿脚不如从前，转行做媒说合，儿子小孙的婚事成了她最大的心病。",
      likes: "甜奶茶与娃娃们的笑声，最恨人分藏汉彼此",
      hobby: "纳鞋底时打听各家消息，心里记着一本人情账",
      tradeStyle: "以物易物讲个人情，算不清账也不恼",
      kungfu: {
        school: "鱼定村",
        moves: [
          {
            name: "柴斧劈风",
            slot: "攻击",
                        desc: "常年劈柴练出的大力劈砍，势沉力猛"
          },
          {
            name: "灶间闪避",
            slot: "防御",
                        desc: "在窄灶间转身的灵活步子，侧身让过来锋"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "熊山柴斧",
            quality: "白",
            desc: "劈了十几年柴的老斧子，斧刃磨得雪亮",
            slot: "equipment"
          },
          {
            name: "乡勇布甲",
            quality: "白",
            desc: "村里乡勇的粗布甲，浆洗得发硬",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "艾草止血贴",
            desc: "她自制的艾草贴，村里人磕磕碰碰都来找她讨",
            slot: "bag"
          }
        ]
      },
      fullBio: "娘家在藏地、婆家在汉村，一辈子在曲措乡两头跑，谁家红白喜事都少不得她张罗。如今腿脚不如从前，转行做媒说合，儿子小孙的婚事成了她最大的心病。",
    },
    {
      name: "大公鸡", innerRoom: "村口", id: "resident_dagongji", levelCap: 1,
      beast: true, respawn: true, cannotSpeak: true,
      brief: "村口一只油亮好斗的大公鸡",
      personality: "扑棱着翅膀满地乱窜，见人就啄，偏偏又打不过就跑、跑两步又回头挑衅",
      carry: [
        { name: "乡勇木棓", category: "weapon", quality: "白" },
        { name: "乡勇布甲", category: "armor", quality: "白" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "金蛋", category: "misc", quality: "绿" },
        { name: "牦牛粪饼", category: "misc", quality: "白" },
        { name: "熊山松茸", category: "misc", quality: "白" },
        { name: "狼曲冷水鱼", category: "misc", quality: "白" },
      ],
      gender: "雄",
      title: "村口霸王",
      archetype: "eccentric",
      archetypeLabel: "好斗",
      faction: "散人",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "孵自村口老槐下一窝野蛋，打小在村里横着走，啄退过偷鸡的黄鼠狼，也被看门狗追得满村飞。如今盘踞村口，自认是这方地界的话事人。",
      likes: "谷粒与清晨头一缕日头，最恨有人抢它的食盆",
      hobby: "站在柴垛顶上伸长脖子打鸣，巡视地盘",
      tradeStyle: "不换东西，撒把谷子它才许你进村",
      kungfu: {
        school: "散人",
        moves: [
          {
            name: "连珠疾啄",
            desc: "鸡喙如雨点般连啄，专往人眼喉手指上招呼，又快又碎，啄得人手忙脚乱。"
          },
          {
            name: "炸毛横翅",
            desc: "颈羽猛地倒竖、双翅一张扑棱挡住来势，顺势歪头便是一喙反啄。"
          },
          {
            name: "破晓啼鸣",
            desc: "梗起脖子一声高啼，震得人耳膜一嗡、愣神半拍。"
          },
          {
            name: "抖羽啄米",
            desc: "抖两下羽毛、低头啄两口地上碎米，喘匀了气。"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "乡勇木棓",
            quality: "白",
            desc: "不知谁家丢的木棓，被它占作领地界桩",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "金蛋",
            desc: "一枚沉甸甸的金蛋，不知它从哪儿刨出来的",
            slot: "bag"
          }
        ]
      },
      fullBio: "孵自村口老槐下一窝野蛋，打小在村里横着走，啄退过偷鸡的黄鼠狼，也被看门狗追得满村飞。如今盘踞村口，自认是这方地界的话事人。",
    },
    {
      name: "雪豹", innerRoom: "村口", id: "resident_snow_leopard", levelCap: 2,
      beast: true, cannotSpeak: true, companionCandidate: true, affectionable: true,
      brief: "长卧村口青石的雪白灵兽，前爪有旧伤",
      personality: "不惧生人也不主动亲近，只是静静看着，仿佛在等一个自己认准的人",
      fullBio: `归属与命定（重要·纠正旧误传）：这头通体雪白的雪豹，并非嘎则或任何人的
兽——嘎则养的是白虎雪团，与它无关。它无主，自雪线之上而来，长长久久卧在村口
那块青石上，不亲近谁，也不归谁所有，只静静等着一个它自己认准的人。那个人是
玩家，且只能是玩家。它与玩家之间是命定的羁绊，前世便结下的缘分，一旦认主便
忠贞无二，此生只随玩家一人，旁人再不能使它低头。它不通人言，喜怒哀乐全凭动作、
眼神、姿态传达——以额抵掌、绕身而行、伏低臣服，都是它不必开口的情意。

兽形之貌：通体雪白不带一丝杂色，唯耳尖尾梢缀着几枚墨斑，金瞳沉静如琥珀，
粗长的尾巴随呼吸轻轻起伏。卧时像一尊雪塑的兽像，动时却快得只剩一道白影。

化形：乡间有极老的传闻，说雪线之上的灵兽一旦认主，便能褪去兽身、化为人形相伴。
它随玩家入队那一刻便化为人形女子「白栖雪」——年满二十二岁的成年女子，相貌、身段、
言谈口吻都是成年人；化形后能开口说话，兽形与人形随心意切换。（化形后的全档案、武功与
私密性情见随行伙伴设定，此处不表。）`,
      gender: "雌",
      title: "雪线灵兽",
      archetype: "proud",
      archetypeLabel: "孤高",
      faction: "散人",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "自雪线之上独行下山，前爪的旧伤是冰川裂隙里留下的。它不走商道不入深山，偏在村口青石长卧，像是在等一个注定要来的人。",
      likes: "雪水浸过的生肉与冬日正午的暖阳",
      hobby: "卧在青石上眯眼晒太阳，尾巴尖轻轻拍石面",
      tradeStyle: "不食嗟来之食，只接受亲手递上的敬重",
      kungfu: {
        school: "散人",
        moves: [
          {
            name: "碎岩击",
            desc: "白栖雪借俯冲之势，全身力道灌入五指，一掌拍下。雪山裸岩经年风化，看似坚固，实则裂隙丛生——她自幼随雪豹之身猎岩羊，不追不缠，只一掌，正中脊骨裂点。出招无预备动作，伏低、蓄力、腾身、落掌，四个动作一气呵成，斑尾在身后划出一道白影。被击中者往往只觉肩头一沉，下一瞬剧痛才从骨缝里炸开。"
          },
          {
            name: "融雪",
            desc: "白栖雪伏低身形，呼吸放得极浅极慢，雪纹薄纱与雪地浑然一体，体温与地表同频。此招不是格挡，是消失——入定后心跳减缓，外息几近于无，敌方的锁定与气机追踪会在极近处失效。缺陷：移动即破，且不能长时间维持，否则四肢冻僵。"
          },
          {
            name: "冰川步",
            desc: "白栖雪赤足踏冰不滑、踩雪无声，是雪豹肉垫留在人形里的本事。此招将步法融入呼吸节奏，每一步落地前足尖先探、脚掌后落，力道分散如踩新雪。闪避时不躲不跳，只侧移半步，刚刚好让攻击擦着衣角滑过。连续闪避后身后会留下半圈足印，如冰川裂隙扩散。"
          },
          {
            name: "伏雪憩息",
            desc: "白栖雪寻一处背风雪坳坐下，运起玄冰吐纳诀，斑尾轻搭膝头，豹耳半垂，气息渐匀。"
          }
        ]
      },
      stealables: {
        equipment: [],
        sundries: []
      },
    },
    {
      name: "珍珠", innerRoom: "村口", id: "resident_pearl", levelCap: 2,
      beast: true, cannotSpeak: true, companionCandidate: true, affectionable: true,
      brief: "村口通体雪白的小白马，爱低头啃草",
      personality: "志不在驰骋，平生最爱干饭与躺平，看着惫懒，认主后却忠心无二、脚力惊人",
      carry: [
        { name: "珍珠的缰绳", category: "accessory", quality: "蓝" },
        { name: "藏纹小马鞍", category: "armor", quality: "绿" },
        { name: "一袋青稞精料", category: "misc", quality: "绿" },
        { name: "晒干的苜蓿草", category: "misc", quality: "白" },
      ],
      fullBio: `长相与名字：珍珠是一匹通体雪白的小白马，名字正来源于这一身珍珠似的白毛。
它长得颇为俊美，睫毛长长的，丰神俊朗，是那种一眼就让人想多看两眼的马。可它
原本有个浪漫的藏语名字，叫"哈瓦夏日"，译过来是"灰色的梅花鹿"——跟它这身白
完全不搭，像是谁随口起的，又像是它骨子里那点不肯随俗的劲儿。

反差萌的性子：与旁人"赛马王子"的想象相反，珍珠对比赛毫无兴趣。它平生两大爱好——
专心干饭，就地躺平。你骑它，它走两步就要低头啃草；你催它，它甩甩尾巴当没听见。
村里人都说它志不在夺冠，更适合当个无忧无虑的宠物。可真正认了主、真要护主的时候，
这匹马撒开四蹄快得像一道白影，脚力强健得吓人——那份惫懒底下，藏着的是不肯轻易
示人的真本事。

认主同行：它此刻温顺地立在村口，眼神里总带着一点"快点结束我好去吃饭"的淡定。
它认主，且只认一个——一旦认准了，便化形同行、寸步不离，再远的路也陪着走
（顶多路上多啃两口草）。真到护主的关头，这匹马撒开四蹄快得像一道白影，
脚力强健得吓人。它不会说话，喜怒哀乐全凭嘶鸣、甩尾、低头蹭人传达，
是一匹把情意都放在四蹄上的马。

化形：它随玩家入队那一刻便化为人形女子「夏明珠」——年满二十岁的成年女子，相貌、
身段、言谈口吻都是成年人；化形后能开口说话，性子依旧惫懒贪吃，马形与人形随心意切换。
（化形后的全档案、武功与私密性情见随行伙伴设定，此处不表。）`,
      gender: "雌",
      title: "白马懒仙",
      archetype: "gentle",
      archetypeLabel: "惫懒",
      faction: "散人",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: {
        threshold: 60
      },
      lifeHistory: "生在村外草坡的马群里，因一身白毛被相中留下，却对奔驰毫无兴致，只愿低头啃草。村里人都说它是白瞎了一身好脚力，它也不恼，照旧卧倒晒太阳。",
      likes: "头茬苜蓿与加了盐的青稞精料",
      hobby: "找片向阳草坡就地躺平，四蹄朝天晒太阳",
      tradeStyle: "一把精料就能换来它一天好脸色",
      kungfu: {
        school: "散人",
        moves: [
          {
            name: "飞蹄踏阵",
                        desc: "夏明珠长腿翻飞骤然冲起，靴底叩地如急鼓，一头撞进敌阵。平日她懒得多走一步，真到了护主的时候，这一身马儿的脚力才显出来——又快又沉，被踢中者只觉胸口像被石磨碾过。"
          },
          {
            name: "后蹄蹬山",
                        desc: "夏明珠背转身子，后腿一记结实的后蹬，长马尾甩得呼呼作响。她护主时不爱正面硬拼，只把后背留给来犯之敌，腿却蹬得又准又狠——敢从背后近身的，没有不吃亏的。"
          },
          {
            name: "踏雪疾驰",
                        desc: "夏明珠撒开长腿绕场疾驰，白影一闪已在数丈之外，马尾在身后拖成一线。她本志不在赶路，可这一身脚力是天生的——疾驰一圈回来气势正盛，下一击借着冲劲，威力陡增。"
          },
          {
            name: "低头干饭",
                        desc: "夏明珠蹲下来专心致志啃起干粮和青草，长睫毛一眨不眨，马耳朵惬意地抖着，运起暖阳青草功顺气，天大的事也得等她吃完这口。"
          }
        ]
      },
      stealables: {
        equipment: [
          {
            name: "藏纹小马鞍",
            quality: "绿",
            desc: "编着藏纹的小马鞍，大小正合她的背",
            slot: "equipment"
          }
        ],
        sundries: [
          {
            name: "一袋青稞精料",
            desc: "拌了盐的精料，马儿闻到就走不动道",
            slot: "bag"
          }
        ]
      },
    },
{
      name: "崔大葱", id: "resident_rv_lu1", innerRoom: "歇马居", levelCap: 1,
      brief: "葱烧崔——鲁菜游方学徒，济南府乡厨，大葱烧海参的学徒功底",
      personality: "灶上人的脾气各不相同，崔大葱最容不得别人说他手艺平庸",
      gender: "男",
      title: "鲁菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳葱",
      faction: "齐鲁厨行（游方）",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "济南府乡厨，大葱烧海参的学徒功底。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      fullBio: "济南府乡厨，大葱烧海参的学徒功底。他自齐鲁一路游方至此，火候为骨、汤菜为魂是他灶上的根。外人只当他是过客，行里人知道：能在鲁菜一路排上号的，没有一个省油的灯。",
      likes: "高汤吊到第三遍的醇鲜；济南府乡厨，大葱这一路的讲究",
      hobby: "向店中老师傅偷师；济南府乡厨，大葱这一路的讲究",
      tradeStyle: "崔大葱的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "葱烧崔鲁菜锅铲功",
        moves: [
          { name: "葱烧崔翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "葱烧崔灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——葱烧崔贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——葱烧崔贴身的杂项" },
        ],
      },
    },
    {
      name: "钱小菱", id: "resident_rv_su1", innerRoom: "老孙饭馆", levelCap: 1,
      brief: "小菱钱——苏菜游方学徒，苏州水巷出来的小姑娘，糖粥藕粉一手甜活",
      personality: "灶上人的脾气各不相同，钱小菱最容不得别人说他手艺平庸",
      gender: "女",
      title: "苏菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳小",
      faction: "江南厨行（游方）",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "苏州水巷出来的小姑娘，糖粥藕粉一手甜活。她自江南一路游方至此，刀工精细、浓而不腻是她灶上的根。外人只当她是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      fullBio: "苏州水巷出来的小姑娘，糖粥藕粉一手甜活。她自江南一路游方至此，刀工精细、浓而不腻是她灶上的根。外人只当她是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      likes: "糖醋收汁时的琥珀色；苏州水巷出来的小这一路的讲究",
      hobby: "向店中老师傅偷师；苏州水巷出来的小这一路的讲究",
      tradeStyle: "钱小菱的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "小菱钱苏菜锅铲功",
        moves: [
          { name: "小菱钱翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "小菱钱灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——小菱钱贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——小菱钱贴身的杂项" },
        ],
      },
    },
    // 老猎户桑登的老伴（路见不平：进门撞见她守在榻边照料带伤的桑登）
    {
      name: "拉宗", id: "resident_lazong", innerRoom: "猎户小屋", levelCap: 1,
      brief: "老猎户桑登的老伴，熊山脚下长大的牧家女，替丈夫缝皮补网、熬药看家",
      personality: "话不多，手脚麻利，心疼丈夫却从不当着外人掉泪；认准的事一口应下，外人欺负到家门口也敢抄起剁骨刀顶上去",
      gender: "女",
      title: "猎户家的",
      archetype: "gentle",
      archetypeLabel: "沉静持家",
      faction: "鱼定村",
      homeDistrict: "鱼定村",
      homeResident: true,
      intimacy: { forbidden: true },
      lifeHistory: "熊山脚下牧家的女儿，嫁给进山打猎的桑登，从此跟他守着村东头那间木屋。桑登进山，她守屋；桑登带伤回来，她熬药。山里的草药认得比村里郎中还全。",
      fullBio: "熊山脚下牧家的女儿，嫁给进山打猎的桑登，从此跟他守着村东头那间木屋。桑登进山，她守屋；桑登带伤回来，她熬药。山里的草药认得比村里郎中还全，熬药时爱哼牧区的老调子。",
      likes: "晴天晒兽皮、熊山上采的柴胡和黄芪、丈夫平安下山",
      hobby: "火塘边捻毛线、哼牧区老调",
      tradeStyle: "自家熬的伤药只给乡亲，外人要买得先说清拿去救谁",
      kungfu: {
        school: "火塘家常手",
        moves: [
          { name: "剁骨横拨", slot: "攻击", effect: "抄起剁骨刀往来人手腕上横拨", desc: "抄起剁骨刀往来人手腕上横拨" },
          { name: "门板一挡", slot: "防御", effect: "侧身拿门板挡在身前", desc: "侧身拿门板挡在身前" },
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "金疮药", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      stealables: {
        sundries: [
          { name: "金疮药", slot: "bag", desc: "拉宗给桑登敷伤用的药" },
        ],
      },
    },
    // SMITHY-2 十八名匠：村东新炉铁铺
    {
      "name": "赵青禾",
      "id": "resident_zhaoqinghe",
      "levelCap": 3,
      "gender": "女",
      "title": "村东新炉铁匠",
      "archetype": "devoted",
      "archetypeLabel": "秀手重锤",
      "faction": "村东新炉铁铺",
      "homeDistrict": "鱼定村",
      "homeResident": true,
      "innerRoom": "铁匠铺",
      "lifeHistory": "在鱼定村东头起了新炉，农具改刀、柴刀、粗铁护腕、铁锅补丁都出自她手，村里谁家刀钝了都往她这送。",
      "fullBio": "在鱼定村东头起了新炉，农具改刀、柴刀、粗铁护腕、铁锅补丁都出自她手，村里谁家刀钝了都往她这送。铺里的独门手艺是修补厨刀、平价改短兵器。",
      "likes": "苏唐的米酒、青禾纹绣样、好用的老铁",
      "hobby": "给村里娃子削木刀",
      "tradeStyle": "乡亲修补不收钱，外人按件算",
      "kungfu": {
        "school": "赵家柴刀",
        "moves": [
          {
            "name": "劈柴开路",
            "slot": "攻击",
            "effect": "赵家柴刀一路的劈柴开路",
            "desc": "赵家柴刀一路的劈柴开路"
          },
          {
            "name": "铁锤砸腕",
            "slot": "状态",
            "effect": "赵家柴刀一路的铁锤砸腕",
            "desc": "赵家柴刀一路的铁锤砸腕"
          },
          {
            "name": "围裙挡尘",
            "slot": "防御",
            "effect": "赵家柴刀一路的围裙挡尘",
            "desc": "赵家柴刀一路的围裙挡尘"
          },
          {
            "name": "米酒回气",
            "slot": "回气",
            "effect": "赵家柴刀一路的米酒回气",
            "desc": "赵家柴刀一路的米酒回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "粗铁护腕",
            "quality": "绿",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "鱼定黑砂磨粉",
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
      "brief": "村东新炉铁铺的铁匠，修补厨刀、平价改短兵器",
      "personality": "眉目清秀却拎得动八斤铁锤，爱在袖口绣青禾纹，偏爱苏唐酿的米酒，护着村里人",
      "carry": [
        {
          "name": "鱼定改制柴刀",
          "category": "weapon",
          "quality": "白"
        },
        {
          "name": "粗铁护腕",
          "category": "armor",
          "quality": "绿"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "鱼定黑砂磨粉",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "回炉熟铁片",
          "category": "misc",
          "quality": "绿"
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
