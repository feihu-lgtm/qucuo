export default { residentGroup: {
天龙营: [
    {
      name: "厉苍龙", id: "resident_licanglong", levelCap: 5,
      gender: "男",
      title: "天龙教龙王教主",
      archetype: "opportunist",
      archetypeLabel: "枭雄惜力",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "他在那一夜之后取代了兄长厉苍天，成为天龙教的龙王，从此玄甲不离身。他收人只看两样：拳头够不够硬，办差够不够稳。",
      fullBio: "他在那一夜之后取代了兄长厉苍天，成为天龙教的龙王，从此玄甲不离身。他收人只看两样：拳头够不够硬，办差够不够稳。他惜力如金，从不轻易出手；天龙八部各怀心思，他却总能让每一部都觉得离不开他。",
      likes: "办差稳妥的部下、玄甲擦得锃亮、八部俯首的那一刻",
      hobby: "深夜在主帐中对着地图推演各部动向",
      tradeStyle: "教中物资按功分配，外人想交易得先替他办一件差",
      kungfu: {
        school: "天龙龙王玄功",
        moves: [
          { name: "沙暴震岳拳", desc: "出拳不快，像沙暴先压过来再砸下来。你架住了，整条胳膊从指尖麻到肩。" },
          { name: "玄甲扛鼎", desc: "他不躲。拳头落在玄甲上像砸在城门上，他往前一步，你往后三步。" },
          { name: "龙渊劲", desc: "他吸了一口气，披风鼓起来。校场上的沙往他脚边滚。下一拳的分量你心里没底。" },
          { name: "镇岳", desc: "他站定，像钉进地里的一根桩。几息之间气息就顺了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "天龙教主令", quality: "紫", desc: "龙王的教主令", slot: "equipment" },
          { name: "狼牙骨哨", quality: "蓝", desc: "召集哨骑用的骨哨", slot: "equipment" },
        ],
        sundries: [
          { name: "天龙弟子令", desc: "分发给新入教弟子的令牌", slot: "bag" },
          { name: "天都大力丸", desc: "玄甲底下常备的大力丸", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙教现任「龙王」教主，玄甲不离身",
      personality: "枭雄做派，惜力如金；收人只看两样——拳头够不够硬，办差够不够稳",
      carry: [
        { name: "玄铁重刀", category: "weapon", quality: "橙" },
        { name: "龙纹赤铜战甲", category: "armor", quality: "橙" },
        { name: "天龙教主令", category: "accessory", quality: "紫" },
        { name: "狼牙骨哨", category: "accessory", quality: "蓝" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
        { name: "西域弯刀", category: "weapon", quality: "绿" },
      ],
    },
    {
      name: "厉苍天", id: "resident_licangtian", levelCap: 5,
      gender: "男",
      title: "天龙教前代天王",
      archetype: "devoted",
      archetypeLabel: "沉静隐忍",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "他曾是天龙教的天王，那一夜让位于弟弟后被囚于石室，从此终日抄写止戈经。他说话极慢，像每个字都要先在心里放一放。",
      fullBio: "他曾是天龙教的天王，那一夜让位于弟弟后被囚于石室，从此终日抄写止戈经。他说话极慢，像每个字都要先在心里放一放。止戈经他倒背如流，唯独不提当年让位那一夜；石室外的旧部还记得他，每逢初一会偷偷来石室外叩首。",
      likes: "止戈经、石室窗外的一线天光、旧部的问候",
      hobby: "在石室里一笔一画抄写止戈经",
      tradeStyle: "不做交易，只把抄好的止戈经送给有缘人",
      kungfu: {
        school: "天龙天王止戈功",
        moves: [
          { name: "止戈印·引", desc: "他不打你，他引你。你的拳到了他掌前自己偏了半寸，落在空处。" },
          { name: "止戈印", desc: "掌心朝外一推，你的来势硬生生顿在他掌前——不是被挡住，是你自己停下来了。" },
          { name: "天龙经·潜渊", desc: "他合掌诵经。经声很低，你却觉得周身气脉被人按住了一处。" },
          { name: "诵经", desc: "他低声念完一段经，再抬眼时，眼里的疲色淡了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "百八老蜜蜡念珠", quality: "紫", desc: "囚在石室里抄经时数的那串念珠", slot: "equipment" },
          { name: "止戈玉令", quality: "橙", desc: "前代天王的玉令，他一直没有交出去", slot: "equipment" },
        ],
        sundries: [
          { name: "天竺粗香饼", desc: "抄经点的香饼，廉价得呛人", slot: "bag" },
          { name: "八部天龙经", desc: "石室里唯一的一部经书", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙教前代「天王」，被废囚居石室抄经",
      personality: "说话极慢，像每个字都要先在心里放一放；止戈经倒背如流，唯独不提当年让位那一夜",
      carry: [
        { name: "止戈玉令", category: "accessory", quality: "橙" },
        { name: "八部天龙经", category: "misc", quality: "红" },
        { name: "旧天王印", category: "accessory", quality: "紫" },
        { name: "西域雪莲清毒丸", category: "misc", quality: "紫" },
        { name: "素白僧衣", category: "armor", quality: "绿" },
        { name: "护法铜杖", category: "weapon", quality: "绿" },
        { name: "手抄止戈经", category: "misc", quality: "白" },
      ],
    },
    {
      name: "贺兰昭", id: "resident_helanzhao", levelCap: 3,
      gender: "女",
      title: "天龙教西谷药庐女医官",
      archetype: "gentle",
      archetypeLabel: "心软护旧",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "她是前代天王时期的旧部，在西谷药庐做医官，新龙王上位后没有被清洗，只因营中离不开她的医术。谁身上有伤她都管，管完才问你站哪一边。",
      fullBio: "她是前代天王时期的旧部，在西谷药庐做医官，新龙王上位后没有被清洗，只因营中离不开她的医术。谁身上有伤她都管，管完才问你站哪一边。她心软，私下照顾着天王的旧部；营里有人说她早晚会出事，她只是笑笑。",
      likes: "安静的药庐、病人痊愈、旧部平安",
      hobby: "在药庐后院种雪莲，记录每一株的长势",
      tradeStyle: "药不论敌我都给，但对营外人收药材钱，营内人分文不取",
      kungfu: {
        school: "西谷医官针法",
        moves: [
          { name: "银针封穴", desc: "银针疾刺，封住穴道" },
          { name: "药香迷神", desc: "撒出药粉，令敌昏昏欲睡" },
          { name: "斗篷护身", desc: "青灰斗篷一裹挡开来招" },
          { name: "雪莲清毒", desc: "服下雪莲丸，疗伤回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "银针包", quality: "蓝", desc: "她行医用的银针包", slot: "equipment" },
          { name: "藏红花活血香囊", quality: "绿", desc: "药庐里常备的香囊", slot: "equipment" },
        ],
        sundries: [
          { name: "西域雪莲清毒丸", desc: "她亲手炼的清毒丸", slot: "bag" },
          { name: "药囊", desc: "随身带的药囊，里面装着常用的草药", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      goneFlags: ["quest_tian3_b"],
      brief: "天龙教西谷药庐女医官，心软护旧部",
      personality: "手上是药，眼里是人；谁身上有伤她都管，管完才问你站哪一边",
      carry: [
        { name: "西域雪莲清毒丸", category: "misc", quality: "紫" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "银针包", category: "accessory", quality: "蓝" },
        { name: "青灰斗篷", category: "armor", quality: "绿" },
        { name: "药囊", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "柳叶小刀", category: "weapon", quality: "绿" },
      ],
    },
    {
      name: "姬无双", id: "resident_jiwushuang", levelCap: 5,
      gender: "女",
      title: "天龙八部夜叉护法",
      archetype: "lustful",
      archetypeLabel: "温柔狠辣",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "她执掌夜叉部，是天龙教的耳目与暗哨，常年一袭玄纱，黑纱遮去半张脸。她只认两样东西：用得上的人和还没拆穿的秘密。",
      likes: "还没拆穿的秘密、用得上的人、黑纱",
      hobby: "夜里在帐中翻看夜叉部送来的密札",
      tradeStyle: "她只换秘密，用一个秘密换另一个，从不吃亏",
      kungfu: {
        school: "夜叉护法秘传",
        moves: [
          { name: "夜叉探骨钩", desc: "双钩一错，像两只手同时摸进你的袖口。你看见她笑，再低头时肋下已经开了两道口子。" },
          { name: "罗刹回眸", desc: "她不躲，侧身一让，玄纱拂过你的眼。等你看清，钩尖已经抵在你的手腕上。" },
          { name: "夜叉耳语", desc: "她贴近你说了一句话，很轻，说的是你心里最怕被人知道的那件事。你的刀慢了半拍。" },
          { name: "剥葡萄", desc: "她退开两步，慢条斯理地剥了一颗葡萄。吃完的时候，呼吸已经匀了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "夜叉鬼面", quality: "紫", desc: "夜叉部护法的鬼面", slot: "equipment" },
          { name: "黑曜石手串", quality: "紫", desc: "黑纱下露出的那串黑曜石", slot: "equipment" },
        ],
        sundries: [
          { name: "见血封喉毒粉", desc: "夜叉行事只带这一包", slot: "bag" },
          { name: "三息醉香粉", desc: "她惯用的迷香", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「夜叉」护法，常年黑纱遮面",
      personality: "笑得越温柔下手越狠；只认两样东西——用得上的人和还没拆穿的秘密",
      carry: [
        { name: "夜叉双钩", category: "weapon", quality: "橙" },
        { name: "玄纱罗刹衣", category: "armor", quality: "紫" },
        { name: "夜叉鬼面", category: "accessory", quality: "紫" },
        { name: "狼牙骨哨", category: "accessory", quality: "蓝" },
        { name: "夜叉密札", category: "misc", quality: "蓝" },
        { name: "西域雪莲清毒丸", category: "misc", quality: "紫" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
      ],
      fullBio: `姬无双，天龙八部之「夜叉」，执掌夜叉部——天龙教的耳目与刀鞘。三十余岁，
身段纤细，常年一袭玄纱，黑纱遮去半张脸，露出来的那半张笑起来像画上的观音。
夜叉部不打仗，只管三件事：谁在说什么、谁在跟谁往来、谁该在夜里消失。
天龙营上下，从龙王帅帐的亲兵到风沙客帐的掌柜，没人知道自己身边哪一个是夜叉部的人。

与两兄弟：当年天王让位那一夜，是夜叉部的人先封了断崖石室的路。龙王因此倚重她，
也因此从不让她进帅帐议事——他知道能替他封路的人，也能替别人封路。
姬无双对此心知肚明，从不争；她只是把每个人的把柄一件件收进那只黑漆匣子里，
等哪天天龙教要换主人，匣子打开，谁坐上去都得先问她一声。

性情与戏份：她喜欢试人。初见的外客，她会先递一盏酒，再递一桩脏活，
看你怎么办、办完了怎么跟她说。如实禀报的，她记你一份好；替别人瞒下的，
她记你一份更大的好——「会替人藏秘密的，才配知道秘密」。
她与阿修罗樊未离是营里唯二不必向龙王跪拜的护法，两人见面客客气气，背后谁也不信谁。
她查营里那条暗道粮草查了三年，查到土司府，就停住不往上报了。`,
    },
    {
      name: "樊未离", id: "resident_fanweili", levelCap: 5,
      gender: "女",
      title: "天龙八部阿修罗护法·修罗宫主",
      archetype: "proud",
      archetypeLabel: "骄傲好战",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "她是修罗宫第四代宫主，修罗宫三代不服天龙教，到她这一代才归入八部。她骄傲到懒得说谎，看不起龙王的手段，更看不起天王的软。",
      likes: "势均力敌的对手、红衣、修罗宫的旧规",
      hobby: "独自去西风隘外的荒原寻人比武",
      tradeStyle: "从不讨价还价；想要她的东西，打赢她就行",
      kungfu: {
        school: "修罗宫秘传",
        moves: [
          { name: "修罗斩", desc: "红衣一卷，长刀从上往下劈。没有虚招，没有后手，只有这一刀——接不住，就没有下一刀了。" },
          { name: "修罗三阵·守", desc: "她脚下踩着青石上那三个圈走。你攻进第一个圈，她在第二个圈等你；你追到第二个圈，刀已经从第三个圈回来了。" },
          { name: "焚心", desc: "她把刀插在地上，掌心按住刀柄。身上那股杀气一层层往上涨，涨到你能闻见烧焦的味道。" },
          { name: "抱刀", desc: "她抱刀站定，一动不动。几息之后，那股杀气又回到了刀上。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "赤金点翠凤头钗", quality: "紫", desc: "红衣发间那支点翠凤钗，簪尖磨得极利", slot: "equipment" },
          { name: "迦楼罗金翅羽", quality: "蓝", desc: "她从任天翔那里赢来的金翅羽", slot: "equipment" },
        ],
        sundries: [
          { name: "修罗焚心香", desc: "修罗宫独有的香", slot: "bag" },
          { name: "百花软筋粉", desc: "红衣里袖口藏的软筋粉", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「阿修罗」护法，一袭红衣独来独往",
      personality: "骄傲到懒得说谎；看不起龙王的手段，更看不起天王的软；只认一个字——战",
      carry: [
        { name: "修罗赤练刀", category: "weapon", quality: "橙" },
        { name: "修罗宫赤锦袍", category: "armor", quality: "紫" },
        { name: "修罗宫主印", category: "accessory", quality: "紫" },
        { name: "修罗焚心香", category: "misc", quality: "蓝" },
        { name: "西域雪莲清毒丸", category: "misc", quality: "紫" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
      ],
      fullBio: `樊未离，天龙八部之「阿修罗」，修罗宫宫主。修罗宫本是西风隘外一座自立门户的武宫，
三代宫主都不服天龙教，到她这一代才归附——不是被打服的，是她自己走进点将台，
跟当时还是天王的厉苍天比了一场，输了，认了。

那一场是她这辈子唯一输过的一场。所以天王被废、软禁进断崖石室时，
整座天龙营只有修罗宫没有表态：她不帮龙王，也不救天王，只把修罗宫的人马收回宫里，
宫门一关，谁的令都不接。龙王拿她没办法——修罗宫的刀是天龙教最硬的那一把，
动她就得先折一半兵。石室门闩的钥匙，至今有一把在她手里。

性情与戏份：红衣，长刀，说话直，从不绕弯。她看人只看敢不敢打、打完认不认。
外客想进修罗宫，得先过修罗三阵；过了的，她才肯谈正事。
她心里压着一件事：她想知道当年那个打赢她的人，现在还配不配让她认输。
她要找一个外人替她去石室见天王一面——她自己去，就是表态；外人去，只算传话。
她与夜叉姬无双互相提防：她嫌夜叉阴，夜叉嫌她蠢，可每逢龙王动了谁的心思，
两人总会在同一夜收到消息。`,
    },
    {
      name: "任天翔", id: "resident_rentianxiang", levelCap: 4, innerRoom: "迦楼罗鹰台",
      gender: "男",
      title: "天龙八部迦楼罗护法",
      archetype: "opportunist",
      archetypeLabel: "眼尖嘴硬",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "他执掌迦楼罗部的哨骑与鹰信，信鹰比信人。龙王的令他照办，办完了在鹰台上骂两句。",
      fullBio: "他执掌迦楼罗部的哨骑与鹰信，信鹰比信人。龙王的令他照办，办完了在鹰台上骂两句。营里所有的鹰信都要从他手上过；他养的金翅鹰，能在三天内把信送到雪山。",
      likes: "金翅鹰、鹰台上的大风、准时到的鹰信",
      hobby: "在鹰台上训鹰，一训就是一整天",
      tradeStyle: "鹰信按路程收费，急件翻倍，从不打折",
      kungfu: {
        school: "迦楼罗金翅枪",
        moves: [
          { name: "金翅搏兔", desc: "他人从高处扑下来，枪尖在前，像鹰从天上扎下来抓兔子。" },
          { name: "鹰旋", desc: "枪杆一横，他绕着你转了半圈。你转身的时候，枪尾已经点在你后背上。" },
          { name: "鹰哨", desc: "他吹了一声骨哨，台上的苍鹰齐齐扑下来，你眼前全是翅膀。" },
          { name: "望风", desc: "他眯眼望了一眼天边，像在听风。气息就这么沉了下去。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "迦楼罗金翅羽", quality: "蓝", desc: "迦楼罗部护法的金翅羽", slot: "equipment" },
          { name: "狼牙骨哨", quality: "蓝", desc: "召鹰用的骨哨", slot: "equipment" },
        ],
        sundries: [
          { name: "风干牦牛肉", desc: "喂鹰时自己也嚼的干肉", slot: "bag" },
          { name: "胡杨炭火酒", desc: "鹰台上取暖用的烈酒", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「迦楼罗」护法，执掌哨骑与鹰信",
      personality: "眼尖嘴毒，信鹰比信人；龙王的令他照办，办完了在鹰台上骂两句",
      carry: [
        { name: "金翅铁翎枪", category: "weapon", quality: "紫" },
        { name: "驼绒防风氅", category: "armor", quality: "绿" },
        { name: "迦楼罗金翅羽", category: "accessory", quality: "蓝" },
        { name: "狼牙骨哨", category: "accessory", quality: "蓝" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
    },
    {
      name: "凌香儿", id: "resident_lingxianger", levelCap: 3, innerRoom: "乾达婆乐帐",
      gender: "女",
      title: "天龙八部乾达婆护法",
      archetype: "lustful",
      archetypeLabel: "笑靥藏机",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "她执掌乾达婆部，掌营中祭乐宴饮，见谁都笑。琵琶一响就能让一帐子醉汉安静，席上听来的话，转头就记进心里。",
      fullBio: "她执掌乾达婆部，掌营中祭乐宴饮，见谁都笑。琵琶一响就能让一帐子醉汉安静，席上听来的话，转头就记进心里。营里的人都喜欢她，也都怕她；没人知道她记下了多少人的秘密。",
      likes: "琵琶、热闹的宴席、别人不经意说出的秘密",
      hobby: "在乐帐里调琵琶弦，记下每个客人的口风",
      tradeStyle: "宴席上的东西随便拿，可帐里的秘密要拿秘密来换",
      kungfu: {
        school: "乾达婆琵琶功",
        moves: [
          { name: "琵琶裂帛", desc: "她五指一扫，弦声像布帛撕裂。弦上崩出的劲气比刀还快。" },
          { name: "反弹琵琶", desc: "她把琵琶往背后一翻，弦声一变，你的拳头像打进了一团软绵绵的香雾里。" },
          { name: "醉香曲", desc: "她拨了一支慢曲，香炉里的烟顺着曲子飘过来。你的眼皮越来越沉。" },
          { name: "调弦", desc: "她低头调了调弦，指尖在弦上一捻。抬头时，脸色又红润起来。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "乾达婆香囊", quality: "蓝", desc: "乾达婆部护法的香囊", slot: "equipment" },
          { name: "系铃红丝细腰链", quality: "绿", desc: "她跳舞时戴的腰链", slot: "equipment" },
        ],
        sundries: [
          { name: "迷迭醉香", desc: "她在宴席上点的香", slot: "bag" },
          { name: "紧那罗曲谱", desc: "罗那送她的一卷曲谱", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「乾达婆」护法，掌营中祭乐宴饮",
      personality: "见谁都笑，琵琶一响就能让一帐子醉汉安静；酒席上听来的话，转头就记进心里",
      carry: [
        { name: "乾达婆琵琶", category: "weapon", quality: "紫" },
        { name: "香云纱舞衣", category: "armor", quality: "蓝" },
        { name: "乾达婆香囊", category: "accessory", quality: "蓝" },
        { name: "迷迭醉香", category: "misc", quality: "蓝" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
    },
    {
      name: "罗那", id: "resident_luona", levelCap: 3, innerRoom: "风沙客帐",
      gender: "女",
      title: "天龙八部紧那罗护法",
      archetype: "eccentric",
      archetypeLabel: "神秘多面",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "她对外只认纳兰露儿这个名字，在风沙客帐里掩着身份。问起来历，她就换个话题。",
      fullBio: "她对外只认纳兰露儿这个名字，在风沙客帐里掩着身份。问起来历，她就换个话题。营中知道她真实身份的人不超过三个；她的银弦既能弹奏，也能勒人。",
      likes: "银弦、风沙客帐的灯火、不追问来历的人",
      hobby: "在客帐里一个人拨弄银弦，直到深夜",
      tradeStyle: "客帐的东西按价卖，但她的银铃和曲谱不卖",
      kungfu: {
        school: "紧那罗银弦",
        moves: [
          { name: "银弦割喉", desc: "她手里的琴弦忽然绷直，像一道银光从你颈边擦过。" },
          { name: "换一支曲", desc: "她侧身轻轻一旋，曲调跟着变了。你的招式落了空，节拍也被她带乱了。" },
          { name: "紧那罗天音", desc: "她轻轻一唱，你耳朵里嗡的一声，半边身子麻了。" },
          { name: "清唱", desc: "她闭眼哼了两句小调，气息像曲子一样顺了下去。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "格桑铃", quality: "蓝", desc: "唱曲时系在腕上的小铃", slot: "equipment" },
          { name: "银丝编织护踝铃", quality: "绿", desc: "她跳舞时戴的护踝铃", slot: "equipment" },
        ],
        sundries: [
          { name: "紧那罗曲谱", desc: "紧那罗部秘传的曲谱", slot: "bag" },
          { name: "云南沉水香块", desc: "客帐里点的香，掩住一身药气", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「紧那罗」护法，在客帐唱曲掩身份",
      personality: "对外只认「纳兰露儿」这个名字；曲子唱得极好，问起来历就换一支曲子",
      carry: [
        { name: "紧那罗银弦", category: "weapon", quality: "蓝" },
        { name: "驼绒防风氅", category: "armor", quality: "绿" },
        { name: "纳兰银铃", category: "accessory", quality: "蓝" },
        { name: "紧那罗曲谱", category: "misc", quality: "蓝" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
    },
    {
      name: "罗蛇君", id: "resident_luoshejun", levelCap: 4, innerRoom: "摩呼罗迦蛇窟",
      gender: "男",
      title: "天龙八部摩呼罗迦护法",
      archetype: "eccentric",
      archetypeLabel: "阴冷中立",
      faction: "天龙教",
      homeDistrict: "天龙营",
      homeResident: true,
      lifeHistory: "他在蛇窟里养蛇炼毒，执掌摩呼罗迦部。他不站龙王也不站天王，只问谁给他的蛇喂得饱。",
      fullBio: "他在蛇窟里养蛇炼毒，执掌摩呼罗迦部。他不站龙王也不站天王，只问谁给他的蛇喂得饱。他说话慢，像蛇吐信；营中有人中了蛇毒，只有他能解。",
      likes: "蛇窟里的蛇、新鲜的蛇饵、安静的黑暗",
      hobby: "在蛇窟里给每条蛇喂饵，记下它们的习性",
      tradeStyle: "蛇毒按毒性论价，解药加倍；喂得饱他的蛇，价钱好商量",
      kungfu: {
        school: "摩呼罗迦蛇杖",
        moves: [
          { name: "蛇杖吐信", desc: "蛇杖一点，杖头那条铜蛇的毒牙正咬在你手背上。" },
          { name: "盘蛇", desc: "他整个人像蛇一样软下去，你一刀砍空，他已经缠到你身侧。" },
          { name: "摩呼罗迦毒涎", desc: "他朝你吹了口气，腥甜的味道钻进鼻子。你的手脚开始发凉。" },
          { name: "喂蛇", desc: "他从袖中摸出一只死雀喂给膝上的乌鞘蛇。蛇吃饱了，他的气也匀了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "蛇眼石扳指", quality: "蓝", desc: "摩呼罗迦部护法的扳指", slot: "equipment" },
          { name: "缅铜驱蛇双铃", quality: "蓝", desc: "驱蛇用的铜铃", slot: "equipment" },
        ],
        sundries: [
          { name: "摩呼罗迦蛇毒", desc: "蛇窟里炼的蛇毒", slot: "bag" },
          { name: "竹叶青蛇胆", desc: "他珍藏的蛇胆", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "天龙八部「摩呼罗迦」护法，蛇窟养蛇炼毒",
      personality: "说话慢，像蛇吐信；不站龙王也不站天王，只问谁给他的蛇喂得饱",
      carry: [
        { name: "摩呼罗迦蛇杖", category: "weapon", quality: "紫" },
        { name: "蟒皮软甲", category: "armor", quality: "紫" },
        { name: "蛇眼石扳指", category: "accessory", quality: "蓝" },
        { name: "摩呼罗迦蛇毒", category: "misc", quality: "蓝" },
        { name: "西域雪莲清毒丸", category: "misc", quality: "紫" },
        { name: "西域止血散", category: "misc", quality: "绿" },
        { name: "胡杨炭火酒", category: "misc", quality: "绿" },
      ],
    },
    // SMITHY-2 十八名匠：西域铁砧炉
    {
      "name": "铁砧·哈桑",
      "id": "resident_tiezhen_hasang",
      "levelCap": 4,
      "gender": "男",
      "title": "天龙营军械铁匠",
      "archetype": "devoted",
      "archetypeLabel": "雷厉风行",
      "faction": "西域铁砧炉",
      "homeDistrict": "天龙营",
      "homeResident": true,
      "innerRoom": "西域铁砧炉",
      "lifeHistory": "天龙营的军械铁匠，重型陌刀、铁骨大盾、军阵链甲都由他督造。",
      "fullBio": "天龙营的军械铁匠，重型陌刀、铁骨大盾、军阵链甲都由他督造。铺里的独门手艺是军阵重甲加厚、大盾翻新。",
      "likes": "整齐的军械、守时的人",
      "hobby": "点验军械",
      "tradeStyle": "军中兄弟按军价，外人加三成",
      "kungfu": {
        "school": "陌刀阵法",
        "moves": [
          {
            "name": "陌刀横斩",
            "slot": "攻击",
            "effect": "陌刀阵法一路的陌刀横斩",
            "desc": "陌刀阵法一路的陌刀横斩"
          },
          {
            "name": "大盾格挡",
            "slot": "状态",
            "effect": "陌刀阵法一路的大盾格挡",
            "desc": "陌刀阵法一路的大盾格挡"
          },
          {
            "name": "链甲硬抗",
            "slot": "防御",
            "effect": "陌刀阵法一路的链甲硬抗",
            "desc": "陌刀阵法一路的链甲硬抗"
          },
          {
            "name": "军粮回气",
            "slot": "回气",
            "effect": "陌刀阵法一路的军粮回气",
            "desc": "陌刀阵法一路的军粮回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "铁骨大盾",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "百炼寒铁块",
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
      "brief": "西域铁砧炉的铁匠，军阵重甲加厚、大盾翻新",
      "personality": "军旅铁匠，雷厉风行，写信短得像军令",
      "carry": [
        {
          "name": "重型陌刀",
          "category": "weapon",
          "quality": "紫"
        },
        {
          "name": "铁骨大盾",
          "category": "armor",
          "quality": "紫"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "百炼寒铁块",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "军用牛皮绑带",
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
