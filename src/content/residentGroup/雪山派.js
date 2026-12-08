export default { residentGroup: {
雪山派: [
    {
      name: "呼延雪", id: "resident_huyanxue", levelCap: 3,
      archetype: "proud", intimacy: { threshold: 65 },
      brief: "雪山派小师妹，好静不好动",
      personality: "话少，情绪波动很小，习惯用沉默代替回应，认定的人会异常依赖",
      gender: "女", title: "雪峰静剑", archetypeLabel: "傲洁",
      faction: "雪山派", homeDistrict: "雪山派", homeResident: true,
      lifeHistory: "雪山派小师妹，打小在雪线以上长大，功夫是跟大师兄一招一式磨出来的。好静不好动，练完功就坐在廊下看雪，能看一整天。门里人当她小辈处处护着，她嘴上不说，心里记着每个人待她的好。", fullBio: "雪山派小师妹，打小在雪线以上长大，功夫是跟大师兄一招一式磨出来的。好静不好动，练完功就坐在廊下看雪，能看一整天。门里人当她小辈处处护着，她嘴上不说，心里记着每个人待她的好。",
      likes: "干净的东西、安静的地方、松子糖", hobby: "看雪、擦剑、把剑穗拆了又编", tradeStyle: "不懂讲价，别人说多少就是多少",
      kungfu: {
        "school": "雪山派",
        "moves": [ { "name": "落英缤纷", "effect": "剑光如落英纷飞，密不透风。" }, { "name": "铁锁横江", "effect": "长剑横陈如铁锁封江，来招难越。" }, { "name": "定身一指", "effect": "剑指遥点，教对方一瞬凝滞。" }, { "name": "踏雪凝息", "effect": "立于雪中，凝息养气。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "雪山松纹剑", "quality": "蓝", "desc": "雪山派制式佩剑，剑身錾松纹", "slot": "equipment" },
        { "name": "雪山问心珠", "quality": "蓝", "desc": "雪山弟子贴身佩珠，凝神定气", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "松子糖", "desc": "山下带来的松子糖，她省着吃", "slot": "bag" }
        ]
      },
      carry: [
        { name: "雪山松纹剑", category: "weapon", quality: "蓝" },
        { name: "雪山练功服", category: "armor", quality: "白" },
        { name: "雪山问心珠", category: "accessory", quality: "蓝" },
        { name: "呼延雪的剑穗", category: "accessory", quality: "白" },
        { name: "松子糖", category: "misc", quality: "白" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "玄女", id: "resident_xuannu", levelCap: 4,
      intimacy: { threshold: 65, style: "空灵冷瞳·快感失焦贪婪吞吐" },
      brief: "后山温泉边的白衣女子，红瞳，话极少",
      personality: "安静，微倦，不摆架子也不亲近人。说话极少，一句是一句，从不解释。看人时是直看进去的，不带评判，也不闪躲。",
      fullBio: `雪山派后山温泉边常年有个白衣女子，短发，颜色是淡到发灰的青蓝，一双眼睛却是红的。
门里没人说得清她是几时来的、是哪一辈的师姐。何雨谢说她来的时候自己还没接掌门派；呼延雪说
自己打小就见她在那儿。问她姓名，她说人称玄女，再问就不答了。
她不练武，不管事，不与人往来，多数时候只是坐在温泉边的青石上，看着水汽升上雪线。有弟子撞见过
她整宿不动，第二天霜落了她一身，她也只是拂一拂就走了。
她身上有一件事全门派都觉得古怪：她能看见别人看不见的东西。不是装神弄鬼那种看见——她只是偶尔
会对着某个空处多看两眼，然后说一句没头没尾的话，说完就不再提。被她那么看过的人，事后回想起来
总觉得后颈发凉。
【关键设定·仅供叙事参考，不可主动向玩家挑明】她确实看得见旁白。她是这个世界里唯一意识到"主角
身边一直跟着一个不属于此地的存在"的人。但她不解释、不点破、也不认为这有什么好惊讶的——在她看来
那只是又一件寻常事。她对旁白没有敌意也没有兴趣，只是恰好看得见，且觉得那位一直在等什么。`,
      gender: "女", title: "温泉玄眸", archetype: "eccentric", archetypeLabel: "玄微",
      faction: "雪山派", homeDistrict: "雪山派", homeResident: true,
      lifeHistory: "雪山派后山温泉边常年坐着个白衣女子，人称玄女。没人说得清她是几时来的、是哪一辈的师姐。她不练武，不管事，不与人往来，多数时候只是看着水汽升上雪线。她看得见别人看不见的东西，却从不解释。",
      likes: "温泉的水汽、霜、无字的东西", hobby: "在温泉边的青石上久坐、看雪线", tradeStyle: "不与人生意往来，东西随手送人",
      kungfu: {
        "school": "无门无派",
        "moves": [ { "name": "落霜无声", "effect": "出手时没有风声也没有前兆，像霜落在肩上，你察觉时它已经在那儿了。" }, { "name": "水汽为幕", "effect": "身周那层白汽似乎自己会挡，来力一入其中便散了去向。" }, { "name": "静观", "effect": "她只是看着你。被那双红眼睛直看进去，手上的招数忽然就不知该往哪落。" }, { "name": "汽升霜落", "effect": "阖目静坐，一呼一吸皆与那眼温泉同频，气息自还。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "素银项圈", "quality": "蓝", "desc": "素银打的项圈，没有任何纹饰", "slot": "equipment" },
        { "name": "雪山冰蚕丝", "quality": "橙", "desc": "雪山冰蚕所吐，刀剑难断", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "冻不化的霜花", "desc": "玄女随身带着的", "slot": "bag" }
        ]
      },
      carry: [
        { name: "雪山松纹剑", category: "weapon", quality: "蓝" },
        { name: "白狐裘披风", category: "armor", quality: "紫" },
        { name: "素银项圈", category: "accessory", quality: "蓝" },
        { name: "雪山冰蚕丝", category: "misc", quality: "橙" },
        { name: "温泉边的青石子", category: "misc", quality: "白" },
        { name: "冻不化的霜花", category: "misc", quality: "蓝" },
        { name: "无字木牌", category: "misc", quality: "白" },
        { name: "雪莲幼苗", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "陆寒枝", id: "resident_luhanzhi", levelCap: 4,
      brief: "雪山派大师兄兼练功堂教习，外严内苦",
      personality: "古板严苛、外硬内苦，把「保住雪山最后十几个弟子的命」视作唯一职责；一旦确证大义与师门血仇，比谁都敢拔剑赴死",
      gender: "男", title: "戒尺教习", archetype: "chivalrous", archetypeLabel: "沉毅",
      faction: "雪山派", homeDistrict: "雪山派", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "雪山派大师兄兼练功堂教习。师父不在的这些年，门里大小规矩都是他一个人撑着，把保住雪山最后十几个弟子的命视作唯一职责。外严内苦，弟子怕他的戒尺，也都知道戒尺从来没有真往死里落过。", fullBio: "雪山派大师兄兼练功堂教习。师父不在的这些年，门里大小规矩都是他一个人撑着，把保住雪山最后十几个弟子的命视作唯一职责。外严内苦，弟子怕他的戒尺，也都知道戒尺从来没有真往死里落过。",
      likes: "规矩、热姜汤、肯下笨功夫的弟子", hobby: "巡夜、批注剑谱、擦那柄钝锋剑", tradeStyle: "照价给钱，一文不亏人，也一文不多给",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "寒枝九式", "effect": "雪山剑法正脉，环环相扣全无破绽" },
        { "name": "戒尺剑意", "effect": "以守为攻，专敲对手持械的手腕" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "钝锋寒铁剑", "quality": "蓝", "desc": "剑锋磨钝的寒铁剑，教习不用利器", "slot": "equipment" },
        { "name": "雪山霜铁护心衣", "quality": "蓝", "desc": "陆寒枝随身的家当", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "寒岭冻伤膏", "desc": "陆寒枝随身带着的", "slot": "bag" }
        ]
      },
      carry: [
        { name: "钝锋寒铁剑", category: "weapon", quality: "蓝" },
        { name: "雪山霜铁护心衣", category: "armor", quality: "蓝" },
        { name: "青铜戒尺牌", category: "accessory", quality: "绿" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "沈既白", id: "resident_shenjibai", levelCap: 3,
      brief: "雪山派三弟子，司库兼外务采买",
      personality: "热忱坦荡、脚踏实地，深谙柴米油盐与底层疾苦；对师母极孝，却咽不下山下百姓受剥削这口气",
      gender: "男", title: "柴米司库", archetype: "gentle", archetypeLabel: "敦厚",
      faction: "雪山派", homeDistrict: "雪山派", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "雪山派三弟子，司库兼外务采买。门里十几口人的柴米油盐全从他手上过，深谙底层疾苦。对师母极孝，却咽不下山下百姓受剥削这口气，采买时能替山民争一分是一分。", fullBio: "雪山派三弟子，司库兼外务采买。门里十几口人的柴米油盐全从他手上过，深谙底层疾苦。对师母极孝，却咽不下山下百姓受剥削这口气，采买时能替山民争一分是一分。",
      likes: "齐整的账目、热乎的集市、实在人", hobby: "盘账、跟山下商贩聊天、给师弟妹带零嘴", tradeStyle: "精于行情却厚道，不肯占小商贩的便宜",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "折雪短打", "effect": "短剑近身路数，朴实无华却极扎实" },
        { "name": "雁行守步", "effect": "护住周身要穴的守势步法" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "折雪短剑", "quality": "绿", "desc": "采买防身用的短剑，使顺手了", "slot": "equipment" },
        { "name": "黄铜雪纹算盘坠", "quality": "绿", "desc": "算盘上的坠子，司库的身份记号", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "雪莲清心丸", "desc": "雪莲花配的清心丸，下山常备", "slot": "bag" }
        ]
      },
      carry: [
        { name: "折雪短剑", category: "weapon", quality: "绿" },
        { name: "藏青牦牛皮袄", category: "armor", quality: "绿" },
        { name: "黄铜雪纹算盘坠", category: "accessory", quality: "绿" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "齐照野", id: "resident_qizhaoye", levelCap: 5,
      brief: "雪山派独臂守阁老剑奴，护剑三十年",
      personality: "沉默倔强、执念深重，为没能随老掌门共赴顶峰愧疚三十年；提及剑道时老眼陡然亮如寒星",
      gender: "男", title: "独臂剑奴", archetype: "devoted", archetypeLabel: "执剑",
      faction: "雪山派剑阁", homeDistrict: "雪山派", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "雪山派守阁老剑奴，独臂护剑三十年。当年没能随老掌门共赴顶峰，愧疚至今，把自己钉死在剑阁里。平时沉默得像块石头，一提剑道，老眼陡然亮如寒星。", fullBio: "雪山派守阁老剑奴，独臂护剑三十年。当年没能随老掌门共赴顶峰，愧疚至今，把自己钉死在剑阁里。平时沉默得像块石头，一提剑道，老眼陡然亮如寒星。",
      likes: "剑、剑阁的寂静、懂剑的后生", hobby: "养剑、磨剑、对着剑阁的旧剑说话", tradeStyle: "不卖不换，剑阁的东西一件不出",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "独臂回风剑", "effect": "独臂使出的回风快剑，剑势如回风护盾，快到只见残影" },
        { "name": "守阁十三击", "effect": "三十年守出来的杀人剑，招招老旧狠辣" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "独臂乌铁拐剑", "quality": "紫", "desc": "乌铁打的拐剑，单手使的开山老物", "slot": "equipment" },
        { "name": "补丁羊皮老衲袄", "quality": "绿", "desc": "齐照野随身的家当", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "寒岭冻伤膏", "desc": "剑阁阴寒，老者手上全是冻裂", "slot": "bag" }
        ]
      },
      carry: [
        { name: "独臂乌铁拐剑", category: "weapon", quality: "紫" },
        { name: "补丁羊皮老衲袄", category: "armor", quality: "绿" },
        { name: "玄铁旧剑阁钥", category: "accessory", quality: "蓝" },
        { name: "寒铁细剑", category: "weapon", quality: "蓝" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "穆怀青", id: "resident_muhuaiqing", levelCap: 4,
      brief: "雪山派二师兄兼巡山领队，外冷内细",
      personality: "沉稳寡言，外冷内细，巡山十年的习惯让他永远在听风里的动静；嘴上不饶人，手上从不亏待师弟妹",
      gender: "男", title: "听雪巡山", archetype: "chivalrous", archetypeLabel: "沉毅",
      faction: "雪山派巡山队", homeDistrict: "雪山派", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "雪山派二师兄兼巡山领队。巡山十年，雪线上每一条岔路、每一处雪崩子都装在他心里。外冷内细，嘴上不饶人，手上从不亏待师弟妹，巡夜永远把自己排最冷的时段。", fullBio: "雪山派二师兄兼巡山领队。巡山十年，雪线上每一条岔路、每一处雪崩子都装在他心里。外冷内细，嘴上不饶人，手上从不亏待师弟妹，巡夜永远把自己排最冷的时段。",
      likes: "风声、干净的雪、守规矩的人", hobby: "听风辨位、修雪杖、记巡山日志", tradeStyle: "不接头零活，只换山货药材",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "听雪剑式", "effect": "闻风辨位后发先至，风雪中无敌手" },
        { "name": "巡山索敌步", "effect": "踏雪无痕，守身闪避与巡哨皆宜" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "寒铁细剑", "quality": "蓝", "desc": "细身寒铁剑，走雪不滞", "slot": "equipment" },
        { "name": "雪狐绒护肩", "quality": "紫", "desc": "雪狐绒护肩，巡山御寒的老伙计", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "寒岭冻伤膏", "desc": "穆怀青随身带着的", "slot": "bag" }
        ]
      },
      carry: [
        { name: "寒铁细剑", category: "weapon", quality: "蓝" },
        { name: "雪狐绒护肩", category: "armor", quality: "紫" },
        { name: "听雪素玉佩", category: "accessory", quality: "紫" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪山灵芝膏", category: "misc", quality: "蓝" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "关晚棠", id: "resident_guanwantang", levelCap: 3,
      archetype: "chivalrous",
      brief: "雪山派三师姐，掌管门中书房档册",
      personality: "爽利热心，记性极好，谁欠了束脩谁借走了剑谱她都记得清清楚楚；嘴上数落人，笔下替人兜底",
      gender: "女", title: "档册三师姐", archetypeLabel: "仁侠",
      faction: "雪山派书房", homeDistrict: "雪山派", homeResident: true,
      intimacy: { threshold: 65 },
      lifeHistory: "雪山派三师姐，掌管门中书房档册。记性极好，谁欠了束脩谁借走了剑谱她都记得清清楚楚。嘴上数落人，笔下替人兜底，档册里不知悄悄抹平了多少笔糊涂账。", fullBio: "雪山派三师姐，掌管门中书房档册。记性极好，谁欠了束脩谁借走了剑谱她都记得清清楚楚。嘴上数落人，笔下替人兜底，档册里不知悄悄抹平了多少笔糊涂账。",
      likes: "整齐的档册、墨香、有借有还的人", hobby: "抄书、补档、给剑谱做批注", tradeStyle: "账面分明，熟人可以赊，赖账的上黑名单",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "折雪快剑", "effect": "书房里练出的快剑，出剑如翻书" },
        { "name": "回锋收势", "effect": "收剑回锋一气呵成，守得滴水不漏" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "折雪短剑", "quality": "绿", "desc": "她的佩剑，剑穗系着一小枚书签", "slot": "equipment" },
        { "name": "雪山素棉袍", "quality": "绿", "desc": "关晚棠随身的家当", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "松子糖", "desc": "数落师弟妹时分的糖，打一巴掌给个甜枣", "slot": "bag" }
        ]
      },
      carry: [
        { name: "折雪短剑", category: "weapon", quality: "绿" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "寒铁护腕", category: "accessory", quality: "绿" },
        { name: "雪莲清心丸", category: "misc", quality: "蓝" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "松子糖", category: "misc", quality: "白" },
      ],
    },
    {
      name: "石墩儿", id: "resident_shiduner", levelCap: 1,
      intimacy: { forbidden: true, threshold: 60 },
      brief: "雪山派最小的小师弟，负责客舍杂务",
      personality: "实心眼，力气大，见谁都叫师兄师姐；怕大师兄的戒尺，最馋山下带回来的松子糖",
      gender: "男", title: "客舍小石", archetype: "gentle", archetypeLabel: "敦厚",
      faction: "雪山派客舍", homeDistrict: "雪山派", homeResident: true,
      lifeHistory: "雪山派最小的小师弟，负责客舍杂务。实心眼，力气大，见谁都叫师兄师姐。怕大师兄的戒尺，最馋山下带回来的松子糖，糖一到手先紧着客舍的客人。", fullBio: "雪山派最小的小师弟，负责客舍杂务。实心眼，力气大，见谁都叫师兄师姐。怕大师兄的戒尺，最馋山下带回来的松子糖，糖一到手先紧着客舍的客人。",
      likes: "松子糖、热炕、客人的故事", hobby: "劈柴、挑水、听山下客人讲江湖", tradeStyle: "不懂买卖，帮客人跑腿只图个夸",
      kungfu: {
        "school": "雪山派",
        "moves": [
        { "name": "蛮力横扫", "effect": "没章法但力气大，横扫千军" },
        { "name": "石墩站桩", "effect": "下盘极稳，几个人推不动" }
        ]
      },
      stealables: {
        "equipment": [
        { "name": "雪松木剑", "quality": "白", "desc": "练功用木剑，磨得发亮", "slot": "equipment" },
        { "name": "雪山素棉袍", "quality": "绿", "desc": "雪山派杂役棉袍，耐穿耐磨", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "松子糖", "desc": "藏在枕头底下的宝贝，舍不得不吃又忍不住", "slot": "bag" }
        ]
      },
      carry: [
        { name: "雪松木剑", category: "weapon", quality: "白" },
        { name: "雪山素棉袍", category: "armor", quality: "绿" },
        { name: "黄铜雪纹算盘坠", category: "accessory", quality: "绿" },
        { name: "雪山炒面干粮", category: "misc", quality: "白" },
        { name: "雪山姜枣干粮", category: "misc", quality: "白" },
        { name: "寒岭冻伤膏", category: "misc", quality: "绿" },
        { name: "松子糖", category: "misc", quality: "白" },
      ],
    },
    {
      name: "何雨谢", id: "resident_heyuxie", levelCap: 4,
      archetype: "gentle", intimacy: { threshold: 60 },
      brief: "雪山派掌门师母",
      personality: "温和操持门派内外事务，对晚辈有天然关怀，偶尔流露疲惫",
      gender: "女", title: "雪山师母", archetypeLabel: "温慈",
      faction: "雪山派", homeDistrict: "雪山派", homeResident: true,
      lifeHistory: "雪山派掌门师母。掌门不在的岁月里，她温和操持门派内外事务，对晚辈有天然关怀，把一门派上下十几口人当自家孩子看。偶尔流露疲惫，也只在自己房里那一会儿。", fullBio: "雪山派掌门师母。掌门不在的岁月里，她温和操持门派内外事务，对晚辈有天然关怀，把一门派上下十几口人当自家孩子看。偶尔流露疲惫，也只在自己房里那一会儿。",
      likes: "热汤、干净的经卷、晚辈的平安信", hobby: "调理汤水、缝补、核对门中账目", tradeStyle: "派沈既白出面采买，价从不亏人",
      kungfu: {
        "school": "雪山派",
        "moves": [ { "name": "碧海潮生", "effect": "掌势如潮，一浪叠一浪，绵绵不绝。" }, { "name": "以逸待劳", "effect": "稳坐不动，静待对方力竭露出破绽再反手。" }, { "name": "隔空点穴", "effect": "隔空一点，封住对方一处要穴。" }, { "name": "望雪归元", "effect": "望着雪峰凝神，真气归元。" } ]
      },
      stealables: {
        "equipment": [
        { "name": "雪山派传习剑", "quality": "紫", "desc": "掌门一系传下来的习剑，轻易不出鞘", "slot": "equipment" },
        { "name": "雪山问心珠", "quality": "蓝", "desc": "凝神定气的佩珠", "slot": "equipment" }
        ],
        "sundries": [
        { "name": "七十味珍珠丸", "desc": "藏地名贵丸药，她留给重伤的弟子", "slot": "bag" }
        ]
      },
      carry: [
        { name: "雪山派传习剑", category: "weapon", quality: "紫" },
        { name: "雪豹裘", category: "armor", quality: "紫" },
        { name: "雪山问心珠", category: "accessory", quality: "蓝" },
        { name: "雪山冰蚕丝", category: "misc", quality: "橙" },
        { name: "雪鸡炖松茸", category: "misc", quality: "紫" },
        { name: "雪山接骨膏", category: "misc", quality: "蓝" },
        { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      ],
    },
    {
      name: "冷霜华", id: "resident_leng_shuanghua", innerRoom: "内堂", levelCap: 4,
      brief: "雪山派司膳长老，寒掌控火如控冰，素斋冰镇点心一绝",
      personality: "清冷端肃，话不多句句有分量，对糟蹋食材的人绝不宽贷",
      gender: "女",
      title: "司膳长老",
      archetype: "proud",
      archetypeLabel: "清冷",
      faction: "雪山派",
      homeDistrict: "雪山派",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "她入雪山派时只是个烧火丫头，三十年后成了司膳长老。派中上下的斋膳都归她调度，一手寒掌控火的功夫独步——掌心寒气能叫滚汤立止，也能叫冰点不融。她做的冰镇甜羹，连掌门都要亲自来讨。",
      fullBio: "她入雪山派时只是个烧火丫头，三十年后成了司膳长老。派中上下的斋膳都归她调度，一手寒掌控火的功夫独步——掌心寒气能叫滚汤立止，也能叫冰点不融。她做的冰镇甜羹，连掌门都要亲自来讨。",
      likes: "雪水冰镇的甜羹，清晨头一笼素点",
      hobby: "雪地里静坐练气，品鉴新采的山货",
      tradeStyle: "派内用度不涉银钱，外客想吃得拿诚意换",
      kungfu: {
        school: "雪山寒掌",
        moves: [
          { name: "寒掌封喉", slot: "攻击", effect: "掌带寒气印出，筋脉欲凝", desc: "掌带寒气印出，筋脉欲凝" },
          { name: "冰心玉壶", slot: "防御", effect: "寒气护体，火热攻势尽数消解", desc: "寒气护体，火热攻势尽数消解" },
          { name: "踏雪无痕", slot: "回气", effect: "雪上飘退，不留一个脚印", desc: "雪上飘退，不留一个脚印" },
          { name: "霜华内敛", slot: "状态", effect: "气沉丹田，寒意渐深", desc: "气沉丹田，寒意渐深" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "雪豹裘", category: "armor", quality: "紫" },
        { name: "雪山问心珠", category: "accessory", quality: "蓝" },
        { name: "雪山野蜂蜜", category: "misc", quality: "绿" },
        { name: "雪山雪鸡肉", category: "misc", quality: "绿" },
        { name: "熊山松茸", category: "misc", quality: "白" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "片素斋的冰片薄刀", slot: "equipment" }
        ],
        sundries: [
          { name: "雪山野蜂蜜", category: "misc", quality: "白", slot: "bag", desc: "雪山野蜂蜜——贴身收着的杂项" },
          { name: "雪山雪鸡肉", category: "misc", quality: "绿", slot: "bag", desc: "雪山雪鸡肉——贴身收着的杂项" },
          { name: "熊山松茸", category: "misc", quality: "蓝", slot: "bag", desc: "熊山松茸——贴身收着的杂项" }
        ],
      },
    },
    // SMITHY-2 十八名匠：寒泉淬剑庐
    {
      "name": "陆雪凝",
      "id": "resident_luxuening",
      "levelCap": 4,
      "gender": "女",
      "title": "寒泉淬剑庐剑匠",
      "archetype": "proud",
      "archetypeLabel": "清冷寡言",
      "faction": "寒泉淬剑庐",
      "homeDistrict": "雪山派",
      "homeResident": true,
      "innerRoom": "寒泉淬剑庐",
      "lifeHistory": "雪山派的剑匠，以寒泉淬剑，专为门中剑客养剑。",
      "fullBio": "雪山派的剑匠，以寒泉淬剑，专为门中剑客养剑。铺里的独门手艺是寒泉二次淬剑。",
      "likes": "寒泉、好剑、沉得住气的人",
      "hobby": "对着寒泉静坐",
      "tradeStyle": "同门免费养剑，外人看剑说话",
      "kungfu": {
        "school": "寒泉剑法",
        "moves": [
          {
            "name": "寒锋直刺",
            "slot": "攻击",
            "effect": "寒泉剑法一路的寒锋直刺",
            "desc": "寒泉剑法一路的寒锋直刺"
          },
          {
            "name": "冰纹回剑",
            "slot": "状态",
            "effect": "寒泉剑法一路的冰纹回剑",
            "desc": "寒泉剑法一路的冰纹回剑"
          },
          {
            "name": "雪蚕护腕",
            "slot": "防御",
            "effect": "寒泉剑法一路的雪蚕护腕",
            "desc": "寒泉剑法一路的雪蚕护腕"
          },
          {
            "name": "寒泉吐纳",
            "slot": "回气",
            "effect": "寒泉剑法一路的寒泉吐纳",
            "desc": "寒泉剑法一路的寒泉吐纳"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "雪蚕丝护腕",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "雪线寒铁",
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
      "brief": "寒泉淬剑庐的铁匠，寒泉二次淬剑",
      "personality": "素白狐裘半褪露出雪肩，清冷寡言，惜字如金，字迹如冰裂",
      "carry": [
        {
          "name": "寒铁长剑",
          "category": "weapon",
          "quality": "紫"
        },
        {
          "name": "雪蚕丝护腕",
          "category": "armor",
          "quality": "紫"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "雪线寒铁",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "寒泉淬冰晶",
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
