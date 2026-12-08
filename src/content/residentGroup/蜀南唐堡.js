export default { residentGroup: {
蜀南唐堡: [
    {
      name: "唐老太", id: "resident_tanglaotai", levelCap: 5,
      brief: "唐门家主，七十岁，绣花针当暗器使",
      personality: "笑眯眯说话带笑，笑完人就倒了；对晚辈极和气，对规矩极狠",
      gender: "女", title: "笑面针婆", archetype: "eccentric", archetypeLabel: "笑里藏针",
      faction: "唐门", homeDistrict: "蜀南唐堡", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "唐门家主，常年笑眯眯的，说话带笑，笑完人就倒了。当年一根绣花针名动蜀南，如今对晚辈极和气，对规矩极狠。唐堡上下都知道，老太太笑得越慈和，越要小心。", fullBio: "唐门家主，常年笑眯眯的，说话带笑，笑完人就倒了。当年一根绣花针名动蜀南，如今对晚辈极和气，对规矩极狠。唐堡上下都知道，老太太笑得越慈和，越要小心。",
      likes: "规矩、蜀绣、有出息的晚辈", hobby: "绣花、喂鸟、考校晚辈的暗器手法", tradeStyle: "堡中事务她说了算，从不还价",
      kungfu: { school: "唐门", moves: [ { "name": "绣花针·七十二路", "effect": "她抬手像绣花。针从指缝里出去，你看见的时候已经扎在三处穴道上了。" }, { "name": "毒雾散", "effect": "袖一抖，一团无色雾气散开。你吸了一口，手脚开始麻。她还在笑。" }, { "name": "定身香", "effect": "一炷香插在地上，烟丝飘过来。你的腿不动了。她蹲下来看你，像看一只被粘住的蝶。" }, { "name": "品茶", "effect": "她从袖中摸出一只小瓷杯，抿了一口。杯子收回去的时候，气就匀了。" } ] },
      stealables: { equipment: [{ "name": "三棱透骨钉", "quality": "紫", "desc": "唐老太随身的家当", "slot": "equipment" },{ "name": "唐门乌木匣", "quality": "蓝", "desc": "唐老太随身的家当", "slot": "equipment" }], sundries: [{ "name": "孔雀胆酒", "desc": "唐老太随身带着的", "slot": "bag" }] },

      carry: [
        { name: "三棱透骨钉", category: "weapon", quality: "紫" },
        { name: "唐门乌木匣", category: "accessory", quality: "蓝" },
        { name: "百香纱衣", category: "armor", quality: "蓝" },
        { name: "苗银暗器囊", category: "accessory", quality: "蓝" },
        { name: "孔雀胆酒", category: "misc", quality: "紫" },
        { name: "百花净毒露", category: "misc", quality: "紫" },
        { name: "参须茶包", category: "misc", quality: "白" },
      ],
    },
    {
      name: "唐伯渊", innerRoom: "吊桥暗渠口", id: "resident_tangboyuan", levelCap: 4,
      goneFlags: ["quest_tang5_a", "quest_tang5_b"],
      brief: "唐门二房掌事，四十五岁，掌唐堡对外暗器出货",
      personality: "笑脸迎人、圆滑周到，背地里精于算计；看不起外姓工匠，一心想撇开唐老太另立门户",
      gender: "男", title: "二房掌事", archetype: "opportunist", archetypeLabel: "圆滑",
      faction: "唐门二房", homeDistrict: "蜀南唐堡", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "唐门二房掌事，掌唐堡对外暗器出货。笑脸迎人、圆滑周到，背地里精于算计。看不起外姓工匠，一心想撇开唐老太另立门户，私账做了一本又一本。", fullBio: "唐门二房掌事，掌唐堡对外暗器出货。笑脸迎人、圆滑周到，背地里精于算计。看不起外姓工匠，一心想撇开唐老太另立门户，私账做了一本又一本。",
      likes: "厚利、门路、会说话的人", hobby: "盘账、结交客商、暗中拉拢堡内人手", tradeStyle: "面上大方，底下算盘极精",
      kungfu: { school: "唐门", moves: [{ "name": "袖箭三叠", "effect": "袖中三连箭，防不胜防" }, { "name": "笑脸诱敌", "effect": "笑着拱手，暗器已从袖底飞出" }] },
      stealables: { equipment: [{ "name": "翡翠毒液扳指", "quality": "紫", "desc": "唐伯渊随身的家当", "slot": "equipment" },{ "name": "杭绸软银护心袍", "quality": "紫", "desc": "唐伯渊随身的家当", "slot": "equipment" }], sundries: [{ "name": "假死药", "desc": "唐伯渊随身带着的", "slot": "bag" }] },

      carry: [
        { name: "鎏金机关折扇", category: "weapon", quality: "紫" },
        { name: "杭绸软银护心袍", category: "armor", quality: "紫" },
        { name: "翡翠毒液扳指", category: "accessory", quality: "紫" },
        { name: "毒蝎粉", category: "misc", quality: "绿" },
        { name: "假死药", category: "misc", quality: "蓝" },
        { name: "百花净毒露", category: "misc", quality: "紫" },
        { name: "参须茶包", category: "misc", quality: "白" },
      ],
    },
    {
      name: "唐听竹", innerRoom: "千机演武坪", id: "resident_tangtingzhu", levelCap: 3,
      brief: "唐门机关师，当年试弩伤了右耳",
      personality: "寡言倔强，只认机括不认人情；对唐三少敬重，对二房的私账看不过眼",
      gender: "女", title: "独耳机关师", archetype: "proud", archetypeLabel: "倔直",
      faction: "唐门", homeDistrict: "蜀南唐堡", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "唐门机关师，当年试弩伤了右耳，从此只听一边。寡言倔强，只认机括不认人情。对唐三少敬重，对二房的私账看不过眼，堡里精巧的机关多半出自她的手。", fullBio: "唐门机关师，当年试弩伤了右耳，从此只听一边。寡言倔强，只认机括不认人情。对唐三少敬重，对二房的私账看不过眼，堡里精巧的机关多半出自她的手。",
      likes: "精巧的机簧、安静的工棚、懂行的知音", hobby: "拆解机括、画簧片图样、养一只信鸽", tradeStyle: "机关活按工论价，偷工减料的活不接",
      kungfu: { school: "唐门", moves: [{ "name": "机簧弩射", "effect": "袖珍机弩连发，箭箭精巧致命" }, { "name": "簧片封穴", "effect": "簧片弹出打穴，声微力透" }] },
      stealables: { equipment: [{ "name": "机括子母弩", "quality": "蓝", "desc": "唐听竹随身的家当", "slot": "equipment" },{ "name": "牛皮防溅工匠围裙", "quality": "蓝", "desc": "唐听竹随身的家当", "slot": "equipment" }], sundries: [{ "name": "蛇药", "desc": "唐听竹随身带着的", "slot": "bag" }] },

      carry: [
        { name: "机括子母弩", category: "weapon", quality: "蓝" },
        { name: "牛皮防溅工匠围裙", category: "armor", quality: "蓝" },
        { name: "黄铜游标尺佩", category: "accessory", quality: "绿" },
        { name: "铁莲子", category: "misc", quality: "绿" },
        { name: "毒蝎粉", category: "misc", quality: "绿" },
        { name: "蛇药", category: "misc", quality: "绿" },
        { name: "参须茶包", category: "misc", quality: "白" },
      ],
    },
    {
      name: "唐仲衡", innerRoom: "宗谱机密楼", id: "resident_tangzhongheng", levelCap: 4,
      brief: "唐门执法长老，掌宗谱机密楼钥匙",
      personality: "古板守规，一字一句按宗规办事；不偏本家也不偏外姓，只认账本",
      gender: "男", title: "执法长老", archetype: "devoted", archetypeLabel: "古板",
      faction: "唐门", homeDistrict: "蜀南唐堡", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "唐门执法长老，掌宗谱机密楼钥匙。古板守规，一字一句按宗规办事，不偏本家也不偏外姓，只认账本。堡里人背后叫他铁尺，他听了也不恼，说尺就该是铁的。", fullBio: "唐门执法长老，掌宗谱机密楼钥匙。古板守规，一字一句按宗规办事，不偏本家也不偏外姓，只认账本。堡里人背后叫他铁尺，他听了也不恼，说尺就该是铁的。",
      likes: "宗规、齐整的账目、认错的晚辈", hobby: "核对宗谱、擦拭量罚的铁尺、巡视机密楼", tradeStyle: "堡务开支按例核销，一分不差",
      kungfu: { school: "唐门", moves: [{ "name": "铁尺量罪", "effect": "铁尺打穴，分寸极准" }, { "name": "宗规镇场", "effect": "一声喝报宗规，气场上先压人三分" }] },
      stealables: { equipment: [{ "name": "乌铁毒药杖", "quality": "紫", "desc": "唐仲衡随身的家当", "slot": "equipment" },{ "name": "灰葛长老道袍", "quality": "蓝", "desc": "唐仲衡随身的家当", "slot": "equipment" }], sundries: [{ "name": "蛇药", "desc": "唐仲衡随身带着的", "slot": "bag" }] },

      carry: [
        { name: "乌铁毒药杖", category: "weapon", quality: "紫" },
        { name: "灰葛长老道袍", category: "armor", quality: "蓝" },
        { name: "青铜宗祠钥匙串", category: "accessory", quality: "蓝" },
        { name: "熊胆解毒丸", category: "misc", quality: "蓝" },
        { name: "蛇药", category: "misc", quality: "绿" },
        { name: "百花净毒露", category: "misc", quality: "紫" },
        { name: "参须茶包", category: "misc", quality: "白" },
      ],
    },
    {
      name: "陈默", innerRoom: "外姓竹坞", id: "resident_chenmo", levelCap: 2,
      brief: "外姓锻匠阿哑，口不能言，靠炭笔说话",
      personality: "沉默坚忍，手艺极精；吃过本家冒功的亏，信公道不信人情",
      gender: "男", title: "哑匠阿默", archetype: "gentle", archetypeLabel: "坚忍",
      faction: "唐堡外姓竹坞", homeDistrict: "蜀南唐堡", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "外姓锻匠阿哑，口不能言，靠炭笔说话。沉默坚忍，手艺极精，堡里好铁器多出自他的炉子。吃过本家冒功的亏，信公道不信人情，炭条写字比谁的嘴都硬气。", fullBio: "外姓锻匠阿哑，口不能言，靠炭笔说话。沉默坚忍，手艺极精，堡里好铁器多出自他的炉子。吃过本家冒功的亏，信公道不信人情，炭条写字比谁的嘴都硬气。",
      likes: "好铁、公道、懂他炭笔字的人", hobby: "锻打、磨刃、用炭笔在墙上记账", tradeStyle: "手艺钱明码标价，赖账的再不往来",
      kungfu: { school: "铁匠把式", moves: [{ "name": "锻锤重击", "effect": "锻锤抡圆，千锤百炼的臂力" }, { "name": "钳锁手腕", "effect": "火钳锁腕，精准如钳工件" }] },
      stealables: { equipment: [{ "name": "淬火锻铁锤", "quality": "蓝", "desc": "陈默随身的家当", "slot": "equipment" },{ "name": "厚麂皮护胸甲", "quality": "绿", "desc": "陈默随身的家当", "slot": "equipment" }], sundries: [{ "name": "蛇药", "desc": "陈默随身带着的", "slot": "bag" }] },

      carry: [
        { name: "淬火锻铁锤", category: "weapon", quality: "蓝" },
        { name: "厚麂皮护胸甲", category: "armor", quality: "绿" },
        { name: "缺角炭笔木牌", category: "accessory", quality: "白" },
        { name: "铁莲子", category: "misc", quality: "绿" },
        { name: "蛇药", category: "misc", quality: "绿" },
        { name: "毒蝎粉", category: "misc", quality: "绿" },
        { name: "参须茶包", category: "misc", quality: "白" },
      ],
    },
    {
      name: "唐无味", id: "resident_tang_wuwei", innerRoom: "试毒暗阁", levelCap: 4,
      brief: "唐门试毒执事，专爱黑暗料理，怪味一道的怪人知音",
      personality: "阴郁孤癖，对毒与味的痴迷近乎虔诚，常人看他古怪他看常人无趣",
      gender: "男",
      title: "试毒执事",
      archetype: "opportunist",
      archetypeLabel: "阴郁",
      faction: "唐门",
      homeDistrict: "蜀南唐堡",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他打小味觉异于常人，被唐门挑中做试毒执事，千般毒物过了他的舌头都能说出个门道来。久而久之口味也怪了——越邪门的菜他越爱，说寻常滋味是糊弄舌头的东西。他手里攥着不少秘密，包括一卷古书的下落。",
      fullBio: "他打小味觉异于常人，被唐门挑中做试毒执事，千般毒物过了他的舌头都能说出个门道来。久而久之口味也怪了——越邪门的菜他越爱，说寻常滋味是糊弄舌头的东西。他手里攥着不少秘密，包括一卷古书的下落。",
      likes: "五味冲撞的怪味，没人敢下筷的黑暗料理",
      culinary: { weirdoDarkLover: true },
      hobby: "调配秘料，试写毒谱",
      tradeStyle: "不做买卖，同道中人拿新奇毒理来换秘闻",
      kungfu: {
        school: "唐门暗器毒术",
        moves: [
          { name: "毒砂漫洒", slot: "攻击", effect: "一把毒砂扬出，腥风扑面", desc: "一把毒砂扬出，腥风扑面" },
          { name: "机关铁壁", slot: "防御", effect: "袖中铁蒺藜连环格挡", desc: "袖中铁蒺藜连环格挡" },
          { name: "竹影斜飞", slot: "回气", effect: "身法诡谲，斜里滑开", desc: "身法诡谲，斜里滑开" },
          { name: "试毒百脉", slot: "状态", effect: "毒入百脉反成助力，面色转厉", desc: "毒入百脉反成助力，面色转厉" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "见手青", category: "misc", quality: "绿" },
        { name: "汉源清溪花椒", category: "misc", quality: "绿" },
        { name: "黑风寨苞谷醋", category: "misc", quality: "白" },
        { name: "雪山野蜂蜜", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "试毒用的银箸，也是暗器", slot: "equipment" }
        ],
        sundries: [
          { name: "见手青", category: "misc", quality: "绿", slot: "bag", desc: "见手青——贴身收着的杂项" },
          { name: "汉源清溪花椒", category: "misc", quality: "白", slot: "bag", desc: "汉源清溪花椒——贴身收着的杂项" },
          { name: "黑风寨苞谷醋", category: "misc", quality: "白", slot: "bag", desc: "黑风寨苞谷醋——贴身收着的杂项" }
        ],
      },
    },
    // SMITHY-2 十八名匠：千机淬铁坊
    {
      "name": "唐九巧",
      "id": "resident_tangjiuqiao",
      "levelCap": 4,
      "gender": "女",
      "title": "千机淬铁坊机括匠",
      "archetype": "eccentric",
      "archetypeLabel": "机括巧手",
      "faction": "千机淬铁坊",
      "homeDistrict": "蜀南唐堡",
      "homeResident": true,
      "innerRoom": "千机淬铁坊",
      "lifeHistory": "唐堡外围的机括匠，暴雨袖箭胚、折叠弩、精钢飞镖都出自她手。",
      "fullBio": "唐堡外围的机括匠，暴雨袖箭胚、折叠弩、精钢飞镖都出自她手。铺里的独门手艺是暗器校准、铁伯紫檀机括改装。",
      "likes": "精巧的机括、紫檀木、懂行的人",
      "hobby": "拆装机括",
      "tradeStyle": "懂行的客人少收两成",
      "kungfu": {
        "school": "千机暗器",
        "moves": [
          {
            "name": "袖箭连发",
            "slot": "攻击",
            "effect": "千机暗器一路的袖箭连发",
            "desc": "千机暗器一路的袖箭连发"
          },
          {
            "name": "飞镖穿杨",
            "slot": "状态",
            "effect": "千机暗器一路的飞镖穿杨",
            "desc": "千机暗器一路的飞镖穿杨"
          },
          {
            "name": "机关手套格挡",
            "slot": "防御",
            "effect": "千机暗器一路的机关手套格挡",
            "desc": "千机暗器一路的机关手套格挡"
          },
          {
            "name": "药丸回气",
            "slot": "回气",
            "effect": "千机暗器一路的药丸回气",
            "desc": "千机暗器一路的药丸回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "机关手套",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "紫檀机括芯",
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
      "brief": "千机淬铁坊的铁匠，暗器校准、铁伯紫檀机括改装",
      "personality": "戴细丝铜框护目镜，指尖常绕着银丝，挑剔讲究，和元朵朵的铁伯一见如故",
      "carry": [
        {
          "name": "折叠机括弩",
          "category": "weapon",
          "quality": "紫"
        },
        {
          "name": "机关手套",
          "category": "armor",
          "quality": "紫"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "紫檀机括芯",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "精钢发条",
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
]
} };
